import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createWorld, applyHeights } from '../src/world.js';
import { planFacades } from '../src/frontage.js';

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(url(path), 'utf8'));

test('cada fachada con foto tiene textura, crédito y un frente donde ir', () => {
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
    assert.ok(existsSync(url(`assets/facades/${f.building}.webp`)), `falta la textura ${f.building}`);
    assert.ok(f.credit?.author && /^(CC0|CC BY|CC BY-SA|Public domain)( \d\.\d( es)?)?$/i.test(f.credit.licence), `licencia ${f.building}: ${f.credit?.licence}`);
  }
});
