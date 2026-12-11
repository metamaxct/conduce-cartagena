import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { arch, beam, box, disc, opening, quad, slab, wall } from './landmarks-kit.js';

const STONE = '#dbcfb6';
const IRON = '#393b39';

function espiga(m, { f, len }, y, top, count, floors, [stone, trim], sign) {
  const plinth = y + 3.32;
  const bay = len / count;
  box(m, f, 0, len, y - 0.26, plinth, 0.026, 0.14, '#ddd9cd');
  for (let i = 0; i < count; i++) {
    const s = bay * (i + 0.5), w = bay * 0.85;
    box(m, f, s - w / 2, s + w / 2, y + 0.20, y + 2.71, 0.141, 0.156, '#2e322f');
    wall(m, f, s - w / 2 + 0.09, s + w / 2 - 0.09, y + 0.26, y + 2.64, i === 1 ? '#554a3d' : '#655e50', 0.163);
    box(m, f, s - w * 0.34, s + w * 0.34, y + 0.26, y + 0.36, 0.165, 0.187, '#968874');
    if (i !== 1) {
      const tone = i === 0 ? '#bcb09d' : '#905850';
      slab(m, f, [[s - 0.24, y + 0.37], [s + 0.26, y + 0.37], [s + 0.19, y + 0.98],
        [s + 0.10, y + 1.50], [s - 0.12, y + 1.54], [s - 0.20, y + 0.99]], 0.167, 0.185, tone);
      disc(m, f, s - 0.02, y + 1.62, 0.13, 0.192, '#c5ac90', 9);
    }
    box(m, f, s - 0.023, s + 0.023, y + 0.23, y + 2.68, 0.17, 0.193, '#333835');
    wall(m, f, s - w * 0.44, s + w * 0.44, y + 2.28, y + 2.32, '#333835', 0.191);
    wall(m, f, s - w * 0.40, s - w * 0.14, y + 1.81, y + 2.34, '#9a9890', 0.165);
  }
  sign(f, len / 2, y + 3.01, len - 0.45, 0.46, 0.172, 'COFRADÍA CALIFORNIA', '#eeeae3', '#3e413d');
  const line = (top - plinth - 0.27) / (floors - 1);
  moulding(m, f, 0, len, plinth + 0.11, 0.23, trim);
  moulding(m, f, 0, len, top - 0.24, 0.35, trim);
  for (let i = 0; i < count; i++) {
    const s = bay * (i + 0.5);
    for (let floor = 0; floor < floors - 1; floor++) {
      const b = plinth + floor * line + 0.23, h = line * 0.64;
      if (i !== 1 && floor < 2) gallery(m, f, s, b - 0.05, bay * 0.77, h + 0.21, '#d7ccbc', '#596965', 0.55);
      else {
        windowFrame(m, f, s, b, 1.45, h, trim);
        balcony(m, f, s, b - 0.09, 1.93, 0.46, trim);
        carvedCrest(m, f, s, b + h + 0.13, 1.48, stone, 0.14);
      }
    }
  }
}

function sanMiguel(m, { f, len }, y, top, count, floors, colors, sign) {
  const brick = '#a86c56', sill = '#c9baa1';
  const stripe = len * 0.155;
  const mid = len / 2;
  const base = y + 3.8, cornice = top - 1.83;
  const row = (cornice - base) / (floors - 1);
  const bay = len / count;
  wall(m, f, 0, len, base, cornice, brick, 0.010);
  ashlar(m, f, len, base, cornice - base, brick, true, 1.27);
  box(m, f, 0, len, y - 0.21, base, 0.012, 0.10, sill);
  box(m, f, 0, len, cornice, top, 0.012, 0.075, STONE);
  box(m, f, mid - stripe, mid + stripe, base, cornice, 0.026, 0.068, STONE);
  for (let h = base + 0.32; h < cornice; h += 0.48) wall(m, f, mid - stripe, mid + stripe, h, h + 0.024, '#ad9f89', 0.073);
  for (const h of [base, cornice, top - 0.19]) moulding(m, f, 0, len, h, 0.30, STONE);
  moulding(m, f, 0, len, y + 0.38, 0.19, '#777776');
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * bay, enter = Math.abs(s - mid) <= bay + 0.1;
    windowFrame(m, f, s, y + (enter ? 0.15 : 0.42), bay * (enter ? 0.81 : 0.66), enter ? 2.84 : 2.73,
      STONE, { depth: 0.096, glass: '#4b5352' });
    for (let fno = 0; fno < floors - 1; fno++) {
      const yy = base + fno * row + row * 0.22;
      windowFrame(m, f, s, yy, bay * 0.60, row * 0.58, STONE, { depth: 0.093 });
    }
    windowFrame(m, f, s, cornice + 0.44, bay * 0.44, 0.60, STONE, { depth: 0.086 });
    if (!enter) continue;
    for (let u = -0.8; u <= 0.81; u += 0.15) wall(m, f, s + u - 0.018, s + u + 0.018, y + 0.27, y + 2.86, IRON, 0.155);
  }
  balcony(m, f, mid, base + 0.27, bay * 2.72, 0.70, STONE);
  sign(f, mid, base - 0.34, bay * 2.75, 0.40, 0.161, 'AYUNTAMIENTO DE CARTAGENA', '#615641', sill);
  for (const [i, colors] of [['#9d4246'], ['#b84236', '#dcac45', '#b84236'], ['#9e454f'], ['#374c83']].entries()) {
    const s = mid + (i - 1.5) * 1.29;
    const flag = (h, u) => f.at(s + u + h * 0.12, base + 1.07 + h, 0.55 + h * 0.42);
    beam(m, flag(0.10, 0), flag(2.07, 0), 0.022, '#a39683');
    for (const [j, color] of colors.entries()) {
      const low = 0.59 + j * 1.34 / colors.length;
      const high = low + 1.34 / colors.length;
      quad(m, flag(low, 0), flag(low, 0.58), flag(high, 0.53), flag(high, 0), color);
    }
  }
}

function galiana(m, { f, len }, y, top, count, floors, [stone, trim, baseTone]) {
  const base = y + 3.31;
  const rise = (top - base - 0.62) / (floors - 1);
  const bay = len / count;
  box(m, f, 0, len, y - 0.24, base, 0.02, 0.10, baseTone);
  ashlar(m, f, len, base, top - base - 0.46, stone, true, 1.21);
  moulding(m, f, 0, len, base, 0.33, trim);
  moulding(m, f, 0, len, top - 0.28, 0.49, trim);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * bay;
    const w = Math.min(1.59, bay * 0.63);
    opening(m, f, s - w * 0.48, s + w * 0.48, y + 0.28, base - 0.44, 0.111, '#544738', true);
    windowFrame(m, f, s, y + 0.26, w * 1.07, base - y - 0.68, trim, { curved: true, depth: 0.097, glass: '#574736' });
    for (let j = 0; j < floors - 1; j++) {
      const b = base + j * rise + 0.33, h = rise * 0.65;
      windowFrame(m, f, s, b, w, h, trim, { curved: j === 0 });
      carvedCrest(m, f, s, b + h + 0.10, w * 1.16, trim, 0.14);
      balcony(m, f, s, b - 0.10, Math.min(bay * 0.89, w + 0.41), j === 0 ? 0.66 : 0.43, trim);
    }
  }
}

function caridad(m, { f, len }, y, top, count, floors, [stone, trim]) {
  const base = y + 3.73;
  const row = (top - base - 0.57) / (floors - 1);
  const bay = len / count;
  ashlar(m, f, len, base, top - base - 0.56, stone, true, 1.32);
  box(m, f, 0, len, y - 0.55, base, 0.02, 0.085, '#9f8c76');
  moulding(m, f, 0, len, base + 0.02, 0.32, trim);
  moulding(m, f, 0, len, top - 0.30, 0.35, trim);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * bay;
    windowFrame(m, f, s, y + 0.43, bay * 0.62, 2.43, trim, { depth: 0.082 });
    for (let j = 0; j < floors - 1; j++) {
      const lo = base + row * (j + 0.21);
      windowFrame(m, f, s, lo, bay * 0.61, row * 0.65, trim);
    }
  }
}

function cripta(m, { f, len }, y, top, count, floors, [, trim, baseTone], sign) {
  const ground = y + 3.05, bay = len / count, row = (top - ground - 0.50) / (floors - 1);
  box(m, f, 0, len, y - 0.31, ground, 0.023, 0.085, baseTone);
  moulding(m, f, 0, len, ground, 0.21, trim);
  moulding(m, f, 0, len, top - 0.27, 0.30, trim);
  for (let i = 0; i < count; i++) {
    const s = bay * (i + 0.5);
    windowFrame(m, f, s, y + 0.24, bay * 0.66, 2.13, trim, { depth: 0.089 });
    for (let j = 0; j < floors - 1; j++) {
      const lo = ground + row * (j + 0.20);
      windowFrame(m, f, s, lo, bay * 0.43, row * 0.65, trim);
      balcony(m, f, s, lo - 0.09, bay * 0.66, 0.40, trim);
    }
  }
  sign(f, len * 0.52, y + 2.62, len * 0.87, 0.37, 0.151, 'CRIPTA DE LA SERRETA', '#eee7d7', '#65594c');
}

function realGround(m, f, len, y, trim, baseTone) {
  box(m, f, 0, len, y - 0.26, y + 3.65, 0.024, 0.075, baseTone);
  for (const height of [0.32, 3.43]) moulding(m, f, 0, len, y + height, 0.15, trim);
}

function realWindows(m, { f, len }, y, top, count, floors, [, trim, baseTone]) {
  realGround(m, f, len, y, trim, baseTone);
  moulding(m, f, 0, len, top - 0.21, 0.21, trim);
  const row = (top - y - 4.12) / (floors - 1);
  const bay = len / count;
  for (let i = 0; i < count; i++) {
    const s = bay * (i + 0.5);
    windowFrame(m, f, s, y + 0.44, bay * 0.78, 2.62, trim, { depth: 0.079, glass: '#546663' });
    for (let j = 0; j < floors - 1; j++) {
      const base = y + 3.96 + j * row;
      const width = Math.min(1.48, bay * 0.52);
      windowFrame(m, f, s, base + 0.29, width, row * 0.70, trim, { glass: '#677570' });
      moulding(m, f, s - width * 0.62, s + width * 0.62, base + 0.26, 0.20, trim);
    }
  }
}

function realGlazing(m, { f, len }, y, top, count, floors, [stone, trim, baseTone]) {
  realGround(m, f, len, y, trim, baseTone);
  const lower = y + 3.96;
  const upper = lower + (top - lower) * 0.36;
  const bay = len / count;
  for (let i = 0; i < count; i++) {
    const s = bay * (i + 0.5);
    windowFrame(m, f, s, y + 0.43, bay * 0.76, 2.60, trim, { depth: 0.084 });
    for (const t of [-0.20, 0.20]) {
      for (let j = 0; j < 3; j++) {
        windowFrame(m, f, s + bay * t, lower + (upper - lower) * (j + 0.12) / 3,
          bay * 0.23, (upper - lower) * 0.21, trim, { glass: '#6f7a7a' });
      }
    }
  }
  const depth = 0.74, stories = floors - 3;
  const step = (top - upper) / stories;
  box(m, f, 0.04, len - 0.04, upper - 0.59, upper + 0.07, 0, depth + 0.07, stone);
  for (const s of [0.04, len - 0.21]) box(m, f, s, s + 0.17, upper, top, 0, depth + 0.025, trim);
  for (let j = 0; j < stories; j++) {
    const base = upper + step * j;
    box(m, f, 0.04, len - 0.04, base, base + 0.41, 0, depth, stone);
    for (let i = 0; i < count; i++) {
      const a = i * bay + 0.16, b = (i + 1) * bay - 0.16;
      wall(m, f, a, b, base + 0.41, base + step, i % 2 ? '#657477' : '#778585', depth);
      box(m, f, a - 0.14, a, base, base + step, depth - 0.19, depth + 0.07, trim);
      for (let k = 1; k < 4; k++) {
        const s = a + (b - a) * k / 4;
        wall(m, f, s - 0.022, s + 0.022, base + 0.44, base + step, trim, depth + 0.02);
      }
      wall(m, f, a, b, base + step * 0.49, base + step * 0.49 + 0.055, trim, depth + 0.027);
    }
  }
  box(m, f, 0.02, len - 0.02, top - 0.20, top + 0.03, 0, depth + 0.14, trim);
}

function realStair(m, { f, len }, y, top, count, floors, [stone, trim, baseTone]) {
  realGround(m, f, len, y, trim, baseTone);
  const s = len / 2;
  const lo = y + 4.34, hi = top - 2.22, w = Math.min(len * 0.34, 0.91);
  box(m, f, 0.035, len - 0.035, y + 3.67, top + 0.31, 0, 0.21, stone);
  wall(m, f, s - w / 2, s + w / 2, lo, hi, '#586669', 0.221);
  for (let j = 0; j < floors * 3; j++) {
    const line = lo + j * (hi - lo) / (floors * 3);
    wall(m, f, s - w / 2, s + w / 2, line, line + 0.076, trim, 0.233);
  }
}

function realEntrance(m, edge, y, top, count, floors, colors) {
  realStair(m, edge, y, top, count, floors, colors);
  const { f, len } = edge;
  windowFrame(m, f, len / 2, y + 0.26, 2.62, 4.39, colors[1], { curved: true, depth: 0.237, glass: '#566366' });
  for (const h of [1.32, 2.35, 3.32]) wall(m, f, len / 2 - 1.27, len / 2 + 1.27, y + h, y + h + 0.066, colors[1], 0.285);
}

export const CENTRAL_FRONTS = { espiga, sanMiguel, galiana, caridad, cripta, realWindows, realGlazing, realStair, realEntrance };
