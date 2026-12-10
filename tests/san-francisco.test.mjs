import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeFurniture } from '../src/furniture.js';
import { sanFranciscoBuildings } from '../src/san-francisco-facades.js';
import { FICUS, PALMAS, PINO_CAMPOS, inSanFrancisco } from '../src/san-francisco-plan.js';
import { buildSanFrancisco } from '../src/san-francisco.js';
import { applyHeights, createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
applyHeights(map.buildings, read('heights').heights);
const world = createWorld({ ...map, extras: read('extras') });
const buildings = sanFranciscoBuildings(world);
const plaza = buildSanFrancisco(world, buildings);

test('San Francisco sustituye las fachadas genéricas en las huellas de la plaza', () => {
  const ids = new Set([...buildings].map((i) => world.data.buildings[i].id));
  for (const id of ['w56061901', 'w226853347', 'w226853357', 'w226755140']) assert.ok(ids.has(id));
  assert.ok(ids.size >= 18);
  assert.ok(plaza.getObjectByName('Fachadas de San Francisco'));
});

test('los cuatro ficus, el pino y las palmeras se asientan en la plaza sin duplicados', () => {
  const { trees } = placeFurniture(world);
  assert.equal(FICUS.length, 4);
  assert.ok(trees.length > 0);
  assert.ok(trees.every(({ x, z }) => !inSanFrancisco(x, z)));
  const surveyed = [...FICUS, PINO_CAMPOS, ...PALMAS.map(([x, z]) => ({ x, z }))];
  for (const { x, z } of surveyed) {
    assert.ok(inSanFrancisco(x, z));
    assert.ok(!world.buildingAt(x, z));
    assert.equal(world.blockedAt(x, z), 'objeto');
  }
});

test('el pavimento cubre la plaza y deja libres el centro y el acceso de Campos', () => {
  const paving = plaza.getObjectByName('Losas de caliza').geometry;
  assert.ok(paving.attributes.position.count > 3000);
  assert.ok(plaza.getObjectByName('Huella del foro y mobiliario'));
  for (const [x, z] of [[85, -209], [53, -168], [101, -258], [125, -223]]) assert.equal(world.blockedAt(x, z), null);
  assert.equal(world.onRoad(53, -168), true);
  for (const { geometry: { attributes } } of plaza.children) {
    assert.ok(attributes.position.array.every(Number.isFinite));
    assert.ok(attributes.normal.array.every(Number.isFinite));
  }
});
