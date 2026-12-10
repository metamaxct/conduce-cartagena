import * as THREE from '../vendor/three.module.js';
import { box, frame, lathe, mesher, noise, quad, shade } from './landmarks-kit.js';
import { BENCHES, FICUS, FORO, PALMAS, PLAZA } from './san-francisco-plan.js';
import { buildSanFranciscoFacades } from './san-francisco-facades.js';
import { buildSanFranciscoTrees } from './san-francisco-trees.js';

const STONE = '#a8a598';
const TRAVERTINE = '#c9b99d';
const IRON = '#3c3a33';
const LIFT = 0.39;
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const level = (world, x, z) => Math.max(world.heightAt(x, z), world.groundAt(x, z)) + LIFT;

const tilesTexture = () => {
  const size = 128;
  const texels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) {
    const row = z >> 5;
    for (let x = 0; x < size; x++) {
      const u = (x + (row % 2) * 32) % 64;
      const seam = (z % 32 === 0 || u === 0) ? 0.84 : 1;
      const grain = 205 + noise(x * 0.4, z * 0.6) * 26 + noise(Math.floor(x / 4), Math.floor(z / 3)) * 14;
      const i = (z * size + x) * 4;
      texels.set([grain * seam, grain * seam, grain * seam, 255], i);
    }
  }
  const tx = new THREE.DataTexture(texels, size, size);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.magFilter = THREE.LinearFilter;
  tx.minFilter = THREE.LinearMipmapLinearFilter;
  tx.generateMipmaps = true;
  tx.needsUpdate = true;
  return tx;
};

function paving(m, world) {
  const point = ([x, z]) => [x, level(world, x, z), z];
  const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function face(a, b, c) {
    const lengths = [length(a, b), length(b, c), length(c, a)];
    const longest = Math.max(...lengths);
    if (longest > 2.4) {
      const pts = [a, b, c], i = lengths.indexOf(longest);
      const p = pts[i], q = pts[(i + 1) % 3], r = pts[(i + 2) % 3];
      const mid = midpoint(p, q);
      face(p, mid, r);
      face(mid, q, r);
      return;
    }
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3;
    const canopy = Math.max(0, ...FICUS.map((t) => 1 - Math.hypot(x - t.x, z - t.z) / (t.radius * 1.16)));
    const tone = shade(STONE, 0.99 - canopy * 0.18 + noise(x, z) * 0.055);
    m.tri(point(a), point(b), point(c), tone);
  }
  const shape = PLAZA.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, [])) face(PLAZA[a], PLAZA[b], PLAZA[c]);
}

function inlay(m, world, p, q) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const d = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  const f = frame(p, d, [-d[1], d[0]]);
  const n = Math.ceil(len / 0.86);
  const at = (s, side) => {
    const v = f.at(s, 0, side);
    v[1] = level(world, v[0], v[2]) + 0.043;
    return v;
  };
  for (let i = 0; i < n; i++) {
    const a = i * len / n, b = (i + 1) * len / n;
    const color = shade(TRAVERTINE, 0.94 + 0.13 * noise(p[0], i));
    quad(m, at(a, -0.24), at(a, 0.24), at(b, 0.24), at(b, -0.24), color);
  }
}

function treeWell(m, world, x, z, radius, sides) {
  const at = (r, a, up) => {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    return [px, level(world, px, pz) + up, pz];
  };
  for (let i = 0; i < sides; i++) {
    const a = i * Math.PI * 2 / sides, b = (i + 1) * Math.PI * 2 / sides;
    const inner = radius - 0.12;
    m.tri(at(0, a, 0.05), at(inner, a, 0.05), at(inner, b, 0.05), '#71604f');
    quad(m, at(inner, a, 0.09), at(radius, a, 0.09), at(radius, b, 0.09), at(inner, b, 0.09), '#666660');
  }
}

function bench(m, world, x, z, angle) {
  const dir = [Math.cos(angle), Math.sin(angle)];
  const f = frame([x, z], dir, [-dir[1], dir[0]]);
  const y = level(world, x, z);
  for (const s of [-0.86, 0.86]) {
    box(m, f, s - 0.04, s + 0.04, y - 0.03, y + 0.46, -0.25, 0.25, IRON);
    box(m, f, s - 0.038, s + 0.038, y + 0.44, y + 0.85, -0.30, -0.25, IRON);
  }
  for (let i = 0; i < 5; i++) box(m, f, -1.05, 1.05, y + 0.45, y + 0.49, -0.26 + i * 0.108, -0.17 + i * 0.108, '#855f47');
  for (let i = 0; i < 3; i++) box(m, f, -1.05, 1.05, y + 0.6 + i * 0.09, y + 0.672 + i * 0.09, -0.28, -0.23, '#855f47');
  world.addObstacle(x, z, 0.44);
}

function displayBoard(m, world, x, z, angle) {
  const dir = [Math.cos(angle), Math.sin(angle)];
  const f = frame([x, z], dir, [-dir[1], dir[0]]);
  const y = level(world, x, z);
  box(m, f, -0.68, 0.68, y - 0.03, y + 0.97, -0.12, 0.14, '#78685a');
  const board = (s, t, lift = 0) => f.at(s, y + 1.15 - t * 0.39 + lift, t);
  quad(m, board(-1.07, -0.37), board(1.07, -0.37), board(1.07, 0.47), board(-1.07, 0.47), '#453a34');
  quad(m, board(-0.96, -0.31, 0.01), board(0.96, -0.31, 0.01), board(0.96, 0.37, 0.01), board(-0.96, 0.37, 0.01), '#c3b598');
  world.addObstacle(x, z, 0.55);
}

function augustus(m, world) {
  const [x, z] = [113.2, -223.3];
  const y = level(world, x, z);
  const f = frame([x, z], [0.83, -0.56], [0.56, 0.83]);
  box(m, f, -0.76, 0.76, y - 0.02, y + 0.18, -0.70, 0.70, '#9c9284');
  box(m, f, -0.54, 0.54, y + 0.18, y + 1.41, -0.51, 0.51, '#a39989');
  box(m, f, -0.61, 0.61, y + 1.41, y + 1.53, -0.56, 0.56, '#b9afa1');
  box(m, f, -0.38, 0.38, y + 1.53, y + 1.63, -0.32, 0.31, '#d7d2c8');
  const marble = '#ded8cb';
  lathe(m, x, z, [[0.35, y + 1.62], [0.34, y + 1.89], [0.31, y + 2.32],
    [0.40, y + 2.79], [0.43, y + 3.19], [0.34, y + 3.38], [0.14, y + 3.55]], 13, marble, { ribs: 0.17 });
  lathe(m, x - 0.06, z + 0.03, [[0.114, y + 3.44], [0.173, y + 3.60], [0.159, y + 3.83],
    [0.081, y + 3.92], [0, y + 3.94]], 10, marble);
  for (let i = 0; i < 7; i++) {
    const u = -0.34 + i * 0.099;
    m.tri(f.at(u - 0.042, y + 1.64, 0.24), f.at(u + 0.012, y + 2.84, 0.40),
      f.at(u + 0.10, y + 2.76, 0.30), shade(marble, i % 2 ? 0.82 : 1.05));
  }
  world.addObstacle(x, z, 0.62);
}

function label(group, world, text, x, z, width) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ink = canvas.getContext('2d');
  ink.font = '44px Georgia, serif';
  ink.fillStyle = '#514b40';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText(text, 256, 49, 490);
  const tx = new THREE.CanvasTexture(canvas);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  const h = width * 0.147;
  const geometry = new THREE.PlaneGeometry(width, h, Math.ceil(width));
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const u = positions.getX(i), v = positions.getY(i);
    const px = x + u * 0.828 + v * 0.561, pz = z - u * 0.561 + v * 0.828;
    positions.setXYZ(i, px, level(world, px, pz) + 0.06, pz);
  }
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = text;
  group.add(mesh);
}

export function buildSanFrancisco(world, buildings) {
  const group = new THREE.Group();
  group.name = 'Plaza de San Francisco';
  const geometry = mesher(), surface = mesher(2.5), trees = mesher(), facades = mesher();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: tilesTexture() });
  paving(surface, world);
  for (const [p, q] of FORO) inlay(geometry, world, p, q);
  for (const { x, z } of FICUS) treeWell(geometry, world, x, z, 2.45, 20);
  for (const [x, z] of PALMAS) treeWell(geometry, world, x, z, 0.87, 10);
  for (const [x, z, a] of BENCHES) bench(geometry, world, x, z, a);
  for (const [x, z] of [[46.1, -206.9], [83.9, -196.1], [114.7, -233.6], [101.4, -246.3]]) {
    const y = level(world, x, z);
    lathe(geometry, x, z, [[0.15, y], [0.19, y + 0.12], [0.21, y + 0.76], [0.17, y + 0.82],
      [0.14, y + 0.80], [0.14, y + 0.68], [0, y + 0.68]], 10, IRON);
    world.addObstacle(x, z, 0.20);
  }
  displayBoard(geometry, world, 115.3, -224.9, -0.61);
  displayBoard(geometry, world, 93.6, -250.0, -0.61);
  augustus(geometry, world);
  buildSanFranciscoTrees(trees, world);
  buildSanFranciscoFacades(facades, world, buildings);
  for (const [name, bucket, paint] of [
    ['Losas de caliza', surface, stone], ['Huella del foro y mobiliario', geometry, material],
    ['Ficus, pino y palmeras', trees, material], ['Fachadas de San Francisco', facades, material],
  ]) {
    if (!bucket.triangles()) continue;
    const mesh = new THREE.Mesh(bucket.geometry(), paint);
    mesh.name = name;
    group.add(mesh);
  }
  label(group, world, 'PLAZA DE SAN FRANCISCO', 88.4, -211.2, 8.4);
  label(group, world, 'FORUM', 82.4, -226.1, 4.1);
  label(group, world, 'AUGUSTEUM', 116.9, -234.1, 4.7);
  return group;
}
