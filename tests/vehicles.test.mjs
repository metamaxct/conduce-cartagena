import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { createWorld, createCar, stepCar, resetCar, carBlocked } from '../src/world.js';
import { VEHICLES, vehicleModel } from '../src/vehicles.js';

const world = createWorld(JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8')));

test('cada modelo cabe en su huella y apoya las ruedas en el suelo', () => {
  for (const [id, { half: [w, l] }] of Object.entries(VEHICLES)) {
    const box = new THREE.Box3().setFromObject(vehicleModel(id));
    assert.ok(Math.abs(box.min.y) < 0.05, `${id} apoya en ${box.min.y}`);
    // Las ruedas y los espejos pueden asomar un palmo.
    assert.ok(box.max.x <= w + 0.25 && box.min.x >= -w - 0.25, `${id} ancho ${box.min.x}..${box.max.x}`);
    assert.ok(box.max.z <= l + 0.2 && box.min.z >= -l - 0.2, `${id} largo ${box.min.z}..${box.max.z}`);
  }
});

test('cada vehículo arranca, respeta su velocidad máxima y no se mete en nada', () => {
  for (const [id, spec] of Object.entries(VEHICLES)) {
    const car = createCar(world.data.start, spec);
    resetCar(world, car);
    let fastest = 0;
    for (let i = 0; i < 900; i++) {
      stepCar(world, car, { throttle: 1, steer: i % 200 < 40 ? 0.5 : 0, handbrake: false }, 1 / 60);
      fastest = Math.max(fastest, car.speed);
      assert.equal(carBlocked(world, car.x, car.z, car.heading, spec.half), null, `${id} atascado dentro de algo`);
    }
    assert.ok(fastest > 3, `${id} no se mueve`);
    assert.ok(fastest <= spec.top + 0.01, `${id} pasa de ${spec.top}`);
  }
});
