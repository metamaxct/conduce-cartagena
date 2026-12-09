import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, applyHeights, pointInRing } from '../src/world.js';
import { planFacades } from '../src/frontage.js';
import { landmarkBuildings, photoFree, buildLandmarks, carmenFootprint } from '../src/landmarks.js';
import { ringDistance } from '../src/landmarks-kit.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

// Mismo orden que main.js: alturas, mundo, plan de fotos y después los edificios singulares.
function setup() {
  const data = read('data/cartagena.json');
  const { heights } = read('data/heights.json');
  applyHeights(data.buildings, heights);
  const world = createWorld({ ...data, extras: read('data/extras.json') });
  planFacades(world, read('data/facades.json').filter((f) => f.quad), heights);
  return world;
}

// Recorre los vértices de cada triángulo y su centro.
function* samples(group) {
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    for (let k = 0; k < p.length; k += 9) {
      yield [p[k], p[k + 1], p[k + 2]];
      yield [p[k + 3], p[k + 4], p[k + 5]];
      yield [p[k + 6], p[k + 7], p[k + 8]];
      yield [(p[k] + p[k + 3] + p[k + 6]) / 3, (p[k + 1] + p[k + 4] + p[k + 7]) / 3, (p[k + 2] + p[k + 5] + p[k + 8]) / 3];
    }
  }
}

function nearestSite(sites, x, z) {
  let best = { d: Infinity };
  for (const ring of sites) {
    const d = pointInRing(x, z, ring) ? 0 : ringDistance(x, z, ring);
    if (d < best.d) best = { d, ring };
  }
  return best;
}

test('el Ayuntamiento y las iglesias se dibujan aparte y sin la foto mal colocada', () => {
  const world = setup();
  const set = landmarkBuildings(world);
  assert.deepEqual([...set].sort((a, b) => a - b), [0, 2, 8, 9, 450]);
  const names = [...set].map((i) => world.data.buildings[i].n).join(' | ');
  for (const re of [/Consistorial/, /Caridad/, /Claret/, /Santa María de Gracia/, /Catedral/]) assert.match(names, re);
  const free = photoFree(world);
  for (const i of [0, 2, 9, 450, 402]) assert.ok(free.has(i), `foto ${i}`);
  // La iglesia del Carmen ocupa una franja libre, sin edificios ni calzada.
  const ring = carmenFootprint();
  const [cx, cz] = ring.reduce(([a, b], [x, z]) => [a + x / 4, b + z / 4], [0, 0]);
  for (const [x, z] of [[cx, cz], ...ring.map(([x, z]) => [x + (cx - x) * 0.05, z + (cz - z) * 0.05])]) {
    assert.equal(world.buildingAt(x, z), undefined);
    assert.equal(world.onRoad(x, z), false);
  }
});

test('la geometría queda junto a su huella, sobre el suelo y dentro del presupuesto', () => {
  const world = setup();
  const group = buildLandmarks(world);
  const sites = [...landmarkBuildings(world)].map((i) => world.data.buildings[i].p).concat([carmenFootprint()]);
  assert.ok(group.children.length <= 7, `mallas: ${group.children.length}`);
  const triangles = group.children.reduce((s, mesh) => s + mesh.geometry.attributes.position.count / 3, 0);
  assert.ok(triangles < 150000, `triángulos: ${triangles}`);
  for (const [name, count] of Object.entries(group.userData.triangles)) assert.ok(count > 500, `${name}: ${count}`);
  for (const [x, y, z] of samples(group)) {
    const { d, ring } = nearestSite(sites, x, z);
    if (d > 3.5) assert.fail(`(${x.toFixed(1)}, ${z.toFixed(1)}) a ${d.toFixed(1)} m de su huella`);
    const low = Math.min(...ring.map(([a, b]) => world.heightAt(a, b)));
    if (y < low - 1.2 || y > low + 60) assert.fail(`altura ${y.toFixed(1)} en (${x.toFixed(1)}, ${z.toFixed(1)}), suelo ${low.toFixed(1)}`);
  }
});

test('a la altura del coche nada sale a la calzada y lo que sobresale frena', () => {
  const world = setup();
  const group = buildLandmarks(world);
  const sites = [...landmarkBuildings(world)].map((i) => world.data.buildings[i].p).concat([carmenFootprint()]);
  for (const [x, y, z] of samples(group)) {
    if (y > world.heightAt(x, z) + 1.7) continue;
    if (nearestSite(sites, x, z).d < 0.2) continue;
    if (world.onRoad(x, z)) assert.fail(`en la calzada: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
    if (world.blockedAt(x, z) === null) assert.fail(`no frena: (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
  }
  // La iglesia del Carmen, sin huella en el mapa, frena el coche con obstáculos.
  const ring = carmenFootprint();
  const [cx, cz] = ring.reduce(([a, b], [x, z]) => [a + x / 4, b + z / 4], [0, 0]);
  const [mx, mz] = [(ring[1][0] + ring[2][0]) / 2, (ring[1][1] + ring[2][1]) / 2];
  assert.notEqual(world.blockedAt(mx + (cx - mx) * 0.04, mz + (cz - mz) * 0.04), null);
});

test('las paredes modeladas a mano frenan y no cierran ninguna calle de paso', async () => {
  const { createWorld, carBlocked, isDrivable } = await import('../src/world.js');
  const { solidLandmarks, landmarkBuildings } = await import('../src/landmarks.js');
  const { readFileSync } = await import('node:fs');
  const map = () => JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
  const open = createWorld(map());
  const solid = createWorld(map());
  solidLandmarks(solid);
  for (const i of landmarkBuildings(solid)) {
    const ring = solid.data.buildings[i].p;
    const x = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const z = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    if (solid.buildingAt(x, z)) assert.equal(solid.blockedAt(x, z), 'edificio');
  }
  // Tramos de calzada para coches (no peatonales) que antes se podían recorrer y ahora no.
  const closed = [];
  for (const road of solid.data.roads) {
    if (!isDrivable(road) || road.k === 'pedestrian') continue;
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1];
      const [bx, bz] = road.p[i];
      const x = (ax + bx) / 2;
      const z = (az + bz) / 2;
      const heading = Math.atan2(bx - ax, bz - az);
      if (!carBlocked(open, x, z, heading) && carBlocked(solid, x, z, heading)) closed.push(road.n ?? road.k);
    }
  }
  assert.deepEqual(closed, []);
});
