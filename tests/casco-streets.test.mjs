import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Raycaster, Vector3 } from '../vendor/three.module.js';
import { buildingSpan } from '../src/city.js';
import { CAMPOS_PLANTERS, CAMPOS_TREE } from '../src/campos-plan.js';
import { buildCascoBuildings, planCascoBuildings, prepareCascoBuildings } from '../src/casco-streets.js';
import { memorialSites } from '../src/memorials.js';
import { rooftopParts } from '../src/rooftops.js';
import { sanFranciscoBuildings } from '../src/san-francisco-facades.js';
import { buildStreetPaving } from '../src/street-paving.js';
import { buildStreetObjects, streetVegetation } from '../src/street-objects.js';
import { planStreets } from '../src/street-plan.js';
import { applyHeights, createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
applyHeights(map.buildings, read('heights').heights);
const world = createWorld(map);
const buildings = planCascoBuildings(world);
prepareCascoBuildings(buildings);
const facades = buildCascoBuildings(world, buildings);

test('Honda, Campos, Jara y Bretau levantan sus edificios sobre las huellas correctas', () => {
  const landmarks = new Map([
    ['w48774717', 'Delegación de Hacienda · Edificio Foro'], ['w226853371', 'La Casa de las Flores'],
    ['w56061902', 'Gran Hotel'], ['w224971167', 'Palacio de Molina'], ['w224982124', 'Casa Doggio'],
    ['w236048709', 'Casa Alessón'], ['w236048698', 'Sede de los Marrajos'], ['w261676930', 'Casa Clares'],
  ]);
  const nextDoor = sanFranciscoBuildings(world);
  for (const [id, name] of landmarks) {
    const index = map.buildings.findIndex((building) => building.id === id);
    assert.ok(buildings.has(index));
    assert.equal(nextDoor.has(index), false);
    const { geometry } = facades.getObjectByName(name);
    assert.ok(geometry.attributes.position.count > 500);
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  }
});

test('el torreón se conserva sobre la cornisa del Gran Hotel', () => {
  const index = map.buildings.findIndex(({ id }) => id === 'w56061902');
  const { top } = buildingSpan(world, map.buildings[index]);
  const turret = rooftopParts(world, read('rooftops').filter(({ building }) => building === index))
    .find(({ type }) => type === 'turret');
  assert.equal(turret.base, top);
  assert.ok(turret.position.some((value, i) => i % 3 === 1 && value > top + 6));
});

test('el pavimento cubre la plataforma de Campos y el callejón mantiene sus pasos libres', () => {
  const streets = planStreets(map);
  for (const [x, z, name] of [[-111, -199.5, 'Calle Honda'], [30, -139, 'Calle Campos'],
    [55, -51, 'Calle Jara'], [-66, -155, 'Callejón de Bretau'], [-105, -190, 'Plaza de los Tres Reyes']]) {
    const { run } = streets.at(x, z);
    assert.equal(run.road.n, name);
    assert.ok(streets.replacesRoad(run.road, x, z));
    assert.equal(world.blockedAt(x, z), null);
  }
  const meshes = buildStreetPaving(world, streets).children.filter(({ name }) => name === 'casco');
  const atHacienda = new Raycaster(new Vector3(33.6, 60, -132.9), new Vector3(0, -1, 0));
  assert.ok(atHacienda.intersectObjects(meshes).length, 'la piedra llega al espacio junto a Hacienda');
});

test('las fachadas singulares de Duque y San Ginés ocupan sus parcelas catastrales', () => {
  for (const [id, name] of [
    ['w273604008', 'Casa de José Lizana'],
    ['w273610282', 'Casa del Duque de Nájera · Edificio Bonet'],
    ['w273610924', 'Edificio Castelló Gironés · Casa Ganga Ruiz'],
  ]) {
    const index = map.buildings.findIndex((building) => building.id === id);
    assert.equal(buildings.get(index)?.style.name, name);
    const { geometry } = facades.getObjectByName(name);
    assert.ok(geometry.attributes.position.count > 500);
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  }
});

test('Duque mantiene el paso hasta la Merced y San Ginés está pavimentada hasta la fuente', () => {
  const streets = planStreets(map);
  const paved = buildStreetPaving(world, streets).children.filter(({ name }) => name === 'casco');
  for (const [x, z, kind] of [[211, -186, 'living_street'], [288, -247, 'tertiary'], [316, -268, 'tertiary']]) {
    const { run } = streets.at(x, z);
    assert.equal(run.road.n, 'Calle del Duque');
    assert.equal(run.road.k, kind);
    assert.ok(streets.replacesRoad(run.road, x, z));
    assert.equal(world.blockedAt(x, z), null);
    assert.ok(new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObjects(paved).length);
  }
  const fountain = memorialSites(world).find(({ id }) => id === 'sanGines');
  assert.ok(Math.hypot(fountain.x - 192.7, fountain.z + 132.75) < 1);
  assert.ok(fountain.turn < -1 && fountain.turn > -1.6);
  for (const [x, z] of [[168, -161], [178, -137], [192, -132.7], [197, -131]]) {
    assert.ok(new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObjects(paved).length);
  }
});

test('Palas y San Francisco conectan Cuatro Santos, Campos y San Ginés', () => {
  const streets = planStreets(map);
  const meshes = buildStreetPaving(world, streets).children.filter(({ name }) => name === 'casco');
  for (const [x, z, name] of [[85, -101, 'Calle Palas'], [68, -129.6, 'Calle Palas'],
    [120, -163.25, 'Calle San Francisco'], [151, -164.7, 'Calle San Francisco'],
    [31, -139.5, 'Calle Campos']]) {
    const { run } = streets.at(x, z);
    assert.equal(run.road.n, name);
    assert.ok(streets.replacesRoad(run.road, x, z));
    assert.ok(new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObjects(meshes).length);
  }
  const building = [...buildings.values()].find(({ building }) => building.id === 'w273604010').building;
  const { top } = buildingSpan(world, building);
  const geometry = facades.getObjectByName(building.n).geometry;
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.max.y > top + 3.5, 'la torre del reloj remata el chaflán');
  assert.ok(facades.getObjectByName('Bajos comerciales de Campos y San Francisco'));
  const zorrilla = new Raycaster(new Vector3(102.6, 60, -150), new Vector3(0, -1, 0));
  assert.ok(zorrilla.intersectObjects(meshes).length, 'las losas llegan al callejón de Zorrilla');
});

test('terrazas y jardineras de Campos quedan a los lados del paso', () => {
  const w = createWorld(map);
  const streets = planStreets(map);
  const group = buildStreetObjects(w, streets);
  const geometry = group.getObjectByName('Terrazas y jardineras de Campos y San Francisco').geometry;
  assert.ok(geometry.attributes.position.count > 2400);
  const [x, z] = CAMPOS_TREE;
  assert.equal(streetVegetation(w, streets).filter((t) => t.x === x && t.z === z).length, 1);
  for (const { at, kind } of CAMPOS_PLANTERS) {
    assert.equal(w.buildingAt(...at), undefined);
    if (kind === 'palm') assert.equal(w.blockedAt(...at), 'objeto');
  }
  for (const run of streets.runs.filter(({ road }) =>
    ['Calle Palas', 'Calle Campos', 'Calle San Francisco'].includes(road.n) && road.k === 'living_street')) {
    for (let d = 0; d < run.len; d += 0.65) {
      assert.equal(w.blockedAt(run.a[0] + run.ux * d, run.a[1] + run.uz * d), null);
    }
  }
});
