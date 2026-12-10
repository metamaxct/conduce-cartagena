import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, SEA_LIMIT } from '../src/world.js';
import { airBlocked, inside, surface } from '../src/drone.js';
import { buildHarbour } from '../src/harbour.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const world = createWorld({ ...read('cartagena'), extras: read('extras') });
const harbour = buildHarbour(world);
const { pontoons, ships, curra } = harbour.userData.plan;
const liner = ships.find((ship) => ship.kind === 'transatlantico');

test('el puerto deportivo tiene veleros, lanchas y yates amarrados a pantalanes en las dos dársenas', () => {
  const boats = ships.filter((ship) => ship.kind !== 'transatlantico');
  for (const basin of [boats.filter(({ x }) => x < 200), boats.filter(({ x }) => x > 300)]) {
    assert.deepEqual(new Set(basin.map(({ kind }) => kind)), new Set(['velero', 'yate', 'lancha']));
  }
  for (const boat of boats) {
    assert.ok(world.heightAt(boat.x, boat.z) < SEA_LIMIT && !world.onRoad(boat.x, boat.z));
    assert.equal(boat.lines.length, 2);
    for (const [, [x, y, z]] of boat.lines) {
      assert.equal(y, 1);
      assert.ok(pontoons.some((pier) => {
        const [px, , pz] = pier.at(0, 0);
        const along = (x - px) * pier.along[0] + (z - pz) * pier.along[1];
        const offset = (x - px) * pier.out[0] + (z - pz) * pier.out[1];
        return along >= 0 && along <= pier.length && Math.abs(offset) <= 1.3;
      }));
    }
  }
});

test('el transatlántico flota al sur del muelle de Elcano, con cuatro amarras a tierra', () => {
  assert.equal(ships.filter((ship) => ship.kind === 'transatlantico').length, 1);
  assert.ok(liner.x > 280 && liner.x < 320 && liner.z > 512 && liner.z < 542);
  assert.equal(liner.length, 232);
  for (const along of [-110, -60, 0, 60, 110]) {
    const [x, , z] = liner.pose.at(0, 0, along);
    assert.ok(world.heightAt(x, z) < SEA_LIMIT && !world.onRoad(x, z));
  }
  assert.equal(liner.lines.length, 4);
  for (const [, [x, y, z]] of liner.lines) assert.ok(y > world.heightAt(x, z) && world.heightAt(x, z) > SEA_LIMIT);
  assert.equal(harbour.children.length, 3);
  assert.ok(harbour.children.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count / 3, 0) < 17_000);
});

test('el Ysabel y El Camino Español quedan amarrados al cantil interior de La Curra', () => {
  assert.deepEqual(curra.map(({ id, length }) => [id, length]), [['A-06', 149.3], ['A-07', 154.5]]);
  for (const ship of curra) {
    assert.ok(ship.x > 300 && ship.x < 570 && ship.z > 1130 && ship.z < 1160);
    assert.equal(world.blockedAt(ship.x, ship.z), 'mar');
    assert.equal(airBlocked(world, ship.x, ship.z, 7), 'objeto');
    assert.equal(airBlocked(world, ship.x, ship.z, 45), null);
    assert.equal(ship.lines.length, 4);
    for (const [, [x, , z]] of ship.lines) assert.ok(world.heightAt(x, z) > SEA_LIMIT && !world.onRoad(x, z));
  }
  assert.ok(Math.hypot(curra[0].x - curra[1].x, curra[0].z - curra[1].z) > (curra[0].length + curra[1].length) / 2);
});

test('el dron puede sobrevolar las embarcaciones pero el casco y las chimeneas son sólidos', () => {
  for (const ship of [liner, ships.find((boat) => boat.kind === 'yate')]) {
    const { x, z } = ship;
    assert.equal(world.blockedAt(x, z), 'mar');
    assert.ok(surface(world, x, z, 45) > ship.freeboard);
    assert.equal(airBlocked(world, x, z, 1), 'objeto');
    assert.equal(inside(world, x, 1, z), true);
    assert.equal(airBlocked(world, x, z, 45), null);
    assert.equal(inside(world, x, 45, z), false);
  }
  const [x, , z] = liner.pose.at(0, 0, -25);
  assert.equal(airBlocked(world, x, z, 29), 'objeto');
  assert.equal(surface(world, x, z, 36), 32.7);
  assert.equal(airBlocked(world, x, z, 36), null);
});
