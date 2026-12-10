import { buildingSpan } from './city.js';
import { arch, box, cap, disc, edgesOf, noise, opening, quad, shade, slab, wall } from './landmarks-kit.js';
import { FACADES } from './san-francisco-plan.js';

const PALETTE = {
  ashlar: ['#b9aa91', '#d2c4ac', '#666361', '#9d7966'],
  ivory: ['#cec5b4', '#eee3d1', '#96918a', '#a88a79'],
  sand: ['#beac88', '#d4c7a6', '#857f71', '#a8755c'],
  cream: ['#c5b48d', '#ddcba2', '#90816c', '#9c7866'],
  brick: ['#a78d72', '#d6d3c7', '#a39c90', '#927363'],
  rose: ['#a46656', '#e3d5bb', '#958071', '#a57663'],
};
const IRON = '#32322f';
const GLASS = '#3e4c4a';

function moulding(m, f, a, b, y, depth, color) {
  box(m, f, a, b, y - 0.075, y + 0.075, 0, depth, color);
  box(m, f, a + 0.035, b - 0.035, y - 0.14, y - 0.075, 0, depth * 0.68, shade(color, 0.85));
}

function windowFrame(m, f, s, y, width, height, trim, { curved = false, depth = 0, glass = GLASS } = {}) {
  const a = s - width / 2, b = s + width / 2, top = y + height;
  opening(m, f, a, b, y, top, depth + 0.021, shade(glass, 0.67), curved);
  const shoulder = curved ? top - width / 2 : top;
  for (const edge of [a, b]) box(m, f, edge - 0.075, edge + 0.045, y, shoulder, depth, depth + 0.12, trim);
  if (curved) arch(m, f, s, shoulder, width / 2 - 0.015, width / 2 + 0.085, depth + 0.018, depth + 0.13, trim, 8);
  else box(m, f, a - 0.13, b + 0.13, top - 0.067, top + 0.072, depth, depth + 0.13, trim);
  wall(m, f, s - 0.027, s + 0.027, y + 0.04, top - 0.05, trim, depth + 0.033);
  wall(m, f, a, b, y + height * 0.72, y + height * 0.72 + 0.058, trim, depth + 0.034);
}

function balcony(m, f, s, y, width, depth, stone, rail = IRON, balusters = false) {
  const a = s - width / 2, b = s + width / 2;
  box(m, f, a, b, y - 0.14, y, 0, depth, stone);
  for (const side of [a, b]) {
    box(m, f, side - 0.06, side + 0.06, y - 0.25, y - 0.125, 0, 0.51, shade(stone, 0.83));
    quad(m, f.at(side, y + 0.67, 0.04), f.at(side, y + 0.67, depth),
      f.at(side, y + 0.73, depth), f.at(side, y + 0.73, 0.04), rail);
  }
  wall(m, f, a, b, y + 0.65, y + 0.73, rail, depth - 0.013);
  wall(m, f, a, b, y + 0.045, y + 0.105, rail, depth - 0.013);
  const bars = Math.ceil(width / (balusters ? 0.20 : 0.18));
  for (let i = 0; i <= bars; i++) {
    const b = a + i * width / bars;
    if (balusters) box(m, f, b - 0.04, b + 0.04, y + 0.10, y + 0.65, depth - 0.11, depth - 0.018, rail);
    else {
      wall(m, f, b - 0.018, b + 0.018, y + 0.105, y + 0.65, rail, depth - 0.015);
      if (i % 3 === 0) disc(m, f, b, y + 0.38, 0.047, depth - 0.012, rail, 5);
    }
  }
}

function gallery(m, f, s, y, w, h, wood, glass = '#637674', depth = 0.69) {
  const half = w / 2, inset = 0.27;
  const ring = [[s - half, 0], [s - half + inset, depth], [s + half - inset, depth], [s + half, 0]];
  box(m, f, s - half, s + half, y - 0.13, y + 0.06, 0, depth + 0.04, wood);
  box(m, f, s - half + 0.04, s + half - 0.04, y + h - 0.045, y + h + 0.095, 0, depth + 0.065, wood);
  for (let i = 1; i < ring.length; i++) {
    const [a, t] = ring[i - 1], [b, u] = ring[i];
    quad(m, f.at(a, y + 0.06, t), f.at(b, y + 0.06, u), f.at(b, y + h, u), f.at(a, y + h, t), shade(glass, i === 2 ? 1 : 0.82));
    quad(m, f.at(a, y + h * 0.32, t + 0.018), f.at(b, y + h * 0.32, u + 0.018),
      f.at(b, y + h * 0.32 + 0.06, u + 0.018), f.at(a, y + h * 0.32 + 0.06, t + 0.018), wood);
  }
  for (const [a, t] of ring) box(m, f, a - 0.035, a + 0.035, y + 0.04, y + h, t - 0.035, t + 0.038, wood);
  for (const offset of [-0.25, 0, 0.25]) {
    const a = s + offset * (w - inset * 2);
    box(m, f, a - 0.035, a + 0.035, y + 0.04, y + h, depth - 0.012, depth + 0.04, wood);
  }
}

function carvedCrest(m, f, s, y, width, trim, depth) {
  const a = width / 2;
  arch(m, f, s, y - 0.038, a * 0.16, a * 0.27, depth, depth + 0.077, trim, 7);
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 3; i++) {
      const cx = s + side * a * (0.25 + 0.23 * i);
      disc(m, f, cx, y - 0.022 * i, a * 0.075, depth + 0.08, shade(trim, 1.09), 7);
    }
  }
}

function ashlar(m, f, len, base, levels, primary, brick = false) {
  const h = brick ? 0.18 : 0.49;
  const w = brick ? 0.54 : 1.19;
  for (let row = 0; row * h < levels; row++) {
    const stagger = row % 2 === 0 ? 0 : -w / 2;
    for (let i = 0; i * w + stagger < len; i++) {
      const a = Math.max(0, i * w + stagger + 0.012);
      const b = Math.min(len, (i + 1) * w + stagger - 0.012);
      const low = base + row * h + 0.012;
      const top = base + Math.min(levels, (row + 1) * h - 0.012);
      if (b - a < 0.05 || top < low) continue;
      wall(m, f, a, b, low, top, shade(primary, 0.94 + noise(row, i) * 0.14), 0.016);
    }
  }
}

function casaMaestre(m, f, len, ground, top, stone, trim, footing) {
  const mid = len / 2, row = (top - ground - 3.66) / 3;
  const at = (floor) => ground + 3.55 + floor * row;
  const columns = [-0.385, -0.267, -0.151, 0, 0.151, 0.267, 0.385].map((x) => mid + x * len);
  ashlar(m, f, len, ground + 0.36, Math.min(3.2, top - ground), stone);
  box(m, f, 0, len, ground - 0.12, ground + 0.39, 0.013, 0.19, footing);
  for (let i = 0; i < columns.length; i++) {
    const s = columns[i];
    const w = i === 3 ? 2.25 : 1.54;
    windowFrame(m, f, s, ground + 0.21, w, i === 3 ? 3.12 : 2.72, trim, { curved: true, depth: 0.06, glass: '#342f28' });
    carvedCrest(m, f, s, ground + (i === 3 ? 3.34 : 3.04), w, trim, 0.12);
  }
  for (const side of [-1, 1]) {
    balcony(m, f, mid + side * len * 0.266, at(0) - 0.03, len * 0.315, 0.72, trim, trim, true);
    for (const s of columns.filter((p) => Math.sign(p - mid) === side)) {
      for (let level = 0; level < 2; level++) {
        const bottom = at(level) + 0.22, h = row * 0.68;
        windowFrame(m, f, s, bottom, 1.37, h, trim, { curved: true, depth: 0.07 });
        carvedCrest(m, f, s, bottom + h + 0.08, 1.55, trim, 0.12);
        if (level === 1) balcony(m, f, s, bottom - 0.09, 1.81, 0.52, trim);
      }
    }
    const sideMid = mid + side * len * 0.265;
    const loggia = at(2) + 0.26;
    for (let i = -3; i <= 3; i++) windowFrame(m, f, sideMid + i * len * 0.043, loggia, 0.71, row * 0.51, trim, { curved: true });
    balcony(m, f, sideMid, loggia - 0.06, len * 0.32, 0.31, trim);
  }
  gallery(m, f, mid, at(0) + 0.03, 3.35, row * 1.10, trim, '#59635d', 1.05);
  balcony(m, f, mid, at(1) + 0.16, 3.1, 0.73, trim, trim, true);
  windowFrame(m, f, mid, at(1) + 0.20, 2.54, row * 0.70, trim, { curved: true, depth: 0.12 });
  carvedCrest(m, f, mid, at(1) + row * 0.82, 2.90, trim, 0.18);
  for (const offset of [-0.94, 0, 0.94]) {
    windowFrame(m, f, mid + offset, at(2) + 0.24, 0.76, row * (offset ? 0.52 : 0.60), trim, { curved: true, depth: 0.07 });
  }
  balcony(m, f, mid, at(2) + 0.16, 3.21, 0.48, trim);
  moulding(m, f, 0, len, top - 0.21, 0.35, trim);
  const gable = [[mid - 2.46, top - 0.21], [mid + 2.46, top - 0.21], [mid + 2.37, top + 0.79],
    [mid + 1.73, top + 0.91], [mid + 1.06, top + 1.34], [mid + 0.39, top + 1.85],
    [mid, top + 1.98], [mid - 0.39, top + 1.85], [mid - 1.06, top + 1.34],
    [mid - 1.73, top + 0.91], [mid - 2.37, top + 0.79]];
  slab(m, f, gable, 0.03, 0.40, trim);
  disc(m, f, mid, top + 0.73, 0.35, 0.427, '#534c41', 14);
  arch(m, f, mid, top + 0.73, 0.35, 0.45, 0.41, 0.46, stone, 14, true);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const s = mid + side * (3.15 + i * len * 0.077);
      slab(m, f, [[s - 0.51, top - 0.23], [s + 0.51, top - 0.23], [s + 0.49, top + 0.33],
        [s + 0.21, top + 0.53], [s, top + 0.69], [s - 0.23, top + 0.53], [s - 0.49, top + 0.33]], 0.01, 0.29, trim);
      disc(m, f, s, top + 0.17, 0.12, 0.30, shade(stone, 0.75), 8);
    }
  }
}

function frontage(m, { f, len }, count, ground, top, colors, style) {
  const [stone, trim, foot] = colors;
  const bottom = ground + Math.min(3.4, (top - ground) / style.floors);
  const height = (top - bottom - 0.55) / (style.floors - 1);
  const pitch = len / count;
  if (style.special === 'latorre') ashlar(m, f, len, bottom, top - bottom, stone, true);
  box(m, f, 0, len, ground - 0.15, ground + 0.41, 0.013, 0.09, foot);
  moulding(m, f, 0, len, bottom, 0.27, trim);
  moulding(m, f, 0, len, top - 0.34, 0.40, trim);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * pitch;
    const width = Math.min(style.special === 'modern' ? 2.75 : 1.66, pitch * 0.69);
    windowFrame(m, f, s, ground + 0.23, Math.min(pitch * 0.77, 2.48), bottom - ground - 0.65,
      style.special === 'latorre' ? trim : foot, { curved: style.material === 'ashlar', glass: '#554741' });
    for (let floor = 1; floor < style.floors; floor++) {
      const y = bottom + height * (floor - 1) + 0.38;
      const galleryHere = (style.gallery === 'middle' && i === Math.floor((count - 1) / 2)) ||
        (style.gallery === 'ends' && (i === 0 || i === count - 1)) ||
        (style.special === 'gorguera' && floor === 1 && (i === 0 || i === count - 1)) ||
        (style.special === 'latorre' && count >= 3 && i === 1);
      if (galleryHere) gallery(m, f, s, y, pitch * 0.69, height * 0.68, trim);
      else {
        windowFrame(m, f, s, y, width, height * 0.68, trim, { curved: style.material === 'ashlar' });
        if (style.special !== 'modern') {
          balcony(m, f, s, y - 0.1, Math.min(pitch * 0.85, width + 0.43), 0.47, trim, style.special === 'latorre' ? trim : IRON);
        } else {
          box(m, f, s - width / 2 - 0.16, s + width / 2 + 0.16, y - 0.12, y + 0.01, 0, 0.23, trim);
        }
      }
      if (style.special === 'latorre' || style.special === 'gorguera') {
        carvedCrest(m, f, s, y + height * 0.74, width, trim, 0.12);
      }
    }
    if (style.special === 'latorre') {
      const divider = (i + 1) * pitch - 0.19;
      box(m, f, divider - 0.09, divider + 0.09, bottom + 0.12, top - 0.35, 0.024, 0.16, trim);
    }
  }
}

function kiosk(m, world, building) {
  const { low } = buildingSpan(world, building);
  for (const { f, len } of edgesOf(building.p)) {
    box(m, f, 0, len, low - 0.2, low + 0.5, -0.13, 0.04, '#504e49');
    wall(m, f, 0, len, low + 0.42, low + 2.92, '#526563');
    const panes = Math.ceil(len / 1.38);
    for (let i = 0; i <= panes; i++) {
      const at = i * len / panes;
      box(m, f, at - 0.035, at + 0.035, low + 0.3, low + 3.19, -0.04, 0.09, '#352f2b');
    }
    box(m, f, -0.13, len + 0.13, low + 2.91, low + 3.21, -0.17, 0.28, '#493e37');
  }
  cap(m, building.p, low + 3.21, '#67625b');
}

export function sanFranciscoBuildings(world) {
  return new Set(world.data.buildings.flatMap(({ id, gone }, i) => FACADES[id] && !gone ? [i] : []));
}

export function buildSanFranciscoFacades(m, world, buildings) {
  for (const index of buildings) {
    const building = world.data.buildings[index], style = FACADES[building.id];
    if (style.special === 'kiosk') {
      kiosk(m, world, building);
      continue;
    }
    const [stone, trim, foot, roof] = PALETTE[style.material];
    const span = buildingSpan(world, building);
    const edges = edgesOf(building.p);
    const fronts = new Map(style.fronts.filter(([i]) => edges[i]?.len > 1));
    const minimumHeight = style.special === 'maestre' ? 12.85 : style.floors * 2.25;
    const top = Math.max(span.top, ...Array.from(fronts.keys(), (i) => world.heightAt(...edges[i].mid) + minimumHeight));
    for (const edge of edges) {
      if (edge.len < 0.03) continue;
      const { f, len } = edge;
      wall(m, f, 0, len, span.low - 0.24, top, shade(stone, fronts.has(edge.i) ? 0.90 : 0.86));
      const count = fronts.get(edge.i);
      if (!count) continue;
      const ground = world.heightAt(...edge.mid);
      if (style.special === 'maestre') casaMaestre(m, f, len, ground, top, stone, trim, foot);
      else frontage(m, edge, count, ground, top, [stone, trim, foot], style);
    }
    cap(m, building.p, top, roof);
  }
}
