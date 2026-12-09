// El pie del ascensor: pabellón, terraza, escalera y muro apoyados en el terreno y sin estorbar a las calles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, applyHeights, pointInRing } from '../src/world.js';
import { liftAreaPlan, solidLiftArea, buildLiftArea, ROOF_ABOVE } from '../src/lift-area.js';
import { PLACE_IDS } from '../src/places.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
solidLiftArea(world);
const plan = liftAreaPlan(world);
const group = buildLiftArea(world);
const stairs = group.userData.stairs;

const corners = () => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => plan.at(a * plan.hs, b * plan.hd));

test('el pabellón queda en suelo libre: ni calzadas, ni aceras, ni edificios, ni la torre', () => {
  for (let s = -plan.hs - 0.5; s <= plan.hs + 0.5; s += 0.5) {
    for (let t = -plan.hd - 0.5; t <= plan.hd + 2.2; t += 0.5) {
      const [x, z] = plan.at(s, t);
      assert.ok(!world.onRoad(x, z), `pisa una calle en ${x.toFixed(1)},${z.toFixed(1)}`);
      assert.ok(!world.buildingAt(x, z), `pisa un edificio en ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  const tower = world.data.buildings.find((b) => b.id === PLACE_IDS.lift);
  assert.ok(tower);
  for (const [x, z] of corners()) assert.ok(!pointInRing(x, z, tower.p));
  const cx = tower.p.reduce((a, p) => a + p[0], 0) / tower.p.length;
  const cz = tower.p.reduce((a, p) => a + p[1], 0) / tower.p.length;
  assert.ok(Math.hypot(plan.center[0] - cx, plan.center[1] - cz) > 8, 'demasiado cerca de la torre');
});

test('se apoya en el terreno: el pie queda bajo el suelo y la terraza a 4,6 m de la calle', () => {
  assert.ok(Math.abs(plan.roof - plan.street - ROOF_ABOVE) < 1e-9);
  for (let s = -plan.hs; s <= plan.hs; s += 0.5) {
    for (let t = -plan.hd; t <= plan.hd + 1.6; t += 0.5) {
      const terrain = world.heightAt(...plan.at(s, t));
      assert.ok(plan.base <= terrain + 0.05, `flota ${(plan.base - terrain).toFixed(2)} m en s=${s} t=${t}`);
      assert.ok(terrain < plan.roof, 'el terreno sube más que el techo');
    }
  }
  assert.ok(plan.street > 5 && plan.street < 8, `la calle a ${plan.street.toFixed(1)} m: no es la de Gisbert junto al ascensor`);
});

test('la escalera sube de la calle al techo en peldaños de 20 cm como mucho y sin colgar', () => {
  assert.ok(stairs.length > 15);
  let before = plan.street;
  for (const st of stairs) {
    assert.ok(st.top - before > 0.05 && st.top - before <= 0.2, `contrahuella de ${(st.top - before).toFixed(2)} m`);
    assert.ok(st.s1 - st.s0 >= 0.25, 'huella corta');
    before = st.top;
  }
  assert.ok(Math.abs(before - plan.roof) < 0.01, 'no llega al techo');
  // El primer peldaño está a pie de calle y el último pegado a la terraza.
  const first = stairs[0];
  const ground = world.heightAt(...plan.at((first.s0 + first.s1) / 2, (first.t0 + first.t1) / 2));
  assert.ok(Math.abs(first.top - ground) < 0.8, `el primer peldaño queda a ${(first.top - ground).toFixed(2)} m del suelo`);
  for (const st of stairs) {
    const [x, z] = plan.at((st.s0 + st.s1) / 2, (st.t0 + st.t1) / 2);
    assert.ok(!world.onRoad(x, z), 'la escalera pisa una calle');
  }
});

test('lo sólido frena al coche y no cierra ninguna calle', () => {
  for (const [x, z] of corners().map(([cx, cz]) => [cx * 0.9 + plan.center[0] * 0.1, cz * 0.9 + plan.center[1] * 0.1])) {
    assert.equal(world.blockedAt(x, z), 'objeto', `sin obstáculo en ${x.toFixed(1)},${z.toFixed(1)}`);
  }
  // Las calles de al lado siguen libres.
  for (const road of world.data.roads) {
    if (road.n !== 'Calle Gisbert' || road.t) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Math.hypot(a[0] - plan.center[0], a[1] - plan.center[1]) > 120) continue;
      for (let d = 0; d <= length; d += 2) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * d) / length, a[1] + ((b[1] - a[1]) * d) / length];
        const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
        assert.equal(carBlocked(world, x, z, heading), null, `Gisbert cerrada en ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
  }
  const car = createCar({ x: 380, z: -20, heading: 0 });
  resetCar(world, car);
  assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
});

test('una sola malla pequeña, con el muro siguiendo al terreno', () => {
  assert.equal(group.name, 'lift-area');
  const meshes = group.children.filter((c) => c.isMesh);
  assert.equal(meshes.length, 1);
  const p = meshes[0].geometry.attributes.position.array;
  assert.ok(p.every(Number.isFinite));
  const triangles = p.length / 9;
  assert.ok(triangles > 150 && triangles < 2500, `triángulos: ${triangles}`);
  // Ningún vértice del muro de la ladera flota sobre el terreno a más de 10 m ni queda a más de 3 m bajo él.
  let checked = 0;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
    const [dx, dz] = [x - plan.center[0], z - plan.center[1]];
    const side = dx * plan.out[0] + dz * plan.out[1];
    if (side < -4 && side > -5.5) {
      checked++;
      const terrain = world.heightAt(x, z);
      assert.ok(y - terrain < 1.1 && terrain - y < 3.1, `el muro está a ${(y - terrain).toFixed(1)} m del terreno en ${x.toFixed(0)},${z.toFixed(0)}`);
    }
  }
  assert.ok(checked > 20);
});
