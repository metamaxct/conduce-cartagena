import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { arch, beam, box, disc, frame, noise, quad, slab, wall } from './landmarks-kit.js';

const IVORY = '#dfd4bc';
const WHITE = '#dfddd3';
const IRON = '#353834';
const BRICK = '#a56250';

function panelFrame(origin, end, out) {
  const len = Math.hypot(end[0] - origin[0], end[1] - origin[1]);
  return { f: frame(origin, [(end[0] - origin[0]) / len, (end[1] - origin[1]) / len], out), len };
}

function grating(m, f, s, y, width, height, depth, color) {
  const bars = Math.ceil(width / 0.145);
  for (let i = 1; i < bars; i++) {
    const c = s - width / 2 + i * width / bars;
    wall(m, f, c - 0.014, c + 0.014, y, y + height, color, depth);
  }
  for (const t of [0.11, 0.55, 0.87]) wall(m, f, s - width / 2, s + width / 2,
    y + height * t, y + height * t + 0.029, color, depth);
}

function sunshade(m, f, s, y) {
  const inner = (t) => f.at(s + t * 1.94, y + 0.12 * (1 - t * t), 0.26);
  const rim = (t) => f.at(s + t * 2.62, y + 0.38 + 0.28 * (1 - t * t), 0.46 + 2.07 * Math.sqrt(1 - t * t));
  for (let i = 0; i < 14; i++) {
    const a = i / 7 - 1, b = (i + 1) / 7 - 1;
    quad(m, inner(a), inner(b), rim(b), rim(a), i % 2 ? '#a99981' : '#b5a58e');
    beam(m, inner(a), rim(a), 0.025, IRON);
    beam(m, rim(a), rim(b), 0.040, IRON);
  }
  for (const side of [-1, 1]) beam(m, f.at(s + side * 2.0, y - 0.70, 0.15), f.at(s + side * 2.05, y + 0.43, 1.52), 0.033, IRON);
}

function hotelFace(m, { f, len }, y, top, count, door = false) {
  const panel = len / count;
  const base = y + 3.64;
  const row = (top - base - 0.7) / 6;
  ashlar(m, f, len, base, top - base - 0.5, BRICK, true, 1.32);
  box(m, f, 0, len, y - 0.18, base, 0.018, 0.09, '#c2b298');
  moulding(m, f, 0, len, base, 0.29, IVORY);
  moulding(m, f, 0, len, top - 0.40, 0.45, IVORY);
  for (let i = 0; i < count; i++) {
    const s = panel * (i + 0.5);
    const middle = door && i === Math.floor(count / 2);
    const width = Math.min(panel * 0.67, middle ? 2.45 : 1.84);
    windowFrame(m, f, s, y + 0.16, width, middle ? 3.04 : 2.55, IVORY, { depth: 0.14, curved: true, glass: '#53413a' });
    const pier = panel * i + 0.09;
    box(m, f, pier - 0.08, pier + 0.13, base + 0.13, top - 0.48, 0.02, 0.21, IVORY);
    for (let j = 0; j < 6; j++) {
      const b = base + j * row + 0.23;
      const h = row * (j === 5 ? 0.56 : 0.64);
      windowFrame(m, f, s, b, width, h, IVORY, { curved: j === 0 || j === 5, depth: 0.058, glass: '#697776' });
      carvedCrest(m, f, s, b + h + 0.12, width, IVORY, 0.15);
      if (j === 1 || j === 3 || (middle && j < 5)) {
        const stoneRail = j === 1 && (middle || door);
        balcony(m, f, s, b - 0.12, stoneRail ? panel * 0.97 : Math.min(panel * 0.94, width + 0.65),
          middle ? 0.98 : 0.69, IVORY, stoneRail ? IVORY : IRON, stoneRail);
      } else {
        moulding(m, f, s - width * 0.55, s + width * 0.55, b - 0.12, 0.22, IVORY);
      }
    }
    if (middle) {
      arch(m, f, s, y + 2.05, width * 0.57, width * 0.70, 0.18, 0.31, IVORY, 15);
      carvedCrest(m, f, s, y + 3.55, width * 1.51, '#d1bc98', 0.23);
      sunshade(m, f, s, y + 3.78);
    }
  }
}

export function granHotel(m, edges, world, top) {
  for (const [i, bays] of [[6, 9], [1, 3], [2, 1]]) {
    const e = edges[i];
    if (e) hotelFace(m, e, world.heightAt(...e.mid), top, bays, i === 6);
  }
  for (const i of [3, 4, 5]) {
    const e = edges[i];
    if (!e) continue;
    const { f, len } = e;
    const y = world.heightAt(...e.mid);
    box(m, f, 0, len, y - 0.05, top, 0.009, 0.16, '#cebea0');
    for (let j = 1; j <= 5; j++) {
      const h = y + j * (top - y) / 6.25;
      moulding(m, f, 0, len, h, 0.26, IVORY);
      if (i === 4) windowFrame(m, f, len / 2, h + 0.20, len * 0.59, 1.72, IVORY, { depth: 0.17 });
    }
  }
}

function civicFace(m, { f, len }, y, top, columns, portal) {
  const rise = (top - y - 4.1) / 2;
  box(m, f, 0, len, y - 0.14, y + 3.52, 0.012, 0.09, '#958b7e');
  for (let j = 1; j <= 6; j++) moulding(m, f, 0, len, y + j * 0.57, 0.105, '#ada090');
  wall(m, f, 0.03, len - 0.03, y + 3.56, top - 0.70, '#d7d2c3', 0.021);
  moulding(m, f, 0, len, y + 3.62, 0.27, '#bbae9c');
  moulding(m, f, 0, len, top - 0.65, 0.43, '#d2c1a8');
  const cornerSize = Math.min(len * 0.14, 1.26);
  for (const [a, b] of [[0, cornerSize], [len - cornerSize, len]]) {
    box(m, f, a, b, y + 3.56, top + 0.02, 0.024, 0.17, '#b3aa99');
    for (let h = y + 4.0; h < top - 0.3; h += 0.48) wall(m, f, a, b, h, h + 0.023, '#80776c', 0.176);
  }
  const span = (len - cornerSize * 2) / columns;
  for (let i = 0; i < columns; i++) {
    const s = cornerSize + (i + 0.5) * span;
    const width = Math.min(portal ? 2.5 : 1.68, span * 0.68);
    windowFrame(m, f, s, y + (portal ? 0.16 : 0.68), width, portal ? 2.61 : 2.12, '#a3998a', { depth: 0.11 });
    grating(m, f, s, y + (portal ? 2.05 : 0.73), width, portal ? 0.65 : 1.99, 0.211, '#565857');
    for (let j = 0; j < 2; j++) {
      const at = y + 4.06 + j * rise;
      windowFrame(m, f, s, at, width, rise * 0.61, '#b6a58e', { depth: 0.05, glass: '#626b6e' });
      moulding(m, f, s - width * 0.61, s + width * 0.61, at - 0.09, 0.20, '#b9a891');
    }
  }
  if (!portal) return;
  const mid = len / 2;
  balcony(m, f, mid, y + 3.76, len * 0.79, 0.82, '#beaf9c');
  slab(m, f, [[0, top - 0.53], [len, top - 0.53], [len, top + 0.48], [len * 0.77, top + 0.27],
    [mid, top + 0.08], [len * 0.24, top + 0.29], [0, top + 0.52]], 0.055, 0.28, '#c7baa6');
  disc(m, f, mid, top - 0.19, 0.17, 0.301, '#ae9a7e', 13);
  for (const [i, color] of ['#ad4637', '#ddb249', '#ad4637'].entries()) {
    const s = mid + 0.44 + i * 0.11;
    beam(m, f.at(s, y + 4, 0.66), f.at(s, y + 5.58, 1.10), 0.020, '#727469');
    quad(m, f.at(s, y + 5.41, 1.04), f.at(s + 0.29, y + 5.14, 1.25),
      f.at(s + 0.22, y + 4.62, 1.11), f.at(s, y + 4.79, 0.90), color);
  }
}

export function hacienda(m, edges, world, top, sign) {
  for (const [i, columns] of [[2, 6], [5, 11], [0, 7], [1, 6], [8, 5]]) {
    const e = edges[i];
    if (e) civicFace(m, e, world.heightAt(...e.mid), top, columns, false);
  }
  if (!edges[3] || !edges[4]) return;
  const { f, len } = panelFrame(edges[3].a, edges[4].b, [-0.99, -0.10]);
  const p = f.at(len / 2, 0);
  const y = world.heightAt(p[0], p[2]);
  civicFace(m, { f, len }, y, top, 1, true);
  sign(f, len / 2, y + 2.98, 3.20, 0.39, 0.238, 'DELEGACIÓN DE HACIENDA', '#494234', '#c4b8a5');
}

const LEAVES = ['#738043', '#889247', '#a2a557', '#55724a'];
const BLOOMS = ['#dd91a7', '#d86486', '#ae5173', '#e3b2b6', '#ece1d4'];

function flowers(m, f, s, y, width, seed) {
  box(m, f, s - width / 2, s + width / 2, y + 0.18, y + 0.35, 0.44, 0.67, '#405849');
  for (let i = 0; i < Math.ceil(width / 0.16); i++) {
    const p = s - width / 2 + 0.13 + i * 0.15;
    const drape = 0.15 + 0.28 * noise(seed, i);
    const green = LEAVES[i % LEAVES.length];
    m.tri(f.at(p - 0.08, y + 0.42, 0.60), f.at(p + 0.086, y + 0.39, 0.58), f.at(p + 0.03, y + 0.24 - drape, 0.76), green);
    m.tri(f.at(p, y + 0.30, 0.70), f.at(p + 0.086, y + 0.44, 0.68), f.at(p + 0.11, y + 0.16, 0.81), green);
    disc(m, f, p, y + 0.43 + noise(i, seed) * 0.10, 0.055, 0.68, BLOOMS[i % BLOOMS.length], 5);
  }
}

export function casaFlores(m, edge, y, top, sign) {
  if (!edge) return;
  const { f, len } = edge;
  const width = Math.min(len - 0.24, 15.1);
  const step = width / 5;
  const abutment = width + 0.10;
  const stone = '#b7a792';
  const front = '#959d86';
  box(m, f, -0.05, abutment, y - 0.24, y + 3.09, 0.009, 0.13, stone);
  wall(m, f, 0, abutment, y + 3.1, top, front, 0.019);
  moulding(m, f, 0, abutment, top - 0.23, 0.34, WHITE);
  moulding(m, f, 0, abutment, y + 3.07, 0.29, stone);
  for (let i = 0; i < 5; i++) {
    const centre = step * (i + 0.52);
    const ends = i === 0 || i === 4;
    windowFrame(m, f, centre, y + 0.22, step * 0.68, 2.34, ends ? '#638175' : stone, { depth: 0.16, glass: '#5e7b70' });
    for (let j = 0; j < 2; j++) {
      const h = y + 3.26 + j * (top - y - 3.7) / 2;
      if (ends) {
        const w = step * 0.84, d = 0.68, wh = 2.42;
        gallery(m, f, centre, h, w, wh, WHITE, '#8e9b91', d);
        for (const s of [-0.27, 0, 0.27]) {
          windowFrame(m, f, centre + w * s, h + 0.63, w * 0.22, 1.61, WHITE, { depth: d + 0.01, curved: true, glass: '#6e837c' });
        }
        grating(m, f, centre, h + 0.13, w * 0.74, 0.48, d + 0.063, IRON);
      } else {
        const w = step * 0.65;
        windowFrame(m, f, centre, h, w, 2.00, WHITE, { depth: 0.071, glass: '#778b82' });
        balcony(m, f, centre, h - 0.10, w + 0.42, 0.73, WHITE, '#3c6158');
        flowers(m, f, centre, h + 0.11, w + 0.34, i * 17 + j);
      }
    }
  }
  for (let i = 1; i < 5; i++) {
    const s = i * step;
    for (let j = 0; j < 8; j++) {
      const h = y + 3.28 + j * 0.64;
      const sw = (noise(i, j) - 0.5) * 0.49;
      beam(m, f.at(s + sw, h, 0.064), f.at(s - sw * 0.5, h + 0.68, 0.062), 0.014, '#667454');
      disc(m, f, s + sw, h + 0.31, 0.105, 0.086, LEAVES[j % LEAVES.length], 5);
    }
  }
  box(m, f, 1.14, width - 0.6, top - 0.031, top + 0.29, -3.55, -0.49, '#c8bfb0');
  box(m, f, 2, width - 1.2, top + 0.20, top + 2.35, -5.2, -2.05, '#b1ad9d');
  moulding(m, f, 1.4, width - 0.88, top + 0.96, 0.05, '#5d6e63');
  grating(m, f, width / 2, top + 0.21, width - 2.7, 0.75, -0.46, '#5d6e63');
  sign(f, width * 0.49, y + 2.82, Math.min(7.7, width * 0.66), 0.39, 0.254, 'LA CASA DE LAS FLORES', '#eee2cf', '#4b6c60');
}

export function palacioMolina(m, edges, world, top, sign) {
  for (const [i, count] of [[1, 6], [4, 6]]) {
    const e = edges[i];
    if (!e) continue;
    const { f, len, mid } = e, y = world.heightAt(...mid);
    const bay = len / count;
    box(m, f, 0, len, y - 0.17, y + 3.23, 0.011, 0.066, '#9b9587');
    ashlar(m, f, len, y + 0.2, 3, '#a5a091');
    moulding(m, f, 0, len, y + 3.22, 0.27, '#928d81');
    moulding(m, f, 0, len, top - 0.15, 0.39, '#c3b9a7');
    const floor = (top - y - 3.4) / 2;
    for (let j = 0; j < count; j++) {
      const s = (j + 0.5) * bay, door = j === 1 || j === 5;
      windowFrame(m, f, s, y + (door ? 0.15 : 0.71), door ? 2.15 : 1.73, door ? 2.81 : 2.13, '#777a75',
        { glass: door ? '#593b2c' : '#69716f', depth: 0.073 });
      if (!door) grating(m, f, s, y + 0.75, 1.65, 1.92, 0.213, IRON);
      for (let k = 0; k < 2; k++) {
        const h = y + 3.48 + k * floor;
        windowFrame(m, f, s, h, 1.53, floor * 0.67, '#96948d', { glass: '#818a86' });
        balcony(m, f, s, h - 0.12, k ? 1.74 : 2.33, k ? 0.38 : 0.61, '#a9a293');
        if (!k && j % 3 === 0) grating(m, f, s, h, 1.47, floor * 0.63, 0.28, '#696c68');
      }
    }
    if (i === 1) sign(f, bay * 2.07, y + 2.48, 1.8, 0.59, 0.222, 'PALACIO MOLINA', '#d8d0b9', '#71685a');
    else sign(f, bay * 1.5, y + 2.9, 3.42, 0.34, 0.222, 'CENTRO DE ARTESANÍA', '#dad5c9', '#687c71');
  }
}

export function casaClares(m, edge, y, top) {
  if (!edge) return;
  const { f, len } = edge;
  const span = len / 3;
  const trim = '#d9cdb5', plaster = '#c9ac85';
  const level = y + 3.75, upper = y + 7.6;
  wall(m, f, 0, len, level, top, plaster, 0.032);
  box(m, f, 0, len, y - 0.03, level - 0.04, 0.012, 0.11, '#bbae9b');
  box(m, f, 0, len, y - 0.07, y + 0.59, 0.04, 0.15, '#777a77');
  balcony(m, f, len / 2, level, len - 0.19, 0.86, trim, '#c7bea9');
  moulding(m, f, 0, len, upper - 0.28, 0.26, trim);
  moulding(m, f, 0, len, top - 0.64, 0.42, trim);
  for (let i = 0; i < 3; i++) {
    const s = (i + 0.5) * span;
    windowFrame(m, f, s, y + 0.14, span * 0.66, 3.02, trim, { depth: 0.16, curved: true, glass: i === 0 ? '#5f4134' : '#697672' });
    if (i === 1) {
      gallery(m, f, s, level + 0.18, span * 0.89, 2.98, trim, '#859a97', 0.76);
      arch(m, f, s, level + 2.37, span * 0.35, span * 0.42, 0.81, 0.955, trim, 11);
    } else {
      windowFrame(m, f, s, level + 0.20, span * 0.54, 2.66, trim, { depth: 0.09, glass: '#91988d' });
      carvedCrest(m, f, s, level + 3.0, span * 0.69, trim, 0.14);
      flowers(m, f, s, level + 0.04, span * 0.66, i);
    }
    for (let k = -1; k <= 1; k++) {
      const cell = s + k * span * 0.24;
      windowFrame(m, f, cell, upper, span * 0.22, 1.94, trim, { depth: 0.071, glass: '#709590' });
      disc(m, f, cell, upper + 1.55, 0.094, 0.114, '#b79956', 5);
    }
    carvedCrest(m, f, s, upper + 2.75, span * 0.74, trim, 0.123);
  }
  for (let i = 0; i <= 3; i++) {
    const s = Math.min(len - 0.22, Math.max(0.22, i * span));
    box(m, f, s - 0.20, s + 0.20, upper - 0.68, top - 0.24, 0.062, 0.32, trim);
    carvedCrest(m, f, s, top - 0.16, 0.77, trim, 0.36);
  }
}

export function foroPavilion(m, { f, len }, y, top) {
  const shades = ['#6b8d55', '#8faf52', '#a5b74d', '#476e63', '#5b9880'];
  const size = len / Math.ceil(len / 0.62);
  wall(m, f, 0, len, y + 0.07, y + 2.94, '#364b46', 0.043);
  for (let s = 0.20, i = 0; s < len - 0.14; s += size, i++) {
    if (s > len * 0.68 && s < len * 0.76) continue;
    box(m, f, s, Math.min(len, s + size * 0.63), y + 0.04, y + 3.04, 0.07, 0.25, shades[i % shades.length]);
  }
  for (let h = y + 3.06; h < top; h += 0.18) {
    box(m, f, 0, len, h, h + 0.065, 0.02, 0.23, '#7b7f75');
  }
}
