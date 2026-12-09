import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, applyHeights, SEA_LIMIT } from '../src/world.js';
import { planFacades } from '../src/frontage.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

// Fachadas cuya foto no se pinta porque un módulo propio levanta ese edificio (main.js las descarta): no se miden.
const REPLACED = new Set([0, 2, 3, 9, 15, 37, 402, 450, 743, 791, 932]);

function plan() {
  const data = read('data/cartagena.json');
  const { heights } = read('data/heights.json');
  const facades = read('data/facades.json').filter((f) => f.quad);
  applyHeights(data.buildings, heights);
  const world = createWorld(data);
  return { facades, world, plan: planFacades(world, facades, heights) };
}

// Alto que cubre la foto: el mismo cálculo que buildingSpan (city.js) y photos.js.
function photoSize(world, { facade, building, front }) {
  const ground = building.p.map(([x, z]) => Math.max(world.heightAt(x, z), SEA_LIMIT));
  const low = Math.min(...ground);
  const high = Math.max(...ground);
  const top = building.cave ? low + building.h : Math.max(ground.reduce((a, b) => a + b, 0) / ground.length + building.h, high + 2.5);
  const height = facade.photoHeight > 0 ? Math.min(top - low, facade.photoHeight) : top - low;
  const natural = height * facade.widthOverHeight;
  return { natural, width: Math.min(front.length, natural * 1.35), height };
}

test('ninguna foto de fachada se estira ni se comprime más de un 25 % al pegarla', () => {
  const { world, plan: items } = plan();
  const bad = [];
  for (const item of items) {
    if (REPLACED.has(item.facade.building)) continue;
    const { natural, width } = photoSize(world, item);
    const stretch = width / natural;
    if (stretch > 1.25 || stretch < 0.75) bad.push(`${item.facade.building}: ${stretch.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});

test('el recorte de cada foto no se sale de la imagen más de un 12 %', () => {
  const { facades } = plan();
  const bad = [];
  for (const f of facades) {
    const [w, h] = f.size;
    const over = Math.max(...f.quad.map(([x, y]) => Math.max(-x / w, -y / h, (x - w) / w, (y - h) / h)));
    if (over > 0.12) bad.push(`${f.building}: ${(over * 100).toFixed(0)} %`);
  }
  assert.deepEqual(bad, []);
});

test('cada frente elegido da hacia fuera: no hay otro edificio a un metro de la foto', () => {
  const { world, plan: items } = plan();
  const bad = [];
  for (const { facade, front } of items) {
    if (REPLACED.has(facade.building)) continue;
    const e = front.edges[Math.floor(front.edges.length / 2)];
    const mx = (e.a[0] + e.b[0]) / 2 + front.out[0] * 1;
    const mz = (e.a[1] + e.b[1]) / 2 + front.out[1] * 1;
    const other = world.buildingAt(mx, mz);
    if (other && other !== world.data.buildings[facade.building]) bad.push(`${facade.building} -> ${world.data.buildings.indexOf(other)}`);
  }
  assert.deepEqual(bad, []);
});
