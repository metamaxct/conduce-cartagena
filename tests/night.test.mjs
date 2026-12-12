import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { createWorld } from '../src/world.js';
import { buildProps } from '../src/props.js';
import { buildSeamarks, flashStrength, LIGHTHOUSES } from '../src/seamarks.js';
import { createTraffic } from '../src/traffic.js';
import { lightVehicle, vehicleModel, VEHICLES } from '../src/vehicles.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));

test('las farolas iluminan la calle de noche y apagan la luz al amanecer', () => {
  const props = buildProps(createWorld(data));
  const pool = props.getObjectByName('Luz de las farolas sobre la calzada');
  const halo = props.getObjectByName('Halos de las farolas');
  assert.ok(pool.geometry.attributes.position.count > 0 && halo.isInstancedMesh);
  assert.equal(pool.visible, false);
  props.userData.setNight(0.75);
  assert.equal(pool.visible, true);
  assert.equal(halo.material.uniforms.night.value, 0.75);
  props.userData.setNight(0);
  assert.equal(halo.visible, false);
});

test('los vehículos de tierra encienden sus faros, la lancha sus luces de posición y el tráfico mantiene una sola malla', () => {
  const beam = new THREE.SpotLight();
  for (const [id, spec] of Object.entries(VEHICLES)) {
    const model = vehicleModel(id);
    lightVehicle(model, beam, 1);
    assert.equal(beam.intensity > 0, !spec.fly && !spec.water, id);
    if (!spec.fly) {
      assert.ok(model.userData.lamps.length > 0);
      assert.ok(model.userData.lamps.every(({ material }) => material.emissiveIntensity > 0));
    }
    lightVehicle(model, beam, 0);
    assert.equal(beam.intensity, 0);
  }
  const traffic = createTraffic(createWorld(data), { max: 1 });
  // Semáforos, autobuses e intermitentes se dibujan aparte de las carrocerías.
  const bodies = traffic.group.children.filter(child => child.isInstancedMesh && child.geometry.attributes.lampEmission);
  assert.equal(bodies.length, 1);
  const [mesh] = bodies;
  assert.equal(mesh.geometry.attributes.lampEmission.count, mesh.geometry.attributes.position.count);
  const shader = { uniforms: {}, vertexShader: '#include <color_vertex>', fragmentShader: '#include <emissivemap_fragment>' };
  mesh.material.onBeforeCompile(shader);
  traffic.setNight(1);
  assert.ok(shader.uniforms.nightLamps.value > 0);
  traffic.setNight(0);
  assert.equal(shader.uniforms.nightLamps.value, 0);
});

test('Navidad emite dos destellos rojos y La Curra tres verdes por vuelta', () => {
  const marks = buildSeamarks(createWorld(data));
  const [navidad, curra] = LIGHTHOUSES;
  assert.deepEqual([navidad.period, curra.period], [10, 14]);
  for (const time of [0.2, 3.2, 10.2]) assert.equal(flashStrength(navidad, time), 1);
  for (const time of [0.2, 3.2, 6.2, 14.2]) assert.equal(flashStrength(curra, time), 1);
  assert.equal(flashStrength(navidad, 6.2), 0);
  assert.equal(flashStrength(curra, 2), 0);
  marks.userData.setNight(1, 0.2);
  for (const spec of LIGHTHOUSES) {
    const lamp = marks.getObjectByName(spec.mark);
    const halo = lamp.getObjectByName('Destello');
    assert.equal(halo.visible, true);
    assert.equal(halo.material.color.getHexString(), spec.light.slice(1));
  }
  marks.userData.setNight(0, 0.2);
  assert.equal(marks.getObjectByName('Destello').visible, false);
});
