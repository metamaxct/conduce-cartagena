import * as THREE from '../vendor/three.module.js';
import { frame, lathe, noise, quad, shade } from './landmarks-kit.js';
import { FICUS, PALMAS, PINO_CAMPOS } from './san-francisco-plan.js';

const ico = new THREE.IcosahedronGeometry(1, 1);
const sphere = Array.from(ico.attributes.position.array);
ico.dispose();
const BARK = '#6f5344';
const FOLIAGE = ['#34452b', '#40542e', '#495d34', '#56653b', '#657445'];
const TAU = Math.PI * 2;

export function branch(m, a, b, base, tip, color, sides = 8) {
  const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
  const up = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = up.cross(axis).normalize();
  const v = axis.clone().cross(u).normalize();
  const point = (centre, radius, i) => {
    const ang = TAU * i / sides;
    const a = radius * Math.cos(ang), b = radius * Math.sin(ang);
    return [centre[0] + a * u.x + b * v.x, centre[1] + a * u.y + b * v.y, centre[2] + a * u.z + b * v.z];
  };
  for (let i = 0; i < sides; i++) {
    quad(m, point(a, base, i), point(a, base, i + 1), point(b, tip, i + 1), point(b, tip, i),
      shade(color, 0.83 + noise(a[0], i) * 0.34));
  }
}

export function crown(m, [x, y, z], [rx, ry, rz], seed, palette) {
  for (let i = 0; i < sphere.length; i += 9) {
    const points = [], normals = [];
    for (let j = i; j < i + 9; j += 3) {
      const a = sphere[j], b = sphere[j + 1], c = sphere[j + 2];
      const edge = 0.87 + noise(seed + a * 16.3 + b * 24, c * 42.8) * 0.23;
      points.push([x + a * rx * edge, y + b * ry * edge, z + c * rz * edge]);
      normals.push(new THREE.Vector3(a / rx, b / ry, c / rz).normalize().toArray());
    }
    const up = (sphere[i + 1] + sphere[i + 4] + sphere[i + 7]) / 3;
    const tone = Math.max(0, Math.min(palette.length - 1, Math.floor(2.2 + up * 1.65 + noise(seed, i) - 0.4)));
    m.tri(...points, palette[tone], undefined, normals);
  }
}

export function ficus(m, world, { x, z, height, radius, turn, trunkScale = 1 }) {
  const ground = (x, z) => world.heightAt(x, z) + 0.40;
  const y = ground(x, z);
  const trunk = [[x, y - 0.16, z], [x + 0.14, y + 1.15, z - 0.11],
    [x + 0.39, y + 3.75, z + 0.19], [x + 0.11, y + 6.35, z + 0.51], [x - 0.43, y + 9.1, z + 0.68]];
  for (const point of trunk) point[1] = y + (point[1]-y)*trunkScale;
  const radii = [1.32, 1.05, 0.91, 0.71, 0.47].map((r) => r*trunkScale);
  const lobes = 20;
  const ring = (k, i) => {
    const a = turn + TAU * (i % lobes) / lobes;
    const flute = i % 2 === 0 ? 1.21 : 0.84;
    const r = radii[k] * flute * (0.89 + 0.22 * noise(x + i % lobes, z));
    const [cx, cy, cz] = trunk[k];
    return [cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r * 0.88];
  };
  for (let k = 1; k < trunk.length; k++) {
    for (let i = 0; i < lobes; i++) {
      quad(m, ring(k - 1, i), ring(k - 1, i + 1), ring(k, i + 1), ring(k, i),
        shade(BARK, 0.78 + noise(x + i, 2) * 0.47));
    }
  }

  for (let i = 0; i < 10; i++) {
    const angle = turn + i * TAU / 10 + 0.20 * noise(x, i);
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const length = 1.9 + noise(z, i) * 1.0;
    const root = [x + dx * length, ground(x + dx * length, z + dz * length) - 0.055, z + dz * length];
    const middle = [x + dx * 1.55, y + 0.39 + 0.30 * noise(x, i), z + dz * 1.55];
    const shoulder = [x + dx * 0.78, y + 1.6 + noise(z, i) * 1.35, z + dz * 0.78];
    branch(m, shoulder, middle, 0.37, 0.29, BARK, 7);
    branch(m, middle, root, 0.29, 0.075, BARK, 6);
  }

  for (let i = 0; i < 7; i++) {
    const a = turn + i * TAU / 7 + 0.28 * noise(x, i + 5);
    const dx = Math.cos(a), dz = Math.sin(a);
    const length = radius * (0.56 + 0.19 * noise(z, i));
    const start = trunk[2 + i % 2];
    const elbow = [x + dx * length * 0.53, y + height * (0.45 + 0.06 * noise(i, x)), z + dz * length * 0.53];
    const end = [x + dx * length, y + height * (0.57 + 0.09 * noise(x, i)), z + dz * length];
    branch(m, start, elbow, 0.58 - i * 0.033, 0.29, BARK);
    branch(m, elbow, end, 0.30, 0.10, BARK, 7);
    for (let j = 0; j < 3; j++) {
      const angle = a + (j - 1) * 0.73;
      const heightJitter = noise(i + j * 7, z);
      const tip = [end[0] + Math.cos(angle) * radius * 0.20,
        end[1] + 1.1 + heightJitter * 2, end[2] + Math.sin(angle) * radius * 0.20];
      branch(m, j === 1 ? elbow : end, tip, 0.17, 0.035, BARK, 5);
      if (i % 3 === 0 && j === 1) {
        const rx = end[0] - 0.33, rz = end[2] + 0.32;
        const bend = [rx, y + 2.4, rz];
        branch(m, end, bend, 0.11, 0.085, '#796252', 5);
        branch(m, bend, [rx + 0.21, ground(rx, rz), rz - 0.19], 0.085, 0.07, '#796252', 5);
      }
      const size = radius * (0.24 + 0.11 * noise(i, j + x));
      crown(m, tip, [size, size * (0.60 + heightJitter * 0.27), size * 0.87], x + i * 3 + j, FOLIAGE);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = turn + i * TAU / 7;
    const r = radius * (0.23 + noise(z, i) * 0.26);
    const top = [x + Math.cos(a) * r, y + height * (0.78 + 0.07 * noise(i, x)), z + Math.sin(a) * r];
    const size = radius * (0.33 + noise(x, i) * 0.09);
    branch(m, trunk[4], top, 0.34, 0.075, BARK, 6);
    crown(m, top, [size, size * 0.65, size * 0.88], z + i, FOLIAGE);
  }
  world.addObstacle(x, z, 1.46*trunkScale);
}

function pine(m, world, { x, z, height, radius }) {
  const y = world.heightAt(x, z) + 0.35;
  const elbow = [x + 0.68, y + 10, z + 0.56];
  const top = [x + 1.44, y + height * 0.93, z - 0.16];
  branch(m, [x, y, z], elbow, 0.49, 0.31, '#784f36');
  branch(m, elbow, top, 0.31, 0.13, '#784f36');
  for (let i = 0; i < 8; i++) {
    const a = i * 2.399;
    const r = radius * (0.31 + noise(x, i) * 0.46);
    const end = [top[0] + Math.cos(a) * r, top[1] + (noise(i, z) - 0.65) * 3.2, top[2] + Math.sin(a) * r];
    branch(m, elbow, end, 0.12, 0.025, '#784f36', 6);
    crown(m, end, [2.5, 1.1 + noise(x, i) * 0.7, 2.3], i, ['#3b4b37', '#455e47', '#507054', '#657755', '#6c875d']);
  }
  world.addObstacle(x, z, 0.52);
}

function palm(m, world, x, z, height) {
  const y = world.heightAt(x, z) + 0.36;
  lathe(m, x, z, [[0.38, y - 0.07], [0.29, y + 0.55], [0.23, y + height - 0.72],
    [0.37, y + height - 0.4], [0.26, y + height]], 9, '#7b6a51', { ribs: 0.08 });
  for (let i = 0; i < 17; i++) {
    const a = i * 2.399 + x;
    const d = [Math.cos(a), Math.sin(a)];
    const f = frame([x, z], d, [-d[1], d[0]]);
    const span = 2.2 + 1.35 * noise(x, i), rise = 0.3 + 1.6 * noise(z, i);
    const point = (t, side) => f.at(t * span, y + height + rise * Math.sin(t * Math.PI) - t * t * 1.45, side);
    for (let j = 0; j < 7; j++) {
      const t = j / 7, end = (j + 1) / 7;
      const width = 0.20 * Math.sin(end * Math.PI) + 0.055;
      const p = point(t, 0), q = point(end, 0);
      m.tri(p, point(end, -width), q, '#526b41');
      m.tri(p, q, point(end, width), '#637947');
    }
  }
  world.addObstacle(x, z, 0.32);
}

export function buildSanFranciscoTrees(m, world) {
  for (const tree of FICUS) ficus(m, world, tree);
  pine(m, world, PINO_CAMPOS);
  for (const [x, z, height] of PALMAS) palm(m, world, x, z, height);
}
