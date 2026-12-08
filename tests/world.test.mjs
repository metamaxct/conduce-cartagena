import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, stepCar, resetCar, carBlocked, isDrivable, SEA_LIMIT } from '../src/world.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);
const gas = { throttle: 1, steer: 0, handbrake: false };

test('el terreno tiene el tamaño declarado y hay mar y cuestas', () => {
  const { nx, nz, h } = data.terrain;
  assert.equal(h.length, nx * nz);
  assert.ok(h.every(Number.isFinite));
  assert.ok(h.some((v) => v / 10 < SEA_LIMIT), 'sin mar');
  assert.ok(h.some((v) => v > 300), 'sin cerros de más de 30 m');
});

test('la salida está libre y el coche avanza', () => {
  const car = createCar(data.start);
  assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
  for (let i = 0; i < 90; i++) stepCar(world, car, gas, 1 / 60);
  assert.ok(Math.hypot(car.x - data.start.x, car.z - data.start.z) > 4);
});

test('conducir a ciegas nunca atraviesa el mar ni los edificios', () => {
  const car = createCar(data.start);
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let input = gas;
  for (let i = 0; i < 60 * 600; i++) {
    if (i % 45 === 0) input = { throttle: random() < 0.85 ? 1 : -1, steer: Math.round(random() * 2) - 1, handbrake: random() < 0.1 };
    stepCar(world, car, input, 1 / 60);
    assert.ok(Number.isFinite(car.x + car.z + car.heading));
    assert.equal(world.blockedAt(car.x, car.z), null, `centro bloqueado en el paso ${i}`);
    if (i % 600 === 599) resetCar(world, car);
  }
});

test('casi todos los tramos de calle admiten el coche', () => {
  let total = 0;
  let free = 0;
  for (const road of data.roads.filter(isDrivable)) {
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1];
      const [bx, bz] = road.p[i];
      if (Math.hypot(bx - ax, bz - az) < 6) continue;
      const x = (ax + bx) / 2;
      const z = (az + bz) / 2;
      if (x < data.bounds.minX + 8 || x > data.bounds.maxX - 8 || z < data.bounds.minZ + 8 || z > data.bounds.maxZ - 8) continue;
      total++;
      if (!carBlocked(world, x, z, Math.atan2(bx - ax, bz - az))) free++;
    }
  }
  console.log(`tramos libres: ${free}/${total}`);
  assert.ok(free / total > 0.9);
});
