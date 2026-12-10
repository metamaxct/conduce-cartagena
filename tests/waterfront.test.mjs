import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeFurniture } from '../src/furniture.js';
import { preparePortPlaza, portPlazaGround } from '../src/port-plaza.js';
import { buildWaterfront, prepareWaterfront, waterfrontGround, waterfrontTrees } from '../src/waterfront.js';
import { createWorld, SEA_LIMIT } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
const original = createWorld({ ...map, terrain: { ...map.terrain, h: [...map.terrain.h] } });
preparePortPlaza(map);
prepareWaterfront(map);
const world = createWorld({ ...map, extras: read('extras') }, {
  groundOverlay: (x, z, y) => waterfrontGround(x, z, portPlazaGround(x, z, y)),
});
const waterfront = buildWaterfront(world);
const paved = (k, x, z) => waterfront.userData.replacesRoad({ k }, x, z);

test('el pavimento cubre las plazas y el paseo, con piedra, granito y tarima diferenciados', () => {
  const surfaces = ['Plaza del Ayuntamiento', 'Jardines y paseo de Héroes de Cavite',
    'Paseo y muelle en T del antiguo Club de Regatas', 'Paseo de Alfonso XII y Cartagenas del Mundo',
    'Paseo del Club de Regatas', 'Explanada y paseo del ARQUA', 'Paseo de madera de El Batel'];
  const meshes = surfaces.map((name) => waterfront.getObjectByName(name));
  assert.ok(meshes.every((mesh) => mesh.geometry.attributes.position.count > 300));
  assert.equal(meshes[0].material, meshes[1].material);
  assert.equal(meshes[0].material, meshes[3].material);
  assert.notEqual(meshes[3].material, meshes[5].material);
  assert.notEqual(meshes[5].material, meshes[6].material);
  for (const [x, z] of [[-48, 132], [-110, 183], [-187, 325], [100, 299], [226, 414], [378, 273], [610, 268]]) {
    assert.ok(paved('footway', x, z), `falta pavimento en ${x}, ${z}`);
  }
  assert.ok(waterfront.children.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count / 3, 0) < 17_000);
});

test('los parterres de Cavite quedan libres y el tráfico conserva su recorrido', () => {
  for (const [x, z] of [[-101, 173], [-55, 171], [-85, 226], [-52, 225]]) {
    assert.equal(paved('footway', x, z), false, `parterre cubierto en ${x}, ${z}`);
  }
  assert.equal(paved('living_street', -70, 242), true);
  assert.equal(paved('primary', 131, 235), false);
  assert.equal(world.onRoad(-69.7, 241.5), true);
  assert.equal(world.blockedAt(map.start.x, map.start.z), null);
});

test('el cantil conserva el paseo seco y deja la dársena abierta', () => {
  for (const [x, z] of [[-190, 325], [35, 306], [155, 304], [215, 384], [375, 300], [610, 286]]) {
    assert.ok(world.heightAt(x, z) > SEA_LIMIT);
  }
  for (const [x, z] of [[55, 320], [150, 320], [195, 392], [360, 312], [640, 310]]) {
    assert.equal(world.blockedAt(x, z), 'mar');
  }
  for (const [x, z] of [[-240, 40], [715, 199], [333, -14]]) {
    assert.equal(world.heightAt(x, z), original.heightAt(x, z));
  }
});

test('el frente portuario utiliza las posiciones levantadas en ortofoto y OSM', () => {
  const survey = waterfrontTrees(world);
  const { trees } = placeFurniture(world, survey);
  const coastal = trees.filter(({ x, z }) => survey.manages(x, z));
  assert.ok(coastal.length > 300);
  assert.ok(coastal.every((item) => survey.trees.includes(item)));
  assert.ok(coastal.every(({ x, z }) => !world.buildingAt(x, z) && world.heightAt(x, z) > SEA_LIMIT));
  for (const [x, z, kind] of [[-97.6, 174.5, 'laurel'], [-145.5, 265.4, 'date'], [615.2, 266.5, 'date']]) {
    assert.ok(coastal.some((tree) => tree.x === x && tree.z === z && tree.kind === kind), `falta árbol en ${x}, ${z}`);
  }
  assert.ok(coastal.some(({ x, z, palm }) => palm && x > 217 && x < 225 && z > 395 && z < 438));
});
