import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Raycaster, Vector3 } from '../vendor/three.module.js';
import { AMERICA_MEDIANS } from '../src/america-plan.js';
import { laneLayout } from '../src/markings.js';
import { americaBuildings, buildRipoll } from '../src/nostromo.js';
import { buildRailStation } from '../src/rail-station.js';
import { buildStationMonuments } from '../src/station-monuments.js';
import { prepareStationMap, STATION_AXIS, STATION_MONUMENTS, STATION_ORIGIN } from '../src/station-plan.js';
import { buildStreetPaving } from '../src/street-paving.js';
import { planStreets } from '../src/street-plan.js';
import { applyHeights, createWorld } from '../src/world.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const map = load('cartagena');
applyHeights(map.buildings, load('heights').heights);
prepareStationMap(map);
const world = createWorld(map);
const rayDown = (x, z) => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0));
function stationRay(s, t) {
  const [ux, uz] = STATION_AXIS;
  return rayDown(STATION_ORIGIN[0] + ux * s - uz * t, STATION_ORIGIN[1] + uz * s + ux * t);
}

test('la acera de la estación queda libre y los tres andenes se levantan sobre las vías', () => {
  assert.equal(world.buildingAt(863.2, -557.5), undefined);
  assert.equal(world.blockedAt(863.2, -557.5), null);
  assert.equal(world.buildingAt(878, -547.7)?.id, 'w901154205');

  const station = buildRailStation(world);
  const platforms = station.getObjectByName('Tres andenes y cabecera');
  const rails = station.getObjectByName('Vías de ancho ibérico, traviesas y toperas');
  const canopy = station.getObjectByName('Marquesina central y bancos');
  for (const t of [5.0, 17.0, 37.0]) assert.ok(stationRay(94, t).intersectObject(platforms).length);
  for (const t of [9.73, 23.00, 28.42, 32.77]) assert.ok(stationRay(94, t).intersectObject(rails).length);
  assert.ok(stationRay(100, 17.0).intersectObject(canopy)[0].point.y >
    stationRay(100, 17.0).intersectObject(platforms)[0].point.y + 3.5);
  assert.ok(station.getObjectByName('Taller Renfe Cartagena'));
  assert.ok(rails.geometry.attributes.position.count / 3 < 26_000);
});

test('América conserva ambos sentidos y deja las jardineras y las aceras fuera de la calzada', () => {
  const streets = planStreets(map);
  const road = streets.at(715, -485.3).run.road;
  assert.equal(road.n, 'Avenida de América');
  assert.equal(laneLayout(road).n, 2);
  assert.equal(streets.replacesRoad(road, 715, -485.3), false);
  const paved = buildStreetPaving(world, streets).children.filter(({ name }) => name === 'este');
  assert.ok(rayDown(704, -491.1).intersectObjects(paved).length);
  assert.ok(rayDown(863.2, -557.5).intersectObjects(paved).length, 'acera delante de la estación');

  for (const [a, b, half] of AMERICA_MEDIANS) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [(a[1] - b[1]) / length, (b[0] - a[0]) / length];
    for (const t of [0.07, 0.25, 0.50, 0.75, 0.93]) {
      for (const side of [-half, half]) {
        assert.equal(world.onRoad(a[0] + (b[0] - a[0]) * t + nx * side,
          a[1] + (b[1] - a[1]) * t + nz * side), false);
      }
    }
  }
  const indexes = americaBuildings(world);
  assert.deepEqual(indexes.map((i) => map.buildings[i].id), ['w256169823']);
  const buildings = buildRipoll(world, indexes);
  assert.ok(buildings.getObjectByName('Avenida de América · bloques junto a la estación'));
  assert.ok(map.buildings[indexes[0]].roofAt(783, -546) > world.heightAt(783, -546));
});

test('los monumentos del sector están en sus isletas, fuera de las vías de circulación', () => {
  const models = buildStationMonuments(world);
  for (const [i, { x, z, name }] of STATION_MONUMENTS.entries()) {
    assert.equal(models[i].name, name);
    assert.equal(world.onRoad(x, z), false, name);
    assert.equal(world.blockedAt(x, z), 'objeto', name);
    assert.ok(models[i].children.length >= 2, name);
    models[i].traverse((object) => {
      if (object.isMesh) assert.ok(object.geometry.attributes.position.array.every(Number.isFinite), name);
    });
  }
});
