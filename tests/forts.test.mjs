import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing } from '../src/world.js';
import { wallPieces } from '../src/details.js';
import { FORT_IDS, fortBuildings, solidForts, buildForts } from '../src/forts.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const load = () => read('cartagena');

const world = createWorld(load());
solidForts(world);
const group = buildForts(world);

// Dónde está cada sitio y hasta qué distancia puede llegar su geometría.
const SITES = {
  moros: [995, -150, 75],
  despenaperros: [563, -290, 52],
  sanJose: [551, -529, 30],
  galeras: [-866, 1148, 85],
  ciega: [1292, -1637, 6],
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

test('cada sitio tiene geometría en su lugar y dentro del presupuesto', () => {
  assert.equal(fortBuildings(world).size, Object.keys(FORT_IDS).length);
  assert.equal(group.name, 'forts');
  assert.ok(group.children.length <= 3, `mallas: ${group.children.length}`);
  assert.ok(vertices.every((v) => v.every(Number.isFinite)));
  const triangles = vertices.length / 3;
  assert.ok(triangles > 1000 && triangles < 40000, `triángulos: ${triangles}`);
  const seen = new Map();
  for (const [x, , z] of vertices) {
    const site = siteOf(x, z);
    assert.ok(site, `geometría suelta en ${x.toFixed(1)} ${z.toFixed(1)}`);
    seen.set(site, (seen.get(site) ?? 0) + 1);
  }
  assert.equal(seen.size, Object.keys(SITES).length);
});

test('las alturas son las de cada monumento', () => {
  const above = (site, x, z) => Math.max(...vertices.filter((v) => siteOf(v[0], v[2]) === site).map((v) => v[1])) - world.heightAt(x, z);
  const check = (site, x, z, min, max) => {
    const h = above(site, x, z);
    assert.ok(h > min && h < max, `${site}: ${h.toFixed(1)} m`);
  };
  check('ciega', 1292.3, -1637.4, 8.5, 12);
  check('moros', 1006, -116, 4, 9);
  check('despenaperros', 563, -286, 4, 9);
  check('galeras', -857, 1143, 7, 18);
  // San José sigue el terreno: se mide cada vértice sobre su propio suelo.
  const ruin = Math.max(...vertices.filter(([x, , z]) => siteOf(x, z) === 'sanJose').map(([x, y, z]) => y - world.heightAt(x, z)));
  assert.ok(ruin > 3 && ruin < 6.5, `San José: ${ruin.toFixed(1)} m`);
});

test('los muros arrancan por debajo del terreno', () => {
  const corners = [
    ...Object.values(FORT_IDS).flatMap((id) => {
      const b = world.data.buildings.find((x) => x.id === id);
      return [...b.p, ...(b.holes ?? []).flat()];
    }),
    // Las casas de los Moros.
    [1011.2, -109.7], [1006.3, -108.1], [1000.9, -123.6], [1006.2, -125.1], [1003.4, -140.8], [999.9, -133.4],
  ];
  for (const [cx, cz] of corners) {
    const near = vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 0.6);
    assert.ok(near.some(([x, y, z]) => y <= world.heightAt(x, z)), `en el aire: ${cx} ${cz}`);
  }
});

test('Despeñaperros envuelve por arriba la muralla que dibuja details.js', () => {
  const pieces = wallPieces(createWorld(load()), read('detail')).filter((p) => siteOf(...p.mid) === 'despenaperros');
  assert.ok(pieces.length > 30);
  for (const { mid, tops } of pieces) {
    const near = vertices.filter(([x, , z]) => Math.hypot(x - mid[0], z - mid[1]) < 4);
    assert.ok(Math.max(...near.map((v) => v[1])) > Math.max(...tops) + 0.35, `asoma en ${mid[0].toFixed(0)} ${mid[1].toFixed(0)}`);
  }
});

test('lo que se ve macizo frena', () => {
  // Cuerpos de Galeras, Torre Ciega y San José (en el interior de sus huellas).
  for (const [x, z] of [[-870, 1175], [1292.3, -1637.4], [549, -530]]) assert.equal(world.blockedAt(x, z), 'edificio', `${x} ${z}`);
  // Casas y murete de los Moros, lienzos de Despeñaperros.
  for (const [x, z] of [[1008.7, -108.9], [1000.6, -140.1], [1023.4, -113], [566.6, -263.3], [577, -305.8]]) assert.equal(world.blockedAt(x, z), 'objeto', `${x} ${z}`);
});

test('ni huellas ni geometría se comen una calzada', () => {
  for (const i of fortBuildings(world)) {
    const ring = world.data.buildings[i].p;
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) assert.ok(!(pointInRing(x, z, ring) && world.onRoad(x, z)), `${i}: ${x} ${z}`);
    }
  }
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

test('las calles y pistas cercanas siguen abiertas', () => {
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
          if (!Object.values(SITES).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 60) || carBlocked(before, x, z, heading)) continue;
          checked++;
          assert.equal(carBlocked(world, x, z, heading), null, `${road.n ?? road.k} en ${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
    }
  }
  assert.ok(checked > 1000, `muestras: ${checked}`);
});

test('junto a cada sitio se puede recolocar el coche', () => {
  for (const [x, z] of [[1040, -125], [1306, -1636], [-815, 1148]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 40, `recoloca lejos desde ${x} ${z}`);
  }
});
