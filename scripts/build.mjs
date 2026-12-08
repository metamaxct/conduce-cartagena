// Converts raw/ (OSM + IGN relief) into data/cartagena.json. Re-runnable, no dependencies.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BBOX, OUT, RAW, STEP } from './config.mjs';

const SEA = -40; // decimetres
const MIN_LAND = 8;

// ---------- projection ----------
const lat0 = (BBOX.south + BBOX.north) / 2;
const lon0 = (BBOX.west + BBOX.east) / 2;
const KX = Math.cos((lat0 * Math.PI) / 180) * 111320;
const KZ = 110574;
const r1 = (v) => Math.round(v * 10) / 10 || 0;
const project = (lat, lon) => [(lon - lon0) * KX, -(lat - lat0) * KZ];
const unproject = (x, z) => [lat0 - z / KZ, lon0 + x / KX];

const bounds = {
  minX: r1((BBOX.west - lon0) * KX),
  maxX: r1((BBOX.east - lon0) * KX),
  minZ: r1(-(BBOX.north - lat0) * KZ),
  maxZ: r1(-(BBOX.south - lat0) * KZ),
};

// ---------- geometry ----------
const inBounds = ([x, z]) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;

function dedupe(points) {
  return points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
}
const roundPoints = (pts) => dedupe(pts.map(([x, z]) => [r1(x), r1(z)]));

function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a / 2);
}

// Rounded ring without the closing point, or null if degenerate.
function cleanRing(pts) {
  const r = roundPoints(pts);
  while (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
  return r.length >= 3 && ringArea(r) > 0.5 ? r : null;
}

function pointInRing([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment([px, pz], [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

// Liang-Barsky clip of a polyline to the bounds; returns the pieces inside.
function clipLine(pts) {
  const pieces = [];
  let current = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const dx = pts[i + 1][0] - ax;
    const dz = pts[i + 1][1] - az;
    let t0 = 0;
    let t1 = 1;
    let visible = true;
    for (const [p, q] of [[-dx, ax - bounds.minX], [dx, bounds.maxX - ax], [-dz, az - bounds.minZ], [dz, bounds.maxZ - az]]) {
      if (p === 0) visible &&= q >= 0;
      else if (p < 0) t0 = Math.max(t0, q / p);
      else t1 = Math.min(t1, q / p);
    }
    if (!visible || t0 > t1) {
      current = null;
      continue;
    }
    if (!current || t0 > 0) pieces.push((current = [[ax + t0 * dx, az + t0 * dz]]));
    current.push([ax + t1 * dx, az + t1 * dz]);
    if (t1 < 1) current = null;
  }
  return pieces.map(roundPoints).filter((p) => p.length >= 2);
}

// Sutherland-Hodgman clip of a ring to the bounds.
function clipRing(ring) {
  let out = ring;
  for (const [axis, limit, sign] of [[0, bounds.minX, 1], [0, bounds.maxX, -1], [1, bounds.minZ, 1], [1, bounds.maxZ, -1]]) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i];
      const b = input[(i + 1) % input.length];
      const aIn = (a[axis] - limit) * sign >= 0;
      const bIn = (b[axis] - limit) * sign >= 0;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
  }
  return cleanRing(out);
}

// ---------- OSM ----------
const readJson = async (file) => JSON.parse(await readFile(path.join(RAW, file), 'utf8'));
const osm = await readJson('osm.json');
const lookup = await readJson('landmarks.json');

const toPoints = (geometry) => (geometry ?? []).filter(Boolean).map((g) => project(g.lat, g.lon));
const samePoint = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
const isClosed = (pts) => pts.length > 3 && samePoint(pts[0], pts.at(-1));

// Joins the member ways of one role into closed rings.
function stitch(members) {
  const parts = members.map((m) => toPoints(m.geometry)).filter((p) => p.length >= 2);
  const rings = [];
  let broken = 0;
  while (parts.length) {
    let ring = parts.pop();
    while (!samePoint(ring[0], ring.at(-1))) {
      const end = ring.at(-1);
      const i = parts.findIndex((p) => samePoint(p[0], end) || samePoint(p.at(-1), end));
      if (i < 0) break;
      const [next] = parts.splice(i, 1);
      if (!samePoint(next[0], end)) next.reverse();
      ring = ring.concat(next.slice(1));
    }
    if (samePoint(ring[0], ring.at(-1))) rings.push(ring);
    else broken++;
  }
  return { rings, broken };
}

const number = (value) => {
  const n = parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const yes = (value) => value !== undefined && value !== 'no';

const WIDTHS = {
  motorway: 11, trunk: 10, primary: 10, secondary: 9, tertiary: 8, unclassified: 6, residential: 6,
  motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 5,
  living_street: 5, service: 4, pedestrian: 5, track: 3, cycleway: 2, footway: 2, steps: 2, path: 1.5,
};
const NOT_A_ROAD = new Set(['proposed', 'construction', 'platform', 'elevator', 'corridor', 'razed', 'abandoned', 'ladder']);
const LOW_BUILDINGS = new Set(['garage', 'garages', 'shed', 'roof', 'carport', 'hut']);

const roads = [];
const buildings = [];
const areas = [];
const lines = [];
const coastline = []; // unclipped, for the sea flood fill
const stats = { taggedHeight: 0, brokenRings: 0 };

function addBuilding(tags, outer, holes) {
  const ring = cleanRing(outer);
  if (!ring) return;
  const centre = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  if (!inBounds(centre)) return;
  const height = number(tags.height);
  const levels = number(tags['building:levels']);
  if (height || levels) stats.taggedHeight++;
  const building = { p: ring };
  const inner = holes.map(cleanRing).filter(Boolean);
  if (inner.length) building.holes = inner;
  building.h = r1(height ?? (levels ? levels * 3 + 0.5 : LOW_BUILDINGS.has(tags.building) ? 4 : 10));
  if (tags.name) building.n = tags.name;
  buildings.push(building);
}

const areaKind = (t) =>
  t.leisure === 'park' || t.leisure === 'garden' ? 'park'
  : t.natural === 'water' ? 'water'
  : t.man_made === 'pier' || t.man_made === 'breakwater' ? t.man_made
  : null;

function addArea(kind, ring) {
  const clipped = clipRing(ring);
  if (clipped) areas.push({ k: kind, p: clipped });
}

// Outer ways of building relations are emitted by the relation only.
const relationOuters = new Set(
  osm.elements
    .filter((e) => e.type === 'relation' && yes(e.tags?.building))
    .flatMap((e) => e.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => m.ref)),
);

for (const el of osm.elements) {
  const tags = el.tags ?? {};
  if (el.type === 'relation') {
    const members = el.members.filter((m) => m.type === 'way');
    const outer = stitch(members.filter((m) => m.role !== 'inner'));
    const inner = stitch(members.filter((m) => m.role === 'inner'));
    stats.brokenRings += outer.broken + inner.broken;
    if (yes(tags.building)) {
      for (const ring of outer.rings) addBuilding(tags, ring, inner.rings.filter((h) => pointInRing(h[0], ring)));
    }
    const kind = areaKind(tags);
    if (kind) for (const ring of outer.rings) addArea(kind, ring);
    continue;
  }
  if (el.type !== 'way') continue;
  const pts = toPoints(el.geometry);
  if (pts.length < 2) continue;

  if (tags.highway && !NOT_A_ROAD.has(tags.highway)) {
    const reversed = tags.oneway === '-1';
    const oneway = reversed || ['yes', 'true', '1'].includes(tags.oneway) || ['roundabout', 'circular'].includes(tags.junction);
    for (const piece of clipLine(reversed ? [...pts].reverse() : pts)) {
      const road = { p: piece, w: r1(number(tags.width) ?? WIDTHS[tags.highway] ?? 4), k: tags.highway };
      if (tags.name) road.n = tags.name;
      if (oneway) road.o = 1;
      if (yes(tags.bridge)) road.b = 1;
      if (yes(tags.tunnel)) road.t = 1;
      roads.push(road);
    }
  }
  if (yes(tags.building) && !relationOuters.has(el.id) && isClosed(pts)) addBuilding(tags, pts, []);
  if (tags.natural === 'coastline') {
    coastline.push(pts);
    for (const p of clipLine(pts)) lines.push({ k: 'coastline', p });
  }

  const kind = areaKind(tags);
  const linear = kind === 'pier' || kind === 'breakwater';
  if (kind && isClosed(pts) && !(linear && tags.area === 'no')) addArea(kind, pts);
  else if (linear) for (const p of clipLine(pts)) lines.push({ k: kind, p });
}

// ---------- landmarks ----------
const centreOf = (e) => project(e.center?.lat ?? e.lat, e.center?.lon ?? e.lon);
function find(label, test, near) {
  let hits = lookup.elements.filter((e) => test(e.tags ?? {}, e));
  if (near) hits = hits.sort((a, b) => Math.hypot(...centreOf(a).map((v, i) => v - near[i])) - Math.hypot(...centreOf(b).map((v, i) => v - near[i])));
  if (!hits.length) throw new Error(`landmark not found: ${label}`);
  const [x, z] = centreOf(hits[0]);
  return { n: label, x: r1(x), z: r1(z) };
}
const palace = find('Palacio Consistorial', (t) => /Palacio Consistorial/.test(t.name) && yes(t.building));
const castle = find('Castillo de la Concepción', (t) => t.historic === 'castle' && /Concepci/.test(t.name));
const landmarks = [
  find('Teatro Romano', (t) => t.historic === 'archaeological_site' && /^Teatro Romano/.test(t.name)),
  palace,
  find('Muralla del Mar', (t) => t.name === 'Calle Muralla del Mar' && t.highway, [palace.x, palace.z]),
  castle,
  find('Monumento a los Héroes de Cavite', (t) => t.historic === 'monument' && /Cavite/.test(t.name)),
];

// ---------- terrain ----------
const ascText = await readFile(path.join(RAW, 'dem.asc'), 'utf8');
const header = {};
const values = [];
for (const line of ascText.slice(ascText.indexOf('ncols')).split(/\r?\n/)) {
  const tokens = line.trim().split(/\s+/);
  if (/^[a-z_]+$/i.test(tokens[0])) header[tokens[0].toLowerCase()] = Number(tokens[1]);
  else if (tokens[0].startsWith('--')) break; // end of the multipart section
  else if (tokens[0]) for (const t of tokens) values.push(Number(t));
}
const { ncols, nrows } = header;
const dLon = header.dx ?? header.cellsize;
const dLat = header.dy ?? header.cellsize;
if (values.length !== ncols * nrows) throw new Error(`relief grid has ${values.length} values, expected ${ncols * nrows}`);

function elevation(lat, lon) {
  // Cell-centre bilinear sampling; the first data row is the northernmost.
  const cx = Math.max(0, Math.min(ncols - 1, (lon - header.xllcorner) / dLon - 0.5));
  const cy = Math.max(0, Math.min(nrows - 1, (header.yllcorner + nrows * dLat - lat) / dLat - 0.5));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(x0 + 1, ncols - 1);
  const y1 = Math.min(y0 + 1, nrows - 1);
  const at = (x, y) => {
    const v = values[y * ncols + x];
    return v === header.nodata_value || !(v > -100 && v < 4000) ? 0 : v;
  };
  const tx = cx - x0;
  const ty = cy - y0;
  return (at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty) + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty;
}

const x0 = bounds.minX;
const z0 = bounds.minZ;
const nx = Math.ceil((bounds.maxX - x0) / STEP) + 1;
const nz = Math.ceil((bounds.maxZ - z0) / STEP) + 1;
const h = new Array(nx * nz);
for (let iz = 0; iz < nz; iz++) {
  for (let ix = 0; ix < nx; ix++) {
    h[iz * nx + ix] = Math.max(MIN_LAND, Math.round(elevation(...unproject(x0 + ix * STEP, z0 + iz * STEP)) * 10));
  }
}

const cellIndex = (x, z) => {
  const ix = Math.max(0, Math.min(nx - 1, Math.round((x - x0) / STEP)));
  const iz = Math.max(0, Math.min(nz - 1, Math.round((z - z0) / STEP)));
  return iz * nx + ix;
};

// Coastline barrier: sampling densely and joining diagonal steps leaves no gap for a 4-connected fill.
// It uses the unclipped ways, because the grid reaches a few metres past the bounds.
const barrier = new Uint8Array(nx * nz);
const mark = (ix, iz) => {
  if (ix >= 0 && iz >= 0 && ix < nx && iz < nz) barrier[iz * nx + ix] = 1;
};
for (const way of coastline) {
  for (let i = 0; i + 1 < way.length; i++) {
    const [ax, az] = way[i];
    const [bx, bz] = way[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (STEP / 10)) || 1;
    let px = null;
    let pz = null;
    for (let s = 0; s <= n; s++) {
      const ix = Math.round((ax + ((bx - ax) * s) / n - x0) / STEP);
      const iz = Math.round((az + ((bz - az) * s) / n - z0) / STEP);
      mark(ix, iz);
      if (px !== null && ix !== px && iz !== pz) mark(ix, pz);
      px = ix;
      pz = iz;
    }
  }
}

const SEED = project(37.5935, -0.983); // open water of the harbour, south of the quays
const sea = new Uint8Array(nx * nz);
const seedCell = cellIndex(...SEED);
if (barrier[seedCell]) throw new Error('flood seed lies on the coastline');
sea[seedCell] = 1;
const queue = [seedCell];
while (queue.length) {
  const c = queue.pop();
  const ix = c % nx;
  for (const n of [ix > 0 ? c - 1 : -1, ix < nx - 1 ? c + 1 : -1, c - nx, c + nx]) {
    if (n >= 0 && n < nx * nz && !sea[n] && !barrier[n]) {
      sea[n] = 1;
      queue.push(n);
    }
  }
}

// Piers and breakwaters stand out of the water.
const solid = [
  ...areas.filter((a) => a.k === 'pier' || a.k === 'breakwater').map((a) => ({ ring: a.p, reach: STEP / 2 })),
  ...lines.filter((l) => l.k !== 'coastline').map((l) => ({ line: l.p, reach: STEP / 2 })),
];
for (const { ring, line, reach } of solid) {
  const pts = ring ?? line;
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const segments = ring ? pts.length : pts.length - 1;
  for (let iz = Math.floor((Math.min(...zs) - reach - z0) / STEP); iz <= Math.ceil((Math.max(...zs) + reach - z0) / STEP); iz++) {
    for (let ix = Math.floor((Math.min(...xs) - reach - x0) / STEP); ix <= Math.ceil((Math.max(...xs) + reach - x0) / STEP); ix++) {
      if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const p = [x0 + ix * STEP, z0 + iz * STEP];
      let covered = ring ? pointInRing(p, ring) : false;
      for (let i = 0; !covered && i < segments; i++) covered = distToSegment(p, pts[i], pts[(i + 1) % pts.length]) <= reach;
      if (covered) sea[iz * nx + ix] = 0;
    }
  }
}
for (let i = 0; i < h.length; i++) if (sea[i]) h[i] = SEA;

// ---------- start ----------
const DRIVABLE = /^(primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street)$/;
const insideBuilding = (p) => buildings.some((b) => pointInRing(p, b.p) && !(b.holes ?? []).some((r) => pointInRing(p, r)));
const wallDistance = (p) =>
  buildings.reduce((best, b) => b.p.reduce((d, a, i) => Math.min(d, distToSegment(p, a, b.p[(i + 1) % b.p.length])), best), Infinity);

// Road network connectivity, so that the car never starts on an isolated stub.
const parent = new Map();
const key = (p) => p.join();
const root = (k) => {
  if (!parent.has(k)) parent.set(k, k);
  while (parent.get(k) !== k) {
    parent.set(k, parent.get(parent.get(k)));
    k = parent.get(k);
  }
  return k;
};
const drivable = roads.filter((r) => (DRIVABLE.test(r.k) || r.k === 'service') && !r.t);
for (const r of drivable) for (const p of r.p) parent.set(root(key(p)), root(key(r.p[0])));
const sizes = new Map();
for (const k of [...parent.keys()]) sizes.set(root(k), (sizes.get(root(k)) ?? 0) + 1);
const mainNetwork = [...sizes].sort((a, b) => b[1] - a[1])[0][0];

// Prefer the carriageway of Plaza Héroes de Cavite (between the Palacio Consistorial and the harbour),
// as close to the monument as possible; any other street is only a fallback.
const monument = landmarks.at(-1);
const anchor = [monument.x, monument.z];
let start = null;
let startRoad = null;
let best = Infinity;
for (const road of drivable) {
  if (!DRIVABLE.test(road.k) || road.b || root(key(road.p[0])) !== mainNetwork) continue;
  for (let i = 0; i + 1 < road.p.length; i++) {
    const [ax, az] = road.p[i];
    const [bx, bz] = road.p[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 8) continue;
    for (let s = 4; s <= length - 4; s += 2) {
      const p = [ax + ((bx - ax) * s) / length, az + ((bz - az) * s) / length];
      const away = Math.hypot(p[0] - anchor[0], p[1] - anchor[1]);
      const d = away + (/Héroes de Cavite/.test(road.n ?? '') ? 0 : 1000);
      if (d >= best || sea[cellIndex(...p)] || insideBuilding(p) || wallDistance(p) < 2.5) continue;
      best = d;
      startRoad = road;
      start = { x: r1(p[0]), z: r1(p[1]), heading: Math.round(Math.atan2(bx - ax, bz - az) * 10000) / 10000 };
    }
  }
}
if (!start) throw new Error('no valid start point found (is the sea leaking inland?)');

// ---------- output and checks ----------
const result = {
  origin: { lat: Math.round(lat0 * 1e7) / 1e7, lon: Math.round(lon0 * 1e7) / 1e7 },
  bounds,
  terrain: { x0, z0, step: STEP, nx, nz, h },
  roads, buildings, areas, lines, landmarks, start,
};
const json = JSON.stringify(result);
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, json);

const count = (list) => list.reduce((m, e) => ((m[e.k] = (m[e.k] ?? 0) + 1), m), {});
console.log(`roads ${roads.length}, buildings ${buildings.length} (${stats.taggedHeight} with height/levels tags)`);
console.log(`areas ${areas.length}`, count(areas), `lines ${lines.length}`, count(lines));
console.log(`landmarks ${landmarks.length}, broken relation rings ${stats.brokenRings}`);
console.log(`terrain ${nx}x${nz}, sea ${((100 * sea.reduce((s, v) => s + v, 0)) / sea.length).toFixed(1)}%, max ${h.reduce((m, v) => Math.max(m, v), 0) / 10} m`);
console.log(`start`, start, `on ${startRoad.n ?? '(unnamed)'} [${startRoad.k}], ${Math.hypot(start.x - anchor[0], start.z - anchor[1]).toFixed(0)} m from the monument`);
console.log(`wrote ${(Buffer.byteLength(json) / 1024).toFixed(0)} KB`);

let castleTop = 0;
for (let dz = -60; dz <= 60; dz += STEP) {
  for (let dx = -60; dx <= 60; dx += STEP) castleTop = Math.max(castleTop, h[cellIndex(castle.x + dx, castle.z + dz)]);
}
const harbour = h[cellIndex(...project(37.5945, -0.981))]; // deliberately not the flood seed
const checks = [
  [`Ayuntamiento is land (${h[cellIndex(palace.x, palace.z)] / 10} m)`, h[cellIndex(palace.x, palace.z)] >= MIN_LAND],
  [`mid-harbour is sea (${harbour / 10} m)`, harbour === SEA],
  [`castle hill is high (${castleTop / 10} m)`, castleTop >= 300],
  ['no landmark in the sea', landmarks.every((l) => !sea[cellIndex(l.x, l.z)])],
  ['start is on land and outside buildings', !sea[cellIndex(start.x, start.z)] && !insideBuilding([start.x, start.z])],
  ['terrain array is complete and integer', h.length === nx * nz && h.every(Number.isInteger)],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
