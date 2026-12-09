import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked } from '../src/world.js';
import { buildSeamarks } from '../src/seamarks.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const map = read('data/cartagena.json');
const mark = (name) => map.landmarks.find((m) => m.n === name);
const ENDS = ['Faro de Navidad', 'Faro de la Curra', 'Escudo de Cartagena'];

test('el origen no se mueve y los edificios citados por número siguen en su sitio', () => {
  assert.deepEqual(map.origin, { lat: 37.6, lon: -0.985 });
  assert.equal(map.buildings[0].n, 'Palacio Consistorial de Cartagena');
  assert.equal(map.buildings[2].n, 'Real Basílica de Nuestra Señora de la Caridad');
  assert.equal(map.buildings[450].n, 'Catedral de Santa María');
  for (const { building, name } of read('data/rooftops.json')) assert.ok(map.buildings[building], name);
});

test('se puede conducir desde la salida hasta los dos faros y el escudo', () => {
  const world = createWorld(map);
  buildSeamarks(world);
  const step = 3;
  const free = (x, z) => [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].some((h) => !carBlocked(world, x, z, h));
  const pending = new Set(ENDS);
  const seen = new Set();
  const queue = [[Math.round(map.start.x / step), Math.round(map.start.z / step)]];
  for (let i = 0; i < queue.length && pending.size; i++) {
    const [x, z] = queue[i];
    for (const name of pending) if (Math.hypot(x * step - mark(name).x, z * step - mark(name).z) < 12) pending.delete(name);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [x + dx, z + dz];
      const key = n.join();
      if (!seen.has(key) && free(n[0] * step, n[1] * step)) {
        seen.add(key);
        queue.push(n);
      }
    }
  }
  assert.deepEqual([...pending], []);
});

test('junto a los faros y el escudo se puede dejar el coche', () => {
  const world = createWorld(map);
  buildSeamarks(world);
  for (const name of ENDS) {
    const car = createCar({ x: mark(name).x, z: mark(name).z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null, name);
    assert.ok(Math.hypot(car.x - mark(name).x, car.z - mark(name).z) < 80, `${name}: recoloca lejos`);
  }
});
