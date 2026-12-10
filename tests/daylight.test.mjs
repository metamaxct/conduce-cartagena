import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { clockLabel, createDaylight, DAY_SECONDS } from '../src/daylight.js';
import { createSea, shoreDistances } from '../src/sea.js';

test('el sol pasa de este a oeste y la luna ilumina la noche', () => {
  const scene = new THREE.Scene();
  const { state, setHour } = createDaylight(scene);
  setHour(6.25);
  assert.ok(state.sunDirection.x > 0.95 && state.sunDirection.y > 0);
  setHour(12);
  assert.ok(state.sunDirection.y > 0.8 && state.sunDirection.z > 0);
  const noon = state.horizon.getHex();
  setHour(17.75);
  assert.ok(state.sunDirection.x < -0.95 && state.sunDirection.y > 0 && state.twilight > 0.7);
  setHour(23);
  assert.ok(state.moonDirection.y > 0 && state.moonlight > 0.6 && state.sunDirection.y < 0);
  assert.notEqual(state.horizon.getHex(), noon);
  assert.equal(state.horizon.getHex(), scene.fog.color.getHex());
});

test('la hora avanza y el reloj permite recorrer las cuatro fases', () => {
  const clock = createDaylight(new THREE.Scene());
  for (const time of ['12:00', '17:15', '23:00', '06:15']) {
    clock.next();
    assert.equal(clockLabel(clock.hour), time);
  }
  clock.setHour(23.75);
  clock.update(DAY_SECONDS / 48);
  assert.equal(clockLabel(clock.hour), '00:15');
  clock.update(DAY_SECONDS);
  assert.equal(clockLabel(clock.hour), '00:15');
});

test('el oleaje avanza en una malla y sigue la luz del cielo', () => {
  const terrain = { x0: 0, z0: 0, step: 5, nx: 3, nz: 2, h: [2, -40, -40, -40, -40, -40] };
  assert.deepEqual([...shoreDistances(terrain)], [0, 15, 30, 15, 30, 45]);
  const daylight = createDaylight(new THREE.Scene());
  const sea = createSea({ data: { terrain } }, daylight.state);
  const uniforms = sea.mesh.material.uniforms;
  assert.ok(sea.mesh.isMesh && sea.mesh.geometry.index.count / 3 < 34_000);
  assert.equal(uniforms.shoreTexture.value.image.width, 3);
  daylight.setHour(23);
  sea.update(1.5);
  assert.equal(uniforms.elapsed.value, 1.5);
  assert.equal(uniforms.sunDirection.value, daylight.state.sunDirection);
  assert.equal(uniforms.moonlight.value, daylight.state.moonlight);
  assert.ok(uniforms.day.value < 0.1);
});
