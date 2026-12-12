import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.js';
import { buildLiftArea, liftAreaPlan, solidLiftArea } from '../src/lift-area.js';
import { buildPlazaSpaces, fortunaEntrance } from '../src/plazas.js';
import { createWorld } from '../src/world.js';
import { buildCaballero, planCaballero } from '../src/caballero.js';

const map = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

test('Caballero conserva el paso entre el Augusteum y el jardín de la Casa Moreno', () => {
  const world = createWorld(structuredClone(map));
  const plan = planCaballero(world, new Set());
  assert.equal(new Set(plan.facades.map(entry => entry.building.id)).size, 10);
  const model = buildCaballero(world);
  const geometry = model.children.find(child => child.isMesh).geometry;
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  const [a,b] = world.data.roads.find(road => road.n === 'Calle Caballero').p;
  for (let i=0; i<=90; i++) {
    const x = a[0]+(b[0]-a[0])*i/90, z = a[1]+(b[1]-a[1])*i/90;
    assert.ok(!world.obstacleAt(x,z));
  }
});

test('Casa de la Fortuna tiene portal acristalado y señalización junto al acceso de Risueño', () => {
  const world = createWorld(map);
  const portal = buildPlazaSpaces(world).getObjectByName('Casa de la Fortuna · acceso de la plaza del Risueño');
  const { threshold, approach } = fortunaEntrance(world);
  assert.deepEqual(portal.userData.entrance, { threshold, approach });
  assert.ok(Math.hypot(threshold[0] - 252.14, threshold[1] + 245.87) < 0.05);
  assert.ok(!world.buildingAt(...approach));
  assert.notEqual(world.blockedAt(...approach), 'objeto');
  const bounds = new THREE.Box3().setFromObject(portal);
  assert.ok(bounds.containsPoint(new THREE.Vector3(threshold[0], world.groundAt(...threshold) + 2.8, threshold[1])));
});

test('el portal del Museo-Refugio mira hacia la torre sin cruzar la escalera ni la calzada', () => {
  const world = createWorld(map);
  solidLiftArea(world);
  const museum = buildLiftArea(world);
  const { entrance, approach } = liftAreaPlan(world);
  assert.deepEqual(museum.userData.entrance, entrance);
  assert.deepEqual(museum.userData.approach, approach);
  assert.ok(Math.hypot(entrance[0] - 369.44, entrance[1] + 19.08) < 0.05);
  assert.ok(!world.onRoad(...approach));
  assert.ok(!world.buildingAt(...approach));
  assert.notEqual(world.blockedAt(...approach), 'objeto');
  const bounds = new THREE.Box3().setFromObject(museum);
  assert.ok(bounds.containsPoint(new THREE.Vector3(entrance[0], world.groundAt(...entrance) + 2, entrance[1])));
});
