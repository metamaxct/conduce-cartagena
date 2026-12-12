import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar } from '../src/world.js';
import { createSound, engineSound } from '../src/sound.js';
import { VEHICLES } from '../src/vehicles.js';
import { ambientMix, createAmbient, createShore, LIMITS } from '../src/ambient.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);

// AudioContext de mentira: apunta nodos, conexiones y cambios; no suena nada.
function fakeContext() {
  const made = [];
  const param = (value = 0) => ({
    value,
    events: [],
    setTargetAtTime(v) { this.value = v; this.events.push(v); },
    setValueAtTime(v, at) { check(v, at); this.events.push(v); },
    linearRampToValueAtTime(v, at) { check(v, at); this.events.push(v); },
    exponentialRampToValueAtTime(v, at) { check(v, at); assert.ok(v > 0, 'rampa exponencial a cero'); this.events.push(v); },
  });
  const check = (v, at) => assert.ok(Number.isFinite(v) && Number.isFinite(at));
  const node = (kind, extra) => {
    const n = { kind, to: [], connect(target) { this.to.push(target); return target; }, disconnect() { this.to = []; }, start() { this.started = true; }, stop(at) { this.stopped = at; }, ...extra };
    made.push(n);
    return n;
  };
  return {
    made,
    state: 'running',
    currentTime: 0,
    sampleRate: 8000,
    destination: { kind: 'destination', to: [] },
    resume() { this.state = 'running'; return Promise.resolve(); },
    createGain: () => node('gain', { gain: param(1) }),
    createOscillator: () => node('oscillator', { frequency: param(440), type: 'sine' }),
    createBiquadFilter: () => node('filter', { frequency: param(350), Q: param(1), type: 'lowpass' }),
    createBufferSource: () => node('source', { buffer: null, loop: false }),
    createBuffer: (channels, length) => {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    },
  };
}

// ¿Acaba la señal de este nodo en `end`? Una conexión a un volumen (AudioParam) sigue por su nodo.
const leadsTo = (context, node, end) => node === end || node.to.some((next) => {
  const through = next.to ? next : context.made.find((n) => n.gain === next);
  return Boolean(through) && leadsTo(context, through, end);
});
const port = createCar({ x: 371, z: 225, heading: 0 });
const inland = createCar({ x: -500, z: -1500, heading: 0 });

test('el mar se oye en el puerto y en Cala Cortina, y no tierra adentro', () => {
  const shore = createShore(world);
  assert.ok(shore.distance(port.x, port.z) < 110);
  assert.ok(shore.distance(907, 2021) < 110);
  assert.ok(shore.distance(inland.x, inland.z) > 600);
  assert.ok(shore.distance(-975, -1071) > 400, 'la rambla seca no es mar');
});

test('la mezcla depende de la distancia al mar y a las calles', () => {
  const quay = ambientMix({ seaDistance: 5, roadDistance: 3, roadKind: 'primary' });
  const town = ambientMix({ seaDistance: 900, roadDistance: 3, roadKind: 'primary' });
  const lane = ambientMix({ seaDistance: 900, roadDistance: 3, roadKind: 'living_street' });
  const hill = ambientMix({ seaDistance: 900, roadDistance: 300 });
  assert.ok(quay.water > 0 && quay.gulls > 0 && quay.gull > 0);
  assert.equal(town.water, 0);
  assert.equal(town.gulls, 0);
  assert.ok(town.city > lane.city && lane.city > hill.city && hill.city > 0);
  assert.ok(ambientMix({ seaDistance: 60 }).water < quay.water);
  const tunnel = ambientMix({ seaDistance: 5, roadDistance: 3, inTunnel: true });
  assert.equal(tunnel.water + tunnel.gulls, 0);
  assert.ok(ambientMix({ seaDistance: 5, speed: 20 }).water < quay.water);
});

test('las plazas y calles comerciales tienen ambientes propios y discretos', () => {
  const square = ambientMix({ plazaDistance: 2 });
  const shops = ambientMix({ commerceDistance: 2 });
  const far = ambientMix({ plazaDistance: 300, commerceDistance: 300 });
  assert.ok(square.plaza > 0 && square.commerce === 0);
  assert.ok(shops.commerce > 0 && shops.plaza === 0);
  assert.equal(far.plaza + far.commerce, 0);
  assert.deepEqual(ambientMix({ plazaDistance: 0, commerceDistance: 0, inTunnel: true }).plaza, 0);
});

test('el ambiente queda muy por debajo de los motores', () => {
  const idle = Math.min(...['coche', 'tuktuk', 'moto'].map((id) => engineSound(id, 0, 0, VEHICLES[id].top).level));
  for (const seaDistance of [0, 20, 100, 500, Infinity]) {
    for (const roadDistance of [0, 30, 500]) {
      for (const speed of [0, -4, 50]) {
        const m = ambientMix({ seaDistance, roadDistance, roadKind: 'primary', speed });
        for (const v of Object.values(m)) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
        assert.ok(m.city <= LIMITS.city && m.water <= LIMITS.water && m.gull <= LIMITS.gull);
        assert.ok(m.city + m.water + m.gull < idle, 'tapa el motor al ralentí');
      }
    }
  }
});

test('no crea nada hasta la pulsación y todo sale por la salida general de sound.js', () => {
  const context = fakeContext();
  const sound = createSound({ makeContext: () => context });
  const ambient = createAmbient(world, sound);
  ambient.update(1, port);
  assert.equal(context.made.length, 0);
  sound.unlock();
  const engine = context.made.length;
  ambient.update(0.1, port);
  const added = context.made.slice(engine);
  assert.ok(added.length > 5);
  for (const n of added) assert.ok(leadsTo(context, n, sound.nodes.master), `${n.kind} suelto`);
  assert.ok(added.filter((n) => n.kind === 'source').every((n) => n.loop && n.started));
  assert.ok(added.every((n) => !n.to.includes(context.destination)), 'se salta el silencio');
  assert.ok(ambient.nodes.water.gain.value > 0);
  assert.ok(ambient.nodes.city.gain.value > 0);
  // El ruido del bucle tiene un nivel conocido y no se sale de rango.
  for (const source of added.filter((n) => n.kind === 'source')) {
    const samples = source.buffer.getChannelData(0);
    const rms = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length);
    assert.ok(rms > 0.25 && rms < 0.45, `valor eficaz ${rms}`);
    assert.ok(samples.every((v) => Math.abs(v) <= 1));
    assert.ok(Math.abs(samples[0] - samples.at(-1)) < 0.4, 'chasquido al repetir');
  }
  // Al irse tierra adentro el agua se apaga, y no se vuelven a crear nodos.
  const total = context.made.length;
  for (let i = 0; i < 5; i++) ambient.update(0.1, inland);
  assert.equal(ambient.nodes.water.gain.value, 0);
  assert.equal(context.made.length, total);
});

test('las gaviotas graznan junto al mar, acaban solas y callan con el sonido quitado', () => {
  const context = fakeContext();
  const sound = createSound({ makeContext: () => context });
  const ambient = createAmbient(world, sound, { random: () => 0.5 });
  sound.unlock();
  const run = (car, seconds) => {
    const before = context.made.length;
    for (let i = 0; i < seconds * 10; i++) ambient.update(0.1, car);
    return context.made.slice(before).filter((n) => n.kind === 'oscillator' && n.type === 'sawtooth');
  };
  run(port, 0.1);
  const cries = run(port, 30);
  assert.ok(cries.length >= 4, `solo ${cries.length}`);
  for (const voice of cries) assert.ok(voice.started && voice.stopped > 0 && voice.frequency.events.every((f) => f > 500 && f < 3000));
  assert.equal(run(inland, 30).length, 0);
  sound.setMuted(true);
  assert.equal(sound.nodes.master.gain.value, 0);
  assert.equal(run(port, 30).length, 0);
  sound.setMuted(false);
  context.state = 'suspended';
  assert.equal(run(port, 30).length, 0);
});
