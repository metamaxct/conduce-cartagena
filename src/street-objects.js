import * as THREE from '../vendor/three.module.js';
import { buildCamposTerraces } from './campos-terraces.js';
import { CENTRAL_STREET_OBJECTS, PUERTA_SERRETA_GARDEN } from './casco-central-plan.js';
import { AMERICA_MEDIANS } from './america-plan.js';
import { beam, box, cap, frame, lathe, mesher, noise, quad, xz } from './landmarks-kit.js';
import { ALFONSO_XIII_PLANTING, isTrafficStreet, STREET_TREES } from './street-plan.js';
import { byTile } from './tiles.js';
import { SEA_LIMIT } from './world.js';

const WHITE = '#eeebe2';
const WOOD = '#835e46';
const STEEL = '#414746';
const STONE = '#c9c1ae';

// Huellas leídas en planta, en la plaza y en las dos alineaciones junto a la dársena.
export const PORT_PERGOLAS = {
  slats: [
    { from: [71.3, 255.1], to: [127.7, 252.6], bays: 14 },
    { from: [71.3, 255.1], to: [72.5, 283.1], bays: 7, joined: true },
    { from: [127.7, 252.6], to: [129, 281.1], bays: 7, joined: true },
  ],
  sails: [
    { from: [3.7, 295.6], to: [82.6, 292.0], bays: 12 },
    { from: [118.2, 290.3], to: [198.0, 286.6], bays: 12 },
  ],
};

const PHOTO_SEATS = [
  // Grupos entre los alcorques de las velas. Los bancos del ARQUA están en OSM.
  [11.6, 304.6, 'bench'], [26, 304.0, 'bench'], [51.6, 303.2, 'bench'], [75.2, 302.3, 'bench'],
  [135.2, 300.2, 'bench'], [152.6, 299.0, 'bench'], [170.3, 298.2, 'bench'], [188.3, 297.6, 'bench'],
];

const PHOTO_PLANTERS = [
  // Jardineras bajas de esquina en la dársena y maceteros del casco comercial.
  [47.3, 267.4, 'planter'], [148, 278.2, 'planter'], [198.3, 281.9, 'planter'],
  [-77.1, 72.7, 'pot'], [-67.8, 77.0, 'pot'], [-182.8, -197.4, 'pot'],
  [-247.8, -286.3, 'pot'], [-268.3, -321.3, 'pot'], [-283.4, -337.4, 'pot'],
  [-365.2, -435.6, 'pot'], [-447.5, -509.6, 'pot'], [-485.6, -550.3, 'pot'],
  [632.3, -418.2, 'stonePlanter'], [596.9, -398.4, 'stonePlanter'],
];

const inPort = (x, z) => x >= -151 && x <= 702 && z >= 245 && z <= 315;
const byGround = (world, x, z) => world.groundAt(x, z) + 0.18;

function frameBetween(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { f: frame(a, u, [-u[1], u[0]]), len };
}

function pillar(m, f, s, t, y, top, half, color = WHITE) {
  box(m, f, s - half, s + half, y, top, t - half, t + half, color);
}

function foliage(m, x, y, z, size, seed, flower = false) {
  const tones = ['#647b4c', '#839059', '#557346', '#79895e'];
  for (let i = 0; i < 3; i++) {
    const r = size * (0.63 + 0.36 * noise(seed, i));
    const angle = i * 2.4 + seed;
    const cx = x + Math.sin(angle) * size * 0.5;
    const cz = z + Math.cos(angle) * size * 0.5;
    const cy = y + noise(seed + 3, i) * size * 0.45;
    lathe(m, cx, cz, [[0, cy - r * 0.85], [r * 0.75, cy - r * 0.54], [r, cy + r * 0.22],
      [0, cy + r * 0.78]], 6, tones[(i + Math.floor(seed)) % tones.length]);
    if (flower) {
      lathe(m, cx, cz, [[0.065, cy + r * 0.54], [0.105, cy + r * 0.69], [0, cy + r * 0.78]], 5, '#ab515e');
    }
  }
}

function slattedPergola(m, world, { from, to, bays, joined }) {
  const { f, len } = frameBetween(from, to);
  const y = byGround(world, ...from);
  const roof = y + 3.05;
  const depth = 1.86;
  const step = len / bays;
  for (const t of [-depth, depth]) {
    box(m, f, -0.035, len + 0.035, roof - 0.11, roof + 0.07, t - 0.095, t + 0.095, WHITE);
  }
  for (let i = 0; i <= bays; i++) {
    const s = i * step;
    box(m, f, s - 0.065, s + 0.065, roof - 0.105, roof + 0.07, -depth, depth, WHITE);
    for (const t of [-depth, depth]) {
      const xy = xz(f.at(s, 0, t));
      const base = byGround(world, ...xy);
      // Los marcos quedan unidos. En las esquinas el poste lo aporta el tramo anterior.
      if (i !== 0 || !joined) {
        pillar(m, f, s, t, base - 0.04, roof, 0.10);
        world.addObstacle(...xy, 0.19);
      }
    }
    if (i === bays) continue;
    box(m, f, s, s + step, roof - 0.03, roof + 0.05, -0.055, 0.055, WHITE);
    for (const side of [-1, 1]) {
      const low = Math.min(0, side * depth), high = Math.max(0, side * depth);
      if ((i + (side > 0 ? 1 : 0)) % 3 === 0) {
        box(m, f, s + 0.16, s + step - 0.16, roof - 0.43, roof - 0.07, low + 0.09, high - 0.10, '#dfded5');
        for (let k = 1; k < 5; k++) {
          const [x, , z] = f.at(s + k * step / 5, roof, side * (depth - 0.14));
          foliage(m, x, roof - 0.42, z, 0.34, i * 9 + k, k % 2 === 0);
        }
      } else {
        for (let t = low + 0.12; t < high - 0.06; t += 0.151) {
          box(m, f, s + 0.085, s + step - 0.085, roof - 0.02, roof + 0.035, t, t + 0.055, WOOD);
        }
      }
    }
    if (i % 3 === 1) {
      box(m, f, s + 0.06, s + 1.9, y + 0.33, y + 0.48, -depth - 0.06, -depth + 0.43, WOOD);
    }
  }
}

function sailingPergola(m, fabric, world, { from, to, bays }) {
  const { f, len } = frameBetween(from, to);
  const step = len / bays;
  const height = 3.25;
  const roof = (s, t, delta = 0) => {
    const [x, , z] = f.at(s, 0, t);
    return [x, byGround(world, x, z) + height + delta, z];
  };
  for (let i = 0; i <= bays; i++) {
    const s = i * step;
    const [x, , z] = f.at(s, 0);
    const y = byGround(world, x, z);
    for (const gap of [-0.11, 0.11]) {
      pillar(m, f, s + gap, 0, y - 0.09, y + 1.42, 0.055);
      beam(m, f.at(s + gap, y + 1.38), roof(s + Math.sign(gap) * 0.57, 0), 0.054, WHITE);
    }
    world.addObstacle(x, z, 0.25);
    const cross = i % 2 === 0 ? 3.95 : 4.65;
    beam(m, f.at(s, y + 1.28), roof(s, cross, 0.42), 0.071, WHITE);
    beam(m, roof(s, 0), roof(s, cross, 0.42), 0.047, WHITE);
    if (i === bays) continue;
    const tip = roof(s + step / 2, i % 2 === 0 ? 4.67 : 4.05, 0.35);
    const rootA = roof(s + 0.09, 0.07), rootB = roof(s + step - 0.09, 0.07);
    const centre = roof(s + step / 2, 1.95, -0.22);
    const hemA = [tip[0] * 0.48 + rootA[0] * 0.52, tip[1] * 0.48 + rootA[1] * 0.52 - 0.17, tip[2] * 0.48 + rootA[2] * 0.52];
    const hemB = [tip[0] * 0.48 + rootB[0] * 0.52, tip[1] * 0.48 + rootB[1] * 0.52 - 0.17, tip[2] * 0.48 + rootB[2] * 0.52];
    for (const [a, b] of [[rootA, hemA], [hemA, tip], [tip, hemB], [hemB, rootB], [rootB, rootA]]) {
      fabric.tri(a, b, centre, i % 2 === 0 ? '#f2eee2' : '#e5e0d2');
    }
    beam(m, roof(s, 0), roof(s + step, 0), 0.047, WHITE);
  }
}

function leafStyle(x, z, palm, axis) {
  if (palm) return 'fan';
  if (axis === 'alameda' || axis === 'xiii') return noise(x, z) > 0.30 ? 'laurel' : 'broad';
  return 'broad';
}

export function streetVegetation(world, plan) {
  const out = [];
  const add = (x, z, kind, scale) => {
    if (out.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 2.3)) return;
    out.push({ x, z, kind, palm: kind === 'date' || kind === 'fan', scale: scale * (0.92 + 0.16 * noise(x, z)) });
  };
  for (const [kind, points] of Object.entries(STREET_TREES)) {
    for (const [x, z] of points) if (plan.managesTrees(x, z)) add(x, z, kind, 0.96);
  }
  for (const [x, z, palm] of world.data.extras?.trees ?? []) {
    const hit = plan.at(x, z, 5);
    if ((!hit && !plan.managesTrees(x, z)) || inPort(x, z)) continue;
    const axis = hit?.run.axis ?? 'este';
    const kind = leafStyle(x, z, palm, axis);
    const size = kind === 'laurel' ? (axis === 'alameda' ? 0.94 : 0.75) : 0.92;
    add(x, z, kind, size);
  }
  return out;
}

function bench(m, f, y, { half, backrest, concrete }) {
  const supportCount = Math.ceil(half);
  for (let i = 0; i <= supportCount; i++) {
    const s = (half - 0.22) * (2 * i / supportCount - 1);
    const leg = concrete ? 0.13 : 0.071;
    box(m, f, s - leg, s + leg, y - 0.09, y + 0.48, -0.18, 0.25, concrete ? STONE : STEEL);
    if (backrest) beam(m, f.at(s, y + 0.42, -0.21), f.at(s, y + 0.89, -0.29), 0.028, STEEL);
  }
  if (concrete) {
    box(m, f, -half, half, y + 0.40, y + 0.52, -0.30, 0.33, STONE);
  } else {
    for (let i = 0; i < 5; i++) {
      box(m, f, -half, half, y + 0.43, y + 0.48, -0.22 + i * 0.102, -0.132 + i * 0.102, WOOD);
    }
  }
  if (backrest) {
    for (let i = 0; i < 3; i++) {
      box(m, f, -half, half, y + 0.62 + i * 0.088, y + 0.696 + i * 0.088, -0.31, -0.268, WOOD);
    }
  }
}

function planter(m, f, x, y, z, kind) {
  if (kind === 'pot') {
    lathe(m, x, z, [[0.25, y - 0.038], [0.38, y + 0.56], [0.41, y + 0.57], [0.41, y + 0.67],
      [0.34, y + 0.67], [0.34, y + 0.57], [0, y + 0.55]], 10, '#8e7560');
    foliage(m, x, y + 0.86, z, 0.44, Math.abs(x), true);
  } else {
    box(m, f, -1.02, 1.02, y - 0.07, y + 0.56, -0.58, 0.58, kind === 'stonePlanter' ? STONE : WOOD);
    box(m, f, -0.91, 0.91, y + 0.55, y + 0.576, -0.48, 0.48, '#75664f');
    for (const s of [-0.59, 0, 0.59]) {
      const p = f.at(s, y + 0.78, 0);
      foliage(m, ...p, 0.38, Math.abs(x) + s + 1, true);
    }
  }
}

export function addEditorFurniture(mesh, frame, kind, x, y, z) {
  if (kind === 'bench') bench(mesh, frame, y, { half: 0.92, backrest: true, concrete: false });
  if (kind === 'planter') planter(mesh, frame, x, y, z, 'planter');
}

function inCarriageway(world, plan, x, z, margin) {
  const hit = world.nearestRoad(x, z, 0);
  return hit && isTrafficStreet(hit.road) && hit.d < plan.halfLane(hit.road) + margin;
}

function puertaSerretaGarden(m, world) {
  const ring = PUERTA_SERRETA_GARDEN;
  const base = world.heightAt(0, -475);
  cap(m, ring, base + 0.22, '#718057');
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const point = ([x, z], y) => [x, y, z];
    quad(m, point(a, world.heightAt(...a) - 0.03), point(b, world.heightAt(...b) - 0.03),
      point(b, base + 0.30), point(a, base + 0.30), STONE);
  }
  for (const [i, [x, z]] of [[-8.6, -472.5], [-6.6, -482.7], [-2.9, -484.0], [1.4, -483.2],
    [6.8, -480.1], [10.4, -475.7], [9.6, -472.0], [3.7, -469.4], [-1.6, -468.3]].entries()) {
    foliage(m, x, base + 0.50, z, 0.65, i + 5);
  }
}

export function buildStreetObjects(world, plan, mapped = []) {
  const group = new THREE.Group();
  group.name = 'Mobiliario urbano y pérgolas';
  const lattice = mesher(), sails = mesher(), fabric = mesher();
  for (const line of PORT_PERGOLAS.slats) slattedPergola(lattice, world, line);
  for (const line of PORT_PERGOLAS.sails) sailingPergola(sails, fabric, world, line);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const add = (name, m) => {
    if (!m.triangles()) return;
    const mesh = new THREE.Mesh(m.geometry().deleteAttribute('uv'), material);
    mesh.name = name;
    group.add(mesh);
  };
  add('Pérgolas de Cartagenas del Mundo', lattice);
  add('Pórticos del paseo Alfonso XII', sails);
  add('Velas del paseo Alfonso XII', fabric);
  const campos = mesher();
  buildCamposTerraces(campos, world);
  add('Terrazas y jardineras de Campos y San Francisco', campos);
  const serreta = mesher();
  puertaSerretaGarden(serreta, world);
  add('Parterre de Puerta de la Serreta', serreta);
  const america = mesher();
  for (const [a, b, half] of AMERICA_MEDIANS) {
    const { f, len } = frameBetween(a, b);
    for (let s = 0; s < len; s += 3) {
      const end = Math.min(len, s + 3);
      const level = (s, t) => {
        const [x, z] = xz(f.at(s, 0, t));
        return world.groundAt(x, z);
      };
      for (const t of [-half, half]) {
        const y0 = level(s, t), y1 = level(end, t);
        const rise = (p) => Math.min(p / 1.4, (len - p) / 1.4, 1) * 0.50 + 0.19;
        quad(america, f.at(s, y0 - 0.08, t), f.at(end, y1 - 0.08, t),
          f.at(end, y1 + rise(end), t), f.at(s, y0 + rise(s), t), '#c9b6a1');
      }
      const [x, z] = xz(f.at((s + end) / 2, 0));
      const h = (p, t) => f.at(p, level(p, t) + 0.46, t);
      quad(america, h(s, -half), h(end, -half), h(end, half), h(s, half), '#747354');
      foliage(america, x, level((s + end) / 2, 0) + 0.48, z, 0.47, x, true);
    }
  }
  add('Jardineras de la avenida de América', america);

  const tiles = byTile(mesher);
  for (const [a, b] of ALFONSO_XIII_PLANTING) {
    const { f, len } = frameBetween(a, b);
    for (let s = 4; s < len - 2; s += 7.5) {
      const [x, z] = xz(f.at(s, 0, 0.53));
      if (inCarriageway(world, plan, x, z, 0.35) || world.buildingAt(x, z)) continue;
      foliage(tiles.at(x, z), x, byGround(world, x, z) + 0.38, z, 0.32, Math.abs(x), true);
    }
  }
  const occupied = [];
  const records = [
    ...mapped,
    ...CENTRAL_STREET_OBJECTS,
    ...[...PHOTO_SEATS, ...PHOTO_PLANTERS].map(([x, z, kind]) => [kind, x, z]),
  ];
  for (const [kind, x, z, , style = {}] of records) {
    if (world.heightAt(x, z) < SEA_LIMIT + 0.16 || world.buildingAt(x, z) ||
        inCarriageway(world, plan, x, z, 0.18) ||
        occupied.some(([a, b]) => Math.hypot(a - x, b - z) < 0.73)) continue;
    occupied.push([x, z]);
    const hit = plan.at(x, z, 12);
    const onClubPier = x >= 221 && x < 226 && z > 314 && z < 385;
    const angle = Number.isFinite(style.direction) ? Math.PI + style.direction * Math.PI / 180
      : onClubPier ? Math.PI / 2 - 0.046 : inPort(x, z) ? -0.046 : hit ? Math.atan2(hit.run.uz, hit.run.ux) : 0;
    const forward = [Math.cos(angle), Math.sin(angle)];
    const f = frame([x, z], forward, [-forward[1], forward[0]]);
    const m = tiles.at(x, z);
    const y = byGround(world, x, z);
    if (kind === 'bench') {
      const half = style.seats ? Math.min(6, Math.max(0.7, style.seats * 0.24)) : 1.04;
      bench(m, f, y, { half, backrest: style.backrest !== false, concrete: style.material === 'concrete' });
      world.addObstacle(x, z, 0.46);
      for (let s = 0.85; s < half - 0.1; s += 0.85) {
        world.addObstacle(...xz(f.at(s, 0)), 0.46);
        world.addObstacle(...xz(f.at(-s, 0)), 0.46);
      }
      continue;
    } else if (['planter', 'pot', 'stonePlanter'].includes(kind)) planter(m, f, x, y, z, kind);
    else if (kind === 'bollard') {
      lathe(m, x, z, [[0.095, y - 0.04], [0.091, y + 0.59], [0.072, y + 0.69], [0, y + 0.69]], 7, STEEL);
    } else if (kind === 'drinking_water') {
      lathe(m, x, z, [[0.22, y - 0.05], [0.2, y + 0.1], [0.094, y + 0.27], [0.094, y + 0.9],
        [0.17, y + 0.94], [0.17, y + 1.02], [0, y + 1.02]], 8, '#5e6664');
      box(m, f, -0.035, 0.035, y + 0.99, y + 1.05, -0.04, 0.14, '#a0a9a7');
    } else if (kind === 'waste_basket') {
      lathe(m, x, z, [[0.15, y - 0.06], [0.16, y + 0.20], [0.177, y + 0.28], [0.18, y + 0.76],
        [0.125, y + 0.83], [0, y + 0.83]], 9, STEEL);
      box(m, f, -0.10, 0.10, y + 0.66, y + 0.727, 0.157, 0.184, '#272b29');
    }
    world.addObstacle(x, z, kind === 'planter' || kind === 'stonePlanter' ? 0.56 : 0.24);
  }
  for (const tile of tiles.values()) add('Bancos, jardineras y mobiliario cartografiado', tile);
  return group;
}
