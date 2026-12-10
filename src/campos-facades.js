import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { arch, beam, box, disc, frame, shade, slab, wall } from './landmarks-kit.js';

const CREAM = '#e6d9bf';
const OXIDE = '#9b5140';

export function dordaFront(m, { f, len }, y, top, count, corner) {
  const brick = '#b68c73';
  const pitch = len / count;
  const base = y + Math.min(3.55, (top - y) * 0.27);
  const rise = (top - base - 0.87) / 3;
  ashlar(m, f, len, base, top - base, brick, true, 1.24);
  box(m, f, 0, len, y - 0.32, base, 0.001, 0.075, '#c2b097');
  moulding(m, f, 0, len, base, 0.29, CREAM);
  moulding(m, f, 0, len, top - 0.14, 0.55, CREAM);
  wall(m, f, 0.03, len - 0.03, top - 0.75, top - 0.24, OXIDE, 0.03);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * pitch;
    const width = Math.min(1.59, pitch * 0.63);
    windowFrame(m, f, s, y + 0.35, Math.min(2.35, pitch * 0.76), base - y - 0.69, CREAM,
      { curved: corner || i % 2 === 0, depth: 0.082, glass: '#534f44' });
    for (let j = 0; j < 3; j++) {
      const b = base + j * rise + 0.27, h = rise * 0.63;
      if (corner && j < 2) {
        gallery(m, f, s, b - 0.05, pitch * 0.85, h + 0.28, '#d4c6a9', '#62706a', 0.53);
        moulding(m, f, s - pitch * 0.40, s + pitch * 0.40, b - 0.19, 0.67, CREAM);
      } else {
        windowFrame(m, f, s, b, width, h, CREAM, { curved: j === 0 });
        balcony(m, f, s, b - 0.10, Math.min(pitch * 0.91, width + 0.53), 0.52, CREAM, '#433b33');
        carvedCrest(m, f, s, b + h + 0.13, width * 1.12, CREAM, 0.12);
      }
    }
    const frieze = top - 0.52;
    for (const x of [s - pitch * 0.3, s, s + pitch * 0.3]) {
      disc(m, f, x, frieze, 0.048, 0.035, CREAM, 7);
      for (const side of [-1, 1]) {
        m.tri(f.at(x, frieze, 0.037), f.at(x + side * 0.16, frieze + 0.10, 0.037),
          f.at(x + side * 0.06, frieze + 0.13, 0.037), CREAM);
      }
    }
  }
}

export function dordaTower(m, palas, sanFrancisco, roof) {
  const normal = [palas.out[0] + sanFrancisco.out[0], palas.out[1] + sanFrancisco.out[1]];
  const norm = Math.hypot(...normal);
  const out = normal.map((v) => v / norm);
  const [x, z] = sanFrancisco.a;
  const f = frame([x + out[0] * 0.13, z + out[1] * 0.13], [-out[1], out[0]], out);
  const s = 0;
  box(m, f, s - 1.82, s + 1.82, roof - 0.08, roof + 0.70, -2.13, 0.07, CREAM);
  box(m, f, s - 1.33, s + 1.33, roof + 0.56, roof + 2.71, -1.89, -0.07, OXIDE);
  moulding(m, f, s - 1.57, s + 1.57, roof + 0.70, 0.22, CREAM);
  for (const x of [s - 1.17, s + 1.17]) {
    box(m, f, x - 0.15, x + 0.15, roof + 0.68, roof + 2.68, -0.23, 0.05, CREAM);
  }
  const center = roof + 1.78;
  disc(m, f, s, center, 0.75, 0.075, '#6d5144', 24);
  disc(m, f, s, center, 0.65, 0.08, '#f0e5c7', 24);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const a = i % 3 === 0 ? 0.48 : 0.52;
    const tick = (r) => f.at(s + Math.sin(angle) * r, center + Math.cos(angle) * r, 0.091);
    beam(m, tick(a), tick(0.59), 0.013, '#43392f');
  }
  beam(m, f.at(s, center, 0.105), f.at(s + 0.25, center + 0.25, 0.105), 0.027, '#43392f');
  beam(m, f.at(s, center, 0.105), f.at(s - 0.39, center + 0.25, 0.105), 0.019, '#43392f');
  box(m, f, s - 1.46, s + 1.46, roof + 2.68, roof + 2.97, -2.0, 0.12, CREAM);
  slab(m, f, [[s - 1.45, roof + 2.93], [s + 1.45, roof + 2.93], [s + 1.17, roof + 3.40],
    [s + 0.58, roof + 3.67], [s, roof + 3.77], [s - 0.58, roof + 3.67], [s - 1.17, roof + 3.40]],
  -2.04, 0.16, '#735d50');
  arch(m, f, s, roof + 3.79, 0.32, 0.37, -0.86, -0.79, '#55534b', 8);
}

// Bajos comerciales de las parcelas contiguas a las terrazas.
export const CAMPOS_SHOPS = {
  w226853357: [
    { edge: 2, at: 7.6, width: 7.7, name: 'EL VIEJO ALMACÉN', type: 'almacen' },
    { edge: 0, at: 15.6, width: 4.8, name: 'La Plazica', type: 'plazica' },
  ],
  w226853362: [{ edge: 3, at: 17.15, width: 7.4, name: 'Bar Sol', type: 'sol' }],
  w273604008: [{ edge: 2, at: 4.45, width: 5.4, name: 'Salón del Bar Sol', type: 'sol' }],
};

export function camposShop(m, { f }, world, { at, width, name, type }, sign) {
  const [x, , z] = f.at(at, 0, 0.2);
  const y = world.groundAt(x, z) + 0.29;
  const a = at - width / 2, b = at + width / 2;
  const stone = type === 'sol' ? '#654b39' : type === 'plazica' ? '#354b41' : '#cbbca6';
  const ink = type === 'almacen' ? '#a44721' : '#e5c18b';
  const trim = shade(stone, type === 'almacen' ? 0.80 : 1.23);
  box(m, f, a, b, y - 0.24, y + 2.67, 0.22, 0.29, stone);
  moulding(m, f, a, b, y + 2.69, 0.38, trim);
  for (let i = -1; i <= 1; i++) {
    const s = at + width * 0.30 * i;
    windowFrame(m, f, s, y + (i ? 0.61 : 0.04), width * 0.239, i ? 1.16 : 1.76, trim,
      { depth: 0.32, glass: '#4b4d43' });
    if (i && type === 'almacen') {
      for (let j = -2; j <= 2; j++) wall(m, f, s + j * 0.19 - 0.013, s + j * 0.19 + 0.015,
        y + 0.61, y + 1.79, '#44433c', 0.405);
      box(m, f, s - 0.59, s + 0.59, y + 0.54, y + 0.68, 0.31, 0.59, '#896949');
      for (let j = -3; j <= 3; j++) {
        disc(m, f, s + j * 0.16, y + 0.72 + (j % 2 ? 0.03 : 0), 0.083, 0.61, j % 3 === 0 ? '#b76563' : '#658053', 6);
      }
    }
  }
  sign(f, at, y + 2.20, width - 0.46, 0.48, 0.327, name, ink, stone);
}

export function isaacPeralEntrance(m, edges, world, sign) {
  const [alley, street] = edges;
  const guide = street.f;
  const [x, , z] = guide.at(1.15, 0, 0.30);
  const y = world.groundAt(x, z) + 0.35;
  box(m, guide, 0.13, 1.94, y + 0.59, y + 1.74, 0.39, 0.46, '#855443');
  sign(guide, 1.035, y + 1.36, 1.64, 0.24, 0.468, 'CASA MUSEO', '#e7cfb2');
  sign(guide, 1.035, y + 0.98, 1.66, 0.30, 0.468, 'ISAAC PERAL ›', '#e7cfb2');

  const s = 14.15, f = alley.f;
  const [px, , pz] = f.at(s, 0, 0.31);
  const ground = world.groundAt(px, pz) + 0.32;
  box(m, f, s - 1.19, s + 0.45, ground - 0.08, ground + 2.46, 0.074, 0.228, '#caba9e');
  windowFrame(m, f, s - 0.34, ground + 0.06, 1.22, 2.10, '#9c8b73', { depth: 0.23, glass: '#53564c' });
  box(m, f, s + 0.58, s + 1.20, ground + 1.26, ground + 1.92, 0.25, 0.30, '#6d5440');
  disc(m, f, s + 0.89, ground + 1.69, 0.15, 0.314, '#a08a6b', 9);
  sign(f, s + 0.89, ground + 1.43, 0.57, 0.10, 0.315, 'ISAAC PERAL', '#d2bf99');
}
