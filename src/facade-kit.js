import { arch, box, disc, noise, opening, quad, shade, wall } from './landmarks-kit.js';

const IRON = '#32322f';
const GLASS = '#3e4c4a';

export function moulding(m, f, a, b, y, depth, color) {
  box(m, f, a, b, y - 0.075, y + 0.075, 0, depth, color);
  box(m, f, a + 0.035, b - 0.035, y - 0.14, y - 0.075, 0, depth * 0.68, shade(color, 0.85));
}

export function windowFrame(m, f, s, y, width, height, trim, { curved = false, depth = 0, glass = GLASS } = {}) {
  const a = s - width / 2, b = s + width / 2, top = y + height;
  opening(m, f, a, b, y, top, depth + 0.021, shade(glass, 0.67), curved);
  const shoulder = curved ? top - width / 2 : top;
  for (const edge of [a, b]) box(m, f, edge - 0.075, edge + 0.045, y, shoulder, depth, depth + 0.12, trim);
  if (curved) arch(m, f, s, shoulder, width / 2 - 0.015, width / 2 + 0.085, depth + 0.018, depth + 0.13, trim, 8);
  else box(m, f, a - 0.13, b + 0.13, top - 0.067, top + 0.072, depth, depth + 0.13, trim);
  wall(m, f, s - 0.027, s + 0.027, y + 0.04, top - 0.05, trim, depth + 0.033);
  wall(m, f, a, b, y + height * 0.72, y + height * 0.72 + 0.058, trim, depth + 0.034);
}

export function balcony(m, f, s, y, width, depth, stone, rail = IRON, balusters = false) {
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

export function gallery(m, f, s, y, w, h, wood, glass = '#637674', depth = 0.69) {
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

export function carvedCrest(m, f, s, y, width, trim, depth) {
  const a = width / 2;
  arch(m, f, s, y - 0.038, a * 0.16, a * 0.27, depth, depth + 0.077, trim, 7);
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 3; i++) {
      const cx = s + side * a * (0.25 + 0.23 * i);
      disc(m, f, cx, y - 0.022 * i, a * 0.075, depth + 0.08, shade(trim, 1.09), 7);
    }
  }
}

export function ashlar(m, f, len, base, levels, primary, brick = false, scale = 1) {
  const h = (brick ? 0.18 : 0.49) * scale;
  const w = (brick ? 0.54 : 1.19) * scale;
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
