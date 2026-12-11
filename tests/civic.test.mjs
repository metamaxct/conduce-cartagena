import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing } from '../src/world.js';
import { ringDistance } from '../src/landmarks-kit.js';
import { landmarkBuildings } from '../src/landmarks.js';
import { siteBuildings } from '../src/sites.js';
import { placeBuildings } from '../src/places.js';
import { arsenalBuildings } from '../src/arsenal-plan.js';
import { CIVIC_IDS, CHURCHES, CIM_OUTLINE, LLAGOSTERA_LOT, civicBuildings, solidCivic, buildCivic } from '../src/civic.js';

const load = () => JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

const world = createWorld(load());
solidCivic(world);
const group = buildCivic(world);

const buildingOf = (key) => world.data.buildings.find((b) => b.id === CIVIC_IDS[key]);
const RINGS = { ...Object.fromEntries(['florentina', 'gisbert', 'zapata'].map((k) => [k, buildingOf(k).p])),
  llagostera: LLAGOSTERA_LOT, cim: CIM_OUTLINE, ...CHURCHES };
const within = (x, z, ring, gap) => pointInRing(x, z, ring) || ringDistance(x, z, ring) <= gap;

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
      const side = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]), Math.hypot(c[0] - b[0], c[2] - b[2]), Math.hypot(b[1] - a[1], c[1] - a[1]));
      const n = Math.max(1, Math.ceil(side / gap));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; u + v <= n; v++) yield [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * u + (c[k] - a[k]) * v) / n);
      }
    }
  }
}

test('sustituye edificios que no dibuja ningún otro módulo', () => {
  const mine = civicBuildings(world);
  assert.equal(mine.size, Object.keys(CIVIC_IDS).length);
  for (const other of [landmarkBuildings(world), siteBuildings(world), placeBuildings(world), arsenalBuildings(world)]) {
    for (const i of mine) assert.ok(!other.has(i), `${i} ya está modelado`);
  }
  const names = [...mine].map((i) => world.data.buildings[i].n);
  for (const name of ['Mercado de Santa Florentina', 'Mercado Gisbert', 'Casa Zapata', 'CIM']) assert.ok(names.includes(name), name);
});

test('el contorno del CIM no sale de la huella del mapa', () => {
  const rings = ['cim', 'cimSkin'].map((k) => buildingOf(k).p);
  for (const [x, z] of CIM_OUTLINE) assert.ok(rings.some((ring) => within(x, z, ring, 0.3)), `${x} ${z}`);
});

test('las iglesias ocupan solares sin edificio en el mapa', () => {
  const plain = createWorld(load());
  for (const [key, ring] of Object.entries(CHURCHES)) {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    let inside = 0;
    let taken = 0;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) {
        if (!pointInRing(x, z, ring) || ringDistance(x, z, ring) < 0.6) continue;
        inside++;
        if (plain.buildingAt(x, z)) taken++;
        assert.ok(!plain.onRoad(x, z), `${key} pisa la calle en ${x} ${z}`);
      }
    }
    assert.ok(inside > 1000 && taken === 0, `${key}: ${taken} de ${inside}`);
  }
});

test('geometría dentro del presupuesto y pegada a sus huellas', () => {
  assert.equal(group.name, 'civic');
  assert.ok(group.children.length <= 5, `mallas: ${group.children.length}`);
  let triangles = 0;
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), mesh.name);
    triangles += p.length / 9;
  }
  assert.ok(triangles > 3000 && triangles < 60000, `triángulos: ${triangles}`);
  for (const [x, , z] of vertices) {
    assert.ok(Object.values(RINGS).some((ring) => within(x, z, ring, 0.7)), `fuera de huella: ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('las paredes llegan al suelo', () => {
  const reaches = (name, [cx, cz]) => {
    const low = Math.min(...vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 0.35).map((v) => v[1]));
    assert.ok(low <= world.heightAt(cx, cz) - 0.3, `${name}: ${cx} ${cz} queda a ${(low - world.heightAt(cx, cz)).toFixed(2)} m`);
  };
  for (const key of ['gisbert', 'cim']) for (const p of RINGS[key]) reaches(key, p);
  for (const [key, ring] of Object.entries(CHURCHES)) for (const p of ring) reaches(key, p);
  // En las demás, las esquinas que no se han retranqueado.
  for (const p of RINGS.florentina.filter(([, z]) => z > -660)) reaches('florentina', p);
  for (const p of [[-516.2, -805.2], [-492.9, -796.1], [-524.5, -783.1]]) reaches('zapata', p);
  for (const p of [LLAGOSTERA_LOT[0], LLAGOSTERA_LOT.at(-1)]) reaches('llagostera', p);
});

test('nada sale de su huella a una calzada por debajo de 4,5 m', () => {
  // Más de medio metro dentro: la calzada sigue a los cuatro lados.
  const deep = (x, z) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => world.onRoad(x + a, z + b));
  for (const [x, y, z] of surface(0.8)) {
    const over = y - world.heightAt(x, z);
    if (over < 0 || over >= 4.5 || !deep(x, z)) continue;
    assert.fail(`a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('lo que está a la altura del coche lo frena', () => {
  const around = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * 0.55, Math.sin((k * Math.PI) / 4) * 0.55])];
  for (const [x, y, z] of surface(0.8)) {
    const over = y - world.heightAt(x, z);
    if (over < 0.35 || over > 2) continue;
    assert.ok(around.some(([dx, dz]) => world.blockedAt(x + dx, z + dz)), `a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('dentro de las iglesias no se entra y junto a ellas se puede aparcar', () => {
  for (const [x, z] of [[-125, -92], [-132, -85], [-115, -102], [431, -430], [428, -445], [440, -425]]) assert.equal(world.blockedAt(x, z), 'objeto', `${x} ${z}`);
  for (const [x, z] of [[-150, -85], [405, -425], [-285, -660], [300, -130], [-505, -740], [-120, -50], [-285, 180]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 60, `recoloca lejos desde ${x} ${z}`);
  }
});

test('las calles cercanas siguen abiertas', () => {
  const before = createWorld(load());
  const spots = [[-125, -90], [432, -435], [-243, -660], [315, -147], [-508, -792], [-140, -43], [-215, 185]];
  const near = ([x, z]) => spots.some(([a, b]) => Math.hypot(x - a, z - b) < 110);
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
  assert.ok(checked > 3000, `muestras: ${checked}`);
});
