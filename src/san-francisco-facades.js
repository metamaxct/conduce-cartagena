import { buildingSpan } from './city.js';
import { arch, box, cap, disc, edgesOf, shade, slab, wall } from './landmarks-kit.js';
import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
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
