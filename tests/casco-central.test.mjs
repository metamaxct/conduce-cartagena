import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Raycaster, Vector3 } from '../vendor/three.module.js';
import { CENTRAL_BUILDINGS, CENTRAL_STREET_OBJECTS, PUERTA_SERRETA_GARDEN } from '../src/casco-central-plan.js';
import { buildCascoBuildings, planCascoBuildings, prepareCascoBuildings } from '../src/casco-streets.js';
import { planFacades } from '../src/frontage.js';
import { buildStreetObjects } from '../src/street-objects.js';
import { buildStreetPaving } from '../src/street-paving.js';
import { planStreets } from '../src/street-plan.js';
import { applyHeights, createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
const heights = read('heights').heights;
applyHeights(map.buildings, heights);
const world = createWorld(map);
const streets = planStreets(map);
const paving = buildStreetPaving(world, streets).children.filter(({ name }) => name === 'casco');
const castDown = (x, z) => new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObjects(paving);

test('el pavimento recorre San Antonio el Pobre, San Miguel, Aire, Baronesa y Cañón', () => {
  for (const [x, z, name] of [
    [153, -190.5, 'Calle San Antonio el Pobre'], [-32, -97.0, 'Calle San Miguel'],
    [-113, -123.5, 'Calle del Aire'], [-49, -53.1, 'Calle del Aire'], [24.7, 42, 'Cuesta de la Baronesa'],
    [24.4, 57.9, 'Calle Portería de las Monjas'], [26, 77.5, 'Calle del Osario'],
    [-12, 29.7, 'Calle del Cañón'], [-50, 56.0, 'Calle del Cañón'],
  ]) {
    const { run } = streets.at(x, z);
    assert.equal(run.road.n, name);
    assert.ok(streets.replacesRoad(run.road, x, z));
    assert.ok(castDown(x, z).length, name);
  }
  assert.ok(castDown(13.4, 63.5).length, 'peldaños de Portería de las Monjas');
  assert.ok(castDown(38, 61).length, 'plaza Condesa de Peralta');
  for (const x of [30.5, 32, 34, 36]) assert.ok(castDown(x, 54.4).length, 'unión de la cuesta con la plaza');
  assert.equal(streets.at(-1136, -318), undefined, 'la calle San Miguel de otro barrio queda fuera de este trazado');
});

test('Santa Florentina, Parque, Serreta y Arco de la Caridad conservan los pasos de la calle', () => {
  for (const [x, z, name] of [
    [-227, -409, 'Calle Santa Florentina'], [65, -436.3, 'Calle Serreta'],
    [148, -302.2, 'Calle Arco de la Caridad'],
  ]) {
    const { run } = streets.at(x, z);
    assert.equal(run.road.n, name);
    assert.ok(streets.replacesRoad(run.road, x, z));
    assert.ok(castDown(x, z).length, name);
  }
  const { run } = streets.at(-84, -473.5);
  assert.equal(run.road.n, 'Calle del Parque');
  assert.equal(streets.replacesRoad(run.road, -84, -473.5), false);
  assert.ok(castDown(-84, -469).length, 'acera del Parque');
  assert.ok(castDown(120.9, -383.0).length, 'plaza Serreta');

  const furniture = buildStreetObjects(world, streets);
  assert.ok(furniture.getObjectByName('Parterre de Puerta de la Serreta'));
  for (const [x, z] of PUERTA_SERRETA_GARDEN) assert.equal(world.onRoad(x, z), false);
  for (const [kind, x, z] of CENTRAL_STREET_OBJECTS) {
    assert.equal(world.buildingAt(x, z), undefined, kind);
    const nearby = world.nearestRoad(x, z, 0);
    if (nearby?.road.k === 'living_street') assert.ok(nearby.d > nearby.road.w / 2);
  }
});

test('la Espiga Dorada ocupa su parcela; las fotos de Aire, Cañón y Santa Florentina se conservan', () => {
  const plan = planCascoBuildings(world);
  prepareCascoBuildings(plan);
  const originalPhotos = planFacades(world, read('facades').filter(({ quad }) => quad), heights);
  const mesh = buildCascoBuildings(world, plan);
  const espiga = plan.get(map.buildings.findIndex(({ id }) => id === 'w273601674'));
  assert.ok(espiga.style.sections.some(([edge, start, end, , , , model]) => edge === 16 && start === 7.2 && end === 16.4 && model === 'espiga'));
  for (const name of [espiga.building.n, 'Fachadas de San Miguel', 'Fachadas de Cañón', 'Fachadas de Arco de la Caridad']) {
    const { geometry } = mesh.getObjectByName(name);
    assert.ok(geometry.attributes.position.count > 900);
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  }
  for (const index of [315, 386, 423]) {
    assert.ok(originalPhotos.some(({ facade }) => facade.building === index));
    assert.equal(CENTRAL_BUILDINGS[map.buildings[index].id].overlay, true);
  }
});

test('el Callejón de la Soledad enlaza con la Baronesa y gira bajo el edificio', () => {
  const { run } = streets.at(24.4, 23.6);
  assert.equal(run.road.n, 'Callejón de la Soledad');
  assert.ok(streets.replacesRoad(run.road, 24.4, 23.6));
  assert.ok(castDown(24.4, 23.6).length, 'losas del callejón');

  const plan = planCascoBuildings(world);
  prepareCascoBuildings(plan);
  assert.equal(world.buildingAt(34.15, 12.45), undefined, 'paso bajo el chaflán');
  assert.equal(world.buildingAt(32.4, 9.1)?.id, 'w269396615', 'resto de la huella');
  const model = buildCascoBuildings(world, plan);
  const shrine = model.getObjectByName('Callejón de la Soledad');
  assert.ok(shrine.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(shrine.geometry.attributes.position.count > 900);
  const above = new Raycaster(new Vector3(34.15, 40, 12.45), new Vector3(0, -1, 0));
  assert.ok(above.intersectObject(model.getObjectByName('Fachadas de Baronesa'))[0]?.point.y > 15);
});
