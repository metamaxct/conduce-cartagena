import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildElevations } from '../src/elevations.js';
import { ELEVATIONS } from '../src/facade-elevations.js';
import { createWorld, applyHeights } from '../src/world.js';
import { planFacades } from '../src/frontage.js';

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(url(path), 'utf8'));

test('cada referencia de fachada tiene recorte, crédito y un frente donde ir', () => {
  const data = read('data/cartagena.json');
  const { heights } = read('data/heights.json');
  const facades = read('data/facades.json').filter((f) => f.quad);
  applyHeights(data.buildings, heights);
  const world = createWorld(data);
  const plan = planFacades(world, facades, heights);
  assert.ok(facades.length >= 67, `fachadas: ${facades.length}`);
  assert.equal(plan.length, facades.length);
  assert.equal(new Set(facades.map((f) => f.building)).size, facades.length, 'edificios repetidos');
  for (const f of facades) {
    assert.ok(existsSync(url(`assets/facades/${f.building}.webp`)), `falta el recorte ${f.building}`);
    assert.ok(f.credit?.author && /^(CC0|CC BY|CC BY-SA|Public domain)( \d\.\d( es)?)?$/i.test(f.credit.licence), `licencia ${f.building}: ${f.credit?.licence}`);
  }
});

test('los alzados son geometría por sectores y tienen relieve sin texturas fotográficas', () => {
  const data = read('data/cartagena.json');
  const { heights } = read('data/heights.json');
  const refs = read('data/facades.json').filter((f) => f.quad && ELEVATIONS[f.building]);
  applyHeights(data.buildings, heights);
  const world = createWorld(data);
  const plan = planFacades(world, refs, heights);
  const group = buildElevations(world, plan);
  assert.deepEqual([...group.userData.frontages.keys()].sort((a, b) => a - b),
    Object.keys(ELEVATIONS).map(Number));
  assert.ok(group.children.length > 1 && group.children.length < 20);
  let triangles = 0;
  for (const { material, geometry } of group.children) {
    const position = geometry.attributes.position;
    assert.equal(material.map, null);
    assert.ok(position.array.every(Number.isFinite));
    triangles += position.count / 3;
  }
  assert.ok(triangles < 140_000, `triángulos: ${triangles}`);
  const casino = buildElevations(world, plan.filter(({ facade }) => facade.building === 36));
  const { C, N } = casino.userData.frontages.get(36);
  const position = casino.children[0].geometry.attributes.position;
  let relief = 0;
  for (let i = 0; i < position.count; i++) {
    const d = (position.getX(i) - C[0]) * N[0] + (position.getZ(i) - C[1]) * N[1];
    relief = Math.max(relief, d);
  }
  assert.ok(relief > 0.45, 'el balcón y las molduras sobresalen de la fachada');
});
