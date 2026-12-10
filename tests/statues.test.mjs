import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../src/world.js';
import { buildStatues, STATUE_IDS } from '../src/statues.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const detail = read('detail.json');
const world = createWorld(read('cartagena.json'));

const obstacles = [];
const spied = { ...world, addObstacle: (x, z, r) => obstacles.push({ x, z, r }) };
const group = buildStatues(spied, detail);
const { parts } = group.userData;
const position = group.children[0].geometry.attributes.position;
const vertices = ({ start, count }) => Array.from({ length: count }, (_, i) => [position.getX(start + i), position.getY(start + i), position.getZ(start + i)]);

test('cada id tiene geometría junto a su punto', () => {
  assert.equal(group.name, 'statues');
  assert.deepEqual(new Set(parts.map((p) => p.id)), STATUE_IDS);
  for (const part of parts) {
    const feature = detail.features.find((f) => f.id === part.id);
    const [x, z] = feature.p[0];
    const far = vertices(part).map(([px, , pz]) => Math.hypot(px - x, pz - z));
    assert.ok(part.count > 300, `${part.id}: casi sin geometría`);
    assert.ok(far.every((d) => d < 6.5), `${part.id}: geometría a ${Math.max(...far).toFixed(1)} m de su punto`);
    assert.ok(Math.min(...far) < 2.6, `${part.id}: queda lejos de su punto`);
    assert.ok(vertices(part).every((v) => v.every(Number.isFinite)), `${part.id}: vértices no numéricos`);
  }
});

test('se ve algo por encima del suelo y a su altura', () => {
  for (const part of parts) {
    const top = Math.max(...vertices(part).map(([, y]) => y)) - part.y;
    // El más bajo es el soldado, que está sentado.
    assert.ok(top > 1.5 && top < 10, `${part.id}: remata a ${top.toFixed(1)} m`);
  }
});

test('nada pisa la calzada a la altura del coche', () => {
  for (const part of parts) {
    const bad = vertices(part).filter(([x, y, z]) => y < part.y + 2.5 && world.onRoad(x, z));
    // Las hornacinas de las esquinas con edificio van colgadas muy por encima.
    assert.equal(bad.length, 0, `${part.id}: ${bad.length} vértices sobre la calzada`);
  }
});

test('ningún obstáculo cierra una calle', () => {
  assert.ok(obstacles.length >= parts.length - 2, `solo ${obstacles.length} obstáculos`);
  for (const { x, z, r } of obstacles) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      assert.ok(!world.onRoad(x + Math.cos(a) * r, z + Math.sin(a) * r), `el obstáculo de (${x.toFixed(1)}, ${z.toFixed(1)}) invade la calzada`);
    }
  }
});

test('los desplazados se mueven lo justo', () => {
  for (const { id, x, z, from } of parts) {
    const moved = Math.hypot(x - from[0], z - from[1]);
    assert.ok(moved < (id === 'n2797855144' ? 4 : 3), `${id}: movido ${moved.toFixed(1)} m`);
  }
});

test('presupuesto: una malla y menos de 40.000 triángulos', () => {
  assert.equal(group.children.length, 1);
  assert.ok(position.count / 3 < 40000, `${position.count / 3} triángulos`);
});

test('sin datos de detalle no falla', () => {
  assert.equal(buildStatues(spied, undefined).children.length, 0);
});

test('el rumbo guardado gira el Icue alrededor de su centro sin mover su colisión', () => {
  const id = 'n625685029';
  const original = parts.find((part) => part.id === id);
  const rotatedObstacles = [];
  const overrides = { ...world, monumentHeadings: { [id]: 90 }, addObstacle: (...args) => rotatedObstacles.push(args) };
  const rotated = buildStatues(overrides, detail);
  const selected = rotated.userData.parts.find((part) => part.id === id);
  assert.equal(selected.turn, Math.PI / 2);
  assert.equal(selected.x, original.x);
  assert.equal(selected.z, original.z);
  const geometry = rotated.children[0].geometry.attributes.position;
  const turn = selected.turn - original.turn;
  for (const [i, [x, y, z]] of vertices(original).entries()) {
    const dx = x - original.x;
    const dz = z - original.z;
    const index = selected.start + i;
    assert.ok(Math.abs(geometry.getX(index) - selected.x - dx * Math.cos(turn) - dz * Math.sin(turn)) < 0.0001);
    assert.ok(Math.abs(geometry.getZ(index) - selected.z + dx * Math.sin(turn) - dz * Math.cos(turn)) < 0.0001);
    assert.equal(geometry.getY(index), y);
  }
  assert.deepEqual(rotatedObstacles, obstacles.map(({ x, z, r }) => [x, z, r]));
});
