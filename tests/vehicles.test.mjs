import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { createWorld, isDrivable, createCar, stepCar, resetCar, carBlocked, applyHeights, TUNNEL_HEIGHT, tunnelFrame } from '../src/world.js';
import { buildTunnels } from '../src/tunnels.js';
import { buildGisbert } from '../src/gisbert.js';
import { solidLandmarks } from '../src/landmarks.js';
import { VEHICLES, TURBO_DRONE, createVehicleShortcuts, vehicleModel, pickVehicle } from '../src/vehicles.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const world = createWorld(read('data/cartagena.json'));

// Con los túneles, el paso elevado de Gisbert y los edificios modelados, como en el juego.
function full() {
  const map = read('data/cartagena.json');
  applyHeights(map.buildings, read('data/heights.json').heights);
  const w = createWorld({ ...map, extras: read('data/extras.json') });
  solidLandmarks(w);
  buildTunnels(w);
  buildGisbert(w);
  return w;
}

test('hay ocho vehículos en este orden y la Vespa ya no está', () => {
  assert.deepEqual(Object.keys(VEHICLES), ['coche', 'tuktuk', 'moto', 'tesla', 'bici', 'camioneta', 'dron', 'lancha']);
  assert.equal(Object.hasOwn(VEHICLES, 'vespa'), false);
  for (const spec of Object.values(VEHICLES)) assert.match(spec.name, /^[^V]|^V(?!espa)/);
});

test('lo guardado de una versión anterior cae en un vehículo válido', () => {
  assert.equal(pickVehicle('vespa'), 'moto');
  for (const id of Object.keys(VEHICLES)) assert.equal(pickVehicle(id), id);
  for (const bad of [null, undefined, '', 'tractor', 'toString', '__proto__', 7]) assert.equal(pickVehicle(bad), 'coche');
});

test('dos pulsaciones de 2 activan el turbo sin seleccionar el tuk-tuk entre medias', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const choices = [];
  const shortcuts = createVehicleShortcuts((id) => choices.push(id));
  shortcuts.keydown({ code: 'Digit2' });
  t.mock.timers.tick(100);
  shortcuts.keydown({ code: 'Digit2', repeat: true });
  assert.deepEqual(choices, []);
  shortcuts.keydown({ code: 'Numpad2' });
  t.mock.timers.tick(500);
  assert.deepEqual(choices, [TURBO_DRONE.id]);
  assert.equal(pickVehicle(TURBO_DRONE.id), 'coche');

  shortcuts.keydown({ code: 'Digit2' });
  t.mock.timers.tick(500);
  assert.equal(choices.at(-1), 'tuktuk');
  shortcuts.keydown({ code: 'Digit2' });
  shortcuts.keydown({ code: 'Digit7' });
  t.mock.timers.tick(500);
  shortcuts.keydown({ code: 'Digit8' });
  assert.deepEqual(choices, [TURBO_DRONE.id, 'tuktuk', 'dron', 'lancha']);
});

test('los modelos caben en su huella y la lancha tiene la quilla dentro del agua', () => {
  for (const [id, { half: [w, l], water }] of Object.entries(VEHICLES)) {
    const box = new THREE.Box3().setFromObject(vehicleModel(id));
    assert.ok(water ? box.min.y < -0.3 && box.max.y > 1 : Math.abs(box.min.y) < 0.05, `${id} apoya en ${box.min.y}`);
    // Las ruedas y los espejos pueden asomar un palmo.
    assert.ok(box.max.x <= w + 0.25 && box.min.x >= -w - 0.25, `${id} ancho ${box.min.x}..${box.max.x}`);
    assert.ok(box.max.z <= l + 0.2 && box.min.z >= -l - 0.2, `${id} largo ${box.min.z}..${box.max.z}`);
  }
});

test('cada vehículo de suelo arranca, respeta su velocidad máxima y no se mete en nada', () => {
  for (const [id, spec] of Object.entries(VEHICLES)) {
    if (spec.fly || spec.water) continue;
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

test('la moto es más ágil y rápida que el coche; la camioneta, más pesada', () => {
  const [car, moto, van] = [VEHICLES.coche, VEHICLES.moto, VEHICLES.camioneta];
  assert.ok(moto.top > car.top * 0.75 && moto.accel > car.accel && moto.turn > car.turn);
  assert.ok(moto.half[0] < car.half[0] && moto.half[1] < car.half[1]);
  assert.ok(van.accel < car.accel * 0.6 && van.turn < car.turn && van.brake < car.brake && van.grip < car.grip);
  assert.ok(van.half[1] > car.half[1] && van.half[0] > car.half[0]);
  // Radio de giro a 10 m/s, como lo calcula stepCar.
  const radius = ({ turn }) => 10 / ((6 / 6) * turn / (1 + 10 / 45));
  assert.ok(radius(van) > radius(car) * 1.2);
});

test('la camioneta mide unos 5,2 x 2 x 2,75 m y su modelo lo cumple', () => {
  const van = VEHICLES.camioneta;
  assert.ok(Math.abs(van.half[1] * 2 - 5.2) < 0.05 && Math.abs(van.half[0] * 2 - 2) < 0.05);
  const box = new THREE.Box3().setFromObject(vehicleModel('camioneta'));
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.z > 5.0 && size.z < 5.5, `largo ${size.z}`);
  assert.ok(size.x > 1.9 && size.x < 2.4, `ancho ${size.x}`);
  assert.ok(size.y > 2.6 && size.y < 2.9, `alto ${size.y}`);
  assert.ok(size.y < TUNNEL_HEIGHT - 2, 'no cabe en los túneles');
});

const near = (x, z, a, b) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

test('la camioneta pasa por debajo de todos los puentes y del viaducto', () => {
  const ground = world.data.roads.filter((r) => !r.t && !r.span);
  const van = VEHICLES.camioneta;
  const need = (van.height ?? 2.75) + 0.2;
  let checked = 0;
  for (const road of world.data.roads) {
    if (!road.span) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n;
        const z = a[1] + ((b[1] - a[1]) * k) / n;
        if (!world.onGroundRoad(x, z)) continue;
        const deck = world.decks.at(x, z);
        // Solo donde el tablero ya va en alto y es de coches (no una pasarela): en las rampas de acceso
        // la calle de debajo es la suya, con el mismo nombre y ancho.
        if (!deck || !deck.road.span || !isDrivable(deck.road) || deck.y - world.heightAt(x, z) < 2.5) continue;
        // Y solo si debajo pasa una calle de coches que no sea esa rampa (los senderos no cuentan).
        const ends = world.data.roads.filter((r) => r.span && r.p.some((q) => Math.hypot(q[0] - x, q[1] - z) < 25)).flatMap((r) => [r.p[0], r.p.at(-1)]);
        // Una calle que arranca justo en el extremo del puente es su continuación, aunque cambie de nombre (o salga de otro de los puentes que se bifurcan).
        const under = ground.filter((r) => isDrivable(r) && !ends.some((e) => r.p.some((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1)) && r.p.some((q, j) => j && near(x, z, r.p[j - 1], q) <= r.w / 2 + 1));
        if (!under.length || under.every((r) => r.n === deck.road.n && r.w === deck.road.w)) continue;
        checked++;
        // El canto del tablero es de 0,8 m (bridges.js).
        const gap = deck.y - 0.8 - world.heightAt(x, z);
        assert.ok(gap > need, `${road.n ?? 'puente'} deja ${gap.toFixed(2)} m en ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  }
  assert.ok(checked > 5, `solo se miraron ${checked} puntos`);
});

test('la camioneta cabe en las calles normales y se queda sin sitio solo en las muy estrechas', () => {
  const van = VEHICLES.camioneta;
  const car = VEHICLES.coche;
  const bad = { van: 0, car: 0, n: 0 };
  for (const road of world.data.roads) {
    // Calles de más de 6 m de calzada, a ras de suelo.
    if (road.t || road.span || road.w < 6 || !['primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(road.k)) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 8) continue;
      const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
      const x = (a[0] + b[0]) / 2;
      const z = (a[1] + b[1]) / 2;
      bad.n++;
      if (carBlocked(world, x, z, heading, car.half)) bad.car++;
      else if (carBlocked(world, x, z, heading, van.half)) bad.van++;
    }
  }
  assert.ok(bad.n > 300);
  // Donde cabe el coche, la camioneta casi siempre cabe también.
  assert.ok(bad.van / bad.n < 0.03, `no cabe en ${bad.van} de ${bad.n} tramos donde sí cabe el coche`);
});

test('la camioneta atraviesa los dos túneles y respeta sus paredes', () => {
  const w = full();
  const van = VEHICLES.camioneta;
  assert.ok(w.tunnels.length >= 2);
  for (const tunnel of w.tunnels) {
    assert.ok(tunnel.half * 2 > van.half[0] * 2 + 0.8, `${tunnel.n} es muy estrecho para la camioneta`);
    // Entra por la boca, en el sentido del túnel, con el piloto automático centrado.
    const heading = Math.atan2(tunnel.u[0], tunnel.u[1]);
    const start = [tunnel.a[0] - tunnel.u[0] * 14, tunnel.a[1] - tunnel.u[1] * 14];
    const car = createCar({ x: start[0], z: start[1], heading }, van);
    if (carBlocked(w, car.x, car.z, car.heading, van.half)) resetCar(w, car);
    // Una vez dentro se mantiene centrada; fuera, con el eje del túnel.
    let seen = false;
    for (let i = 0; i < 60 * 40 && !(seen && !car.tunnel); i++) {
      const frame = tunnelFrame(tunnel, car.x, car.z);
      const steer = Math.max(-1, Math.min(1, (frame.side * 0.4 + (heading - car.heading) * 2)));
      stepCar(w, car, { throttle: car.speed < 9 ? 1 : 0.3, steer, handbrake: false }, 1 / 60);
      if (car.tunnel === tunnel) seen = true;
    }
    assert.ok(seen, `${tunnel.n}: no llega a entrar (${car.hit})`);
    assert.equal(car.tunnel, null, `${tunnel.n}: no sale al otro lado (${car.hit})`);
    assert.ok(Math.hypot(car.x - tunnel.a[0], car.z - tunnel.a[1]) > tunnel.length, `${tunnel.n}: se ha quedado dentro`);
  }
});
