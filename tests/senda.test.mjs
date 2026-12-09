// La senda de bici al Roldán: la sube la bici de punta a punta, el coche no entra, y no estorba a las calles ni al tráfico.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, stepCar, resetCar, carBlocked, applyHeights, isDrivable, isBikeway } from '../src/world.js';
import { VEHICLES } from '../src/vehicles.js';
import { createNavGraph } from '../src/navigation.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

function setup() {
  const map = read('data/cartagena.json');
  applyHeights(map.buildings, read('data/heights.json').heights);
  return createWorld({ ...map, extras: read('data/extras.json') });
}
const world = setup();
const senda = world.data.roads.find((r) => r.bike);
const long = (line) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);

test('la senda del Roldán existe: de 3 a 6 km, perfilada, de unos 3 m de ancho y sube más de 350 m', () => {
  assert.ok(senda, 'no hay senda');
  assert.equal(senda.n, 'Senda del Roldán');
  assert.ok(senda.w >= 2.5 && senda.w <= 3, `ancho ${senda.w}`);
  const length = long(senda.p);
  assert.ok(length > 3000 && length < 6000, `${length.toFixed(0)} m`);
  assert.ok(senda.e && senda.e.length > senda.p.length, 'sin perfil');
  assert.ok(senda.e.at(-1) > 440, `acaba a ${senda.e.at(-1)} m`);
  assert.ok(senda.e.at(-1) - senda.e[0] > 350);
  assert.ok(isBikeway(senda) && !isDrivable(senda), 'es de bici, no de coches');
});

test('el perfil nunca pasa del 10,5 % de pendiente y el terreno apenas se aparta de él', () => {
  let worst = 0;
  let k = 0;
  let apart = 0;
  for (let i = 1; i < senda.p.length; i++) {
    const [ax, az] = senda.p[i - 1];
    const [bx, bz] = senda.p[i];
    const length = Math.hypot(bx - ax, bz - az);
    const parts = Math.max(1, Math.ceil(length / 4));
    for (let part = 0; part < parts; part++, k++) {
      worst = Math.max(worst, Math.abs(senda.e[k + 1] - senda.e[k]) / (length / parts));
      const [x, z] = [ax + ((bx - ax) * part) / parts, az + ((bz - az) * part) / parts];
      apart = Math.max(apart, Math.abs(world.heightAt(x, z) - senda.e[k]));
    }
  }
  assert.ok(worst < 0.105, `pendiente máxima ${(worst * 100).toFixed(1)} %`);
  assert.ok(apart < 3, `el terreno se aparta ${apart.toFixed(1)} m del perfil`);
});

// Piloto automático de la bici sobre la polilínea de la senda.
function ride(path, seconds) {
  const car = createCar({ x: path[0][0], z: path[0][1], heading: Math.atan2(path[3][0] - path[0][0], path[3][1] - path[0][1]) }, VEHICLES.bici);
  if (carBlocked(world, car.x, car.z, car.heading, car.spec.half, null, undefined, true)) resetCar(world, car);
  const log = { resets: 0, stuck: null, top: -Infinity, steps: 0 };
  let at = 0;
  let best = 0;
  let since = 0;
  for (let step = 0; step < 30 * seconds; step++) {
    log.steps = step;
    for (let i = at; i < Math.min(path.length, at + 10); i++) {
      if (Math.hypot(path[i][0] - car.x, path[i][1] - car.z) < Math.hypot(path[at][0] - car.x, path[at][1] - car.z)) at = i;
    }
    log.top = Math.max(log.top, world.groundAt(car.x, car.z, null));
    if (at >= path.length - 3) return log;
    const aim = path[Math.min(path.length - 1, at + 3)];
    const want = Math.atan2(aim[0] - car.x, aim[1] - car.z);
    const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const speed = Math.abs(turn) > 0.5 ? 3 : 6;
    stepCar(world, car, { throttle: car.speed < speed ? 0.8 : car.speed > speed + 1.5 ? -0.5 : 0, steer: Math.max(-1, Math.min(1, turn * 2.5)) }, 1 / 30);
    if (at > best) [best, since] = [at, 0];
    else if (++since > 150) {
      if (++log.resets > 3) {
        log.stuck = [Math.round(car.x), Math.round(car.z), car.hit];
        return log;
      }
      resetCar(world, car);
      since = 0;
    }
  }
  log.stuck = ['sin tiempo', Math.round(car.x), Math.round(car.z)];
  return log;
}

test('la bici sube la senda de punta a punta sin quedarse atascada, y baja', () => {
  // Cada punto de la senda, cada ~6 m, más densos para que el piloto automático no se salte curvas.
  const dense = senda.p.flatMap((p, i) => {
    if (!i) return [p];
    const q = senda.p[i - 1];
    const parts = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3));
    return Array.from({ length: parts }, (_, k) => [q[0] + ((p[0] - q[0]) * (k + 1)) / parts, q[1] + ((p[1] - q[1]) * (k + 1)) / parts]);
  });
  const up = ride(dense, 1500);
  assert.equal(up.stuck, null, `atascada en ${up.stuck}`);
  assert.ok(up.top > 440, `solo llega a ${up.top.toFixed(0)} m`);
  assert.ok(up.resets <= 1, `${up.resets} recolocaciones`);
  const down = ride([...dense].reverse(), 1500);
  assert.equal(down.stuck, null, `a la bajada, atascada en ${down.stuck}`);
});

test('el coche no puede entrar en la senda: no pasa de su portillo, y la bici sí', () => {
  const along = (x, z) => {
    let best = { d: Infinity, s: 0 };
    let s = 0;
    for (let i = 1; i < senda.p.length; i++) {
      const [a, b] = [senda.p[i - 1], senda.p[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (len * len || 1)));
      const d = Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t);
      if (d < best.d) best = { d, s: s + len * t };
      s += len;
    }
    return best;
  };
  // Dentro de la senda un coche no cabe en ningún punto, y una bici sí.
  for (const i of [20, 100, 400, 800]) {
    const [x, z] = senda.p[i];
    const [x2, z2] = senda.p[i + 1];
    const heading = Math.atan2(x2 - x, z2 - z);
    assert.equal(carBlocked(world, x, z, heading, VEHICLES.coche.half), 'senda', `punto ${i}`);
    assert.equal(carBlocked(world, x, z, heading, VEHICLES.bici.half, null, undefined, true), null, `la bici en el punto ${i}`);
  }
  // Y conduciendo de verdad: el coche arranca en el portillo mirando a la senda y no pasa de sus primeros metros.
  const [ax, az] = senda.p[0];
  const [bx, bz] = senda.p[6];
  const car = createCar({ x: ax, z: az, heading: Math.atan2(bx - ax, bz - az) });
  if (carBlocked(world, car.x, car.z, car.heading, car.spec.half)) resetCar(world, car);
  // (Fuera de la senda el coche va por donde quiera, como en cualquier otro monte: lo que no puede es pisarla.)
  let farthest = 0;
  for (let i = 0; i < 600; i++) {
    stepCar(world, car, { throttle: 1, steer: 0 }, 1 / 30);
    const here = along(car.x, car.z);
    if (here.d < 1.5) farthest = Math.max(farthest, here.s);
  }
  assert.ok(farthest < 12, `el coche ha subido ${farthest.toFixed(0)} m por la senda`);
});

test('la senda no estorba: no entra en la red de calles, no corta calzadas y un coche pasa por el portillo sin quedarse cortado', () => {
  const graph = createNavGraph(world);
  assert.ok(!graph.all.some((edge) => edge.road === senda || edge.road.bike), 'la senda está en la red de coches');
  // La senda no cruza ninguna calzada de coches ni pista (solo toca la pista de su portillo).
  const wheels = world.data.roads.filter((r) => r !== senda && isDrivable(r));
  const near = (p, a, b) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
  };
  for (const p of senda.p.slice(6)) {
    for (const road of wheels) {
      if (road.k === 'track') continue; // las pistas de tierra del monte sí se cruzan
      if (road.p.every((q) => Math.abs(q[0] - p[0]) > 40 || Math.abs(q[1] - p[1]) > 40)) continue;
      for (let j = 1; j < road.p.length; j++) assert.ok(near(p, road.p[j - 1], road.p[j]) > road.w / 2 + 2, `la senda pisa ${road.n ?? road.k} en ${p}`);
    }
  }
  // La pista que llega hasta el portillo no se cierra a los coches.
  const track = world.data.roads.find((r) => r.k === 'track' && r.p.some((q) => Math.hypot(q[0] - senda.p[0][0], q[1] - senda.p[0][1]) < 1));
  assert.ok(track, 'falta la pista del portillo');
  const spot = track.p.find((q) => Math.hypot(q[0] - senda.p[0][0], q[1] - senda.p[0][1]) < 1);
  assert.notEqual(world.blockedAt(spot[0], spot[1], false), 'senda', 'el portillo cierra la propia pista');
});

test('las vías ciclables de la ciudad (Jorge Juan) no cierran el paso a los coches', () => {
  const lanes = world.data.roads.filter((r) => r.k === 'cycleway' && !r.bike);
  assert.ok(lanes.length > 3, 'faltan carriles bici de la ciudad');
  for (const lane of lanes) for (const [x, z] of lane.p) assert.notEqual(world.blockedAt(x, z, false), 'senda');
});
