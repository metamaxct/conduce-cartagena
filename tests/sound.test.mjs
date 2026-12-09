import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engineSound, createSound } from '../src/sound.js';
import { VEHICLES } from '../src/vehicles.js';

test('cada vehículo tiene valores válidos y sube de tono al acelerar', () => {
  for (const [id, { top }] of Object.entries(VEHICLES)) {
    for (let v = -2; v <= top; v += top / 40) {
      for (const throttle of [-1, 0, 1]) {
        const s = engineSound(id, v, throttle, top);
        for (const [name, value] of Object.entries(s)) {
          if (name !== 'wave') assert.ok(Number.isFinite(value) && value >= 0, `${id} ${name} = ${value}`);
        }
        assert.ok(s.level <= 0.2 && s.hiss <= 0.2, `${id} demasiado fuerte`);
      }
    }
    assert.ok(engineSound(id, top, 1, top).freq > engineSound(id, 0, 0, top).freq, `${id} no sube de tono`);
  }
});

test('los eléctricos callan parados y los de gasolina no', () => {
  for (const id of ['tesla', 'bici']) assert.equal(engineSound(id, 0, 0, VEHICLES[id].top).level, 0);
  for (const id of ['coche', 'tuktuk', 'vespa']) assert.ok(engineSound(id, 0, 0, VEHICLES[id].top).level > 0);
});

test('no se crea audio hasta que hay una pulsación', () => {
  let made = 0;
  const sound = createSound({ makeContext: () => { made++; throw new Error('sin audio aquí'); } });
  sound.update('coche', 10, 1, 33);
  sound.bell();
  sound.setMuted(true);
  assert.equal(made, 0);
});
