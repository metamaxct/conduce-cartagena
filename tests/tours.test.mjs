import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, stepCar, resetCar, carBlocked } from '../src/world.js';
import { VEHICLES } from '../src/vehicles.js';
import { solidLandmarks } from '../src/landmarks.js';
import { solidSites } from '../src/sites.js';
import { solidPlaces } from '../src/places.js';
import { solidForts } from '../src/forts.js';
import { solidCivic } from '../src/civic.js';
import { buildMonuments } from '../src/monuments.js';
import { buildSeamarks } from '../src/seamarks.js';
import { buildTunnels } from '../src/tunnels.js';
import { buildDetails } from '../src/details.js';
import { buildStatues } from '../src/statues.js';
import { buildProps } from '../src/props.js';
import { createTours, createRoadNet, routeField, routeFrom, aimPoint, arrowAngle, timeLimit, fareScore, tourRoad, kerb, SIGHTS, PICKUPS } from '../src/tours.js';

const REACH_OF_KERB = 10;

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

// El mundo con los mismos obstáculos que en el juego.
const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
for (const solid of [solidLandmarks, solidSites, solidPlaces, solidForts, solidCivic]) solid(world);
if (existsSync(new URL('../src/ancient.js', import.meta.url))) (await import('../src/ancient.js')).solidAncient(world);
const detail = read('data/detail.json');
for (const build of [buildMonuments, buildSeamarks, buildTunnels, buildProps]) build(world);
buildDetails(world, detail);
buildStatues(world, detail);

const spec = VEHICLES.tuktuk;
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const make = (seed = 5) => createTours(world, { random: seeded(seed), doc: null });
const tours = make();
const stops = [...tours.sights, ...tours.pickups];
const at = (stop) => ({ ...createCar(stop, spec), heading: stop.angle });

test('todas las paradas existen, están en una calzada libre y cerca de su monumento', () => {
  assert.equal(tours.sights.length, SIGHTS.length);
  assert.equal(tours.pickups.length, PICKUPS.length);
  for (const stop of stops) {
    assert.equal(carBlocked(world, stop.x, stop.z, stop.angle, spec.half), null, stop.id);
    assert.ok(world.onRoad(stop.x, stop.z), `${stop.id} fuera de la calzada`);
    assert.ok(stop.away <= 90, `${stop.id} a ${Math.round(stop.away)} m`);
  }
});

test('cada frase es corta y lleva su fuente', () => {
  for (const sight of SIGHTS) {
    assert.ok(sight.fact.length <= 110, sight.id);
    assert.match(sight.source, /^https:\/\/(es\.wikipedia\.org|turismo\.cartagena\.es|puertodeculturas\.cartagena\.es)\//);
  }
});

test('desde cada punto de recogida se llega en coche a todos los monumentos', () => {
  for (const sight of tours.sights) {
    const field = routeField(tours.net, sight.x, sight.z);
    for (const pickup of tours.pickups) {
      const route = routeFrom(tours.net, field, pickup.x, pickup.z);
      assert.ok(route && Number.isFinite(route.distance), `${pickup.id} → ${sight.id}`);
      assert.ok(route.distance >= Math.hypot(sight.x - pickup.x, sight.z - pickup.z) - 1);
      const end = route.points.at(-1);
      assert.ok(Math.hypot(end[0] - sight.x, end[1] - sight.z) < 2, 'la ruta no acaba en la parada');
      const sum = route.points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - route.points[i][0], p[1] - route.points[i][1]), 0);
      assert.ok(Math.abs(sum - route.distance) < 3, `largo ${sum} frente a ${route.distance}`);
    }
  }
});

test('las rutas respetan los sentidos únicos', () => {
  const net = createRoadNet(world);
  const allowed = new Set();
  for (const road of world.data.roads.filter(tourRoad)) {
    for (let i = 1; i < road.p.length; i++) {
      allowed.add(`${road.p[i - 1]}>${road.p[i]}`);
      if (!road.o) allowed.add(`${road.p[i]}>${road.p[i - 1]}`);
    }
  }
  const field = routeField(net, tours.sights[0].x, tours.sights[0].z);
  field.next.forEach((to, from) => {
    if (to >= 0) assert.ok(allowed.has(`${net.nodes[from]}>${net.nodes[to]}`), 'contra dirección');
  });
});

test('la flecha apunta a la izquierda cuando girar a la izquierda acerca al destino', () => {
  const car = createCar(world.data.start, spec);
  assert.equal(Math.abs(arrowAngle(car, [car.x + Math.sin(car.heading) * 20, car.z + Math.cos(car.heading) * 20])) < 1e-9, true);
  // Volante a la izquierda (steer positivo) en un mundo sin obstáculos.
  const open = { groundAt: () => 0, blockedAt: () => null, tunnelAt: () => null, decks: { at: () => null }, heightAt: () => 0 };
  const turned = createCar({ x: 0, z: 0, heading: 0.4 }, spec);
  turned.vx = Math.sin(0.4) * 5;
  turned.vz = Math.cos(0.4) * 5;
  const before = { ...turned };
  for (let i = 0; i < 30; i++) stepCar(open, turned, { throttle: 0.5, steer: 1 }, 1 / 30);
  assert.ok(arrowAngle(before, [turned.x, turned.z]) < -0.2, 'la izquierda es giro negativo en CSS');
});

test('el punto de mira avanza por la ruta', () => {
  assert.deepEqual(aimPoint([[0, 0], [10, 0], [10, 30]], 18), [10, 8]);
  assert.deepEqual(aimPoint([[0, 0], [5, 0]], 18), [5, 0]);
});

test('el tiempo crece con la distancia y sobra para el tuk-tuk', () => {
  assert.ok(timeLimit(2000) > timeLimit(500));
  for (const d of [250, 1000, 2800]) assert.ok(timeLimit(d) > (d / spec.top) * 2.5);
  assert.ok(fareScore(1000, 50) > fareScore(1000, 0));
  assert.equal(fareScore(0, -3), 100);
});

test('recoger, llevar, puntuar y empezar otro viaje', () => {
  const t = make();
  const car = createCar(world.data.start, spec);
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'off');
  assert.equal(t.target, null);
  t.toggle();
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'pickup');
  assert.equal(t.target, t.pickup);
  assert.match(t.message.text, /Esperan en/);
  assert.ok(t.message.distance > 0);

  // Pasar deprisa por su lado no vale.
  Object.assign(car, at(t.pickup), { speed: 6 });
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'pickup');
  car.speed = 0;
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'ride');
  assert.equal(t.target, t.sight);
  const limit = t.timeLeft;
  assert.ok(limit > 60);

  for (let i = 0; i < 20; i++) t.update(0.5, car, 'tuktuk');
  assert.ok(Math.abs(t.timeLeft - (limit - 10)) < 0.01);
  Object.assign(car, at(t.sight));
  const visited = t.sight;
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'arrived');
  assert.equal(t.message.text, visited.fact);
  assert.ok(t.score > 100);
  assert.equal(t.trips, 1);
  assert.equal(t.target, null);

  for (let i = 0; i < 20; i++) t.update(0.5, car, 'tuktuk');
  assert.equal(t.phase, 'pickup');
  assert.notEqual(t.sight, visited);
});

test('si se acaba el tiempo no hay puntos y sale otro viaje', () => {
  const t = make(11);
  const car = createCar(world.data.start, spec);
  t.start();
  t.update(0.1, car, 'tuktuk');
  Object.assign(car, at(t.pickup));
  t.update(0.1, car, 'tuktuk');
  Object.assign(car, createCar(world.data.start, spec));
  t.update(t.timeLeft + 1, car, 'tuktuk');
  assert.equal(t.phase, 'late');
  assert.equal(t.score, 0);
  for (let i = 0; i < 12; i++) t.update(0.5, car, 'tuktuk');
  assert.equal(t.phase, 'pickup');
});

test('dejar el tuk-tuk cancela el viaje y al volver hay otro; con otro vehículo no empieza', () => {
  const t = make(3);
  const car = createCar(world.data.start, spec);
  t.update(0.1, car, 'coche');
  t.toggle();
  assert.equal(t.phase, 'off');
  assert.match(t.message.text, /tuk-tuk/);
  for (let i = 0; i < 12; i++) t.update(0.5, car, 'coche');
  assert.equal(t.message, null);

  t.update(0.1, car, 'tuktuk');
  t.toggle();
  t.update(0.1, car, 'tuktuk');
  Object.assign(car, at(t.pickup));
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'ride');
  t.update(0.1, car, 'moto');
  assert.equal(t.phase, 'idle');
  assert.equal(t.target, null);
  assert.match(t.message.text, /cancelado/);
  assert.ok(t.group.children.every((c) => !c.visible), 'quedan marcas a la vista');
  t.update(0.1, car, 'tuktuk');
  assert.equal(t.phase, 'pickup');
  t.toggle();
  assert.equal(t.phase, 'off');
  assert.ok(t.group.children.every((c) => !c.visible));
});

test('recién pasada la parada, la flecha señala hacia atrás y no manda dar la vuelta', () => {
  const t = make();
  const car = createCar(world.data.start, spec);
  t.start();
  t.update(0.1, car, 'tuktuk');
  const p = t.pickup;
  Object.assign(car, { x: p.x + Math.sin(p.angle) * 12, z: p.z + Math.cos(p.angle) * 12, heading: p.angle, speed: 0 });
  t.update(0.3, car, 'tuktuk');
  assert.ok(Math.abs(t.message.distance - 12) < 0.01);
  assert.ok(Math.abs(t.message.angle) > 3, 'no señala atrás');
});

test('los pasajeros esperan junto a la parada y no dentro de un edificio ni en el mar', () => {
  for (const stop of tours.pickups) {
    const [x, z] = kerb(world, stop);
    assert.ok(Math.hypot(x - stop.x, z - stop.z) < REACH_OF_KERB, stop.id);
    assert.ok(!world.buildingAt(x, z) && world.heightAt(x, z) >= 0.3, stop.id);
  }
});

test('el minimapa pinta la ruta y deja el punto dentro del círculo', () => {
  const t = make();
  const car = createCar(world.data.start, spec);
  t.start();
  t.update(0.1, car, 'tuktuk');
  const arcs = [];
  const g = new Proxy({ canvas: { width: 200, height: 200 } }, { get: (o, k) => o[k] ?? (k === 'arc' ? (...a) => arcs.push(a) : () => {}), set: () => true });
  t.drawMinimap(g, { ...car, x: car.x - 5000 }, 0.9);
  assert.equal(arcs.length, 1);
  assert.ok(Math.hypot(arcs[0][0] - 100, arcs[0][1] - 100) <= 90);
  assert.ok(arcs[0][0] > 100, 'el destino está al este');
});

// Piloto automático como el de routes.test.mjs, con el tuk-tuk y las cifras de la ruta del juego.
function autopilot(t, car, limit) {
  const goal = t.target;
  let spent = 0;
  let still = 0;
  let resets = 0;
  while (spent < limit) {
    t.update(1 / 30, car, 'tuktuk');
    spent += 1 / 30;
    if (t.target !== goal) return { spent, resets };
    const aim = aimPoint(t.route.points, 6);
    const turn = -arrowAngle(car, aim);
    const near = Math.hypot(goal.x - car.x, goal.z - car.z);
    const wanted = near < 5 ? 0 : near < 15 ? 3 : Math.abs(turn) > 0.5 ? 3.5 : 8;
    const throttle = wanted === 0 ? (car.speed > 0.6 ? -0.5 : car.speed < -0.6 ? 0.5 : 0) : car.speed < wanted ? 0.8 : car.speed > wanted + 2 ? -0.5 : 0;
    stepCar(world, car, { throttle, steer: Math.max(-1, Math.min(1, turn * 2.5)) }, 1 / 30);
    still = Math.abs(car.speed) < 0.5 ? still + 1 / 30 : 0;
    if (still > 3) {
      resets++;
      if (resets > 6) break;
      resetCar(world, car);
      still = 0;
    }
  }
  return { spent: Infinity, resets, where: [Math.round(car.x), Math.round(car.z), car.hit] };
}

test('un tuk-tuk que sigue la flecha llega a todos los monumentos dentro del tiempo', () => {
  const failed = [];
  const t = make(1);
  for (const sight of tours.sights) {
    // Se repiten viajes hasta que la suerte da este destino.
    let found = false;
    for (let attempt = 0; attempt < 400 && !found; attempt++) {
      t.stop();
      t.start();
      const car = createCar(world.data.start, spec);
      t.update(0.01, car, 'tuktuk');
      if (t.sight.id !== sight.id) continue;
      found = true;
      Object.assign(car, at(t.pickup));
      t.update(0.01, car, 'tuktuk');
      const limit = t.timeLeft;
      const log = autopilot(t, car, limit);
      console.log(`${t.pickup.id} → ${sight.id}: ${log.spent.toFixed(0)} s de ${limit} (${log.resets} recolocaciones)`);
      if (log.spent === Infinity) failed.push(`${t.pickup.id} → ${sight.id} en ${log.where}`);
    }
    assert.ok(found, `${sight.id} no sale nunca`);
  }
  assert.deepEqual(failed, []);
});

// El museo (con el Peral original, dentro) y el submarino de la rotonda son dos sitios distintos.
test('el Museo Naval y el submarino Peral de la rotonda son dos paradas, cada una donde está su modelo', () => {
  const museum = tours.sights.find((s) => s.id === 'museonaval');
  const replica = tours.sights.find((s) => s.id === 'peral');
  assert.ok(museum && replica);
  // El nodo «Museo Naval» de OpenStreetMap, a unos 200 m de la Plaza de los Héroes de Cavite, ya en el CIM.
  assert.ok(Math.hypot(museum.centre[0] + 196.6, museum.centre[1] - 241.9) < 1);
  assert.ok(museum.away < 60, `museo a ${Math.round(museum.away)} m de la calzada`);
  // Y el modelo 3D del submarino está en las mismas coordenadas (models.js y monuments.js).
  const slot = /peral: \{ x: ([-\d.]+), z: ([-\d.]+)/.exec(readFileSync(new URL('../src/models.js', import.meta.url), 'utf8'));
  const drawn = /function peral[\s\S]*?const x = ([-\d.]+);\s*const z = ([-\d.]+);/.exec(readFileSync(new URL('../src/monuments.js', import.meta.url), 'utf8'));
  for (const [x, z] of [[slot[1], slot[2]], [drawn[1], drawn[2]]]) assert.ok(Math.hypot(replica.centre[0] - x, replica.centre[1] - z) < 1);
  assert.ok(replica.away < 40, `rotonda a ${Math.round(replica.away)} m de la calzada`);
  assert.ok(Math.hypot(museum.x - replica.x, museum.z - replica.z) > 500, 'no son el mismo sitio');
});
