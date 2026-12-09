import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing } from '../src/world.js';
import { ringDistance } from '../src/landmarks-kit.js';
import { landmarkBuildings } from '../src/landmarks.js';
import { siteBuildings } from '../src/sites.js';
import { placeBuildings } from '../src/places.js';
import { fortBuildings } from '../src/forts.js';
import { civicBuildings } from '../src/civic.js';
import { ancientBuildings } from '../src/ancient.js';
import { arsenalBuildings } from '../src/arsenal-plan.js';
import { OUTER_IDS, FAJARDO3, SILHOUETTES, outerRings, outerBuildings, solidOuter, buildOuter, sanJulianHeight } from '../src/outer.js';

const load = () => JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

const world = createWorld(load());
solidOuter(world);
const group = buildOuter(world);
const solid = group.children.filter((mesh) => mesh.name !== 'siluetas');
const far = group.children.find((mesh) => mesh.name === 'siluetas');

// Dónde está cada sitio y hasta qué distancia puede llegar su geometría.
const SITES = {
  capitania: [-224, -134, 80],
  gobierno: [-1, 154, 28],
  fulgencio: [-716, 1555, 36],
  fajardo1: [-552, 1740, 58],
  fajardo2: [-465, 1798, 50],
  muralla: [-473, 1775, 64],
  fajardo3: [...FAJARDO3, 8],
  cuartel: [-450, 1722, 34],
  leandro: [860, 1365, 56],
};
const siteOf = (x, z) => Object.keys(SITES).find((k) => Math.hypot(x - SITES[k][0], z - SITES[k][1]) <= SITES[k][2]);

const verticesOf = (mesh) => {
  const p = mesh.geometry.attributes.position.array;
  return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
};
const vertices = solid.flatMap(verticesOf);

// Puntos repartidos por cada triángulo, a menos de `gap` metros unos de otros.
function* surface(gap = 0.8) {
  for (const mesh of solid) {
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
  const mine = outerBuildings(world);
  assert.equal(mine.size, Object.keys(OUTER_IDS).length);
  for (const other of [landmarkBuildings, siteBuildings, placeBuildings, fortBuildings, civicBuildings, ancientBuildings, arsenalBuildings]) {
    const theirs = other(world);
    for (const i of mine) assert.ok(!theirs.has(i), `${i} ya está en ${other.name}`);
  }
});

test('cada sitio tiene geometría en su lugar y todo cabe en el presupuesto', () => {
  assert.equal(group.name, 'outer');
  assert.ok(group.children.length <= 4, `mallas: ${group.children.length}`);
  let triangles = 0;
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    assert.ok(p.every(Number.isFinite), mesh.name);
    assert.ok(mesh.geometry.attributes.color.array.every(Number.isFinite), mesh.name);
    triangles += p.length / 9;
  }
  assert.ok(triangles > 3000 && triangles < 40000, `triángulos: ${triangles}`);
  const seen = new Set();
  for (const [x, , z] of vertices) {
    const site = siteOf(x, z);
    assert.ok(site, `geometría suelta en ${x.toFixed(1)} ${z.toFixed(1)}`);
    seen.add(site);
  }
  // Los círculos de las dos murallas de Fajardo se solapan: basta con que ninguna quede sin nada.
  assert.deepEqual(Object.keys(SITES).filter((k) => !seen.has(k) && k !== 'muralla'), []);
  for (const key of ['fajardo2', 'muralla']) {
    const ring = world.data.buildings.find((b) => b.id === OUTER_IDS[key]).p;
    assert.ok(vertices.filter(([x, , z]) => ringDistance(x, z, ring) < 0.8).length > 300, key);
  }
});

test('Capitanía y el Gobierno Militar tienen su altura', () => {
  for (const [key, x, z, min, max] of [['capitania', -190, -190, 15, 20], ['gobierno', -20, 153, 16.5, 19]]) {
    const high = Math.max(...vertices.filter(([a, , b]) => siteOf(a, b) === key).map((v) => v[1])) - world.heightAt(x, z);
    assert.ok(high > min && high < max, `${key}: ${high.toFixed(1)} m`);
  }
});

test('los contornos retranqueados siguen dentro de la huella y fuera de las calzadas', () => {
  const rings = outerRings(world);
  for (const [key, id] of [['capitania', OUTER_IDS.capitania], ['gobierno', OUTER_IDS.gobierno], ['ala', OUTER_IDS.gobierno]]) {
    const building = world.data.buildings.find((b) => b.id === id);
    for (const [x, z] of rings[key]) {
      assert.ok(pointInRing(x, z, building.p) || ringDistance(x, z, building.p) < 0.4, `${key} sale de la huella: ${x} ${z}`);
      assert.ok(!world.onRoad(x, z), `${key} en la calzada: ${x} ${z}`);
    }
  }
});

test('los muros arrancan por debajo del terreno', () => {
  for (const [key, ring] of Object.entries(outerRings(world))) {
    for (const [cx, cz] of ring) {
      const near = vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 2);
      assert.ok(near.some(([x, y, z]) => y <= world.heightAt(x, z) - 0.2), `${key} en el aire: ${cx} ${cz}`);
    }
  }
});

test('ni huellas macizas ni geometría se comen una calzada', () => {
  for (const i of outerBuildings(world)) {
    const building = world.data.buildings[i];
    if (!building.solid) continue;
    const xs = building.p.map((p) => p[0]);
    const zs = building.p.map((p) => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.5) assert.ok(!(pointInRing(x, z, building.p) && world.onRoad(x, z)), `${i}: ${x} ${z}`);
    }
  }
  for (const [x, y, z] of surface(0.8)) {
    if (!world.onRoad(x, z)) continue;
    const over = y - world.heightAt(x, z);
    assert.ok(over < 0 || over >= 4.5, `a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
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

test('las calles y pistas cercanas siguen abiertas y se puede recolocar el coche', () => {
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
          if (!Object.values(SITES).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 30) || carBlocked(before, x, z, heading)) continue;
          checked++;
          assert.equal(carBlocked(world, x, z, heading), null, `${road.n ?? road.k} en ${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
    }
  }
  assert.ok(checked > 1500, `muestras: ${checked}`);
  for (const [x, z] of [[-175, -190], [-35, 153], [-689, 1552], [-465, 1801]]) {
    const car = createCar({ x, z, heading: 0 });
    resetCar(world, car);
    assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 40, `recoloca lejos desde ${x} ${z}`);
  }
});

test('las baterías frenan', () => {
  for (const [x, z] of [[-716, 1555], [-574.5, 1731], [860, 1385], [-465, 1706]]) assert.ok(world.blockedAt(x, z), `${x} ${z}`);
  assert.equal(world.blockedAt(...FAJARDO3), 'objeto');
});

test('las siluetas quedan fuera del mapa, sin niebla y en su rumbo', () => {
  const { minX, maxX } = world.data.bounds;
  assert.equal(far.material.fog, false);
  assert.equal(far.frustumCulled, false);
  const points = verticesOf(far);
  for (const [x] of points) assert.ok(x < minX - 100 || x > maxX, `dentro del mapa: ${x}`);
  for (const [name, [cx, cz], low, high] of [['atalaya', SILHOUETTES.atalaya, 240, 285], ['sanJulian', SILHOUETTES.sanJulian, 300, 340]]) {
    const near = points.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 90);
    const top = Math.max(...near.map((p) => p[1]));
    assert.ok(top > low && top < high, `${name}: ${top.toFixed(0)}`);
  }
});

test('el monte de San Julián casa con el terreno en el borde del mapa', () => {
  const { maxX, maxZ } = world.data.bounds;
  for (let z = 1200; z <= maxZ; z += 5) assert.ok(Math.abs(sanJulianHeight(world, maxX, z) - Math.max(-3, world.heightAt(maxX, z))) < 0.01, `z ${z}`);
});

test('el sombreador acerca las siluetas sin cambiar el plano lejano', () => {
  far.onBeforeRender(null, null, { far: 1600 });
  const { cerca, lejos } = far.material.uniforms;
  assert.ok(cerca.value === 1400 && lejos.value > cerca.value && lejos.value < 1600);
});
