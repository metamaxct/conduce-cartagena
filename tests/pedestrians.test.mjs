import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, stepCar, resetCar, SEA_LIMIT } from '../src/world.js';
import { createPedestrians } from '../src/pedestrians.js';
import { createTraffic } from '../src/traffic.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
applyHeights(data.buildings);
const world = createWorld(data);
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const dry = (w, frame) => {
  assert.ok(Number.isFinite(w.x + w.y + w.z + w.heading));
  assert.ok(!world.buildingAt(w.x, w.z), `peatón ${w.id} dentro de un edificio en el paso ${frame}`);
  assert.ok(world.heightAt(w.x, w.z) >= SEA_LIMIT, `peatón ${w.id} en el mar en el paso ${frame}`);
};

const insideCar = (car, w) => {
  const dx = w.x - car.x;
  const dz = w.z - car.z;
  const s = Math.sin(car.heading);
  const c = Math.cos(car.heading);
  return Math.abs(dx * s + dz * c) < car.spec.half[1] && Math.abs(dx * c - dz * s) < car.spec.half[0] && Math.abs(w.y - car.level) < 2.5;
};

test('un minuto andando: nunca en edificios ni en el mar', () => {
  for (const [seed, centre] of [[3, data.start], [17, { x: -200, z: -700 }]]) {
    const people = createPedestrians(world, { random: seeded(seed) });
    const player = { ...createCar({ ...centre, heading: 0 }), level: 1000 };
    let travelled = 0;
    let steps = 0;
    for (let frame = 0; frame < 3600; frame++) {
      const was = people.walkers.map((w) => (w.active ? [w.x, w.z] : null));
      people.update(1 / 60, player);
      for (const w of people.walkers) {
        if (!w.active) continue;
        dry(w, frame);
        if (!was[w.id]) continue;
        travelled += Math.min(0.1, Math.hypot(w.x - was[w.id][0], w.z - was[w.id][1]));
        steps++;
      }
    }
    const live = people.walkers.filter((w) => w.active).length;
    const speed = (travelled / steps) * 60;
    console.log(`${live} peatones, ${speed.toFixed(2)} m/s de media`);
    assert.ok(live >= 50, `solo ${live}`);
    assert.ok(speed > 0.7, 'se quedan clavados');
  }
});

test('conduciendo a lo loco entre ellos no se atropella a nadie, y el coche ni se entera', () => {
  const people = createPedestrians(world, { random: seeded(8), near: 10, far: 60, drop: 80 });
  const traffic = createTraffic(world, { spawn: false });
  const car = createCar(data.start);
  const twin = createCar(data.start);
  resetCar(world, car);
  resetCar(world, twin);
  const random = seeded(21);
  let input = { throttle: 1, steer: 0, handbrake: false };
  let close = 0;
  for (let frame = 0; frame < 60 * 180; frame++) {
    if (frame % 45 === 0) input = { throttle: random() < 0.85 ? 1 : -1, steer: Math.round(random() * 2) - 1, handbrake: random() < 0.1 };
    if (frame % 600 === 599) {
      resetCar(world, car);
      resetCar(world, twin);
    }
    stepCar(world, car, input, 1 / 60);
    stepCar(world, twin, input, 1 / 60);
    people.update(1 / 60, car, traffic.cars);
    assert.equal(car.x, twin.x);
    assert.equal(car.z, twin.z);
    for (const w of people.walkers) {
      if (!w.active) continue;
      if (Math.hypot(w.x - car.x, w.z - car.z) < 5) {
        close++;
        dry(w, frame);
        assert.ok(!insideCar(car, w), `atropellado en el paso ${frame}`);
      }
    }
  }
  console.log(`pasos con alguien a menos de 5 m: ${close}; saltos de más de 0,5 m: ${people.ejected.player}`);
  // Tres minutos a volantazos: casi siempre se apartan andando.
  assert.ok(people.ejected.player < 10, `${people.ejected.player} saltos`);
  assert.ok(close > 100, 'la prueba no ha pasado cerca de nadie');
});

test('se aparta de un coche que se le echa encima', () => {
  const people = createPedestrians(world, { spawn: false, random: seeded(6) });
  // Una calle peatonal ancha, recta y despejada.
  const edge = people.graph.edges.find((e) => e.road.k === 'pedestrian' && e.road.w >= 5 && e.len > 40
    && [-3, 0, 3].every((o) => [5, 15, 25, 35].every((s) => people.free(e.pts[0][0] + e.first[0] * s - e.first[1] * o, e.pts[0][1] + e.first[1] * s + e.first[0] * o))));
  assert.ok(edge);
  const w = people.place(edge, 1, 25);
  const [fx, fz] = edge.first;
  const car = createCar({ x: w.x - fx * 20, z: w.z - fz * 20, heading: Math.atan2(fx, fz) });
  car.level = w.y;
  let nearest = Infinity;
  for (let i = 0; i < 240; i++) {
    car.vx = fx * 10;
    car.vz = fz * 10;
    car.x += car.vx / 60;
    car.z += car.vz / 60;
    people.update(1 / 60, car);
    nearest = Math.min(nearest, Math.hypot(w.x - car.x, w.z - car.z));
    assert.ok(w.active && !insideCar(car, w));
  }
  assert.equal(people.ejected.player, 0, 'se ha apartado por sí mismo, sin el último recurso');
  assert.ok(nearest > 1.1, `a ${nearest} m`);
});

test('pocos triángulos, paso rápido y, con el tráfico, dentro del presupuesto', () => {
  const people = createPedestrians(world, { random: seeded(4) });
  const traffic = createTraffic(world, { random: seeded(4) });
  let triangles = 0;
  for (const group of [people.group, traffic.group]) {
    group.traverse((m) => { if (m.isInstancedMesh) triangles += (m.geometry.attributes.position.count / 3) * m.count; });
  }
  assert.ok(triangles < 40000, `${triangles} triángulos`);
  const car = createCar(data.start);
  resetCar(world, car);
  const step = () => {
    traffic.update(1 / 60, car, people.walkers);
    people.update(1 / 60, car, traffic.cars);
  };
  for (let i = 0; i < 600; i++) step();
  let each = 0;
  let worst = 0;
  for (let i = 0; i < 1200; i++) {
    const from = performance.now();
    step();
    const ms = performance.now() - from;
    each += ms / 1200;
    worst = Math.max(worst, ms);
  }
  const cars = traffic.cars.filter((c) => c.active).length;
  console.log(`tráfico y peatones: ${triangles} triángulos, ${each.toFixed(3)} ms por paso (peor ${worst.toFixed(1)}), ${cars} coches tras 30 s con el jugador parado`);
  assert.ok(each < 3, `${each} ms`);
});
