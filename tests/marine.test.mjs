import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildHarbour } from '../src/harbour.js';
import { boatBlocked } from '../src/boat.js';
import { createMarine } from '../src/marine.js';
import { createWorld } from '../src/world.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

test('el tráfico marítimo solo usa recorridos comprobados y anima las estelas', () => {
  const world = createWorld(data);
  buildHarbour(world); // Registra pantalanes y barcos amarrados como obstáculos.
  const sea = { heightAt: (x, z) => 0.04 * Math.sin(x * 0.04 + z * 0.03) };
  const marine = createMarine(world, sea);
  assert.ok(marine.routes.length >= 1);
  for (const route of marine.routes) {
    for (let i = 0; i < route.length; i++) {
      const a = route[i], b = route[(i + 1) % route.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const heading = Math.atan2(dx, dz);
      const steps = Math.ceil(Math.hypot(dx, dz) / 4);
      for (let n = 0; n <= steps; n++) {
        const t = n / steps;
        assert.equal(boatBlocked(world, a[0] + dx * t, a[1] + dz * t, heading, [2.4, 8]), null);
      }
    }
  }
  for (let i = 0; i < 30; i++) marine.update(0.1);
  const wakeMeshes = marine.group.children.filter((child) => child.name === 'Estela de tráfico marítimo');
  assert.ok(wakeMeshes.some((wake) => wake.visible && wake.geometry.drawRange.count > 0));
  assert.ok(marine.group.children.every((boat) => Number.isFinite(boat.position.x) && Number.isFinite(boat.rotation.y)));
});
