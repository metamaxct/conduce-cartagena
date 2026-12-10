import { CAMPOS_PLANTERS, CAMPOS_TREE, FENIX } from './campos-plan.js';
import { beam, box, frame, lathe, noise, quad, shade, xz } from './landmarks-kit.js';

const WOOD = '#775440';
const METAL = '#3e4743';
const LEAVES = ['#687c48', '#829355', '#516a43'];
const ALONG = [0.842, -0.54];
const OUT = [0.54, 0.842];
const grade = (world, x, z) => world.groundAt(x, z) + 0.35;

function fanPalm(m, x, y, z) {
  const trunk = '#927958';
  lathe(m, x, z, [[0.106, y - 0.07], [0.081, y + 0.48], [0.13, y + 0.59]], 7, trunk);
  for (let i = 0; i < 10; i++) {
    const angle = 2.4 * i;
    const u = [Math.cos(angle), Math.sin(angle)];
    const f = frame([x, z], u, [-u[1], u[0]]);
    const len = 0.48 + 0.22 * noise(x + i, z);
    const center = f.at(len * 0.71, y + 0.57 + (i % 3) * 0.15);
    beam(m, [x, y + 0.58, z], center, 0.016, '#687448');
    for (let k = -2; k <= 2; k++) {
      m.tri(center, f.at(len, center[1] + 0.13, k * 0.11),
        f.at(len * 0.94, center[1] + 0.15, (k + 0.8) * 0.11), LEAVES[(i + 2) % 3]);
    }
  }
}

function plantedBed(m, world, { at: [x, z], kind, length = 1.15 }) {
  const y = grade(world, x, z);
  if (kind === 'palm') {
    lathe(m, x, z, [[0.37, y - 0.07], [0.54, y + 0.37], [0.56, y + 0.44],
      [0.46, y + 0.44], [0.44, y + 0.37]], 12, '#a3998a');
    lathe(m, x, z, [[0, y + 0.39], [0.44, y + 0.39]], 12, '#745a44');
    fanPalm(m, x, y + 0.36, z);
    world.addObstacle(x, z, 0.53);
    return;
  }
  const f = frame([x, z], ALONG, OUT);
  const h = length / 2;
  box(m, f, -h, h, y - 0.13, y + 0.29, -0.50, 0.50, '#aaa79d');
  box(m, f, -h - 0.04, h + 0.04, y + 0.25, y + 0.31, -0.53, 0.53, '#b9b6aa');
  box(m, f, -h + 0.08, h - 0.08, y + 0.31, y + 0.326, -0.41, 0.41, '#6d5744');
  for (let s = -h + 0.34; s < h - 0.12; s += 0.49) {
    const [px, py, pz] = f.at(s, y + 0.32, 0.12 * (noise(s, x) - 0.5));
    const height = 0.25 + 0.16 * noise(x, s);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.4 + s;
      const h = height * (0.8 + noise(s, i) * 0.46);
      lathe(m, px + Math.cos(a) * 0.11, pz + Math.sin(a) * 0.11,
        [[0.06, py], [0.14, py + h * 0.58], [0.13, py + h * 0.82], [0, py + h]], 6, LEAVES[i]);
    }
    if (noise(s + 1, z) > 0.55) lathe(m, px + 0.06, pz, [[0.055, py + height - 0.035],
      [0.079, py + height + 0.035], [0.015, py + height + 0.078]], 6, '#b36e70');
    world.addObstacle(px, pz, 0.42);
  }
}

function table(m, world, x, z, angle, { round, umbrella, chairs = 2 }) {
  const y = grade(world, x, z);
  const along = [Math.cos(angle), Math.sin(angle)];
  const f = frame([x, z], along, [-along[1], along[0]]);
  lathe(m, x, z, [[0.24, y + 0.02], [0.21, y + 0.075], [0.065, y + 0.12], [0.065, y + 0.73]],
    8, METAL);
  if (round) lathe(m, x, z, [[0.44, y + 0.72], [0.47, y + 0.75], [0.47, y + 0.80], [0, y + 0.80]], 12, WOOD);
  else box(m, f, -0.44, 0.44, y + 0.74, y + 0.79, -0.43, 0.43, WOOD);
  for (let i = 0; i < chairs; i++) {
    const a = angle + i * Math.PI * 2 / chairs;
    const u = [Math.cos(a), Math.sin(a)];
    const [cx, cz] = [x + 0.75 * u[0], z + 0.75 * u[1]];
    const chair = frame([cx, cz], [-u[1], u[0]], u);
    for (const s of [-0.17, 0.17]) {
      beam(m, chair.at(s, y - 0.03, -0.16), chair.at(s, y + 0.43, -0.14), 0.019, METAL);
      beam(m, chair.at(s, y - 0.03, 0.19), chair.at(s, y + 0.89, 0.26), 0.019, METAL);
    }
    box(m, chair, -0.22, 0.22, y + 0.40, y + 0.45, -0.19, 0.21, WOOD);
    box(m, chair, -0.20, 0.20, y + 0.64, y + 0.85, 0.212, 0.255, WOOD);
  }
  if (umbrella) {
    const roof = [[0, y + 2.6], [0.33, y + 2.61], [1.32, y + 2.29], [1.32, y + 2.19]];
    beam(m, [x, y, z], [x, y + 2.68, z], 0.024, '#5e5b4e');
    lathe(m, x, z, roof, 8, umbrella, { ribs: 0.10, turn: Math.PI / 8 });
  } else {
    lathe(m, x - 0.17, z + 0.06, [[0.08, y + 0.80], [0.063, y + 0.92]], 7, '#aa9e7f');
    lathe(m, x - 0.17, z + 0.06, [[0.04, y + 0.92], [0.08, y + 0.98], [0.02, y + 1.04]], 6, '#84945e');
  }
  world.addObstacle(x, z, 0.48);
}
function fenix(m, world) {
  const { from, to, depth } = FENIX;
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  // El borde medido mira a la calzada. Los postes y las mesas quedan del lado de la plaza.
  const along = [(to[0] - from[0]) / len, (to[1] - from[1]) / len];
  const f = frame(from, along, [along[1], -along[0]]);
  const roof = (s, t) => {
    const [x, , z] = f.at(s, 0, t);
    return f.at(s, grade(world, x, z) + 2.65 + 0.38 * (1 - Math.abs(t * 2 / depth - 1)), t);
  };
  for (let s = 0; s <= len + 0.05; s += len / 5) {
    for (const t of [0.18, depth - 0.16]) {
      const top = roof(s, t);
      const [x, , z] = top;
      beam(m, [x, grade(world, x, z) - 0.12, z], top, 0.052, '#696e62');
      world.addObstacle(x, z, 0.16);
    }
    if (s + len / 5 > len + 0.05) break;
    const e = s + len / 5;
    for (const [a, b] of [[0, depth / 2], [depth / 2, depth]]) {
      quad(m, roof(s, a), roof(e, a), roof(e, b), roof(s, b), shade('#6c8376', 0.89 + 0.14 * noise(s, a)));
    }
    for (const t of [0, depth]) {
      const a = roof(s, t), b = roof(e, t);
      quad(m, a, b, [b[0], b[1] - 0.17, b[2]], [a[0], a[1] - 0.17, a[2]], '#536c5f');
    }
  }
  for (const s of [2.4, 5.2, 8.0, 10.8, 13.6, 16.4]) {
    const [x, z] = xz(f.at(s, 0, 2.8));
    table(m, world, x, z, Math.atan2(-along[0], along[1]), { round: false });
  }
}

export function buildCamposTerraces(m, world) {
  for (const planter of CAMPOS_PLANTERS) plantedBed(m, world, planter);
  const [x, z] = CAMPOS_TREE, y = grade(world, x, z);
  lathe(m, x, z, [[0, y + 0.012], [1.38, y + 0.012]], 14, '#6c5a45');
  lathe(m, x, z, [[1.37, y + 0.016], [1.39, y + 0.14], [1.52, y + 0.14], [1.55, y + 0.017]], 14, '#a9a69a');
  fenix(m, world);
  // Dos franjas pegadas a los locales. La acera que las separa de la calzada queda libre.
  for (const [x, z] of [[36.8, -154.5], [40.3, -156.7], [43.6, -158.7]]) {
    table(m, world, x, z, -0.57, { round: false });
  }
  for (const [x, z, umbrella] of [[46.9, -168.6, '#ddd1b8'], [48.5, -171.1], [51.9, -172.6, '#e3d8c0'], [53.5, -170.3]]) {
    table(m, world, x, z, -0.52, { round: true, umbrella, chairs: 3 });
  }
}
