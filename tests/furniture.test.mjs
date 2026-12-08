import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, carBlocked, createCar, stepCar } from '../src/world.js';
import { placeFurniture } from '../src/furniture.js';
import { theatreLevels, blockTheatre, theatrePoint, THEATRE } from '../src/theatre.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const data = { ...read('cartagena'), extras: read('extras') };

test('árboles y farolas no pisan la calzada ni tapan la salida', () => {
  const world = createWorld(data);
  const { trees, lamps } = placeFurniture(world);
  assert.ok(trees.length > 100, `árboles: ${trees.length}`);
  assert.ok(lamps.length > 100, `farolas: ${lamps.length}`);
  for (const item of [...trees, ...lamps]) {
    assert.equal(world.onRoad(item.x, item.z), false);
  }
  const car = createCar(data.start);
  assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
  for (let i = 0; i < 90; i++) stepCar(world, car, { throttle: 1, steer: 0, handbrake: false }, 1 / 60);
  assert.ok(Math.hypot(car.x - data.start.x, car.z - data.start.z) > 4);
});

test('el graderío del teatro sube y no se puede atravesar', () => {
  const world = createWorld(data);
  const { floor, rings } = theatreLevels(world);
  assert.ok(rings.every((r, i) => r.y > (rings[i - 1]?.y ?? floor)));
  assert.ok(rings.at(-1).y - floor < 25, `desnivel ${rings.at(-1).y - floor}`);
  blockTheatre(world);
  const [x, z] = theatrePoint(THEATRE.inner + 10, THEATRE.facing);
  assert.notEqual(world.blockedAt(x, z), null);
});
