// Puerto deportivo, muelle de cruceros y La Curra. Modelos propios y medidas en metros.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT, segmentDistance } from './world.js';
import { mesher, quad, fan, frame, box, lathe } from './landmarks-kit.js';

const QUAY = [[-12.1, 518.8], [570, 480.6]];
// Cantil norte de La Curra. Atraques aproximados sobre la ortofoto PNOA.
const CURRA_QUAY = [[826.1, 1176.1], [225.2, 1157.7]];
const FISHING_QUAYS = [
  [[790.6,218.7],[789.5,124.5]],
  [[865.1,337.9],[810.5,289.4]],
  [[966.8,330.9],[991.4,301.7]],
];
const PONTOON_WIDTH = 2.6;
const PONTOON_HEIGHT = 0.82;
const WHITE = '#f2eee4';
const GLASS = '#294454';
const TEAK = '#b19776';
const HULL = [[-0.5, 0.68], [-0.4, 0.93], [-0.24, 1], [0.19, 1], [0.32, 0.88], [0.44, 0.48], [0.5, 0.025]];
const CARGO_HULL = [[-0.5, 0.78], [-0.41, 0.96], [-0.25, 1], [0.23, 1], [0.34, 0.93], [0.45, 0.51], [0.5, 0.03]];
const CURRA_SHIPS = [
  { kind: 'roro', id: 'A-06', name: 'Ysabel', length: 149.3, beam: 21, freeboard: 10.1, color: '#818e98', deckColor: '#727b82', berth: 503 },
  { kind: 'roro', id: 'A-07', name: 'El Camino Español', length: 154.5, beam: 22.7, freeboard: 9.2, color: '#7c8893', deckColor: '#737c7e', berth: 280 },
];
const FLEET = [
  { kind: 'velero', length: 10.5, beam: 3.2, freeboard: 1.05, color: '#f1ede4' },
  { kind: 'lancha', length: 7.6, beam: 2.7, freeboard: 0.86, color: '#276685' },
  { kind: 'yate', length: 15.2, beam: 4.5, freeboard: 1.55, color: '#e8e9dc' },
  { kind: 'velero', length: 11.8, beam: 3.6, freeboard: 1.16, color: '#984942' },
  { kind: 'lancha', length: 8.8, beam: 2.9, freeboard: 0.95, color: '#e4dac3' },
  { kind: 'yate', length: 12.9, beam: 4, freeboard: 1.42, color: '#4f8380' },
];

function dock(a, b) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const out = [-along[1], along[0]];
  return { length, ...frame(a, along, out) };
}

const across = ([x, z]) => [z, -x];
const toXZ = ([x, , z]) => [x, z];
const sectionTop = (ship, t) => ship.freeboard * (1 + 1.35 * Math.max(0, t - 0.17) ** 2);

function halfWidth(ship, t) {
  for (let i = 1; i < ship.profile.length; i++) {
    const [end, width] = ship.profile[i];
    if (t > end) continue;
    const [start, first] = ship.profile[i - 1];
    return (first + (width - first) * (t - start) / (end - start)) * ship.beam / 2;
  }
  return 0;
}

function localPoint(ship, x, z) {
  const dx = x - ship.x;
  const dz = z - ship.z;
  return [dx * ship.right[0] + dz * ship.right[1], dx * ship.forward[0] + dz * ship.forward[1]];
}

function overHull(ship, x, z, margin = 0) {
  const [side, along] = localPoint(ship, x, z);
  return Math.abs(along) <= ship.length / 2 && Math.abs(side) <= halfWidth(ship, along / ship.length) + margin;
}

function vessel(spec, origin, forward) {
  const right = across(forward);
  const pose = frame(origin, right, forward);
  const extent = Math.hypot(spec.beam, spec.length) / 2;
  return { profile: HULL, ...spec, x: origin[0], z: origin[1], forward, right, pose, extent, lines: [], decks: [], funnels: [] };
}

const hullPoints = (ship) => ship.profile.flatMap(([t, width]) => [-1, 0, 1].map((s) =>
  toXZ(ship.pose.at(s * width * ship.beam / 2, 0, t * ship.length))));

function moorToQuay(world, ship, quay, center, lead, setback = 1.2) {
  for (const end of [-1, 1]) {
    for (const distance of [0.29, 0.36]) {
      const along = end * distance * ship.length;
      const point = toXZ(quay.at(center + along + end * lead, 0, -setback));
      const from = ship.pose.at(halfWidth(ship, along / ship.length) - 0.15, sectionTop(ship, along / ship.length) + 0.35, along);
      ship.lines.push([from, [point[0], world.heightAt(...point) + 0.52, point[1]]]);
    }
  }
}

// Los pantalanes salen de las líneas del mapa, entre el Real Club de Regatas y el Yacht Port.
function planHarbour(world) {
  const pontoons = (world.data.lines ?? []).filter(({ k, p }) => k === 'pier' && p.length === 2 &&
    p.every(([x, z]) => x >= 0 && x <= 640 && z >= 290 && z <= 460)).map(({ p }) => dock(...p));
  const ships = [];
  const afloat = (points) => points.every(([x, z]) => world.heightAt(x, z) < SEA_LIMIT && !world.onRoad(x, z));
  const quay = dock(...QUAY);
  const liner = vessel({ kind: 'transatlantico', length: 232, beam: 30, freeboard: 9.5, color: '#263447' },
    toXZ(quay.at(quay.length * 0.53, 0, 27.5)), quay.along);
  if (afloat(hullPoints(liner))) {
    moorToQuay(world, liner, quay, quay.length * 0.53, 26);
    ships.push(liner);
  }

  for (const [i, pier] of pontoons.entries()) {
    if (pier.length < 35) continue;
    const slots = pier.length >= 86 ? [[0.21, 1], [0.37, -1], [0.58, 1], [0.77, -1]] : [[0.29, 1], [0.7, -1]];
    for (const [j, [fraction, side]] of slots.entries()) {
      const spec = FLEET[(i * 3 + j * 5 + Math.floor(i / 2)) % FLEET.length];
      const distance = fraction * pier.length;
      const forward = pier.out.map((v) => v * side);
      const boat = vessel(spec, toXZ(pier.at(distance, 0, side * (spec.length / 2 + PONTOON_WIDTH / 2 + 0.8))), forward);
      const points = hullPoints(boat);
      if (!afloat(points) || ships.some((other) => Math.hypot(other.x - boat.x, other.z - boat.z) < other.extent + boat.extent &&
        (points.some((p) => overHull(other, ...p, 0.35)) || hullPoints(other).some((p) => overHull(boat, ...p, 0.35))))) continue;
      for (const tie of [-1, 1]) {
        boat.lines.push([boat.pose.at(tie * spec.beam * 0.27, spec.freeboard + 0.16, -spec.length * 0.47),
          pier.at(distance + tie * spec.beam * 0.38, PONTOON_HEIGHT + 0.18, side * (PONTOON_WIDTH / 2 - 0.18))]);
      }
      ships.push(boat);
    }
  }
  const fishing = [];
  for (const [i, endpoints] of FISHING_QUAYS.entries()) {
    const pier = dock(...endpoints);
    for (let s = 7; s < pier.length - 6; s += 11.6) {
      const spec = { kind: 'lancha', length: 8.6, beam: 2.85, freeboard: 1.18, color: i === 1 ? '#456c80' : '#908459' };
      const boat = vessel(spec, toXZ(pier.at(s, 0, 3.0)), pier.along);
      if (!afloat(hullPoints(boat))) continue;
      moorToQuay(world, boat, pier, s, 2.3);
      if (boat.lines.some(([, [x, , z]]) => world.heightAt(x,z) <= SEA_LIMIT)) continue;
      fishing.push(boat);
    }
  }
  const curra = [];
  const berth = dock(...CURRA_QUAY);
  for (const spec of CURRA_SHIPS) {
    const ship = vessel({ ...spec, profile: CARGO_HULL }, toXZ(berth.at(spec.berth, 0, spec.beam / 2 + 3.8)), berth.along);
    if (!afloat(hullPoints(ship))) continue;
    moorToQuay(world, ship, berth, spec.berth, 14, 2.2);
    curra.push(ship);
  }
  return { pontoons, ships, curra, fishing };
}

function hull(m, ship) {
  const { pose: f, length, beam, freeboard, color } = ship;
  const bands = [[-Math.min(3.2, freeboard * 0.72), 0.46], [-0.12, 0.91], [freeboard * 0.16, 0.96], [freeboard, 1]];
  const pos = ([t, w], side, band) => f.at(side * w * beam * band[1] / 2,
    band[0] + (band === bands.at(-1) ? sectionTop(ship, t) - freeboard : 0), t * length);
  const colors = ['#7f4037', '#272e34', color];
  for (let i = 1; i < ship.profile.length; i++) {
    const a = ship.profile[i - 1];
    const b = ship.profile[i];
    for (const s of [-1, 1]) {
      for (let j = 1; j < bands.length; j++) {
        const low = bands[j - 1];
        const high = bands[j];
        quad(m, pos(a, s, low), pos(b, s, low), pos(b, s, high), pos(a, s, high), colors[j - 1]);
      }
    }
    const deck = bands.at(-1);
    quad(m, pos(a, -1, deck), pos(b, -1, deck), pos(b, 1, deck), pos(a, 1, deck), ship.deckColor ?? TEAK);
  }
  for (const station of [ship.profile[0], ship.profile.at(-1)]) {
    for (let j = 1; j < bands.length; j++) {
      quad(m, pos(station, -1, bands[j - 1]), pos(station, 1, bands[j - 1]), pos(station, 1, bands[j]), pos(station, -1, bands[j]), colors[j - 1]);
    }
  }
}

function deckhouse(m, ship, z, y, width, length, height, color = WHITE) {
  const f = ship.pose;
  const w = width / 2;
  const d = length / 2;
  const cut = Math.min(w * 0.34, d * 0.23);
  const outline = [[-w, -d + cut], [-w, d - cut], [-w + cut, d], [w - cut, d], [w, d - cut], [w, -d + cut], [w - cut, -d], [-w + cut, -d]];
  const at = ([x, t], h) => f.at(x, h, z + t);
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length];
    quad(m, at(a, y), at(b, y), at(b, y + height), at(a, y + height), color);
  }
  fan(m, outline.map((p) => at(p, y + height)), color);
  ship.decks.push({ z, width: w, length: d, cut, height: y + height });
}

function windows(m, f, width, low, high, from, to, count) {
  const period = (to - from) / count;
  for (const side of [-1, 1]) {
    for (let k = 0; k < count; k++) {
      const a = from + (k + 0.19) * period;
      const b = from + (k + 0.82) * period;
      const x = side * (width / 2 + 0.016);
      quad(m, f.at(x, low, a), f.at(x, low, b), f.at(x, high, b), f.at(x, high, a), k % 5 === 0 ? '#3d5969' : GLASS);
    }
  }
}

function cable(m, a, b, r, color) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const dx = (b[2] - a[2]) * r / len;
  const dz = (a[0] - b[0]) * r / len;
  const side = (p, s) => [p[0] + s * dx, p[1], p[2] + s * dz];
  quad(m, side(a, -1), side(a, 1), side(b, 1), side(b, -1), color);
  quad(m, [a[0], a[1] - r, a[2]], [a[0], a[1] + r, a[2]], [b[0], b[1] + r, b[2]], [b[0], b[1] - r, b[2]], color);
}

function moor(m, ship) {
  const large = ship.length > 40;
  for (const [from, to] of ship.lines) {
    const r = large ? 0.085 : 0.032;
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - (large ? 0.45 : 0.11), (from[2] + to[2]) / 2];
    cable(m, from, middle, r, '#9d8b6e');
    cable(m, middle, to, r, '#9d8b6e');
    lathe(m, to[0], to[2], [[r * 3, to[1] - (large ? 0.52 : 0.18)], [r * 3, to[1]], [r * 4, to[1] + r], [0, to[1] + r]], 6, '#333e42');
  }
}

function smallBoat(m, ship) {
  const { kind, beam: B, length: L, freeboard: y, pose: f } = ship;
  hull(m, ship);
  if (kind === 'velero') {
    const width = B * 0.69;
    deckhouse(m, ship, L * 0.05, y, width, L * 0.37, 0.63);
    windows(m, f, width, y + 0.25, y + 0.53, -L * 0.09, L * 0.19, 3);
    const mastZ = L * 0.075;
    const [x, , z] = f.at(0, 0, mastZ);
    const top = y + L * 0.9;
    lathe(m, x, z, [[0.08, y], [0.035, top], [0, top]], 6, '#b8c5c6');
    const boomY = y + 1.4;
    box(m, f, -0.07, 0.07, boomY - 0.08, boomY + 0.15, mastZ - L * 0.34, mastZ, '#d7d1bb');
    cable(m, f.at(0, top, mastZ), f.at(0, sectionTop(ship, 0.42), L * 0.42), 0.017, '#697476');
    cable(m, f.at(0, top, mastZ), f.at(0, y, -L * 0.45), 0.017, '#697476');
  } else {
    const yacht = kind === 'yate';
    const width = B * 0.79;
    const height = yacht ? 1.55 : 0.86;
    const pos = L * 0.04;
    deckhouse(m, ship, pos, y, width, L * (yacht ? 0.64 : 0.35), height);
    windows(m, f, width, y + height * 0.5, y + height * 0.91, -L * 0.08, L * 0.17, yacht ? 4 : 3);
    const bow = pos + L * (yacht ? 0.32 : 0.175) + 0.015;
    quad(m, f.at(-width * 0.32, y + height * 0.52, bow), f.at(width * 0.32, y + height * 0.52, bow),
      f.at(width * 0.32, y + height * 0.91, bow), f.at(-width * 0.32, y + height * 0.91, bow), GLASS);
    if (yacht) deckhouse(m, ship, -0.11 * L, y + height, width * 0.79, L * 0.3, 0.76);
    else box(m, f, -0.42, 0.42, 0.12, y * 0.91, -L / 2 - 0.28, -L / 2 + 0.12, '#363f45');
  }
  moor(m, ship);
}

function oceanLiner(m, ship) {
  const f = ship.pose;
  hull(m, ship);
  for (const [z, width, length, y, height, n] of [
    [-6, 27, 175, 9.6, 3.25, 30],
    [-4, 25.2, 150, 12.85, 3.35, 26],
    [6, 21.6, 108, 16.2, 3.45, 19],
    [34, 20.2, 33, 19.65, 3.2, 7],
  ]) {
    deckhouse(m, ship, z, y, width, length, height);
    windows(m, f, width, y + height * 0.48, y + height * 0.88, z - length * 0.39, z + length * 0.39, n);
  }
  windows(m, f, ship.beam, 5.2, 6.05, -54, 42, 35);
  windows(m, f, ship.beam, 7.1, 7.9, -54, 42, 35);
  quad(m, f.at(-6.9, 21.1, 50.518), f.at(6.9, 21.1, 50.518), f.at(6.9, 22.55, 50.518), f.at(-6.9, 22.55, 50.518), GLASS);

  // Chimeneas clásicas, botes salvavidas en pescantes y mástiles de proa y popa.
  for (const z of [-25, 6.5]) {
    const [x, , at] = f.at(0, 0, z);
    lathe(m, x, at, [[4.8, 19.65], [4.1, 21.15], [3.4, 29.5]], 12, '#b95139');
    lathe(m, x, at, [[3.4, 29.5], [3.22, 32.4], [2.83, 32.7]], 12, '#27343f');
    lathe(m, x, at, [[0, 32.45], [2.83, 32.7]], 12, '#181f25');
    ship.funnels.push({ z, radius: 3.4, height: 32.7 });
  }
  for (const side of [-1, 1]) {
    for (const z of [-66, -53, -40, -27, -14]) {
      const x = side * 13.2;
      const [a, b] = [z - 4.2, z + 4.2];
      box(m, f, x - 1.12, x + 1.12, 13.55, 14.34, a, b, '#dc783a');
      box(m, f, x - 1.09, x + 1.09, 14.34, 14.55, a - 0.06, b + 0.06, '#eee3d1');
      for (const along of [a + 0.8, b - 0.8]) cable(m, f.at(side * 12.3, 12.87, along), f.at(x, 15.2, along), 0.12, '#d0ccbd');
    }
  }
  for (const z of [-82, 77]) {
    const [x, , at] = f.at(0, 0, z);
    lathe(m, x, at, [[0.48, 9.5], [0.21, 28.5], [0, 28.5]], 7, '#c6c4ac');
    cable(m, f.at(-4.3, 24.9, z), f.at(4.3, 24.9, z), 0.19, '#b9b9a2');
    cable(m, f.at(0, 28.25, z), f.at(0, 10.1, z * 1.27), 0.08, '#67717a');
  }
  moor(m, ship);
}

function cargoShip(m, ship) {
  const { pose: f, beam, length, freeboard: y } = ship;
  const ysabel = ship.id === 'A-06';
  const steel = '#9ba6ac';
  hull(m, ship);
  if (ysabel) {
    // El Ysabel tiene la cubierta de carga carenada y dos chimeneas estrechas.
    deckhouse(m, ship, -length * 0.085, y, beam * 0.88, length * 0.62, 3.3, '#909da5');
    for (const side of [-1, 1]) {
      wallBand(m, f, side * beam * 0.444, y + 0.86, y + 1.16, -length * 0.36, length * 0.2, '#5e6c77');
    }
    for (const side of [-1, 1]) {
      const x = side * beam * 0.35;
      box(m, f, x - 1.05, x + 1.05, y + 3.2, y + 8.35, -27, -20.5, steel);
      box(m, f, x - 1.12, x + 1.12, y + 7.7, y + 8.48, -27.1, -20.4, '#323c45');
    }
    ship.decks.push({ z: -23.75, width: beam * 0.405, length: 3.25, cut: 0, height: y + 8.48 });
  } else {
    // Cubierta rodada con rampa de popa y un grupo de contenedores en la zona abierta.
    const colors = ['#687c79', '#9d624c', '#8794a0', '#a59777'];
    const end = -length * 0.465;
    box(m, f, -beam * 0.32, beam * 0.32, y - 2.3, y + 0.38, end - 2.7, end + 4.5, '#656f76');
    for (let row = 0; row < 3; row++) {
      for (let bay = 0; bay < 5; bay++) {
        const x = -6.8 + row * 5.2;
        const z = -44 + bay * 9.2;
        const height = row === 1 && bay > 0 && bay < 4 ? 4.7 : 2.35;
        box(m, f, x, x + 2.55, y, y + height, z, z + 6.05, colors[(row + bay) % colors.length]);
        for (const s of [z + 0.28, z + 5.73]) box(m, f, x - 0.028, x + 2.578, y + 0.12, y + height, s, s + 0.055, '#53656d');
      }
    }
    ship.decks.push({ z: -22.6, width: 7, length: 21.4, cut: 0, height: y + 4.7 });
    deckhouse(m, ship, 3.2, y, beam * 0.82, 16, 5.3, steel);
    box(m, f, -2.7, 2.7, y + 5.3, y + 10.1, 0.15, 5.7, '#89949d');
    box(m, f, -2.8, 2.8, y + 9.43, y + 10.25, 0.05, 5.8, '#323c45');
    ship.decks.push({ z: 2.9, width: 2.8, length: 2.9, cut: 0, height: y + 10.25 });
  }

  const z = length * 0.21;
  const bridgeY = y + (ysabel ? 7.45 : 6.95);
  const pilothouse = beam * 0.82;
  deckhouse(m, ship, z - 6, y + 0.16, beam * 0.89, 29, bridgeY - y - 0.16, steel);
  deckhouse(m, ship, z, bridgeY, pilothouse, 11.6, 2.6, '#aab4bb');
  windows(m, f, pilothouse, bridgeY + 1.15, bridgeY + 2.25, z - 4.3, z + 4.3, 5);
  const nose = z + 5.82;
  for (let i = 0; i < 7; i++) {
    const x = pilothouse * (-0.33 + i * 0.094);
    quad(m, f.at(x, bridgeY + 1.12, nose), f.at(x + pilothouse * 0.083, bridgeY + 1.12, nose),
      f.at(x + pilothouse * 0.083, bridgeY + 2.19, nose), f.at(x, bridgeY + 2.19, nose), GLASS);
  }
  for (const side of [-1, 1]) {
    const x = side * beam * 0.405;
    box(m, f, x - 0.81, x + 0.81, y + 2.95, y + 4.9, z - 17.4, z - 10.1, '#cc713c');
    cable(m, f.at(x, y + 5, z - 11), f.at(x * 0.86, y + 6.8, z - 11), 0.13, '#bac4c4');
  }
  const [mx, , mz] = f.at(0, 0, z - 1.4);
  lathe(m, mx, mz, [[0.38, bridgeY + 1.9], [0.19, bridgeY + 9.3], [0, bridgeY + 9.3]], 7, '#9ba7ae');
  box(m, f, -2.3, 2.3, bridgeY + 6.7, bridgeY + 6.95, z - 1.52, z - 1.25, '#b9c3c6');
  box(m, f, -1.2, 1.2, bridgeY + 8.1, bridgeY + 8.28, z - 1.51, z - 1.26, '#c2cccf');
  moor(m, ship);
}

function wallBand(m, f, x, low, high, a, b, color) {
  quad(m, f.at(x, low, a), f.at(x, low, b), f.at(x, high, b), f.at(x, high, a), color);
}

function shipNames(ships) {
  const width = 512;
  const height = 64 * ships.length;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#28333b';
  const position = [];
  const uv = [];
  for (const [i, ship] of ships.entries()) {
    g.font = '900 52px system-ui, sans-serif';
    g.fillText(ship.id, 94, 64 * i + 32, 176);
    g.font = '800 31px system-ui, sans-serif';
    g.fillText(ship.name.toUpperCase(), 350, 64 * i + 32, 302);
    for (const side of [-1, 1]) {
      for (const [a, b, low, high, u, v] of [[0.11, 0.225, 5.0, 8.5, 0, 0.372], [-0.38, -0.25, 6.4, 8.7, 0.386, 0.985]]) {
        const at = (t, y) => {
          const flare = 0.96 + 0.04 * (y - ship.freeboard * 0.16) / (sectionTop(ship, t) - ship.freeboard * 0.16);
          return ship.pose.at(side * (halfWidth(ship, t) * flare + 0.048), y, t * ship.length);
        };
        const from = side > 0 ? b : a;
        const to = side > 0 ? a : b;
        const y0 = 1 - (i + 1) * 64 / height;
        const y1 = 1 - i * 64 / height;
        const corners = [at(from, low), at(to, low), at(to, high), at(from, high)];
        const tex = [[u, y0], [v, y0], [v, y1], [u, y1]];
        for (const index of [0, 1, 2, 0, 2, 3]) {
          position.push(...corners[index]);
          uv.push(...tex[index]);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map, alphaTest: 0.44, side: THREE.DoubleSide }));
  mesh.name = 'Numerales y nombres de La Curra';
  return mesh;
}

function pontoon(m, pier) {
  const w = PONTOON_WIDTH / 2;
  box(m, pier, 0, pier.length, 0.18, PONTOON_HEIGHT, -w, w, '#aa9e89');
  for (const side of [-1, 1]) {
    const t = side * (w - 0.085);
    box(m, pier, 0, pier.length, PONTOON_HEIGHT - 0.26, PONTOON_HEIGHT - 0.09, t - 0.15, t + 0.15, '#646a68');
  }
  for (let x = 4; x < pier.length - 2; x += 8) {
    box(m, pier, x, x + 0.085, PONTOON_HEIGHT, PONTOON_HEIGHT + 0.014, -w + 0.1, w - 0.1, '#817662');
  }
}

function vesselTopAt(ships, x, z) {
  let height;
  for (const ship of ships) {
    if (Math.abs(ship.x - x) > ship.extent || Math.abs(ship.z - z) > ship.extent || !overHull(ship, x, z)) continue;
    const [side, along] = localPoint(ship, x, z);
    height = Math.max(height ?? 0, sectionTop(ship, along / ship.length));
    for (const deck of ship.decks) {
      const dx = Math.abs(side);
      const dz = Math.abs(along - deck.z);
      if (dx <= deck.width && dz <= deck.length && dx + dz <= deck.width + deck.length - deck.cut) height = Math.max(height, deck.height);
    }
    for (const funnel of ship.funnels) {
      if (side ** 2 + (along - funnel.z) ** 2 <= funnel.radius ** 2) height = Math.max(height, funnel.height);
    }
  }
  return height;
}

export function buildHarbour(world) {
  const { pontoons, ships, curra, fishing } = planHarbour(world);
  const port = new THREE.Group();
  port.name = 'puerto-deportivo-y-cruceros';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const add = (m, name) => {
    if (!m.triangles()) return;
    const geometry = m.geometry().deleteAttribute('uv');
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    port.add(mesh);
  };
  const marina = mesher();
  for (const pier of pontoons) pontoon(marina, pier);
  for (const ship of ships) {
    if (ship.kind === 'transatlantico') {
      const liner = mesher();
      oceanLiner(liner, ship);
      add(liner, 'Transatlántico · Muelle Juan Sebastián Elcano');
    } else smallBoat(marina, ship);
  }
  add(marina, 'Embarcaciones amarradas y pantalanes');
  const logistics = mesher();
  for (const ship of curra) cargoShip(logistics, ship);
  for (const ship of fishing) smallBoat(logistics, ship);
  add(logistics, 'Ysabel y El Camino Español · La Curra');
  if (curra.length && typeof document !== 'undefined') port.add(shipNames(curra));
  port.userData.plan = { pontoons, ships, curra, fishing };
  const pontoonSegments = pontoons.map((pier) => [toXZ(pier.at(0, 0)), toXZ(pier.at(pier.length, 0))]);
  world.harbourPontoonAt = (x, z) => x >= -2 && x <= 642 && z >= 288 && z <= 462 &&
    pontoonSegments.some(([a, b]) => segmentDistance(x, z, a, b).d <= PONTOON_WIDTH / 2);
  world.mooredTopAt = (x, z) => {
    if (x >= -32 && x <= 682 && z >= 263 && z <= 565) return vesselTopAt(ships, x, z);
    if (x >= 780 && x <= 1010 && z >= 104 && z <= 360) return vesselTopAt(fishing, x, z);
    if (x >= 240 && x <= 640 && z >= 1110 && z <= 1178) return vesselTopAt(curra, x, z);
    return undefined;
  };
  return port;
}
