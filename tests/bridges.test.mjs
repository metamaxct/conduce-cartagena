import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, stepCar } from '../src/world.js';
import { bridgeFaces } from '../src/bridges.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);

// Conduce en línea recta de un punto a otro y devuelve las alturas por las que pasa.
function drive(from, to) {
  const heading = Math.atan2(to[0] - from[0], to[1] - from[1]);
  const car = createCar({ x: from[0], z: from[1], heading });
  const heights = [];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (let i = 0; i < 1500 && Math.hypot(car.x - from[0], car.z - from[1]) < length - 1; i++) {
    stepCar(world, car, { throttle: car.speed < 8 ? 1 : 0, steer: 0 }, 1 / 60);
    assert.equal(car.hit, null, `choca (${car.hit}) en ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`);
    heights.push(car.level);
  }
  assert.ok(Math.hypot(car.x - from[0], car.z - from[1]) >= length - 1, 'no llega al otro lado');
  return heights;
}

const cartagonova = data.roads.filter((r) => r.n === 'Puente del Cartagonova');

test('el Puente del Cartagonova cruza la rambla de Benipila sin bajar al cauce', () => {
  assert.equal(cartagonova.length, 2);
  for (const road of cartagonova) {
    const [a, b] = [road.p[0], road.p.at(-1)];
    const heights = drive(a, b);
    assert.ok(Math.min(...heights) > Math.min(...road.span) - 0.3, `baja a ${Math.min(...heights).toFixed(1)} m`);
    const steps = heights.slice(1).map((h, i) => Math.abs(h - heights[i]));
    assert.ok(Math.max(...steps) < 0.2, `escalón de ${Math.max(...steps).toFixed(2)} m`);
    const below = Math.min(...[0.3, 0.4, 0.5, 0.6, 0.7].map((t) => world.heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)));
    assert.ok(Math.min(...road.span) - below > 3, 'debe quedar cauce bajo el tablero');
  }
});

test('por el cauce, bajo el puente, no se sube de golpe al tablero', () => {
  const road = cartagonova[0];
  const [a, b] = [road.p[0], road.p.at(-1)];
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const bed = world.heightAt(x, z);
  assert.equal(world.groundAt(x, z, null, bed), bed);
  assert.ok(world.groundAt(x, z, null, road.span[0]) > bed + 3);
});

test('el pretil impide salirse del puente por un lado', () => {
  const road = cartagonova[0];
  const [a, b] = [road.p[0], road.p.at(-1)];
  const along = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (const turn of [Math.PI / 2, -Math.PI / 2]) {
    const car = createCar({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, heading: along + turn });
    car.level = world.groundAt(car.x, car.z, null);
    for (let i = 0; i < 400; i++) {
      stepCar(world, car, { throttle: 1, steer: 0 }, 1 / 60);
      assert.ok(car.level > road.span[0] - 2, `cae al cauce en ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`);
    }
  }
});

test('cada puente tiene canto y pretil, y las pilas llegan al suelo', () => {
  const faces = bridgeFaces(world);
  assert.ok(faces.stone.length > 200);
  assert.ok(faces.pier.length > 100);
  assert.ok(Object.values(faces).flat().every((p) => p.every(Number.isFinite)));
});

test('el viaducto de la autovía pasa en alto sobre Juan Muñoz Delgado', () => {
  for (const [x, z] of [[1234, -799], [1232, -808]]) {
    const street = world.groundAt(x, z, null, world.heightAt(x, z));
    const deck = world.decks.at(x, z);
    assert.ok(deck.y - street > 5, `solo ${(deck.y - street).toFixed(1)} m de gálibo`);
  }
});

test('desde el enlace se sube por la autovía sin escalones', () => {
  const road = data.roads.find((r) => r.k === 'motorway' && r.span[1] - r.span[0] > 4);
  const [a, b] = [road.p[0], road.p[1]];
  const heights = drive(a, b);
  assert.ok(heights.at(-1) - heights[0] > 0.04 * Math.min(60, Math.hypot(b[0] - a[0], b[1] - a[1])));
  const steps = heights.slice(1).map((h, i) => Math.abs(h - heights[i]));
  assert.ok(Math.max(...steps) < 0.2);
});
