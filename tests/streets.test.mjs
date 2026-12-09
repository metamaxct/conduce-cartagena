import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, carBlocked, CAR } from '../src/world.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);

// Recorre el eje de una calle cada medio metro, llevando la altura como la lleva el coche.
function walk(road, visit) {
  let level = road.e[0];
  for (let i = 1; i < road.p.length; i++) {
    const [ax, az] = road.p[i - 1];
    const [bx, bz] = road.p[i];
    const length = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s < length; s += 0.5) {
      const x = ax + ((bx - ax) * s) / length;
      const z = az + ((bz - az) * s) / length;
      const next = world.groundAt(x, z, null, level);
      visit({ x, z, level: next, step: Math.abs(next - level), own: world.decks.own(road, x, z), heading: Math.atan2(bx - ax, bz - az) });
      level = next;
    }
  }
}

test('la Subida al Parque Torres se recorre lisa, horquilla incluida', () => {
  const roads = data.roads.filter((r) => r.n === 'Subida al Parque Torres' && r.e);
  assert.ok(roads.length);
  for (const road of roads) {
    walk(road, ({ x, z, level, step, own, heading }) => {
      const where = `en ${x.toFixed(0)}, ${z.toFixed(0)}`;
      assert.ok(step < 0.2, `escalón de ${step.toFixed(2)} m ${where}`);
      assert.ok(Math.abs(level - own) < 0.4, `a ${(level - own).toFixed(2)} m de su perfil ${where}`);
      const across = [-1.5, 1.5].map((o) => world.groundAt(x - Math.cos(heading) * o, z + Math.sin(heading) * o, null, level));
      assert.ok(Math.abs(across[0] - across[1]) < 0.4, `ladeada ${Math.abs(across[0] - across[1]).toFixed(2)} m ${where}`);
      assert.notEqual(carBlocked(world, x, z, heading, CAR.half, null, level), 'pretil', `pretil en la calzada ${where}`);
    });
  }
});

test('casi ninguna calle tiene escalones, baches ni se inclina de lado', () => {
  let total = 0;
  let steps = 0;
  let tilted = 0;
  for (const road of data.roads.filter((r) => r.e && !r.t)) {
    walk(road, ({ x, z, level, step, heading }) => {
      total++;
      if (step > 0.2) steps++;
      const half = road.w / 2 - 0.3;
      const [a, b] = [-half, half].map((o) => world.groundAt(x - Math.cos(heading) * o, z + Math.sin(heading) * o, null, level));
      if (Math.abs(a - b) > 0.4) tilted++;
    });
  }
  console.log(`escalones ${((100 * steps) / total).toFixed(2)} %, ladeados ${((100 * tilted) / total).toFixed(2)} %`);
  assert.ok(steps / total < 0.002);
  assert.ok(tilted / total < 0.015);
});

test('el terreno no asoma por encima de las calzadas', () => {
  let total = 0;
  let poking = 0;
  for (const road of data.roads.filter((r) => r.e && !r.t)) {
    walk(road, ({ x, z, level }) => {
      total++;
      const surface = world.decks.at(x, z, level);
      if (surface && world.heightAt(x, z) > surface.y + 0.2) poking++;
    });
  }
  assert.ok(poking / total < 0.002, `${((100 * poking) / total).toFixed(2)} %`);
});
