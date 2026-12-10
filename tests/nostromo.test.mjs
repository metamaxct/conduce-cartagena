import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../src/world.js';
import { airBlocked, surface } from '../src/drone.js';
import { buildNostromo, buildRipoll, nostromoBuildings, ripollBuildings } from '../src/nostromo.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);
const model = buildNostromo(world);

test('Nostromo sustituye la manzana seleccionada y su escaparate queda fuera de la calzada', () => {
  const indexes = nostromoBuildings(world);
  assert.deepEqual(indexes.map((i) => data.buildings[i].id), ['w336676902']);
  const geometry = model.children[0].geometry;
  const positions = geometry.attributes.position;
  assert.equal(model.children.length, 1);
  assert.ok(positions.count / 3 < 40_000);
  assert.ok(positions.array.every(Number.isFinite));
  let storefront = 0;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    if (y < 12) assert.equal(world.onRoad(x, z), false);
    if (x > 647 && x < 649 && y > 7 && y < 10 && z > -739.7 && z < -735.3) storefront++;
  }
  assert.ok(storefront > 100);
});

test('las cubiertas de las viviendas y el patio interior tienen alturas distintas al sobrevolarlos', () => {
  assert.equal(world.buildingAt(650, -737), world.buildingAt(707, -721));
  assert.ok(surface(world, 650, -737, 44) > 30);
  assert.ok(surface(world, 707, -721, 44) < 15);
  assert.equal(airBlocked(world, 650, -737, 19), 'edificio');
  assert.equal(airBlocked(world, 650, -737, 44), null);
  assert.equal(airBlocked(world, 707, -721, 19), null);
  assert.equal(world.blockedAt(638, -737), null);
});

test('en un recorte del mapa sin esta manzana se omite el modelo', () => {
  const empty = { data: { buildings: [] } };
  assert.deepEqual(nostromoBuildings(empty), []);
  assert.equal(buildNostromo(empty).children.length, 0);
});

test('los bloques de Capitanes Ripoll se sustituyen con las plantas del Catastro sin invadir la calzada', () => {
  const indexes = ripollBuildings(world);
  const ripoll = buildRipoll(world, indexes);
  assert.deepEqual(indexes.map((i) => data.buildings[i].id).sort(), ['w256169828', 'w256170983', 'w336676904', 'w336676909']);
  assert.ok(ripoll.children.length <= 8);
  let triangles = 0;
  for (const mesh of ripoll.children) {
    const positions = mesh.geometry.attributes.position;
    triangles += positions.count / 3;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      assert.ok(Number.isFinite(y));
      if (y < world.heightAt(x, z) + 3.6) assert.equal(world.onRoad(x, z), false);
    }
  }
  assert.ok(triangles < 100_000);
  for (const index of indexes) assert.equal(typeof data.buildings[index].roofAt, 'function');
});
