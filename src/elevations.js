import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { ELEVATIONS } from './facade-elevations.js';
import { carvedCrest, gallery, moulding } from './facade-kit.js';
import { box, disc, edgesOf, fan, frame, mesher, noise, quad, shade, slab, wall } from './landmarks-kit.js';
import { byTile } from './tiles.js';

const STONE_FACE = 0.076;
const INSET = 0.094;
const IRON = '#3e3b37';
const GLASS = '#7b8d95';
const TYPES = {
  window: {},
  arch: { curve: 0.26 },
  shutter: { shutter: true, rail: true },
  casement: { fill: '#2d3f37', casement: true },
  curtain: { panels: true, fill: '#607c8a' },
  glazedBay: { projected: 0.36, fill: '#72858d' },
  slabBalcony: { parapet: true },
  wideBalcony: { parapet: true, panels: true },
  loggia: { rail: true, panels: true, loggia: true },
  timber: { fill: '#3e4a3f', panels: true },
  shop: { fill: '#3e4748', panels: true },
  door: { fill: '#574a3f', panels: true },
  grille: { fill: '#495052', bars: true },
  archGrille: { curve: 0.29, fill: '#495052', bars: true },
  balcony: { rail: true },
  ironArc: { curve: 0.17, rail: true },
  stoneBalcony: { stone: true },
  stoneArc: { curve: 0.17, stone: true },
  ornate: { crown: true, rail: true },
  gallery: { projected: 0.49 },
  bay: { projected: 0.65 },
  oriel: { projected: 0.75, crown: true, lattice: true },
  archBay: { curve: 0.28, panels: true, rail: true },
  portal: { curve: 0.40, fill: '#33302c', thick: true, panels: true },
  screen: { fill: '#4d483e', screen: true },
  louver: { fill: '#3c4745', louver: true },
  niche: { curve: 0.32, fill: '#857967', thick: true, niche: true },
};

function fronts(building, front, width) {
  const perimeter = edgesOf(building.p);
  const first = perimeter[front.edges[0].i];
  const mirror = first.along[0] * front.out[1] - first.along[1] * front.out[0] < 0;
  const edges = mirror ? [...front.edges].reverse() : front.edges;
  const crop = (front.length - width) / 2;
  let along = -crop;
  return edges.flatMap((e) => {
    const start = along;
    along += e.length;
    const a = mirror ? e.b : e.a;
    const b = mirror ? e.a : e.b;
    const u = [(b[0] - a[0]) / e.length, (b[1] - a[1]) / e.length];
    const s = Math.max(0, start);
    const end = Math.min(width, along);
    if (end - s < 0.004) return [];
    return [{ s, end, f: frame([a[0] - u[0] * start, a[1] - u[1] * start], u, perimeter[e.i].out) }];
  });
}

function forSpan(parts, left, right, draw) {
  for (const { s, end, f } of parts) {
    const a = Math.max(left, s), b = Math.min(right, end);
    if (b - a > 0.004) draw(f, a, b);
  }
}

function faceAt(parts, x) {
  return (parts.find(({ end }) => x <= end) ?? parts.at(-1)).f;
}

function surface(m, parts, W, H, top, style) {
  const yAt = (v) => top - v * H / 100;
  const sAt = (u) => u * W / 100;
  forSpan(parts, 0, W, (f, a, b) => wall(m, f, a, b, yAt(100) - 0.18, top, style.wall, 0.053));
  if (style.ground) {
    const [v, color] = style.ground;
    forSpan(parts, 0, W, (f, a, b) => wall(m, f, a, b, yAt(100) - 0.20, yAt(v), color, 0.059));
  }
  for (const [left, right, v0, v1, color] of style.panels ?? []) {
    forSpan(parts, sAt(left), sAt(right), (f, a, b) => wall(m, f, a, b, yAt(v1), yAt(v0), color, 0.064));
  }
  if (style.masonry) {
    const brick = style.masonry === 'brick', rubble = style.masonry === 'rubble';
    const size = brick ? 0.43 : rubble ? 0.64 : 1.24;
    const rise = brick ? 0.23 : rubble ? 0.32 : 0.51;
    const n = Math.ceil(H / rise);
    for (let r = 0; r < n; r++) {
      const y = top - H + r * rise;
      const base = style.ground && y < yAt(style.ground[0]) ? style.ground[1] : style.wall;
      const stagger = (r % 2) * size / 2;
      const grout = shade(base, brick ? 1.38 : 0.81);
      forSpan(parts, 0, W, (f, a, b) => wall(m, f, a, b, y, y + 0.018, grout, STONE_FACE - 0.001));
      for (let i = 0; i * size - stagger < W; i++) {
        const x = i * size - stagger;
        const color = shade(base, 0.95 + noise(r, i) * (rubble ? 0.28 : 0.11));
        if (x > 0) forSpan(parts, x, x + 0.018, (f, a, b) => {
          wall(m, f, a, b, y + 0.018, Math.min(top, y + rise), grout, STONE_FACE);
        });
        if (rubble) forSpan(parts, x + 0.018, x + size, (f, a, b) => {
          wall(m, f, a, b, y + 0.018, Math.min(top, y + rise), color, STONE_FACE);
        });
      }
    }
  }
  const pilaster = (center, rusticated) => {
    const s = sAt(center), half = Math.min(W * 0.019, rusticated ? 0.29 : 0.23);
    const upper = yAt(4), lower = yAt(96);
    const tint = shade(style.trim, rusticated ? 0.90 : 0.95);
    const f = faceAt(parts, s);
    box(m, f, s - half, s + half, lower, upper, 0.08, 0.164, tint);
    for (const y of [lower, upper - 0.10]) {
      box(m, f, s - half - 0.08, s + half + 0.08, y - 0.12, y + 0.12, 0.08, 0.23, style.trim);
    }
    if (rusticated) {
      for (let y = lower + 0.22, i = 0; y + 0.37 < upper; y += 0.49, i++) {
        const w = half * (i % 2 ? 1.16 : 1.52);
        box(m, f, s - w, s + w, y, y + 0.38, 0.08, 0.208, tint);
      }
    }
  };
  for (const s of style.piers ?? []) pilaster(s, false);
  for (const s of style.quoins ?? []) pilaster(s, true);
  for (const [i, v] of (style.bands ?? []).entries()) {
    const y = yAt(v);
    forSpan(parts, 0, W, (f, a, b) => moulding(m, f, a, b, y, i === 0 ? 0.36 : 0.21, style.trim));
  }
}

function balconyRail(m, f, s, y, width, trim, depth, stone, wide = false) {
  const left = s - width / 2, right = s + width / 2;
  const edge = depth - 0.037, height = stone ? 0.85 : 0.76;
  const material = stone ? trim : IRON;
  box(m, f, left, right, y - 0.16, y, 0.075, depth, trim);
  for (const pos of [left, right]) {
    box(m, f, pos - 0.031, pos + 0.031, y, y + height, edge - 0.025, edge + 0.025, material);
    box(m, f, pos - 0.027, pos + 0.027, y + height - 0.079, y + height, 0.11, depth, material);
  }
  box(m, f, left, right, y + height - 0.076, y + height, edge - 0.047, edge + 0.045, material);
  wall(m, f, left, right, y + 0.095, y + 0.155, material, edge);
  const count = Math.ceil(width / (stone ? 0.25 : wide ? 0.29 : 0.24));
  for (let j = 1; j < count; j++) {
    const x = left + width * j / count;
    if (stone) {
      const profile = [[0.052, 0.13], [0.073, 0.24], [0.040, 0.49], [0.062, height - 0.06]];
      for (let k = 1; k < profile.length; k++) {
        const [u0, y0] = profile[k - 1], [u1, y1] = profile[k];
        quad(m, f.at(x - u0, y + y0, edge), f.at(x + u0, y + y0, edge),
          f.at(x + u1, y + y1, edge), f.at(x - u1, y + y1, edge), material);
      }
    } else wall(m, f, x - 0.015, x + 0.015, y + 0.15, y + height, material, edge);
  }
}

function sashOutline(s, low, high, width, fraction) {
  const left = s - width / 2, right = s + width / 2;
  if (!fraction) return [[left, low], [right, low], [right, high], [left, high]];
  const rise = Math.min(width * 0.48, (high - low) * fraction);
  const spring = high - rise;
  return [[left, low], [right, low], ...Array.from({ length: 7 }, (_, i) => {
    const angle = i * Math.PI / 6;
    return [s + Math.cos(angle) * width / 2, spring + Math.sin(angle) * rise];
  })];
}

function drawOpening(m, f, s, low, high, width, type, style, reflection) {
  const h = high - low, trim = style.trim;
  const section = TYPES[type];
  const a = s - width / 2, b = s + width / 2;
  const fill = section.fill ?? shade(GLASS, reflection ? 1.03 : 0.72);
  if (section.projected) {
    gallery(m, f, s, low, width, h, trim, fill, section.projected);
    if (section.lattice) {
      const depth = section.projected + 0.033;
      const inset = width > 1 ? 0.29 : width * 0.18;
      for (const v of [0.19, 0.72, 0.86]) {
        wall(m, f, a + inset, b - inset, low + h * v, low + h * v + 0.049, trim, depth);
      }
    }
  } else {
    const outer = section.thick ? 0.34 : 0.24;
    const lip = Math.min(width * 0.09, section.thick ? 0.24 : 0.115);
    const opening = sashOutline(s, low, high, width, section.curve);
    fan(m, opening.map(([x, y]) => f.at(x, y, INSET)), fill);
    const edge = sashOutline(s, low - lip, high + lip, width + 2 * lip, section.curve);
    for (const [i, p] of opening.entries()) {
      const next = (i + 1) % opening.length, q = opening[next];
      quad(m, f.at(...p, INSET), f.at(...q, INSET), f.at(...q, outer), f.at(...p, outer), shade(trim, 0.68));
      quad(m, f.at(...p, outer), f.at(...q, outer), f.at(...edge[next], outer), f.at(...edge[i], outer), trim);
    }
    if (section.shutter || section.louver || section.screen) {
      const screen = section.screen;
      const tone = section.shutter ? '#bebbb0' : shade(fill, screen ? 1.19 : 1.35);
      const count = Math.min(20, Math.ceil(h / (screen ? 0.24 : 0.16)));
      for (let j = 1; j <= count; j++) {
        const y = low + (h * j) / (count + 1);
        wall(m, f, a + 0.027, b - 0.027, y, y + 0.025, tone, INSET + 0.025);
      }
      if (screen) for (let j = 1; j < 8; j++) {
        const x = a + width * j / 8;
        wall(m, f, x - 0.013, x + 0.013, low, high, tone, INSET + 0.046);
      }
    } else if (section.casement) {
      const shutterColor = '#485548';
      for (const x of [a, b - width * 0.28]) {
        box(m, f, x, x + width * 0.28, low + 0.035, high - 0.035, INSET + 0.016, 0.194, shutterColor);
      }
      wall(m, f, s - 0.028, s + 0.028, low, high, trim, INSET + 0.023);
      wall(m, f, a, b, low + h * 0.6, low + h * 0.6 + 0.036, trim, INSET + 0.024);
    } else if (section.bars) {
      const bars = Math.max(3, Math.ceil(width / 0.22));
      for (let j = 1; j < bars; j++) {
        const x = a + j * width / bars;
        wall(m, f, x - 0.024, x + 0.024, low, low + h * 0.68, shade(trim, 0.67), INSET + 0.03);
      }
      wall(m, f, a, b, low + h * 0.29, low + h * 0.29 + 0.052, IRON, INSET + 0.042);
    } else if (!section.niche) {
      const rails = width > 1.3 && (section.panels || section.crown || section.stone) ? 3 : 2;
      const tone = type === 'portal' || type === 'door' ? '#6d5641' : trim;
      for (let j = 1; j < rails; j++) {
        const x = a + j * width / rails;
        wall(m, f, x - 0.023, x + 0.023, low, low + h * (section.curve ? 0.64 : 0.98), tone, INSET + 0.03);
      }
      const bar = low + h * (section.curve ? 0.61 : 0.72);
      wall(m, f, a, b, bar, bar + Math.min(h * 0.1, 0.055), tone, INSET + 0.038);
      if (section.stone || section.crown) {
        const sill = low + h * 0.25;
        wall(m, f, a, b, sill, sill + Math.min(h * 0.1, 0.044), tone, INSET + 0.037);
      }
    } else {
      const foot = low + 0.09;
      box(m, f, s - width * 0.21, s + width * 0.21, foot - 0.11, foot, 0.08, 0.31, trim);
      slab(m, f, [[s - width * 0.18, foot], [s + width * 0.18, foot], [s + width * 0.13, foot + h * 0.50],
        [s, foot + h * 0.60], [s - width * 0.12, foot + h * 0.48]], 0.15, 0.26, shade(trim, 0.58));
      disc(m, f, s, foot + h * 0.65, Math.min(width * 0.12, 0.14), 0.244, shade(trim, 0.66), 8);
    }
    if (section.parapet) {
      const depth = type === 'wideBalcony' ? 0.88 : 0.60;
      const color = style.balconyColor ?? trim;
      box(m, f, a - 0.14, b + 0.14, low - 0.14, low, 0.072, depth, trim);
      box(m, f, a - 0.14, b + 0.14, low, low + 0.82, depth - 0.10, depth, color);
      for (const x of [a - 0.14, b + 0.07]) {
        box(m, f, x, x + 0.07, low, low + 0.82, 0.16, depth, color);
      }
    } else if (section.rail || section.stone) {
      const depth = section.loggia ? 0.83 : section.stone ? 0.65 : type === 'shutter' ? 0.28 : 0.52;
      balconyRail(m, f, s, low, width + 0.25, trim, depth, section.stone, section.loggia);
    } else if (type !== 'door' && type !== 'shop' && type !== 'portal') {
      box(m, f, a - lip, b + lip, low - 0.08, low, 0.075, outer + 0.035, trim);
    }
  }
  if (section.crown) {
    const y = high + Math.min(0.23, h * 0.12);
    if (section.projected) carvedCrest(m, f, s, y, width * 0.91, trim, 0.19);
    else {
      slab(m, f, [[a, y - 0.10], [b, y - 0.10], [b - width * 0.10, y],
        [s + width * 0.26, y + 0.09], [s, y + 0.18], [s - width * 0.26, y + 0.09],
        [a + width * 0.10, y]], 0.12, 0.28, trim);
    }
    moulding(m, f, a - 0.08, b + 0.08, y - 0.18, 0.30, trim);
  }
}

export function drawSign(group, f, s, y, w, text, ink, { height = Math.min(0.52, w / 6), depth = 0.23 } = {}) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(text, 128, 22, 242);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.PlaneGeometry(w, height);
  const center = f.at(s, y, depth);
  const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, alphaTest: 0.38, transparent: true }));
  mesh.position.set(...center);
  mesh.rotation.y = Math.atan2(f.out[0], f.out[1]);
  group.add(mesh);
}

function drawFront(m, group, parts, top, W, H, style) {
  const yAt = (v) => top - v * H / 100;
  const sAt = (u) => u * W / 100;
  surface(m, parts, W, H, top, style);
  for (const [row, [topY, bottomY, span, kind, centers]] of style.rows.entries()) {
    const y0 = yAt(bottomY), y1 = yAt(topY);
    for (const [i, point] of centers.entries()) {
      const [x, w, type] = Array.isArray(point) ? point : [point, span, kind];
      const s = sAt(x);
      const width = Math.min(sAt(w), 2 * Math.min(s, W - s) - 0.16);
      if (width > 0.12) drawOpening(m, faceAt(parts, s), s, y0, y1, width, type, style, (row + i) % 4 !== 0);
    }
  }
  for (const [y, a, b] of style.continuous ?? []) {
    forSpan(parts, sAt(a), sAt(b), (f, d, e) => balconyRail(m, f, (d + e) / 2, yAt(y), e - d, style.trim, 0.81, true, true));
  }
  for (const [x, y] of style.medallions ?? []) {
    const s = sAt(x), f = faceAt(parts, s);
    disc(m, f, s, yAt(y), 0.27, 0.15, style.trim, 10);
    disc(m, f, s, yAt(y), 0.13, 0.16, shade(style.trim, 1.31), 8);
  }
  for (const [x, y, width] of style.crests ?? []) {
    const s = sAt(x), w = sAt(width), f = faceAt(parts, s), line = yAt(y);
    slab(m, f, [[s - w * 0.38, line], [s, line - w * 0.37], [s + w * 0.38, line],
      [s + w * 0.38, line + w * 0.29], [s - w * 0.38, line + w * 0.29]], 0.08, 0.23, style.trim);
    carvedCrest(m, f, s, line + w * 0.21, w, style.trim, 0.24);
  }
  if (style.sign) {
    const [text, x, y, w, ink = '#37332c'] = style.sign, s = sAt(x);
    drawSign(group, faceAt(parts, s), s, yAt(y), sAt(w), text, ink);
  }
}

export function buildElevations(world, plan, { name = 'Fachadas modeladas a partir de fotografías', tileSize } = {}) {
  const group = new THREE.Group();
  group.name = name;
  const tiles = byTile(mesher, tileSize);
  const seen = new Map();
  for (const { facade, building, front, elevation, height, street } of plan) {
    const style = elevation ?? ELEVATIONS[facade.building];
    if (!style || building.gone) continue;
    const span = buildingSpan(world, building);
    const H = height ?? (facade.photoHeight > 0 ? Math.min(facade.photoHeight, span.top - span.low) : span.top - span.low);
    const W = elevation ? front.length : Math.min(front.length, H * facade.widthOverHeight * 1.35);
    const parts = fronts(building, front, W);
    if (!parts.length) continue;
    const top = span.low + H;
    const f = faceAt(parts, W / 2);
    const [x, , z] = f.at(W / 2, 0);
    drawFront(tiles.at(x, z), group, parts, top, W, H, style);
    seen.set(facade.key ?? facade.building, { W, H, N: front.out, C: [x, z], y0: span.low, y1: top, street });
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const tile of tiles.values()) {
    const mesh = new THREE.Mesh(tile.geometry().deleteAttribute('uv'), material);
    group.add(mesh);
  }
  group.userData.frontages = seen;
  return group;
}
