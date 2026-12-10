import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPortPlaza, portPlazaGround, portPlazaPaved, preparePortPlaza } from '../src/port-plaza.js';
import { statueSites } from '../src/statues.js';
import { createWorld, SEA_LIMIT } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const map = read('cartagena');
const original = createWorld({ ...map, terrain: { ...map.terrain, h: [...map.terrain.h] } });
preparePortPlaza(map);
const world = createWorld(map, { groundOverlay: portPlazaGround });
const obstacles = [];
const plaza = buildPortPlaza({
  ...world,
  addObstacle(...obstacle) {
    obstacles.push(obstacle);
    world.addObstacle(...obstacle);
  },
});
const coastLength = Math.hypot(130.9, 6);
const at = (s, t) => [-138.3 + (130.9 * s + 6 * t) / coastLength, 307 + (130.9 * t - 6 * s) / coastLength];

test('el cantil separa el paseo seco de la dársena y la calle norte mantiene su cota', () => {
  for (const [x, z] of [[-128.3, 246.7], [-96.9, 244.1], [-35, 241], [31, 244]]) {
    assert.equal(world.heightAt(x, z), original.heightAt(x, z));
  }
  assert.ok(world.heightAt(-106.2, 271.7) > SEA_LIMIT);
  assert.equal(world.onRoad(-96.9, 244.1), true);
  assert.equal(world.blockedAt(-50, 304.8), 'mar');
  for (const s of [28, 44, 66, 94, 103]) {
    assert.equal(portPlazaPaved(...at(s, -0.5)), true);
    assert.ok(world.heightAt(...at(s, -0.5)) > SEA_LIMIT);
    assert.equal(portPlazaPaved(...at(s, 1)), false);
  }
});

test('los ocho peldaños y el desembarco quedan visibles sobre el relieve', () => {
  const { position, normal } = plaza.children[0].geometry.attributes;
  const treads = new Map();
  for (let i = 0; i < position.count; i++) {
    const dx = position.getX(i) + 138.3, dz = position.getZ(i) - 307;
    const s = (dx * 130.9 - dz * 6) / coastLength;
    const t = (dx * 6 + dz * 130.9) / coastLength;
    if (normal.getY(i) < 0.99 || Math.abs(s - 65) > 0.001 || t < -14.001 || t > 0.001) continue;
    const y = Math.round(position.getY(i) * 1000) / 1000;
    treads.set(y, Math.min(t, treads.get(y) ?? Infinity));
  }
  const descending = [...treads].sort(([a], [b]) => b - a);
  assert.equal(descending.length, 9);
  const landing = descending[3][1];
  assert.ok(descending[4][1] - landing > 4);
  for (const [y, t] of descending) {
    for (const s of [30, 48, 65, 92, 102]) {
      assert.ok(y >= original.heightAt(...at(s, t + 0.01)));
      assert.ok(Math.abs(y - world.heightAt(...at(s, t + 0.01))) < 0.17);
    }
  }
  assert.ok(descending.at(-1)[0] > SEA_LIMIT + 1);
});

test('las piezas fijas dejan paso y la Rostral se conserva sobre la explanada', () => {
  const rostral = statueSites(world, read('detail')).find(({ id }) => id === 'n14454987414');
  assert.deepEqual([rostral.x, rostral.z], [-141.3, 270.7]);
  assert.ok(rostral.y > 2.5);
  for (const [x, z, r] of obstacles) {
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      assert.equal(world.onRoad(x + r * Math.cos(angle), z + r * Math.sin(angle)), false);
    }
  }
});

test('Cartago y Roma quedan sobre el mismo rellano y el paseo pasa por detrás', () => {
  const expected = [[-79.1, 294], [-52.7, 293.1]];
  const position = plaza.getObjectByName('Obeliscos de Cartago y Roma, mobiliario y mástil').geometry.attributes.position;
  for (const [x, z] of expected) {
    const [cx, cz] = obstacles.find(([px, pz]) => Math.hypot(x - px, z - pz) < 1);
    assert.equal(world.blockedAt(cx, cz), 'objeto');
    let peak = 0;
    for (let i = 0; i < position.count; i++) {
      if (Math.hypot(position.getX(i) - cx, position.getZ(i) - cz) < 0.03) peak = Math.max(peak, position.getY(i));
    }
    assert.ok(Math.abs(peak - 8.73) < 0.01);
  }
  assert.equal(world.onRoad(...at(68, -14.6)), true);
  assert.equal(world.blockedAt(...at(68, -14.6)), null);
});

test('la bandera conserva sus medidas y ondea con el borde sujeto al mástil', () => {
  const cloth = plaza.getObjectByName('Bandera de España');
  const points = cloth.geometry.attributes.position;
  const tip = points.getZ(20);
  plaza.userData.update(0.47);
  assert.equal(Math.abs(points.getZ(0)), 0);
  assert.ok(Math.abs(tip - points.getZ(20)) > 0.08);
  assert.equal(points.getX(20), 10);
  assert.equal(points.getY(points.count - 1), -8);
  assert.ok(Math.hypot(cloth.position.x + 23.1, cloth.position.z - 266.4) < 0.15);
  assert.ok(cloth.position.y - world.heightAt(-23.1, 266.4) > 24.5);
  assert.ok(plaza.children.reduce((sum, { geometry }) => sum + (geometry.index?.count ?? geometry.attributes.position.count) / 3, 0) < 12_500);
});
