import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Raycaster, Vector3 } from '../vendor/three.module.js';
import { placeFurniture } from '../src/furniture.js';
import { buildReyCourt, reyKioskBuildings, reyManagesTrees, reyTrees } from '../src/plaza-rey.js';
import { preparePortPlaza, portPlazaGround } from '../src/port-plaza.js';
import { REY_PERGOLAS } from '../src/rey-plan.js';
import { buildStreetObjects, streetVegetation } from '../src/street-objects.js';
import { buildStreetPaving } from '../src/street-paving.js';
import { planStreets } from '../src/street-plan.js';
import { prepareWaterfront, waterfrontGround } from '../src/waterfront.js';
import { createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
preparePortPlaza(map);
prepareWaterfront(map);
const makeWorld = () => createWorld({ ...map, extras: read('extras') }, {
  groundOverlay: (x, z, y) => waterfrontGround(x, z, portPlazaGround(x, z, y)),
});
const plan = planStreets(map);

test('el pavimento cubre las tres arterias y las aceras no sustituyen las calzadas', () => {
  const world = makeWorld();
  const samples = [
    [-111, -6, 'Calle Mayor'],
    [-221, -243, 'Calle Puerta de Murcia'],
    [-317, -387, 'Calle del Carmen'],
    [-813, -1344, 'Alameda de San Antón'],
    [735, -40, 'Cuesta del Batel'],
    [695, -280, 'Calle Trovero Marín'],
    [654, -429, 'Plaza de las Puertas de San José'],
    [651, -530, 'Calle Capitanes Ripoll'],
    [-199, -741, 'Paseo de Alfonso XIII'],
    [-524, -393, 'Calle Real'],
    [-557, -744, 'Plaza de España'],
  ];
  for (const [x, z, name] of samples) assert.equal(plan.at(x, z)?.run.road.n, name);
  assert.ok(plan.replacesRoad({ k: 'pedestrian' }, -111, -6));
  assert.equal(plan.replacesRoad({ k: 'primary' }, 651, -530), false);
  assert.equal(plan.replacesRoad({ k: 'secondary' }, -524, -393), false);
  const paving = buildStreetPaving(world, plan);
  assert.deepEqual(new Set(paving.children.map(({ name }) => name)),
    new Set(['casco', 'alameda', 'espana', 'este', 'xiii', 'real']));
  const centre = paving.children
    .filter(({ name }) => name === 'alameda')
    .map(({ geometry }) => geometry.attributes.position);
  assert.ok(centre.some((points) => {
    for (let i = 0; i < points.count; i++) {
      if (Math.hypot(points.getX(i) + 620, points.getZ(i) + 841) < 3) return true;
    }
    return false;
  }), 'hay losas en el paseo central de la Alameda');
});

test('las pérgolas y el mobiliario respetan la planta del muelle y los puntos cartografiados', () => {
  const world = makeWorld();
  const obstacles = new Set();
  world.addObstacle = (x, z) => obstacles.add(`${x}/${z}`);
  const group = buildStreetObjects(world, plan, read('street-objects'));
  const slats = group.getObjectByName('Pérgolas de Cartagenas del Mundo').geometry;
  const sails = group.getObjectByName('Velas del paseo Alfonso XII').geometry;
  slats.computeBoundingBox();
  sails.computeBoundingBox();
  assert.ok(slats.boundingBox.min.x > 68 && slats.boundingBox.max.x < 132);
  assert.ok(sails.boundingBox.min.x > 3 && sails.boundingBox.max.x < 199);
  assert.equal(sails.attributes.position.count / 3, 120);
  for (const [x, z] of [[589.1, 275.4], [338.4, 279.9], [-273.7, -47.9], [635.8, -388.4], [-408.9, -745.4]]) {
    assert.ok(obstacles.has(`${x}/${z}`), `falta mobiliario en ${x}, ${z}`);
  }
  assert.equal(obstacles.has('105/273'), false, 'el interior de Cartagenas del Mundo queda despejado');
});

test('se conservan los árboles de la mediana de Ripoll y de la ladera del Batel', () => {
  const world = makeWorld();
  const survey = streetVegetation(world, plan);
  const { trees } = placeFurniture(world, { trees: survey, manages: plan.managesTrees, halfLane: plan.halfLane });
  for (const [x, z] of [[648, -604.4], [642, -661.6], [695.4, -108.1]]) {
    assert.ok(trees.some((tree) => survey.includes(tree) && tree.x === x && tree.z === z));
  }
});

test('las dos plazas del Rey quedan pavimentadas y la balaustrada deja libre el acceso de la calle Real', () => {
  const world = makeWorld();
  const court = buildReyCourt(world);
  assert.equal(REY_PERGOLAS.length, 13);
  for (const [x, z] of REY_PERGOLAS) assert.equal(world.blockedAt(x, z), 'objeto');
  for (const [x, z] of [[-333, -154], [-318.4, -100.8], [-300, -104]]) assert.equal(world.blockedAt(x, z), null);
  assert.deepEqual(reyKioskBuildings(world).map((i) => world.data.buildings[i].h), [2.85, 2.85]);
  const paving = buildStreetPaving(world, plan);
  const ray = new Raycaster();
  for (const [x, z] of [[-255, -39], [-211, -46], [-315.1, -151.1], [-300, -163], [-313.4, -130]]) {
    ray.set(new Vector3(x, 50, z), new Vector3(0, -1, 0));
    const stone = ray.intersectObject(paving)[0];
    assert.ok(stone?.point.y > world.groundAt(x, z) + 0.25, `faltan losas en ${x}, ${z}`);
  }
  const lamps = court.getObjectByName('Luz integrada en las pérgolas');
  assert.equal(lamps.material.opacity, 0);
  court.userData.setNight(0.9);
  assert.equal(lamps.material.opacity, 0.9);

  const { trees } = placeFurniture(world, { trees: reyTrees(), manages: reyManagesTrees, halfLane: plan.halfLane });
  assert.ok(trees.some(({ x, z, kind }) => x === -323 && z === -142.1 && kind === 'date'));
});
