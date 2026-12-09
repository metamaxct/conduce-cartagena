import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked } from '../src/world.js';
import { SITE_IDS, siteBuildings, solidSites, buildSites } from '../src/sites.js';

const map = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

test('el estadio, el fuerte y la torre tienen huella, geometría y paredes', () => {
  const world = createWorld(map);
  assert.equal(siteBuildings(world).size, Object.keys(SITE_IDS).length);
  solidSites(world);
  const group = buildSites(world);
  let triangles = 0;
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), mesh.name);
    triangles += p.length / 9;
  }
  assert.ok(triangles > 1000 && triangles < 20000, `triángulos: ${triangles}`);
  // Dentro de las gradas y del fuerte no cabe el coche; delante sí se puede aparcar.
  assert.equal(world.blockedAt(-1030, -1070), 'edificio');
  assert.equal(world.blockedAt(-68, 1580), 'edificio');
  for (const [x, z] of [[-1070, -1060], [-40, 1580]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 120, 'recoloca lejos');
  }
});
