import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, isDrivable, pointInRing, applyHeights } from '../src/world.js';
import { ringDistance } from '../src/landmarks-kit.js';
import { landmarkBuildings } from '../src/landmarks.js';
import { siteBuildings } from '../src/sites.js';
import { placeBuildings } from '../src/places.js';
import { fortBuildings } from '../src/forts.js';
import { civicBuildings } from '../src/civic.js';
import { ancientBuildings } from '../src/ancient.js';
import { outerBuildings } from '../src/outer.js';
import { arsenalBuildings } from '../src/arsenal-plan.js';
import { HISTORIC_IDS, historicBuildings, historicRings, historicShells, solidHistoric, buildHistoric } from '../src/historic.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const load = () => {
  const map = read('cartagena');
  applyHeights(map.buildings, read('heights').heights);
  return map;
};

const world = createWorld(load());
solidHistoric(world);
const group = buildHistoric(world);
const mine = historicBuildings(world);
const rings = historicRings(world);
const shells = historicShells(world);
const keys = Object.keys(rings);

const courts = world.data.buildings.filter((b, i) => mine.has(i)).flatMap((b) => b.holes ?? []);
const vertices = group.children.flatMap((mesh) => {
  const p = mesh.geometry.attributes.position.array;
  return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
});
const within = (x, z, ring, gap) => pointInRing(x, z, ring) || ringDistance(x, z, ring) <= gap;
const owner = ([x, , z]) => keys.find((k) => within(x, z, rings[k], 0.7));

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

test('sustituye edificios que no dibuja ningún otro módulo ni tienen remates', () => {
  assert.equal(mine.size, Object.keys(HISTORIC_IDS).length);
  assert.equal(keys.length, mine.size);
  const rooftops = read('rooftops');
  const claimed = new Set((Array.isArray(rooftops) ? rooftops : []).map((r) => r.building));
  for (const other of [landmarkBuildings(world), siteBuildings(world), placeBuildings(world), fortBuildings(world), civicBuildings(world), ancientBuildings(world), outerBuildings(world), arsenalBuildings(world)]) {
    for (const i of mine) assert.ok(!other.has(i), `${i} ya está modelado`);
  }
  for (const i of mine) assert.ok(!claimed.has(i), `${i} tiene remates en rooftops.json`);
});

test('geometría dentro del presupuesto y pegada a sus huellas', () => {
  assert.equal(group.name, 'historic');
  assert.ok(group.children.length <= 5, `mallas: ${group.children.length}`);
  const per = group.userData.triangles;
  let total = 0;
  for (const key of keys) {
    assert.ok(per[key] > 150 && per[key] < 25000, `${key}: ${per[key]} triángulos`);
    total += per[key];
  }
  assert.ok(total < 250000, `total ${total}`);
  for (const mesh of group.children) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), mesh.name);
  for (const v of vertices) assert.ok(owner(v), `fuera de huella: ${v[0].toFixed(1)} ${v[2].toFixed(1)}`);
});

test('alturas plausibles sobre el suelo', () => {
  for (const key of keys) {
    const own = vertices.filter((v) => owner(v) === key);
    const ground = Math.min(...rings[key].map(([x, z]) => world.heightAt(x, z)));
    const rise = Math.max(...own.map((v) => v[1])) - ground;
    assert.ok(rise > 4 && rise < 40, `${key}: ${rise.toFixed(1)} m`);
  }
});

test('no se mete en los edificios vecinos', () => {
  const others = world.data.buildings.map((b, i) => {
    const xs = b.p.map((p) => p[0]);
    const zs = b.p.map((p) => p[1]);
    return { b, i, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  }).filter(({ b, i }) => !mine.has(i) && !b.gone && !(b.h < 2));
  // Un punto por cada 10 cm en planta: los vértices se repiten en muchos triángulos.
  const seen = new Set();
  for (const v of vertices) {
    const id = `${Math.round(v[0] * 10)},${Math.round(v[2] * 10)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const clash = others.find(({ b, box }) => v[0] > box[0] && v[0] < box[1] && v[2] > box[2] && v[2] < box[3] && pointInRing(v[0], v[2], b.p) && ringDistance(v[0], v[2], b.p) > 0.6);
    assert.ok(!clash, `en el edificio ${clash?.i} (${clash?.b.n ?? ''}): ${v[0].toFixed(1)} ${v[2].toFixed(1)}`);
  }
});

test('las paredes llegan al suelo en las esquinas', () => {
  for (const key of keys) {
    for (const [cx, cz] of shells[key]) {
      const near = vertices.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < 0.35);
      assert.ok(near.length, `${key}: nada en ${cx} ${cz}`);
      const low = Math.min(...near.map((v) => v[1]));
      assert.ok(low <= world.heightAt(cx, cz) - 0.1, `${key}: ${cx} ${cz} queda a ${(low - world.heightAt(cx, cz)).toFixed(2)} m`);
    }
  }
});

test('lo que está a la altura del coche lo frena o está dentro de una calzada abierta', () => {
  const plain = createWorld(load());
  const around = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * 0.7, Math.sin((k * Math.PI) / 4) * 0.7])];
  for (const [x, y, z] of surface(0.8)) {
    const over = y - world.heightAt(x, z);
    if (over < 0.35 || over > 2) continue;
    // Los patios cerrados por los cuatro lados no se pueden pisar.
    if (courts.some((h) => pointInRing(x, z, h))) continue;
    if (plain.onRoad(x, z)) assert.fail(`a ${over.toFixed(2)} m sobre la calzada en ${x.toFixed(1)} ${z.toFixed(1)}`);
    assert.ok(around.some(([dx, dz]) => world.blockedAt(x + dx, z + dz)), `a ${over.toFixed(2)} m en ${x.toFixed(1)} ${z.toFixed(1)}`);
  }
});

test('las calles cercanas siguen abiertas', () => {
  const before = createWorld(load());
  const spots = keys.map((k) => {
    const ring = rings[k];
    return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  });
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
  assert.ok(checked > 1000, `muestras: ${checked}`);
});

test('dentro no se entra y junto a los edificios se puede aparcar', () => {
  for (const key of keys) {
    const ring = rings[key];
    const [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
    if (pointInRing(cx, cz, ring) && world.data.buildings[[...mine][keys.indexOf(key)]].solid) assert.ok(world.blockedAt(cx, cz) || (world.data.buildings.find((b) => b.id === HISTORIC_IDS[key]).holes ?? []).length, `${key} se puede cruzar`);
  }
  const car = createCar({ x: 480, z: -120, heading: 0 });
  resetCar(world, car);
  assert.equal(carBlocked(world, car.x, car.z, car.heading), null);
});
