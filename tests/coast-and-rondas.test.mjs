import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boatBlocked, BOAT_LAUNCH, launchBoat, stepBoat } from '../src/boat.js';
import { buildHarbour } from '../src/harbour.js';
import { buildDistricts, districtBuildings, SALA_PERAL } from '../src/distritos.js';
import { coastGround, prepareCoast } from '../src/costa.js';
import { extendMap } from '../src/map-extension.js';
import { createNavGraph, findRoute } from '../src/navigation.js';
import { createCar, createWorld, SEA_LIMIT } from '../src/world.js';
import { VEHICLES } from '../src/vehicles.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = extendMap(read('cartagena'), read('avance-costa'));
prepareCoast(map);
const world = createWorld({ ...map, extras: read('extras') }, { groundOverlay: coastGround });

test('Ramón y Cajal enlaza con Los Pinos desde la plaza de España', () => {
  const graph = createNavGraph(world);
  const from = graph.nearest(-952, -2380);
  const hospitalAccess = graph.nearest(-866.3, -2868.9);
  const route = findRoute(graph, from, hospitalAccess);
  assert.ok(Math.hypot(hospitalAccess.x + 866.3, hospitalAccess.z + 2868.9) < 70);
  assert.ok(route.roads.some(({ n, p }) => n === 'Calle Ramón y Cajal' && p.some(([, z]) => z < -2450)));
  assert.ok(findRoute(graph, graph.nearest(-445.2, -725), hospitalAccess));
});

test('los cantiles dejan secos los muelles y las embarcaciones siguen a flote', () => {
  for (const [deck, water] of [
    [[235, 402], [90, 400]], [[380, 387], [315, 401]],
    [[787, 245], [820, 197]], [[550, 1185], [550, 1140]],
  ]) {
    assert.ok(world.heightAt(...deck) > 1.5);
    assert.ok(world.heightAt(...water) < -1);
  }
  const { ships, fishing, curra } = buildHarbour(world).userData.plan;
  assert.equal(curra.length, 2);
  assert.ok(ships.some(({ kind }) => kind === 'transatlantico'));
  assert.ok(fishing.length >= 4);
  for (const boat of [...ships, ...fishing, ...curra]) assert.ok(world.heightAt(boat.x, boat.z) < SEA_LIMIT);
});

test('Cala Cortina conserva la playa y el acceso sur después del límite antiguo', () => {
  assert.ok(world.heightAt(908, 2090) > SEA_LIMIT);
  assert.ok(world.heightAt(902, 2127) > SEA_LIMIT);
  assert.ok(world.heightAt(850, 2090) < SEA_LIMIT);
  assert.ok(world.data.roads.some(({ p }) => p.some(([x, z]) => x > 975 && z > 2150)));
});

test('el Peral y la cámara de visita quedan dentro de la sala del Museo Naval', () => {
  const group = buildDistricts(world, districtBuildings(world));
  const sub = group.getObjectByName('Submarino Peral original · Sala Isaac Peral');
  assert.equal(world.buildingAt(sub.position.x, sub.position.z)?.id, SALA_PERAL.id);
  assert.equal(world.buildingAt(...SALA_PERAL.camera)?.id, SALA_PERAL.id);
  assert.ok(group.getObjectByName('Batería histórica del Museo Naval').geometry.attributes.position.count > 0);
});

test('la lancha puede salir del puerto, rodear los diques y llegar a Cala Cortina', () => {
  const { half } = VEHICLES.lancha;
  const legs = [[BOAT_LAUNCH.x, BOAT_LAUNCH.z], [-70, 1450], [0, 1450], [0, 1600], [90, 1600],
    [90, 1710], [100, 1710], [100, 2110], [850, 2110], [850, 2070]];
  for (let i = 1; i < legs.length; i++) {
    const [x, z] = legs[i - 1], [u, v] = legs[i];
    const steps = Math.ceil(Math.hypot(u - x, v - z));
    const heading = Math.atan2(u - x, v - z);
    for (let j = 0; j <= steps; j++) {
      const a = x + (u - x) * j / steps, b = z + (v - z) * j / steps;
      assert.equal(boatBlocked(world, a, b, heading, half), null, `paso en ${a}, ${b}`);
    }
  }
});

test('la lancha frena ante la costa, puede retroceder y respeta barcos y pantalanes', () => {
  const spec = VEHICLES.lancha;
  const car = createCar({ x: 846, z: 2070, heading: Math.PI / 2 }, spec);
  for (let i = 0; i < 80 && !car.hit; i++) stepBoat(world, car, { throttle: 1, steer: 0 }, 0.1);
  assert.equal(car.hit, 'costa');
  assert.equal(car.speed, 0);
  const stopped = car.x;
  for (let i = 0; i < 20; i++) stepBoat(world, car, { throttle: -1, steer: 0 }, 0.1);
  assert.ok(car.x < stopped - 3);
  const { ships, pontoons } = buildHarbour(world).userData.plan;
  const liner = ships.find(({ kind }) => kind === 'transatlantico');
  assert.equal(boatBlocked(world, liner.x, liner.z, 0, spec.half), 'embarcacion');
  const [x, , z] = pontoons[0].at(pontoons[0].length / 2, 0);
  assert.ok(world.harbourPontoonAt(x, z));
  assert.ok(boatBlocked(world, x, z, 0, spec.half));
  launchBoat(world, car);
  assert.deepEqual({ x: car.x, z: car.z, heading: car.heading }, BOAT_LAUNCH);
  assert.equal(boatBlocked(world, car.x, car.z, car.heading, spec.half), null);
});
