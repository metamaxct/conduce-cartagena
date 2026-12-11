import { arch, beam, box, disc, frame, lathe, noise, opening, quad, slab, wall } from './landmarks-kit.js';
import { carvedCrest, moulding } from './facade-kit.js';

// El eje del callejón va de la Cuesta de la Baronesa al giro bajo el edificio.
const CORNER = [35.8, 14.6];
const length = Math.hypot(19.1, 15.1);
const FORWARD = [19.1 / length, -15.1 / length];
const RIGHT = [-FORWARD[1], FORWARD[0]];
const BACK = FORWARD.map((v) => -v);
const LEFT = RIGHT.map((v) => -v);
const plan = frame(CORNER, RIGHT, FORWARD);
const point = (s, t) => {
  const [x, , z] = plan.at(s, 0, t);
  return [x, z];
};
const across = (t) => frame(point(0, t), RIGHT, BACK);
const side = (s, inward) => frame(point(s, 0), FORWARD, inward);

export const SOLEDAD_BUILDING = 'w269396615';
export const SOLEDAD_PASSAGE = [
  [-1.4, -1.03], [-4.17, -1.03], [-4.17, 3.5], [-2.15, 3.5], [-2.15, 1.02], [-1.4, 1.02],
].map(([s, t]) => point(s, t));

const LIMESTONE = '#dfd9c9';
const BLUE = '#93b5c5';
const IRON = '#252c2e';
const PAVING = ['#b8bab6', '#bfc0b6', '#bdb9ac', '#b1b8b4', '#c3c4b8', '#afb5b2'];
const ceiling = (world) => world.groundAt(...CORNER) + 3.65;

// Las aristas 4–7 forman el chaflán sobre el giro peatonal hacia la calle Soledad.
export function soledadOpening(m, world, edge, low, high, color) {
  if (edge.i < 4 || edge.i > 7) return false;
  const end = edge.i === 7 ? Math.min(1.99, edge.len) : edge.len;
  wall(m, edge.f, 0, end, ceiling(world), high, color);
  if (end < edge.len) wall(m, edge.f, end, edge.len, low, high, color);
  return true;
}

export function soledadApproach(m, world, { f, len }, onRight) {
  const ground = (s) => {
    const [x, , z] = f.at(s, 0, 0.12);
    return world.groundAt(x, z) + 0.27;
  };
  for (const [s, height] of onRight ? [[3.5, 1.78], [9.5, 2.05], [14.2, 1.95]] : [[7.2, 1.77], [13.3, 1.94]]) {
    if (s + 0.6 >= len) continue;
    const y = ground(s) + height;
    box(m, f, s - 0.39, s + 0.39, y - 0.07, y + 0.94, 0.011, 0.068, LIMESTONE);
    wall(m, f, s - 0.32, s + 0.32, y, y + 0.87, '#555451', 0.071);
    for (const offset of [-0.26, -0.13, 0, 0.13, 0.26]) {
      wall(m, f, s + offset - 0.013, s + offset + 0.013, y - 0.02, y + 0.88, IRON, 0.103);
    }
    box(m, f, s - 0.4, s + 0.4, y - 0.12, y - 0.02, 0.015, 0.16, '#b3aa97');
  }
  if (!onRight) return;
  const s = len - 2.58, y = ground(s);
  box(m, f, s - 0.50, s + 0.50, y - 0.3, y + 2.19, 0.014, 0.055, '#d6d1c4');
  wall(m, f, s - 0.43, s + 0.43, y - 0.19, y + 2.09, '#656966', 0.063);
  box(m, f, s + 0.25, s + 0.33, y + 0.98, y + 1.025, 0.064, 0.115, '#b5ada0');
}

// Los cuadros se representan con formas pintadas de pocos polígonos, dentro de sus marcos.
function devotionalPainting(m, f, s, y, virgin) {
  const w = virgin ? 0.69 : 0.81, h = virgin ? 0.88 : 1.09;
  const size = w / 0.69;
  const gold = virgin ? '#988052' : '#bcaf91';
  box(m, f, s - w / 2 - 0.06, s + w / 2 + 0.06, y - 0.06, y + h + 0.06, 0.08, 0.14, gold);
  wall(m, f, s - w / 2, s + w / 2, y, y + h, '#544332', 0.142);
  const flat = (outline, color, depth) => slab(m, f,
    outline.map(([x, v]) => [s + x * size, y + v * size]), depth, depth + 0.001, color);
  if (virgin) {
    flat([[-0.24, 0.035], [0.27, 0.035], [0.16, 0.55], [0.08, 0.68], [-0.08, 0.67], [-0.17, 0.56]], '#393536', 0.146);
    flat([[-0.12, 0.05], [0.04, 0.052], [0.064, 0.44], [-0.022, 0.59], [-0.11, 0.49]], '#b6a48b', 0.149);
    disc(m, f, s - 0.055, y + 0.51, 0.076, 0.152, '#c6a083', 9);
    flat([[-0.03, 0.49], [0.01, 0.485], [0.002, 0.543], [-0.058, 0.574], [-0.115, 0.548]],
      '#665043', 0.155);
  } else {
    beam(m, f.at(s + 0.30, y + 0.97, 0.152), f.at(s - 0.11, y + 0.07, 0.152), 0.036, '#2e2a2a');
    beam(m, f.at(s - 0.13, y + 0.90, 0.152), f.at(s + 0.37, y + 0.73, 0.152), 0.032, '#2e2a2a');
    flat([[-0.25, 0.035], [0.27, 0.035], [0.15, 0.43], [0.08, 0.57], [-0.10, 0.60], [-0.16, 0.42]], '#342b43', 0.191);
    disc(m, f, s - 0.063, y + 0.75, 0.084, 0.194, '#b89572', 9);
    flat([[-0.15, 0.67], [-0.04, 0.60], [0.02, 0.66], [-0.055, 0.72], [-0.142, 0.716]], '#514039', 0.194);
    flat([[0.08, 0.24], [0.18, 0.36], [0.13, 0.44], [-0.015, 0.33]], '#9c8150', 0.194);
  }
}

function lantern(m, f, y) {
  const shape = (r, h) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([s, t]) => f.at(s, h, t));
  const bottom = shape(0.13, y), top = shape(0.23, y + 0.42);
  const roof = shape(0.25, y + 0.45);
  beam(m, f.at(0, y + 0.59), f.at(0, y + 1.04), 0.017, IRON);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(m, bottom[i], bottom[j], top[j], top[i], '#c1ab7d');
    beam(m, bottom[i], top[i], 0.016, IRON);
    beam(m, bottom[i], bottom[j], 0.016, IRON);
    m.tri(roof[i], roof[j], f.at(0, y + 0.64), IRON);
  }
}

function paving(m, y) {
  const patches = [[-1.6, 1.61, -2.0, 1.94], [-4.17, -1.6, -1.04, 1.94], [-4.17, -2.15, 1.94, 3.45]];
  for (const [left, right, start, end] of patches) {
    const rows = Math.ceil((end - start) / 0.36);
    const columns = Math.ceil((right - left) / 0.61);
    for (let i = 0; i < rows; i++) {
      const a = start + i * (end - start) / rows, b = start + (i + 1) * (end - start) / rows;
      for (let j = 0; j < columns; j++) {
        const s0 = left + j * (right - left) / columns, s1 = left + (j + 1) * (right - left) / columns;
        const h = y + 0.02 * Math.max(0, a);
        quad(m, plan.at(s0 + 0.006, h, a + 0.006), plan.at(s1 - 0.006, h, a + 0.006),
          plan.at(s1 - 0.006, h, b - 0.006), plan.at(s0 + 0.006, h, b - 0.006),
          PAVING[Math.floor(noise(s0, a) * PAVING.length)]);
      }
    }
  }
}

export function buildSoledad(m, world, sign) {
  const y = world.groundAt(...CORNER) + 0.425;
  const top = ceiling(world);
  const end = across(1.94), right = side(1.6, LEFT), left = side(-1.6, RIGHT);
  const outward = across(-1.65);
  const lower = y - 0.43;

  paving(m, y);
  box(m, end, -1.60, 1.60, lower, top, -0.22, 0, BLUE);
  box(m, right, -1.65, 1.94, lower, top, -0.24, 0, BLUE);
  box(m, left, -1.65, -1.02, lower, top, -0.19, 0, BLUE);
  box(m, left, 1.02, 1.94, lower, top, -0.19, 0, BLUE);
  box(m, side(-4.17, RIGHT), -1.06, 2.92, lower, top, -0.18, 0, LIMESTONE);
  box(m, across(-1.045), -4.17, -1.6, lower, top, 0, 0.12, LIMESTONE);
  box(m, across(1.035), -2.15, -1.6, lower, top, -0.13, 0, LIMESTONE);
  box(m, side(-2.15, LEFT), 1.02, 2.92, lower, top, -0.15, 0, LIMESTONE);
  box(m, across(1.96), -4.17, 1.84, top - 0.15, top + 0.14, 0, 3.77, LIMESTONE);
  box(m, across(2.92), -4.17, -2.15, top - 0.15, top + 0.10, 0, 0.96, LIMESTONE);

  // El atrio abre bajo un arco rebajado de yeso blanco. El paso continúa a la izquierda.
  for (const [start, finish, color] of [
    [[-2.17, -2.4], [-1.6, -1.6], '#bd8a7a'],
    [[2.74, -3.48], [1.6, -1.6], '#dad5c6'],
  ]) {
    const [a, b] = [start, finish].map(([s, t]) => point(s, t));
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const along = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    box(m, frame(a, along, [-along[1], along[0]]), 0, len, lower - 0.28, top, -0.11, 0, color);
  }
  const spring = y + 2.18;
  const curve = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI * i / 10;
    return [1.35 * Math.cos(a), spring + 0.54 * Math.sin(a)];
  });
  slab(m, outward, [[-1.62, lower], [-1.35, lower], ...curve.reverse(), [1.35, lower],
    [1.62, lower], [1.62, top], [-1.62, top]], -0.19, 0.12, '#e0ded1');
  moulding(m, end, -1.57, 1.57, top - 0.28, 0.14, '#d8d6ca');
  moulding(m, right, -1.58, 1.9, top - 0.28, 0.14, '#d8d6ca');

  opening(m, end, -0.57, 0.57, y + 1.45, y + 2.70, 0.061, '#c8c0af', true);
  arch(m, end, 0, y + 2.14, 0.50, 0.62, 0.019, 0.068, LIMESTONE, 12);
  for (const s of [-0.523, 0.523]) {
    box(m, end, s - 0.062, s + 0.062, y + 1.40, y + 2.19, 0.028, 0.088, LIMESTONE);
    moulding(m, end, s - 0.09, s + 0.09, y + 1.58, 0.12, LIMESTONE);
  }
  carvedCrest(m, end, 0, y + 2.78, 0.72, '#e0d9c8', 0.08);
  moulding(m, end, -0.62, 0.62, y + 1.43, 0.13, LIMESTONE);
  devotionalPainting(m, end, 0, y + 1.62, true);
  box(m, end, -0.64, 0.64, y + 1.13, y + 1.19, 0.01, 0.27, IRON);
  for (const s of [-0.49, 0, 0.49]) beam(m, end.at(s, y + 0.91, 0.038), end.at(s, y + 1.15, 0.22), 0.016, IRON);
  for (const s of [-0.27, -0.14, 0.29]) {
    box(m, end, s - 0.026, s + 0.026, y + 1.19, y + 1.28, 0.125, 0.174, s > 0 ? '#943e3c' : '#dbcfb1');
  }
  for (const s of [-1.01, 1.04]) {
    const [x, , z] = end.at(s, 0, 0.088);
    lathe(m, x, z, [[0.071, y + 1.37], [0.132, y + 1.58], [0.097, y + 1.58], [0, y + 1.54]], 8, '#b57b55');
    for (const [offset, height] of [[-0.09, 0.18], [0.018, 0.27], [0.13, 0.15]]) {
      const tip = end.at(s + offset, y + 1.58 + height, 0.14);
      beam(m, end.at(s, y + 1.55, 0.088), tip, 0.010, '#66754e');
      disc(m, end, s + offset, tip[1], 0.045, 0.151, s < 0 ? '#ded4a9' : '#dbaa56', 6);
    }
  }

  box(m, right, -0.23, 1.02, y + 1.31, y + 2.76, 0.006, 0.072, '#7193a5');
  devotionalPainting(m, right, 0.395, y + 1.44, false);
  moulding(m, right, -0.18, 0.97, y + 1.30, 0.11, LIMESTONE);
  sign(right, -0.77, y + 2.39, 0.75, 0.18, 0.038, 'CALLEJÓN DE LA SOLEDAD', '#eee9d9', '#274b74');
  lantern(m, frame(point(0.04, 0.38), RIGHT, FORWARD), top - 0.92);
}
