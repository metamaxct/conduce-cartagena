// El polideportivo y el parque de Tentegorra, el portillo de la senda y el mirador del Roldán.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, stepCar, carBlocked, applyHeights, pointInRing } from '../src/world.js';
import { VEHICLES } from '../src/vehicles.js';
import { sportsBuildings, solidSports, buildSports, gatePosts, treeSpots, orient, SPORTS } from '../src/sports.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
const sports = read('data/sports.json');
const hidden = sportsBuildings(world, sports);
solidSports(world, sports);
const group = buildSports(world, sports);
const senda = world.data.roads.find((r) => r.bike);

const trianglesOf = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3 * (mesh.isInstancedMesh ? mesh.count : 1);

test('los datos del parque: piscinas, pistas de tenis, baloncesto y pádel, aparcamientos, mesas, fuentes, pabellón y depósito', () => {
  assert.ok(sports.pools.length >= 3, 'piscinas');
  for (const sport of ['tennis', 'basketball', 'padel']) assert.ok(sports.pitches.some((p) => p.s === sport), `pista de ${sport}`);
  assert.ok(sports.parking.length >= 2);
  assert.ok(sports.picnic.length >= 10 && sports.taps.length >= 3 && sports.toilets.length >= 1);
  assert.ok(sports.forests.length >= 2 && sports.parks.some((p) => p.n === 'Parque Rafael de la Cerda'));
  assert.equal(sports.reservoir?.id, 'w66020922');
  assert.ok(sports.hall?.id, 'sin pabellón');
  assert.ok(sports.viewpoints.some((v) => Math.hypot(v.p[0] + 4934, v.p[1] - 1356) < 5), 'falta el mirador de la Batería de Roldán');
  assert.ok(sports.peaks.some((p) => p.n === 'Cerro Roldán' && p.ele === 471));
  // Todo dentro del mapa jugable.
  for (const p of [...sports.pools, ...sports.pitches, ...sports.parking]) {
    assert.ok(p.p.every(([x, z]) => world.data.limits.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d)));
  }
});

test('el pabellón y el depósito se ocultan de city.js: se conocen por su id y siguen siendo edificios del mapa', () => {
  assert.equal(hidden.size, 2);
  for (const i of hidden) assert.ok(map.buildings[i], 'índice fuera de rango');
  assert.deepEqual([...hidden].map((i) => map.buildings[i].id).sort(), [sports.hall.id, sports.reservoir.id].sort());
  // Los índices de edificio no cambian: no hay edificios descartados por este módulo.
  assert.ok(map.buildings.every((b) => b.p.length >= 3));
});

test('el grupo gráfico: pabellón con cubierta, pistas con líneas, gradas, piscinas, aparcamientos y árboles', () => {
  assert.ok(group.children.length > 3 && group.children.length < 60, `${group.children.length} mallas`);
  const { courts, pools, trees, hallTop } = group.userData;
  assert.equal(courts, sports.pitches.length);
  assert.equal(pools, sports.pools.length);
  assert.ok(trees > 200 && trees <= SPORTS.maxTrees, `${trees} árboles`);
  // La cubierta del pabellón queda por encima de sus paredes.
  const hall = map.buildings.find((b) => b.id === sports.hall.id);
  const ground = Math.max(...hall.p.map(([x, z]) => world.heightAt(x, z)));
  assert.ok(hallTop > ground + 8 && hallTop < ground + 14, `cubierta a ${(hallTop - ground).toFixed(1)} m`);
  assert.ok(group.children.some((m) => m.isInstancedMesh), 'los pinos van instanciados');
  let tris = 0;
  for (const mesh of group.children) {
    tris += trianglesOf(mesh);
    const p = mesh.geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), 'vértices no finitos');
  }
  assert.ok(tris < 120000, `${tris} triángulos`);
  console.log(`deportes: ${group.children.length} mallas, ${tris} triángulos, ${trees} pinos`);
});

test('los pinos no están sobre pistas, piscinas, aparcamientos, edificios, calles ni la senda', () => {
  const spots = treeSpots(world, sports);
  assert.ok(spots.length > 200);
  const rings = [...sports.pitches, ...sports.pools, ...sports.parking].map((q) => q.p);
  for (const { x, z } of spots) {
    assert.ok(!rings.some((r) => pointInRing(x, z, r)), `un pino sobre una pista en ${x.toFixed(0)}, ${z.toFixed(0)}`);
    assert.ok(!world.buildingAt(x, z) && !world.onRoad(x, z) && !world.onBikeway(x, z), `pino en un sitio ocupado: ${x.toFixed(0)}, ${z.toFixed(0)}`);
    assert.ok(world.heightAt(x, z) > 3, 'pino en el mar');
  }
});

test('el rectángulo orientado de una pista sale de su arista más larga', () => {
  const tennis = sports.pitches.find((p) => p.s === 'tennis');
  const o = orient(tennis.p);
  assert.ok(o.a >= o.b);
  assert.ok(o.a > 8 && o.a < 25, `semilargo ${o.a.toFixed(1)}`);
  assert.ok(Math.abs(Math.hypot(...o.u) - 1) < 1e-9 && Math.abs(o.u[0] * o.v[0] + o.u[1] * o.v[1]) < 1e-9);
});

test('el portillo de la senda deja pasar a la bici y no al coche', () => {
  const gate = gatePosts(world);
  assert.ok(gate, 'sin portillo');
  assert.ok(gate.gap >= 1.2 && gate.gap > VEHICLES.bici.half[0] * 2 + 1, `hueco de ${gate.gap} m`);
  // El hueco entre postes es de 4 m: una bici cruza el portillo sin tocar los postes (los postes son obstáculos de 0,2 m).
  const c = gate.c;
  for (let k = 0; k < 2; k++) assert.ok(world.blockedAt(gate.posts[k][0], gate.posts[k][1], true) === 'objeto', 'el poste no es sólido');
  assert.equal(world.blockedAt(c[0], c[1], true), null, 'la bici no pasa por el medio');
  const car = createCar({ x: c[0], z: c[1], heading: Math.atan2(gate.u[0], gate.u[1]) }, VEHICLES.bici);
  for (let i = 0; i < 120; i++) stepCar(world, car, { throttle: 1, steer: 0 }, 1 / 30);
  assert.ok(Math.hypot(car.x - c[0], car.z - c[1]) > 6, 'la bici se queda en el portillo');
  // Un coche no entra.
  assert.equal(carBlocked(world, c[0], c[1], Math.atan2(gate.u[0], gate.u[1]), VEHICLES.coche.half), 'senda');
});

test('el mirador de la cima está donde acaba la senda, a más de 440 m', () => {
  const { summit } = group.userData;
  assert.ok(summit, 'sin mirador');
  const end = senda.p.at(-1);
  assert.ok(Math.hypot(summit.x - end[0], summit.z - end[1]) < 1);
  assert.ok(summit.top > 440 && summit.top < 520, `a ${summit.top.toFixed(0)} m`);
  assert.ok(Math.hypot(end[0] + 4934, end[1] - 1356) < 100, 'la senda no acaba junto a la Batería de Roldán');
  const mark = world.data.landmarks.find((m) => m.n === 'Monte Roldán');
  assert.ok(Math.hypot(mark.x - end[0], mark.z - end[1]) < 1, 'el destino «Monte Roldán» no está en el mirador');
});
