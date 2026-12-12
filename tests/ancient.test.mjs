import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing } from '../src/world.js';
import { landmarkBuildings } from '../src/landmarks.js';
import { siteBuildings } from '../src/sites.js';
import { placeBuildings } from '../src/places.js';
import { fortBuildings } from '../src/forts.js';
import { civicBuildings } from '../src/civic.js';
import { arsenalBuildings } from '../src/arsenal-plan.js';
import { rooftopParts } from '../src/rooftops.js';
import { ANCIENT_IDS, ancientBuildings, solidAncient, buildAncient } from '../src/ancient.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const load = () => ({ ...read('cartagena'), extras: read('extras') });

const world = createWorld(load());
solidAncient(world);
const group = buildAncient(world);
const ringOf = (key) => world.data.buildings.find((b) => b.id === ANCIENT_IDS[key]).p;

// Dónde está cada sitio y hasta qué distancia puede llegar su geometría.
const SITES = {
  molinete: [-45, -290, 130],
  museoForo: [80, -319, 34],
  punica: [559, -453, 35],
  castillo: [256, -13, 120],
};
const siteOf = (x, z) => Object.keys(SITES).find((k) => Math.hypot(x - SITES[k][0], z - SITES[k][1]) <= SITES[k][2]);

const vertices = group.children.flatMap((mesh) => {
  const p = mesh.geometry.attributes.position.array;
  return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
});

// Puntos repartidos por cada triángulo, a menos de `gap` metros unos de otros.
function* surface(gap = 0.8) {
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]]);
      const side = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2]), Math.abs(b[1] - a[1]), Math.abs(c[1] - a[1]));
      const n = Math.max(1, Math.ceil(side / gap));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; u + v <= n; v++) yield [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * u + (c[k] - a[k]) * v) / n);
      }
    }
  }
}

test('sustituye edificios que no dibuja ningún otro módulo', () => {
  const mine = ancientBuildings(world);
  assert.equal(mine.size, Object.keys(ANCIENT_IDS).length);
  assert.ok(mine.has(791));
  for (const other of [landmarkBuildings(world), siteBuildings(world), placeBuildings(world), fortBuildings(world), civicBuildings(world), arsenalBuildings(world)]) {
    for (const i of mine) assert.ok(!other.has(i), `${i} ya está modelado`);
  }
});

test('con world.industrial no quedan remates de los edificios sustituidos', () => {
  const mine = ancientBuildings(world);
  const spec = read('rooftops');
  // El rótulo «Castillo de la Concepción» de rooftops.json cuelga del cuerpo alto, no del recinto.
  assert.ok(spec.some((r) => mine.has(r.building)));
  const copy = createWorld(load());
  copy.industrial = mine;
  assert.ok(rooftopParts(copy, spec).every((part) => !mine.has(part.building)));
});

test('cada sitio tiene geometría en su lugar y dentro del presupuesto', () => {
  assert.equal(group.name, 'ancient');
  assert.ok(group.children.filter(mesh => !mesh.material.transparent).length <= 3);
  const glass = group.children.filter(mesh => mesh.material.transparent);
  assert.equal(glass.length, 1);
  assert.equal(glass[0].name, 'glass');
  assert.ok(vertices.every((v) => v.every(Number.isFinite)));
  const triangles = vertices.length / 3;
  assert.ok(triangles > 5000 && triangles < 60000, `triángulos: ${triangles}`);
  const seen = new Set();
  for (const [x, , z] of vertices) {
    const site = siteOf(x, z);
    assert.ok(site, `geometría suelta en ${x.toFixed(1)} ${z.toFixed(1)}`);
    seen.add(site);
  }
  assert.equal(seen.size, Object.keys(SITES).length);
});

test('las alturas son las de cada sitio', () => {
  const inside = (key) => vertices.filter(([x, , z]) => pointInRing(x, z, ringOf(key)));
  const check = (key, x, z, min, max) => {
    const h = Math.max(...inside(key).map((v) => v[1])) - world.heightAt(x, z);
    assert.ok(h > min && h < max, `${key}: ${h.toFixed(1)} m`);
  };
  // Hasta la punta del mástil.
  check('castle', 259, -12, 14, 21);
  check('canopy', -70, -228, 6, 11);
  check('mill', -71.7, -348, 7.5, 10);
  check('hermitage', -151.5, -267, 7.5, 12);
  check('punic', 561, -465, 4, 11);
});

test('muros y torres arrancan por debajo del terreno', () => {
  const corners = ['castle', 'macho', 'canopy', 'mill', 'hermitage', 'punic'].flatMap(ringOf)
    // La esquina de la Muralla Púnica que muerde la calle va metida hacia dentro.
    .filter(([x, z]) => !(Math.abs(x - 553.4) < 0.1 && Math.abs(z + 425.7) < 0.1));
  for (const [cx, cz] of corners) {
    const near = vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 0.7);
    assert.ok(near.some(([x, y, z]) => y <= world.heightAt(x, z)), `en el aire: ${cx} ${cz}`);
  }
});

test('se levantan los muros de data/detail.json que no dibuja nadie', () => {
  const detail = read('detail');
  const drawn = (id) => {
    const { p } = detail.features.find((f) => f.id === id);
    const points = p.slice(1).flatMap((b, i) => Array.from({ length: 10 }, (_, k) => [p[i][0] + ((b[0] - p[i][0]) * k) / 10, p[i][1] + ((b[1] - p[i][1]) * k) / 10]));
    return points.filter(([x, z]) => vertices.some((v) => Math.hypot(v[0] - x, v[2] - z) < 1.5)).length / points.length;
  };
  // Cerro del castillo, bancales del Molinete y muros del foro. De w225978923 solo sale el tramo
  // este: el resto va sobre el borde de una calle peatonal por la que se puede circular.
  for (const id of ['w225978929', 'w1456883892', 'w228450409', 'w226878003', 'w229675126', 'w1456103885', 'w226878005']) {
    assert.ok(drawn(id) > 0.5, `${id}: ${(drawn(id) * 100).toFixed(0)} %`);
  }
});

test('lo que se ve macizo frena', () => {
  // Torre del castillo, recinto, bajo la cubierta del foro, molinos.
  for (const [x, z] of [[258, -12], [270, -35], [-70, -228], [-71.7, -348], [-151.5, -267]]) assert.equal(world.blockedAt(x, z), 'edificio', `${x} ${z}`);
  assert.equal(world.blockedAt(561, -465), 'edificio');
  // Muro del castillo, bancal y muro romano.
  for (const [x, z] of [[245, 25.8], [-87, -319.6], [50.5, -294.5]]) assert.equal(world.blockedAt(x, z), 'objeto', `${x} ${z}`);
});

test('ni huellas sólidas ni geometría se comen una calzada', () => {
  for (const i of ancientBuildings(world)) {
    const { p: ring, solid } = world.data.buildings[i];
    if (!solid) continue;
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) assert.ok(!(pointInRing(x, z, ring) && world.onRoad(x, z)), `${i}: ${x} ${z}`);
    }
  }
  for (const [x, y, z] of surface(0.8)) {
    if (!world.onRoad(x, z)) continue;
    assert.ok(y < world.groundAt(x, z), `sobre la calzada en ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`);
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

test('las calles cercanas siguen abiertas', () => {
  const before = createWorld(load());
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
          if (!siteOf(x, z) || carBlocked(before, x, z, heading)) continue;
          checked++;
          assert.equal(carBlocked(world, x, z, heading), null, `${road.n ?? road.k} en ${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
    }
  }
  assert.ok(checked > 1000, `muestras: ${checked}`);
});

test('junto a cada sitio se puede recolocar el coche', () => {
  for (const [x, z] of [[-40, -220], [570, -425], [310, -30]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 40, `recoloca lejos desde ${x} ${z}`);
  }
});
