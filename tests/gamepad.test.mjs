import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPad, mergeInput, axis } from '../src/gamepad.js';

const fakePad = (values = {}, stick = 0) => ({
  connected: true,
  mapping: 'standard',
  axes: [stick, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ value: values[i] ?? 0, pressed: (values[i] ?? 0) > 0.5 })),
});

test('zona muerta del stick', () => {
  assert.equal(axis(0.1), 0);
  assert.equal(axis(1), 1);
  assert.equal(axis(-1), -1);
});

test('gatillos analógicos y stick a la derecha giran a la derecha', () => {
  let current = fakePad({ 7: 0.8, 0: 1 }, 0.6);
  const pad = createPad({ onCamera() {}, onReset() {}, onStatus() {}, source: () => [null, current] });
  const out = pad.read();
  assert.equal(out.throttle, 0.8);
  assert.ok(out.steer < 0 && out.steer > -1);
  assert.equal(out.handbrake, true);
  current = fakePad({ 6: 1 });
  assert.equal(pad.read().throttle, -1);
});

test('cámara y recolocar se disparan una vez por pulsación', () => {
  let cameras = 0;
  let resets = 0;
  const messages = [];
  let list = [fakePad({ 3: 1, 1: 1 })];
  const pad = createPad({ onCamera: () => cameras++, onReset: () => resets++, onStatus: (m) => messages.push(m), source: () => list });
  pad.read();
  pad.read();
  assert.deepEqual([cameras, resets], [1, 1]);
  list = [];
  assert.equal(pad.read(), null);
  assert.equal(messages.at(-1), '');
});

test('el teclado y el mando conviven', () => {
  const keyboard = { throttle: 0, steer: 1, handbrake: false };
  assert.deepEqual(mergeInput(keyboard, { throttle: 0.5, steer: -0.2, handbrake: true }), { throttle: 0.5, steer: 1, handbrake: true });
  assert.equal(mergeInput(keyboard, null), keyboard);
});
