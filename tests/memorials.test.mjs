import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createWorld } from '../src/world.js';
import { buildMemorials, memorialSites, MEMORIAL_IDS } from '../src/memorials.js';
import { buildDetails } from '../src/details.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const detail = read('detail.json');
const world = createWorld(read('cartagena.json'));

const obstacles = [];
const spied = { ...world, addObstacle: (x, z, r) => obstacles.push({ x, z, r }), statueSpots: [] };
const group = buildMemorials(spied, detail);
const { parts } = group.userData;
const position = group.children[0].geometry.attributes.position;
const vertices = ({ start, count }) => Array.from({ length: count }, (_, i) => [position.getX(start + i), position.getY(start + i), position.getZ(start + i)]);

test('hay al menos 25 piezas, cada una en su sitio y con foto de referencia', () => {
  assert.equal(group.name, 'memorials');
  assert.ok(parts.length >= 25, `solo ${parts.length} piezas`);
  assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  for (const part of parts) {
    assert.ok(part.count > 100, `${part.id}: casi sin geometría`);
    const moved = Math.hypot(part.x - part.from[0], part.z - part.from[1]);
    assert.ok(moved < 12, `${part.id} (${part.name}): movida ${moved.toFixed(1)} m`);
    const far = vertices(part).map(([px, , pz]) => Math.hypot(px - part.x, pz - part.z));
    assert.ok(Math.max(...far) < 11, `${part.id}: geometría a ${Math.max(...far).toFixed(1)} m de su punto`);
    assert.ok(vertices(part).every((v) => v.every(Number.isFinite)), `${part.id}: vértices no numéricos`);
    if (!part.approx) assert.ok(existsSync(new URL(`../raw/photos/memorials/${part.photo}.jpg`, import.meta.url)) || process.env.CI, `${part.id}: falta la foto ${part.photo}`);
  }
});

test('todos los ids de OSM de la lista se colocan', () => {
  const placed = new Set(parts.map((p) => p.id));
  for (const id of MEMORIAL_IDS) assert.ok(placed.has(id), `${id} no se colocó`);
  assert.deepEqual(memorialSites(world, detail).map((s) => s.id), parts.map((p) => p.id));
});

test('apoyadas en el suelo y con algo por encima', () => {
  for (const part of parts) {
    const ys = vertices(part).map((v) => v[1]);
    const low = Math.min(...ys) - part.y;
    assert.ok(low > -0.7 && low < 0.3, `${part.id}: base a ${low.toFixed(2)} m del suelo`);
    const top = Math.max(...ys) - part.y;
    assert.ok(top > 0.4 && top < 20, `${part.id}: remata a ${top.toFixed(1)} m`);
  }
});

test('nada entra en la calzada ni en un edificio a la altura del coche', () => {
  for (const part of parts) {
    const bad = vertices(part).filter(([x, y, z]) => y < part.y + 2.5 && (world.onRoad(x, z) || world.buildingAt(x, z)));
    assert.equal(bad.length, 0, `${part.id} (${part.name}): ${bad.length} vértices sobre calzada o edificio`);
  }
});

test('ningún obstáculo cierra una calle', () => {
  assert.ok(obstacles.length >= parts.length);
  for (const { x, z, r } of obstacles) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      assert.ok(!world.onRoad(x + Math.cos(a) * r, z + Math.sin(a) * r), `el obstáculo de (${x.toFixed(1)}, ${z.toFixed(1)}) invade la calzada`);
    }
  }
});

test('presupuesto: una malla, menos de 6000 triángulos por pieza y de 150 000 en total', () => {
  assert.equal(group.children.length, 1);
  for (const part of parts) assert.ok(part.count / 3 < 6000, `${part.id}: ${part.count / 3} triángulos`);
  assert.ok(position.count / 3 < 150000, `${position.count / 3} triángulos`);
});

test('details.js no repite lo modelado aquí', () => {
  // buildDetails salta los ids de MEMORIAL_IDS: el número de obstáculos genéricos baja.
  const before = [];
  const w2 = { ...world, addObstacle: (x, z) => before.push([x, z]) };
  buildDetails(w2, detail);
  for (const part of parts.filter((p) => MEMORIAL_IDS.has(p.id))) {
    assert.ok(!before.some(([x, z]) => Math.hypot(x - part.from[0], z - part.from[1]) < 0.5), `${part.id}: details.js sigue dibujando la suya`);
  }
});

test('sin datos de detalle sólo salen las piezas de punto fijo', () => {
  const none = buildMemorials({ ...spied, addObstacle() {} }, undefined);
  assert.ok(none.children.length <= 1);
});
