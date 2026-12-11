import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { drawSign } from './elevations.js';
import { balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { arch, box, cap, disc, edgesOf, frame, inset, mesher, pitched, slab, wall } from './landmarks-kit.js';

const STONE = '#ddd2b9';
const TILE = '#88563b';
const IRON = '#393b39';

function block(m, ring, bottom, top, color, roof = color) {
  for (const { f, len } of edgesOf(ring)) wall(m, f, 0, len, bottom, top, color);
  cap(m, ring, top, roof);
}

function factory(m, _group, p, y) {
  const brick = '#b99873', glass = '#526359', plinth = '#676663';
  const main = [p[1], p[2], p[3], [-860.7, -1581.67], [-835.08, -1517.44]];
  const annex = [main[4], main[3], p[5], p[6], p[0]];
  const [south, west, corner] = edgesOf(main);
  const eave = y + 8.6;
  const ridge = y + 12.35;
  const mid = south.f.at(south.len / 2, 0);
  const [x, , z] = mid;
  const [dx, dz] = west.along;
  pitched(m, m, main, [x, z], [x + dx, z + dz], y - 0.3, eave, ridge, TILE, brick);
  block(m, annex, y - 0.3, y + 7.4, '#d4cbb4', '#676761');
  for (const { f, len } of edgesOf(main)) {
    wall(m, f, 0, len, y - 0.15, y + 1.15, plinth, 0.018);
    moulding(m, f, 0, len, eave - 0.12, 0.42, STONE);
    moulding(m, f, 0, len, y + 1.17, 0.16, STONE);
  }
  // En la Alameda se alternan las pilastras de piedra, los huecos grandes
  // de la nave, las parejas de ventanas altas y los respiraderos del zócalo.
  for (const [edge, count] of [[west, 10], [corner, 1], [edgesOf(main)[3], 3]]) {
    const { f, len } = edge;
    const pitch = len / count;
    for (let i = 0; i < count; i++) {
      const s = pitch * (i + 0.5), w = Math.min(2.6, pitch * 0.54);
      box(m, f, s - w / 2 - 0.27, s + w / 2 + 0.27, y + 1.2, y + 5.85, 0.018, 0.108, STONE);
      windowFrame(m, f, s, y + 1.34, w, 4.1, STONE, { curved: true, depth: 0.12, glass });
      box(m, f, s - w / 2 + 0.02, s + w / 2 - 0.02, y + 1.37, y + 2.98, 0.13, 0.153, '#564b40');
      windowFrame(m, f, s, y + 0.12, 1.28, 0.78, plinth, { curved: true, depth: 0.03 });
      for (const offset of [-0.47, 0.47]) {
        windowFrame(m, f, s + offset, y + 6.32, 0.62, 1.57, STONE, { curved: true, glass });
      }
      const left = pitch * i;
      box(m, f, left + 0.04, left + 0.37, y + 1.15, eave, 0.03, 0.23, STONE);
      if (i % 3 === 0) carvedCrest(m, f, left + 0.41, y + 6.1, 0.84, STONE, 0.245);
    }
    moulding(m, f, 0, len, y + 6.05, 0.24, STONE);
  }

  const f = south.f, center = south.len / 2, half = south.len / 2;
  const skyline = [[0, eave], [half - 2.55, ridge + 0.14], [half - 2.55, ridge + 1.6],
    [half + 2.55, ridge + 1.6], [half + 2.55, ridge + 0.14], [south.len, eave]];
  slab(m, f, [[0, eave - 0.14], [south.len, eave - 0.14], ...skyline.slice().reverse()], -0.39, 0.14, brick);
  for (let i = 1; i < skyline.length; i++) {
    const [a, b] = skyline.slice(i - 1, i + 1);
    slab(m, f, [a, b, [b[0], b[1] + 0.23], [a[0], a[1] + 0.23]], -0.47, 0.32, STONE);
  }
  const eye = y + 9.18;
  arch(m, f, center, eye, 1.15, 1.52, 0.12, 0.36, STONE, 20, true);
  disc(m, f, center, eye, 1.17, 0.18, '#424b45', 20);
  wall(m, f, center - 0.049, center + 0.049, eye - 1.13, eye + 1.13, STONE, 0.21);
  wall(m, f, center - 1.13, center + 1.13, eye - 0.049, eye + 0.049, STONE, 0.21);
  for (const s of [0.31, center - 2.55, center + 2.55, south.len - 0.31]) {
    const top = s < 1 || s > south.len - 1 ? eave + 0.78 : ridge + 2.22;
    box(m, f, s - 0.26, s + 0.26, s < 1 || s > south.len - 1 ? y : ridge - 1.5, top, -0.3, 0.47, STONE);
    moulding(m, f, s - 0.37, s + 0.37, top, 0.57, STONE);
  }
  for (const v of [2.4, 3.8, 5.4, 6.75]) moulding(m, f, 0, south.len, y + v, 0.105, STONE);
  windowFrame(m, f, center, y + 0.03, 3.9, 5.4, STONE, { curved: true, depth: 0.18, glass: '#476551' });
  const entry = edgesOf(annex).at(-1);
  windowFrame(m, entry.f, entry.len / 2, y + 0.05, 3.5, 5.5, STONE, { curved: true, glass: '#476551' });
}

function hospital(m, _group, p, y) {
  const ochre = '#bdab76', limestone = '#e6e1d3', glass = '#4d5b54';
  const [front] = edgesOf(p);
  const sideA = [-586.3, -918.0], sideB = [-579.6, -900.2];
  const villa = [p[0], p[1], sideB, sideA];
  const eave = y + 7.14;
  const ridge = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  pitched(m, m, villa, ridge(p[0], sideA), ridge(p[1], sideB), y - 0.3, eave, y + 9.4, TILE, ochre);
  block(m, [sideA, ...p.slice(3, 12), [-579.9, -926.1]], y - 0.3, y + 6.55, ochre, '#a49e8c');
  block(m, [p[12], p[13], p[14], p[15]], y - 0.3, y + 4.1, '#bbac8c', '#9c9688');
  const tower = [[-575.52, -913.42], [-562.35, -918.52], [-555.89, -901.94], [-569.03, -896.73]];
  block(m, tower, y - 0.3, y + 24.2, '#cbbb94', '#a8a195');
  for (const { f, len } of edgesOf(tower)) {
    for (let level = 0; level < 6; level++) {
      const low = y + 7.6 + level * 2.68;
      wall(m, f, 0.75, len - 0.75, low - 0.17, low + 1.4, '#d4ccba', 0.04);
      for (const u of [0.22, 0.42, 0.63, 0.81]) windowFrame(m, f, len * u, low, 1.18, 1.21, limestone, { glass, depth: 0.05 });
    }
  }
  for (const { f, len } of edgesOf(villa)) {
    moulding(m, f, 0, len, eave - 0.08, 0.34, limestone);
    for (const w of [0.25, len - 0.25]) box(m, f, w - 0.24, w + 0.24, y, eave, 0, 0.25, limestone);
  }
  const { f, len } = front;
  const s = len / 2;
  for (const sign of [-1, 1]) {
    const x = s + sign * len * 0.29;
    gallery(m, f, x, y + 0.67, 2.6, 2.42, limestone, glass);
    windowFrame(m, f, x - 0.54, y + 3.47, 0.79, 2.06, limestone, { glass });
    windowFrame(m, f, x + 0.54, y + 3.47, 0.79, 2.06, limestone, { glass });
    balcony(m, f, x, y + 3.43, 2.65, 0.83, limestone, IRON);
    carvedCrest(m, f, x, y + 5.81, 1.55, limestone, 0.15);
  }
  for (const edge of [edgesOf(villa)[1], edgesOf(villa)[3]]) {
    for (const u of [0.23, 0.5, 0.77]) {
      windowFrame(m, edge.f, edge.len * u, y + 1.1, 1.07, 1.9, limestone, { glass });
      windowFrame(m, edge.f, edge.len * u, y + 3.5, 1.07, 2.13, limestone, { glass });
      carvedCrest(m, edge.f, edge.len * u, y + 5.93, 1.25, limestone, 0.15);
    }
  }
  const peak = y + 10.77;
  slab(m, f, [[s - 2.25, y], [s + 2.25, y], [s + 2.25, peak - 1.5], [s, peak],
    [s - 2.25, peak - 1.5]], -1.15, 0.29, limestone);
  for (const side of [-1, 1]) {
    const x = s + side * 2.13;
    for (let level = 0; level < 9; level++) {
      box(m, f, x - 0.34, x + 0.34, y + level * 0.98, y + level * 0.98 + 0.92, 0.28, 0.47, limestone);
    }
  }
  windowFrame(m, f, s, y + 0.02, 2.24, 2.74, limestone, { glass, depth: 0.35 });
  windowFrame(m, f, s, y + 3.47, 1.28, 2.25, limestone, { glass, depth: 0.35 });
  windowFrame(m, f, s, y + 7.22, 2.46, 2.12, limestone, { curved: true, glass, depth: 0.35 });
  balcony(m, f, s, y + 3.37, 2.45, 0.85, limestone, limestone, true);
  carvedCrest(m, f, s, y + 6.32, 1.72, limestone, 0.40);
  box(m, f, s - 1.42, s + 1.42, y + 2.78, y + 2.91, 0.27, 1.44, IRON);
  box(m, f, s - 0.51, s + 0.51, peak - 0.05, peak + 0.30, -0.12, 0.39, limestone);

  // La verja separa el patio del antiguo hospital de la acera de la Alameda.
  const rail = 12.3, a = -4.1, b = len + 5.2;
  for (const x of [a, s - 1.85, s + 1.85, b]) {
    box(m, f, x - 0.24, x + 0.24, y - 0.28, y + 1.91, rail - 0.21, rail + 0.21, '#aeaba2');
    box(m, f, x - 0.33, x + 0.33, y + 1.89, y + 2.03, rail - 0.28, rail + 0.28, limestone);
  }
  for (const v of [0.24, 1.35]) wall(m, f, a, b, y + v, y + v + 0.046, IRON, rail);
  for (let x = a; x < b; x += 0.22) wall(m, f, x, x + 0.025, y + 0.18, y + 1.52, IRON, rail);
}

function store(m, group, p, y) {
  const stone = '#ccc3b8', corner = '#a09288', teal = '#467b85', joints = '#897f79';
  const base = y + 4.55, height = 28.7;
  const steps = [0, 3.78, 7.56, 11.34, 15.12, 18.90, 22.68];
  const perimeter = edgesOf(p);
  block(m, p, y - 0.45, y + height, stone, '#9a9893');
  block(m, inset(p, -0.74), base - 0.18, base + 0.31, '#a7a29a');
  for (const [i, { f, len }] of perimeter.entries()) {
    const curved = (i >= 31 && i <= 38) || (i >= 12 && i <= 15);
    const glass = i === 4 || i === 19 || i === 24 || i === 40;
    const entry = i === 6 || i === 16 || i === 39 || i === 42;
    const top = y + height;
    wall(m, f, 0, len, y - 0.05, base, '#55534e', 0.025);
    wall(m, f, 0, len, base, top, glass ? teal : curved ? corner : stone, 0.045);
    for (const step of steps) {
      wall(m, f, 0, len, base + step, base + step + 0.066, glass ? '#afbfbd' : joints, 0.051);
    }
    if (glass || curved) {
      for (let v = base + 0.66; v < top - 0.38; v += glass ? 0.67 : 1.19) {
        wall(m, f, 0, len, v, v + (glass ? 0.031 : 0.17), glass ? '#9aabad' : '#655e5a', 0.057);
      }
    }
    const bays = Math.ceil(len / 15);
    for (let j = 1; j < bays; j++) {
      const x = len * j / bays;
      wall(m, f, x - 0.10, x + 0.10, base, top, joints, 0.056);
    }
    if (len > 4) {
      box(m, f, 0, len, top - 0.27, top, 0, 0.18, '#696864');
    }
    if (entry) {
      const s = len / 2;
      const width = Math.min(len - 1.1, 10.5);
      box(m, f, s - width / 2, s + width / 2, y + 0.02, base - 1.18, 0.04, 0.10, '#394a4e');
      box(m, f, s - width / 2, s + width / 2, base - 1.18, base - 0.28, 0.04, 0.11, '#1c644d');
      for (let j = 1; j < 6; j++) {
        const x = s - width / 2 + width * j / 6;
        wall(m, f, x - 0.032, x + 0.032, y + 0.04, base - 1.19, '#879995', 0.13);
      }
      drawSign(group, f, s, base - 0.68, width - 0.42, 'El Corte Inglés', '#f2ede1', { height: 0.78, depth: 0.17 });
    }
    if ([6, 16, 28, 39].includes(i)) {
      drawSign(group, f, len * 0.53, top - 2.9, Math.min(len * 0.88, 23), 'El Corte Inglés', '#21644f', { height: 2.3 });
    }
  }
  for (const [x, z, h] of [[-783, -1547, 2.2], [-783, -1562, 1.5], [-796, -1564, 1.9], [-764, -1543, 2.4]]) {
    const f = frame([x, z], [0.93, -0.36], [0.36, 0.93]);
    box(m, f, -5, 5, y + height, y + height + h, -4, 4, '#b7b3a5');
  }
}

function serviceStation(m, group, p, y) {
  const { f, len } = edgesOf(p)[1];
  box(m, f, 0.1, len - 0.1, y + 3.96, y + 4.56, -9.1, 0.39, '#e1d8c6');
  box(m, f, 0.1, len - 0.1, y + 4.42, y + 5.08, -9.1, 0.42, '#4e4b46');
  box(m, f, 0.1, len - 0.1, y + 4.38, y + 4.47, -9.1, 0.44, '#ea9c2a');
  for (const s of [2.15, len - 2.15]) {
    box(m, f, s - 0.24, s + 0.24, y, y + 3.97, -4.5, -4.02, '#d8d0bc');
    box(m, f, s - 0.53, s + 0.5, y, y + 1.48, -3.95, -3.35, '#d8d1c5');
    box(m, f, s - 0.27, s + 0.27, y + 0.92, y + 1.39, -3.34, -3.31, '#444a49');
  }
  box(m, f, 1.12, len - 1.18, y - 0.26, y + 3.95, -10.3, -7, '#c3b9a2');
  for (const s of [3.1, 6.8, 10.4]) windowFrame(m, f, s, y + 0.15, 2.25, 2.68, '#b8b2a1', { depth: -6.94 });
  drawSign(group, f, len / 2, y + 4.77, 7, 'REPSOL', '#f7f3e8', { height: 0.72, depth: 0.46 });
}

const BUILDINGS = {
  w48960440: ['Fábrica de la Luz', factory],
  w48960439: ['El Corte Inglés', store],
  w342737491: ['Antiguo Hospital de la Cruz Roja', hospital],
  w1453414718: ['Estación de servicio de Plaza de España', serviceStation],
};

export function alamedaBuildings(world) {
  return world.data.buildings.flatMap(({ id, gone }, i) => BUILDINGS[id] && !gone ? [i] : []);
}

export function buildAlamedaBuildings(world, buildings) {
  const group = new THREE.Group();
  group.name = 'Edificios singulares de Plaza de España y Alameda';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const index of buildings) {
    const building = world.data.buildings[index];
    const [name, draw] = BUILDINGS[building.id];
    const m = mesher();
    const { low } = buildingSpan(world, building);
    draw(m, group, building.p, low);
    const mesh = new THREE.Mesh(m.geometry().deleteAttribute('uv'), material);
    mesh.name = name;
    group.add(mesh);
  }
  return group;
}
