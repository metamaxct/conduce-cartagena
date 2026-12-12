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

test('Y alterna primera persona y pulsar stick derecho hace una foto, una vez por pulsación', () => {
  let first = 0, photos = 0;
  const pad = createPad({
    onFirstPerson: () => first++, onPhoto: () => photos++,
    onCamera() {}, onReset() {}, onStatus() {},
    source: () => [fakePad({ 3: 1, 11: 1 })],
  });
  pad.read();
  pad.read();
  assert.deepEqual([first, photos], [1, 1]);
});

test('el teclado y el mando conviven', () => {
  const keyboard = { throttle: 0, steer: 1, handbrake: false };
  assert.deepEqual(mergeInput(keyboard, { throttle: 0.5, steer: -0.2, handbrake: true }), { throttle: 0.5, steer: 1, handbrake: true });
  assert.equal(mergeInput(keyboard, null), keyboard);
});

test('Select abre el mapa y LB cancela la ruta, una vez por pulsación', () => {
  let maps = 0;
  let routes = 0;
  let list = [fakePad({ 8: 1, 4: 1 })];
  const pad = createPad({ onCamera() {}, onReset() {}, onMap: () => maps++, onRoute: () => routes++, onStatus() {}, source: () => list });
  pad.read();
  pad.read();
  assert.deepEqual([maps, routes], [1, 1]);
  list = [fakePad()];
  pad.read();
  list = [fakePad({ 8: 1 })];
  pad.read();
  assert.deepEqual([maps, routes], [2, 1]);
  // Sin esas funciones no pasa nada.
  assert.doesNotThrow(() => createPad({ onCamera() {}, onReset() {}, onStatus() {}, source: () => [fakePad({ 8: 1, 4: 1 })] }).read());
});

test('con el dron los gatillos suben y bajan y el stick avanza', async () => {
  const { flightInput } = await import('../src/gamepad.js');
  let current = fakePad({ 7: 0.8 });
  const pad = createPad({ onCamera() {}, onReset() {}, onStatus() {}, source: () => [current] });
  const a = pad.read();
  assert.equal(a.rise, 0.8);
  assert.equal(a.fall, 0);
  current = fakePad({ 6: 1, 12: 1 });
  const b = pad.read();
  assert.deepEqual([b.fall, b.rise, b.pitch], [1, 0, 1]);
  current = { ...fakePad(), axes: [0, -1, 0, 0] };
  assert.equal(pad.read().pitch, 1);
  current = { ...fakePad(), axes: [0, 1, 0, 0] };
  assert.equal(pad.read().pitch, -1);
  const keyboard = { throttle: 0, steer: 0, handbrake: true, rise: 0, fall: 1 };
  // En vuelo los gatillos no aceleran, el espacio no es freno de mano y el teclado cuenta.
  const out = flightInput(keyboard, { throttle: 1, steer: 0.3, handbrake: true, pitch: -0.5, rise: 0.6, fall: 0 });
  assert.deepEqual(out, { throttle: -0.5, steer: 0.3, handbrake: false, rise: 0.6, fall: 1 });
  assert.deepEqual(flightInput({ throttle: 1, steer: -1 }, null), { throttle: 1, steer: -1, handbrake: false, rise: 0, fall: 0 });
});
