import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing } from '../src/world.js';
import { PLACE_IDS, placeBuildings, solidPlaces, buildPlaces } from '../src/places.js';

const load = () => JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

const world = createWorld(load());
solidPlaces(world);
const group = buildPlaces(world);

// Puntos repartidos por cada triángulo, a menos de `gap` metros unos de otros.
function* surface(gap = 0.8) {
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]]);
      const side = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2]), Math.hypot(b[1] - a[1], c[1] - a[1]));
      const n = Math.max(1, Math.ceil(side / gap));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; u + v <= n; v++) yield [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * u + (c[k] - a[k]) * v) / n);
      }
    }
  }
}

test('todos los sitios tienen huella y geometría dentro del presupuesto', () => {
  assert.equal(placeBuildings(world).size, Object.keys(PLACE_IDS).length);
  assert.equal(group.name, 'places');
  assert.ok(group.children.length <= 6, `mallas: ${group.children.length}`);
  let triangles = 0;
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), mesh.name);
    triangles += p.length / 9;
  }
  assert.ok(triangles > 1000 && triangles < 60000, `triángulos: ${triangles}`);
});

test('las paredes frenan y al lado se puede aparcar', () => {
  // Batel, las dos barras del ARQUA, la torre del ascensor y la portada de la plaza.
  for (const [x, z] of [[577, 243], [360, 241], [365, 267], [365.6, -12.7], [462, -78]]) assert.equal(world.blockedAt(x, z), 'edificio', `${x} ${z}`);
  // El muro del ruedo al norte y al oeste, y el derrumbe del suroeste.
  for (const [x, z] of [[426.8, -104], [394, -71], [403, -48]]) assert.equal(world.blockedAt(x, z), 'objeto', `${x} ${z}`);
  for (const [x, z] of [[500, -90], [376, -10], [384, 222], [590, 214]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 40, 'recoloca lejos');
  }
});

test('a la arena de la plaza no se entra', () => {
  const seen = new Set(['0,0']);
  const queue = [[0, 0]];
  assert.equal(world.blockedAt(426.8, -71.2), null);
  while (queue.length) {
    const [i, j] = queue.pop();
    assert.ok(Math.hypot(i, j) < 45 * 2, 'hay un paso en el ruedo');
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [i + di, j + dj];
      if (seen.has(`${a},${b}`)) continue;
      seen.add(`${a},${b}`);
      if (!world.blockedAt(426.8 + a / 2, -71.2 + b / 2)) queue.push([a, b]);
    }
  }
});

test('ninguna huella sustituida se come una calzada', () => {
  for (const i of placeBuildings(world)) {
    const ring = world.data.buildings[i].p;
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) assert.ok(!(pointInRing(x, z, ring) && world.onRoad(x, z)), `${i}: ${x} ${z}`);
    }
  }
});

test('las calles cercanas siguen abiertas', () => {
  const before = createWorld(load());
  const near = ([x, z]) => [[430, -60], [360, -15], [380, 250], [590, 245]].some(([a, b]) => Math.hypot(x - a, z - b) < 160);
  let checked = 0;
  for (const road of world.data.roads.filter(isDrivable)) {
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s <= length; s += 1) {
        for (const off of [-1, 0, 1]) {
          const x = a[0] + ((b[0] - a[0]) * s) / length + Math.cos(heading) * off;
          const z = a[1] + ((b[1] - a[1]) * s) / length - Math.sin(heading) * off;
          if (!near([x, z]) || carBlocked(before, x, z, heading)) continue;
          checked++;
          assert.equal(carBlocked(world, x, z, heading), null, `${road.n ?? road.k} en ${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
    }
  }
  assert.ok(checked > 1000, `muestras: ${checked}`);
});

test('nada invade la calzada por debajo de 4,5 m', () => {
  for (const [x, y, z] of surface(0.8)) {
    if (!world.onRoad(x, z)) continue;
    const over = y - world.heightAt(x, z);
    assert.ok(over < 0 || over >= 4.5, `a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('lo que sobresale a la altura del coche lo frena', () => {
  const around = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * 0.5, Math.sin((k * Math.PI) / 4) * 0.5])];
  for (const [x, y, z] of surface(0.8)) {
    const over = y - world.heightAt(x, z);
    if (over < 0.35 || over > 2) continue;
    assert.ok(around.some(([dx, dz]) => world.blockedAt(x + dx, z + dz)), `a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('las paredes llegan al suelo en las esquinas de cada huella', () => {
  const vertices = group.children.flatMap((mesh) => {
    const p = mesh.geometry.attributes.position.array;
    return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  });
  // Huellas cuyas esquinas son esquinas del modelo.
  for (const key of ['bullring', 'arquaStreet', 'arquaDock']) {
    for (const [cx, cz] of world.data.buildings.find((b) => b.id === PLACE_IDS[key]).p) {
      const low = Math.min(...vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 0.3).map((v) => v[1]));
      assert.ok(low <= world.heightAt(cx, cz) + 0.01, `${key}: ${cx} ${cz} queda a ${(low - world.heightAt(cx, cz)).toFixed(2)} m`);
    }
  }
  for (const [cx, cz] of [[487.7, 233.9], [489.4, 262.7], [693.1, 224.4], [694.4, 252.9]]) {
    assert.ok(vertices.some(([x, y, z]) => Math.hypot(x - cx, z - cz) < 0.5 && y <= world.heightAt(cx, cz)), `batel: ${cx} ${cz}`);
  }
});

test('la pasarela va del ascensor al cerro del castillo por encima de todo', () => {
  const deck = world.heightAt(333.6, -4.6) + 0.3;
  assert.ok(deck - world.heightAt(381, -14) > 35, 'poca altura sobre la calle Gisbert');
  for (let t = 0; t <= 1; t += 0.02) {
    const [x, z] = [365.6 + (333.6 - 365.6) * t, -12.7 + (-4.6 + 12.7) * t];
    assert.ok(world.heightAt(x, z) <= deck - 0.25, `el cerro atraviesa el tablero en ${x.toFixed(1)}`);
  }
});
