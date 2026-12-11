import { AXIS_APPEARANCES } from './axis-appearances.js';
import { AXIS_FRONTS } from './axis-streets-plan.js';
import { parcelShell } from './axis-shells.js';
import { buildingSpan } from './city.js';
import { ELEVATIONS } from './facade-elevations.js';
import { edgesOf } from './landmarks-kit.js';

const TYPES = {
  a: 'ironArc', b: 'balcony', c: 'casement', d: 'door', f: 'curtain', g: 'gallery',
  j: 'grille', l: 'loggia', m: 'stoneBalcony', o: 'ornate', p: 'portal',
  q: 'bay', s: 'shutter', S: 'louver', v: 'window', w: 'window', x: 'shop',
  B: 'slabBalcony', L: 'wideBalcony', F: 'glazedBay', A: 'archGrille',
};
const DEEP = new Set(['g', 'q', 'f', 'l', 'x', 'p', 'S', 'L', 'F']);
const FLOORS = { 13: 6, 29: 4, 36: 4, 226: 4, 363: 5, 393: 4, 401: 4, 403: 4, 410: 5, 412: 4, 415: 5, 417: 4, 422: 3, 423: 4 };

function modelHeight(appearance) {
  if (typeof appearance === 'number') return 4.3 + (FLOORS[appearance] - 1) * 3.25;
  const [floors, , , , , details] = appearance;
  if (details?.height) return details.height;
  return floors === 1 ? 3.75 : 3.95 + (floors - 1) * (floors > 5 ? 2.92 : 3.07);
}

function openings(code, height, bottom, ground = false) {
  if (!code) return null;
  const step = 100 / code.length;
  const centers = [...code].flatMap((c, i) => {
    if (c === '.') return [];
    const share = DEEP.has(c) ? (c === 'f' ? 0.96 : 0.82) : ground ? 0.63 : 0.50;
    return [[step * (i + 0.5), step * share, TYPES[c]]];
  });
  return [bottom - height, bottom, 1, 'window', centers];
}

function appearanceFor(record, length) {
  if (typeof record === 'number') return ELEVATIONS[record];
  const [floors, wall, trim, pattern, shops, details = {}] = record;
  const floorPlan = pattern.split('/');
  const groundHeight = floors === 1 ? 88 : Math.min(37, 130 / floors);
  const commercialBand = 100 - groundHeight;
  const row = (commercialBand - 5) / Math.max(1, floors - 1);
  const fit = (code, pitch) => {
    if (!pitch || !code) return code;
    const count = Math.max(1, Math.round(length / pitch));
    return Array.from({ length: count }, (_, i) => code[i % code.length]).join('');
  };
  const rows = [openings(fit(shops, details.shopPitch), floors === 1 ? 78 : groundHeight * 0.83, 100, true)];
  const bands = [3];
  if (floors > 1) bands.push(commercialBand);
  for (let i = 0; i < floors - 1; i++) {
    const code = fit(floorPlan[Math.min(i, floorPlan.length - 1)], details.bayPitch);
    const v = commercialBand - i * row - row * 0.21;
    rows.push(openings(code, row * 0.66, v));
    if (code.includes('l') || (i > 0 && details.masonry === 'stone')) bands.push(v + row * 0.11);
  }
  const style = { wall, trim, bands: details.bands ?? bands, ground: [commercialBand, details.base ?? wall],
    rows: rows.filter(Boolean), masonry: details.masonry, panels: details.panels, piers: details.piers,
    balconyColor: details.balconyColor };
  if (details.sign) style.sign = [details.sign[0], 50, commercialBand + 1.5, 85, details.sign[1]];
  return style;
}

function segments(building, edges) {
  const perimeter = edgesOf(building.p);
  return edges.flatMap(([edge, ...runs]) => {
    const e = perimeter[edge];
    if (!e || e.len < 0.12) return [];
    return runs.flatMap(([from, to, ref]) => {
      const hi = Math.min(to ?? e.len, e.len);
      if (hi - from < 0.10) return [];
      const [ax, , az] = e.f.at(from, 0), [bx, , bz] = e.f.at(hi, 0);
      return [{ i: edge, a: [ax, az], b: [bx, bz], length: hi - from, out: e.out, ref, from }];
    });
  }).sort((a, b) => a.i - b.i || a.from - b.from);
}

const connected = (a, b) => a.ref === b.ref && a.out[0] * b.out[0] + a.out[1] * b.out[1] > 0.83 &&
  Math.hypot(a.b[0] - b.a[0], a.b[1] - b.a[1]) < 0.25;

function facadesOf(parts) {
  const faces = [];
  for (const edge of parts) {
    const face = faces.at(-1);
    if (face && connected(face.at(-1), edge)) face.push(edge);
    else faces.push([edge]);
  }
  if (faces.length > 1 && connected(faces.at(-1).at(-1), faces[0][0])) faces[0].unshift(...faces.pop());
  return faces;
}

export function prepareAxisElevations(world, ownShells = new Set(), {
  fronts = AXIS_FRONTS, appearances = AXIS_APPEARANCES, replacedBuildings = [304], skipBuildings = new Set(),
} = {}) {
  const facades = [];
  const replaced = new Set(replacedBuildings);
  const shells = new Map();
  const edgeKeys = new Set();
  for (const [i, building] of world.data.buildings.entries()) {
    const plan = fronts[building.id];
    if (!plan || building.gone || skipBuildings.has(i)) continue;
    const { low, top } = buildingSpan(world, building);
    const parts = segments(building, plan.edges);
    for (const part of parts) {
      const record = appearances[part.ref];
      part.top = part.ref === 'llagostera' ? low + 0.10 : low + modelHeight(record);
      if (typeof record === 'number') replaced.add(record);
      edgeKeys.add(`${i}:${part.i}`);
    }
    if (!ownShells.has(i) && parts.length && !plan.keepShell) {
      const shell = parcelShell(parts, plan.shellAxis);
      if (shell) {
        shells.set(i, shell);
        building.h = Math.max(...parts.map((p) => p.top - low));
        building.roofAt = (x, z) => shell.topAt([x, z]);
      }
    }
    for (const [n, edges] of facadesOf(parts).entries()) {
      const { ref, out } = edges[0];
      if (ref === 'llagostera') continue;
      const height = ownShells.has(i) ? top - low : edges[0].top - low;
      const length = edges.reduce((total, e) => total + e.length, 0);
      facades.push({
        facade: { building: i, key: `${building.id}:${ref}:${n}` },
        building, front: { edges, out, length }, height,
        street: plan.street, elevation: appearanceFor(appearances[ref], length),
      });
    }
  }
  return { facades, replaced, shells, edgeKeys };
}
