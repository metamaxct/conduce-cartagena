import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld } from '../src/world.js';
import { buildDetails, monumentSites, wallPieces } from '../src/details.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const detail = read('detail.json');
const world = createWorld(read('cartagena.json'));

test('la muralla no corta calles y frena el coche', () => {
  const pieces = wallPieces(world, detail);
  assert.ok(pieces.length > 100, `solo ${pieces.length} tramos`);
  assert.ok(pieces.every(({ mid }) => !world.onRoad(mid[0], mid[1])));
  buildDetails(world, detail);
  assert.ok(pieces.every(({ mid }) => world.blockedAt(mid[0], mid[1])));
});

test('los monumentos quedan fuera de la calzada y no repiten los modelados', () => {
  const sites = monumentSites(world, detail);
  assert.ok(sites.length > 15, `solo ${sites.length} monumentos`);
  assert.ok(sites.every((s) => !world.onRoad(s.x, s.z) && !world.buildingAt(s.x, s.z)));
  assert.ok(!sites.some((s) => /Cavite|Zulo|Carmen Conde/.test(s.name)));
});
