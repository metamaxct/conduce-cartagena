import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareAxisElevations } from '../src/axis-streets.js';
import { AXIS_FRONTS } from '../src/axis-streets-plan.js';
import { parcelShell, shellEdge, shellRoof } from '../src/axis-shells.js';
import { buildElevations } from '../src/elevations.js';
import { applyHeights, createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));

test('el eje comercial modela parcelas en ambas aceras y recupera la posición de Barthe, Serón y Llagostera', () => {
  const map = read('cartagena');
  applyHeights(map.buildings, read('heights').heights);
  const world = createWorld(map);
  const axis = prepareAxisElevations(world);
  const models = buildElevations(world, axis.facades, { tileSize: 96 });
  const { frontages } = models.userData;
  assert.equal(axis.shells.size, Object.keys(AXIS_FRONTS).length);
  assert.ok(frontages.size > 120);
  const streets = [...new Set(axis.facades.map(({ street }) => street))];
  for (const street of ['Calle Mayor', 'Calle Puerta de Murcia', 'Calle del Carmen']) assert.ok(streets.includes(street));
  assert.ok(models.children.length > 7 && models.children.length < 20);
  assert.ok(models.children.every(({ geometry }) => geometry.attributes.position.array.every(Number.isFinite)));
  assert.ok(axis.replaced.has(415) && axis.replaced.has(393));

  const plot = (ref) => [...frontages.entries()].find(([key]) => key.includes(`:${ref}:`))[1];
  const barthe = plot(7938328);
  assert.ok(barthe.C[1] > -252 && barthe.C[1] < -233);
  const seron = plot(7540521);
  assert.ok(seron.C[1] > -512 && seron.C[1] < -492);
  const former = map.buildings.find(({ id }) => id === 'w273735364');
  assert.ok(former.roofAt(-154, -85) < world.heightAt(-154, -85) + 1);
  assert.ok(former.roofAt(-165, -121) > world.heightAt(-165, -121) + 14);
  for (const [x, z] of [[-98.3, 17.8], [-218.6, -240.4], [-420.1, -487.1]]) {
    assert.ok(world.onRoad(x, z));
    assert.equal(world.blockedAt(x, z), null);
  }
});

test('la distinta altura de las parcelas alcanza las paredes, el tejado y la medianera', () => {
  const shell = parcelShell([
    { ref: 1, top: 11, a: [0, 0], b: [0, 4] },
    { ref: 2, top: 17, a: [0, 4], b: [0, 8] },
  ]);
  assert.deepEqual(shellEdge(shell, [0, 1], [0, 7]), [{ lo: 0, hi: 0.5, top: 11 }, { lo: 0.5, hi: 1, top: 17 }]);
  const points = [];
  shellRoof({ vertex: (...v) => points.push(v) }, shell, [[0, 0], [3, 8], [0, 8]], 'roof', 'wall');
  assert.ok(points.some(([, y, , mat]) => y === 11 && mat === 'roof'));
  assert.ok(points.some(([, y, , mat]) => y === 17 && mat === 'roof'));
  assert.equal(points.filter(([, , z, mat]) => z === 4 && mat === 'wall').length, 6);
});
