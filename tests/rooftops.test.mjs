import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyHeights, createWorld, pointInRing } from '../src/world.js';
import { planFacades } from '../src/frontage.js';
import { buildingSpan } from '../src/city.js';
import { rooftopParts, buildRooftops } from '../src/rooftops.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));

// El mismo orden de carga que main.js: la cornisa depende de planFacades.
function load() {
  const data = read('cartagena');
  const measured = read('heights').heights;
  applyHeights(data.buildings, measured);
  const world = createWorld({ ...data, extras: read('extras') });
  planFacades(world, read('facades').filter((f) => f.quad), measured);
  return world;
}

const world = load();
const spec = read('rooftops');
const parts = rooftopParts(world, spec);

const vertices = (part) => {
  const all = [...part.position, ...part.sign];
  return Array.from({ length: all.length / 3 }, (_, i) => all.slice(i * 3, i * 3 + 3));
};

// Distancia en planta a la huella (0 si cae dentro y fuera de los patios).
function outside(building, x, z) {
  const rings = [building.p, ...(building.holes ?? [])];
  if (pointInRing(x, z, building.p) && !(building.holes ?? []).some((h) => pointInRing(x, z, h))) return 0;
  return Math.min(...rings.flatMap((ring) => ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  })));
}

test('hay una pieza con geometría por cada rasgo', () => {
  assert.equal(parts.length, spec.reduce((s, b) => s + b.features.length, 0));
  for (const part of parts) {
    assert.ok(part.position.length > 0, `${part.building} ${part.type}`);
    assert.ok(part.position.every(Number.isFinite), `${part.building} ${part.type} tiene coordenadas no numéricas`);
  }
});

test('cada rasgo cae sobre su edificio', () => {
  for (const part of parts) {
    const building = world.data.buildings[part.building];
    const slack = part.type === 'mirador' ? 1.2 : 0.8;
    const worst = Math.max(...vertices(part).map(([x, , z]) => outside(building, x, z)));
    assert.ok(worst <= slack, `${part.building} ${part.type} se sale ${worst.toFixed(2)} m`);
  }
});

test('los remates arrancan en la cornisa y los miradores no estorban al coche', () => {
  for (const part of parts) {
    const { top } = buildingSpan(world, world.data.buildings[part.building]);
    const low = Math.min(...vertices(part).map(([, y]) => y));
    if (part.type !== 'mirador') {
      assert.ok(low >= top - 0.35, `${part.building} ${part.type} baja a ${(low - top).toFixed(2)} de la cornisa`);
      assert.ok(Math.max(...vertices(part).map(([, y]) => y)) <= top + 12, `${part.building} ${part.type} demasiado alto`);
      continue;
    }
    for (const [x, y, z] of vertices(part)) assert.ok(y - world.heightAt(x, z) >= 3, `${part.building} mirador a ${(y - world.heightAt(x, z)).toFixed(2)} m del suelo`);
    assert.ok(Math.max(...vertices(part).map(([, y]) => y)) <= top, `${part.building} mirador por encima de la cornisa`);
  }
});

test('no se tocan los edificios que modelan otros', () => {
  const skipped = [0, 2, 8, 9, 120, 402, 450];
  const feature = { type: 'balustrade', style: 'parapet', width: 10, height: 1, colour: '#ffffff' };
  assert.equal(rooftopParts(world, skipped.map((building) => ({ building, features: [feature] }))).length, 0);
  assert.ok(spec.every((b) => !skipped.includes(b.building)));
  const industrial = { ...world, industrial: new Set([29]) };
  assert.equal(rooftopParts(industrial, [{ building: 29, features: [feature] }]).length, 0);
});

test('cabe en el presupuesto de dibujo', () => {
  const group = buildRooftops(world, spec);
  assert.ok(group.children.length <= 5);
  const triangles = group.children.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0);
  assert.ok(triangles < 80000, `triángulos: ${triangles}`);
  console.log(`triángulos: ${triangles}`);
});
