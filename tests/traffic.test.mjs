import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, stepCar, SEA_LIMIT } from '../src/world.js';
import { createTraffic, lanePoint, overlap, AI_HALF } from '../src/traffic.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
applyHeights(data.buildings);
const world = createWorld(data);
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const parked = (x, z, heading = 0, level) => ({ ...createCar({ x, z, heading }), level: level ?? world.heightAt(x, z) });

function toPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const dx = pts[i][0] - ax;
    const dz = pts[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

// Un tramo largo, recto, llano y de doble sentido donde probar a mano.
function straight(traffic, minimum = 90) {
  return traffic.graph.edges.find((e) => !e.oneway && !e.road.b && e.len > minimum && e.road.k === 'residential'
    && Math.hypot(e.pts.at(-1)[0] - e.pts[0][0], e.pts.at(-1)[1] - e.pts[0][1]) > e.len * 0.999 && traffic.usable(e));
}

test('el grafo une las calles en los cruces y deja fuera túneles y sendas', () => {
  const { graph } = createTraffic(world, { spawn: false });
  assert.ok(graph.edges.length > 1000);
  assert.ok(graph.edges.every((e) => !e.road.t && !['footway', 'steps', 'pedestrian', 'cycleway', 'path'].includes(e.road.k)));
  assert.ok(graph.exits.filter((x) => x.length > 2).length > 300, 'pocos cruces');
});

for (const [name, seed, centre] of [['el puerto', 3, data.start], ['el ensanche', 11, { x: -200, z: -700 }], ['el norte', 29, { x: -500, z: -1100 }]]) {
  test(`un minuto de tráfico en ${name}: por su calle, a su altura y sin pisarse`, () => {
    const traffic = createTraffic(world, { random: seeded(seed) });
    const player = parked(centre.x, centre.z);
    // El jugador de la prueba está en las nubes: no estorba y todo el tráfico se mueve a su aire.
    player.level = 1000;
    let travelled = 0;
    let offProfile = 0;
    let samples = 0;
    let worst = 0;
    let removed = 0;
    const before = traffic.cars.map(() => null);
    for (let frame = 0; frame < 60 * 60; frame++) {
      traffic.update(1 / 60, player);
      const live = traffic.cars.filter((c) => c.active);
      for (const car of traffic.cars) {
        const was = before[car.id];
        if (was && car.active) travelled += Math.min(1, Math.hypot(car.x - was.x, car.z - was.z));
        if (was && !car.active) removed++;
        before[car.id] = car.active ? { x: car.x, z: car.z } : null;
      }
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i];
          const b = live[j];
          if (Math.abs(a.y - b.y) < 2.5 && Math.hypot(a.x - b.x, a.z - b.z) < 6) assert.equal(overlap(a, b), 0, `coches ${a.id} y ${b.id} solapados en el paso ${frame}`);
        }
      }
      if (frame % 10) continue;
      for (const car of live) {
        assert.ok(Number.isFinite(car.x + car.y + car.z + car.heading));
        const edges = [car.edge, car.prevEdge, car.next.edge].filter(Boolean);
        const off = Math.min(...edges.map((e) => toPolyline(car.x, car.z, e.pts) - e.road.w / 2));
        worst = Math.max(worst, off);
        assert.equal(car.y, world.groundAt(car.x, car.z, null, car.level));
        const profile = edges.map((e) => [toPolyline(car.x, car.z, e.pts), world.decks.own(e.road, car.x, car.z)]).sort((a, b) => a[0] - b[0])[0][1];
        samples++;
        if (profile !== undefined && Math.abs(car.y - profile) > 1) offProfile++;
      }
    }
    const live = traffic.cars.filter((c) => c.active).length;
    console.log(`${name}: ${live} coches, ${Math.round(travelled / 36)} m cada uno, ${removed} reciclados, salida máxima ${worst.toFixed(2)} m, fuera de perfil ${offProfile}/${samples}`);
    assert.ok(live >= 20, `solo ${live} coches`);
    assert.ok(travelled / 36 > 120, 'el tráfico se atasca');
    assert.ok(worst < 0.3, `un coche se sale ${worst} m de la calzada`);
    assert.ok(offProfile / samples < 0.005);
  });
}

test('aparecen lejos y se reciclan al quedar atrás', () => {
  const traffic = createTraffic(world, { random: seeded(5) });
  const player = parked(data.start.x, data.start.z);
  for (let i = 0; i < 200; i++) traffic.update(1 / 60, player);
  for (const car of traffic.cars) if (car.active) traffic.remove(car);
  for (let i = 0; i < 300; i++) {
    const was = traffic.cars.map((c) => c.active);
    traffic.update(1 / 60, player);
    for (const car of traffic.cars) if (car.active && !was[car.id]) assert.ok(Math.hypot(car.x - player.x, car.z - player.z) > 55);
  }
  const far = parked(player.x + 900, player.z - 600);
  traffic.update(1 / 60, far);
  assert.ok(traffic.cars.every((c) => !c.active || Math.hypot(c.x - far.x, c.z - far.z) <= 351));
});

test('se para detrás del jugador detenido, y el que viene detrás, también', () => {
  const traffic = createTraffic(world, { spawn: false, random: seeded(9) });
  const edge = straight(traffic);
  assert.ok(edge);
  const at = lanePoint(edge, 1, 70, edge.road.w / 4, {});
  const ahead = lanePoint(edge, 1, 71, edge.road.w / 4, {});
  const player = parked(at.x, at.z, Math.atan2(ahead.x - at.x, ahead.z - at.z), world.groundAt(at.x, at.z, null, world.decks.own(edge.road, at.x, at.z)));
  const first = traffic.place(edge, 1, 40);
  const second = traffic.place(edge, 1, 20);
  for (let i = 0; i < 60 * 40; i++) traffic.update(1 / 60, player);
  assert.ok(first.active && second.active, 'la cola del jugador no se recicla');
  assert.ok(first.v < 0.05 && second.v < 0.05, `siguen a ${first.v} y ${second.v}`);
  const gap = Math.hypot(first.x - player.x, first.z - player.z) - 2.1 - AI_HALF[1];
  assert.ok(gap > 0.3 && gap < 5, `hueco ${gap}`);
  assert.equal(overlap(first, second), 0);
  assert.equal(player.x, at.x);
});

test('la IA se detiene antes del paso con el semáforo en rojo y arranca en verde', () => {
  const marks = JSON.parse(readFileSync(new URL('../data/marks.json', import.meta.url), 'utf8'));
  const traffic = createTraffic(world, { spawn: false, marks, random: seeded(9) });
  const player = parked(data.start.x, data.start.z, 0, 1000);
  traffic.update(1 / 60, player);
  const signal = traffic.signals.find((s) => s.state === 0 && s.stopAt > 17 && traffic.usable(s.edge));
  assert.ok(signal);
  Object.assign(player, { x: signal.x, z: signal.z });
  const car = traffic.place(signal.edge, signal.dir, signal.stopAt - 15);
  for (let i = 0; i < 240; i++) traffic.update(1 / 60, player);
  assert.equal(signal.state, 0);
  assert.ok(car.redWait && car.v < 0.1);
  assert.ok(Math.abs(car.s + AI_HALF[1] - signal.stopAt) < 0.3);
  for (let i = 0; i < 1800 && signal.state !== 2; i++) traffic.update(1 / 60, player);
  assert.equal(signal.state, 2);
  for (let i = 0; i < 40; i++) traffic.update(1 / 60, player);
  assert.ok(car.v > 0.5);
});

test('con el jugador aparcado en la salida, el tráfico no acaba todo atascado', () => {
  for (const seed of [99, 5]) {
    const traffic = createTraffic(world, { random: seeded(seed) });
    const player = createCar(data.start);
    player.level = world.groundAt(player.x, player.z);
    for (let i = 0; i < 60 * 300; i++) traffic.update(1 / 60, player);
    const live = traffic.cars.filter((c) => c.active);
    const jammed = live.filter((c) => c.stuck > 20).length;
    console.log(`tras 5 min aparcado: ${live.length} coches, ${jammed} parados más de 20 s`);
    assert.ok(live.length >= 25);
    // Quedan las colas que el coche aparcado en medio de la calle forma en los dos sentidos.
    assert.ok(jammed <= 22, `${jammed} atascados`);
  }
});

test('el jugador no atraviesa un coche', () => {
  for (const speed of [8, 33, 50]) {
    const traffic = createTraffic(world, { spawn: false, random: seeded(9) });
    const edge = straight(traffic);
    const car = traffic.place(edge, 1, 60);
    car.cruise = 0;
    car.v = 0;
    const fx = car.fx;
    const fz = car.fz;
    const player = parked(car.x - fx * 15, car.z - fz * 15, car.heading, car.y);
    traffic.update(1 / 60, player);
    let touched = false;
    for (let i = 0; i < 180; i++) {
      // Empujando siempre hacia delante, también con el paso de tiempo más largo que admite el juego.
      player.vx = fx * speed;
      player.vz = fz * speed;
      stepCar(world, player, { throttle: 1, steer: 0, handbrake: false }, 0.05);
      touched = traffic.collide(player) || touched;
      const along = (player.x - car.x) * fx + (player.z - car.z) * fz;
      if (Math.abs((player.x - car.x) * fz - (player.z - car.z) * fx) < 1.5) assert.ok(along < -3.9, `lo atraviesa a ${speed} m/s: ${along}`);
    }
    assert.ok(touched);
  }
});

test('frena ante un peatón que está en su carril', () => {
  const traffic = createTraffic(world, { spawn: false, random: seeded(2) });
  const edge = straight(traffic);
  const car = traffic.place(edge, 1, 20);
  const at = lanePoint(edge, 1, 45, edge.road.w / 4, {});
  const walker = { active: true, x: at.x, z: at.z, y: world.groundAt(at.x, at.z, null, car.y) };
  const player = parked(car.x, car.z, 0, 1000);
  for (let i = 0; i < 480; i++) traffic.update(1 / 60, player, [walker]);
  assert.ok(car.v < 0.05);
  assert.ok(Math.hypot(car.x - walker.x, car.z - walker.z) > AI_HALF[1] + 0.3);
});

test('las mallas son pocas y el paso es rápido', () => {
  const traffic = createTraffic(world, { random: seeded(4) });
  let triangles = 0;
  traffic.group.traverse((m) => { if (m.isInstancedMesh) triangles += (m.geometry.attributes.position.count / 3) * m.count; });
  assert.ok(triangles < 10000, `${triangles} triángulos`);
  const player = parked(data.start.x, data.start.z, data.start.heading);
  const start = performance.now();
  traffic.update(1 / 60, player);
  const fill = performance.now() - start;
  for (let i = 0; i < 600; i++) traffic.update(1 / 60, player);
  const from = performance.now();
  for (let i = 0; i < 1200; i++) traffic.update(1 / 60, player);
  const each = (performance.now() - from) / 1200;
  console.log(`tráfico: ${triangles} triángulos, ${each.toFixed(3)} ms por paso, llenado inicial ${fill.toFixed(0)} ms`);
  assert.ok(each < 2, `${each} ms`);
  assert.ok(world.heightAt(player.x, player.z) >= SEA_LIMIT);
});
