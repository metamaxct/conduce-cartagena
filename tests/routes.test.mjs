// Los dos recorridos largos: se busca el camino por la red de calles y se conduce de verdad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, resetCar, carBlocked, stepCar, applyHeights, isDrivable, tunnelFrame, tunnelFloor } from '../src/world.js';
import { solidLandmarks } from '../src/landmarks.js';
import { buildSeamarks } from '../src/seamarks.js';
import { buildTunnels } from '../src/tunnels.js';
import { solidSites } from '../src/sites.js';
import { wallPieces } from '../src/details.js';
import { createRoadNet, routeField, routeFrom, tourStops } from '../src/tours.js';
import { createNavGraph, findRoute } from '../src/navigation.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

function setup() {
  const map = read('data/cartagena.json');
  applyHeights(map.buildings, read('data/heights.json').heights);
  const world = createWorld({ ...map, extras: read('data/extras.json') });
  solidLandmarks(world);
  solidSites(world);
  buildSeamarks(world);
  buildTunnels(world);
  return world;
}

// Camino más corto entre dos puntos por las calles transitables y los túneles.
function route(world, from, to) {
  const nodes = new Map();
  const node = (p) => {
    const key = p.join();
    if (!nodes.has(key)) nodes.set(key, { p, next: [], cost: Infinity });
    return nodes.get(key);
  };
  for (const road of world.data.roads) {
    // Los accesos privados al Arsenal tienen verja: el recorrido va por vía pública.
    if (!(isDrivable(road) || road.y) || road.k === 'service') continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = node(road.p[i - 1]);
      const b = node(road.p[i]);
      const len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
      a.next.push([b, len]);
      b.next.push([a, len]);
    }
  }
  const closest = ([x, z]) => [...nodes.values()].reduce((best, n) => (Math.hypot(n.p[0] - x, n.p[1] - z) < Math.hypot(best.p[0] - x, best.p[1] - z) ? n : best));
  const start = closest(from);
  const goal = closest(to);
  start.cost = 0;
  const open = new Set([start]);
  while (open.size) {
    const current = [...open].reduce((best, n) => (n.cost < best.cost ? n : best));
    open.delete(current);
    if (current === goal) break;
    for (const [other, len] of current.next) {
      if (current.cost + len < other.cost) {
        Object.assign(other, { cost: current.cost + len, from: current });
        open.add(other);
      }
    }
  }
  assert.ok(goal.cost < Infinity, 'no hay camino por carretera');
  assert.ok(Math.hypot(goal.p[0] - to[0], goal.p[1] - to[1]) < 25, 'la calle no llega al destino');
  const path = [];
  for (let n = goal; n; n = n.from) path.unshift(n.p);
  // Un punto cada 3 m.
  return path.flatMap((p, i) => {
    if (!i) return [p];
    const q = path[i - 1];
    const parts = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3);
    return Array.from({ length: parts }, (_, k) => [q[0] + ((p[0] - q[0]) * (k + 1)) / parts, q[1] + ((p[1] - q[1]) * (k + 1)) / parts]);
  });
}

// Piloto automático: apunta unos metros por delante y frena en las curvas.
function drive(world, path) {
  const car = createCar({ x: path[0][0], z: path[0][1], heading: Math.atan2(path[3][0] - path[0][0], path[3][1] - path[0][1]) });
  // Mirando ya hacia el camino; solo se recoloca si ahí no cabe.
  if (carBlocked(world, car.x, car.z, car.heading)) resetCar(world, car);
  const log = { tunnels: new Map(), resets: 0, stuck: null, maxStep: 0 };
  let at = 0;
  let since = 0;
  let best = 0;
  for (let step = 0; step < 30 * 900; step++) {
    for (let i = at; i < Math.min(path.length, at + 12); i++) {
      if (Math.hypot(path[i][0] - car.x, path[i][1] - car.z) < Math.hypot(path[at][0] - car.x, path[at][1] - car.z)) at = i;
    }
    if (at >= path.length - 3) return log;
    const aim = path[Math.min(path.length - 1, at + 3)];
    const turn = Math.atan2(Math.sin(Math.atan2(aim[0] - car.x, aim[1] - car.z) - car.heading), Math.cos(Math.atan2(aim[0] - car.x, aim[1] - car.z) - car.heading));
    const wanted = Math.abs(turn) > 0.5 ? 4 : 9;
    const lastLevel = car.level;
    stepCar(world, car, { throttle: car.speed < wanted ? 0.7 : car.speed > wanted + 2 ? -0.5 : 0, steer: Math.max(-1, Math.min(1, turn * 2.5)) }, 1 / 30);
    if (Number.isFinite(lastLevel)) log.maxStep = Math.max(log.maxStep, Math.abs(car.level - lastLevel));
    if (car.tunnel) {
      const { s } = tunnelFrame(car.tunnel, car.x, car.z);
      const above = world.heightAt(car.x, car.z) - tunnelFloor(car.tunnel, s);
      const seen = log.tunnels.get(car.tunnel.n) ?? { cover: 0 };
      log.tunnels.set(car.tunnel.n, { cover: Math.max(seen.cover, above) });
    }
    if (at > best) [best, since] = [at, 0];
    else if (++since > 150) {
      // Atascado: marcha atrás recolocando. Más de unos pocos intentos es un camino cortado.
      if (++log.resets > 3) {
        log.stuck = [Math.round(car.x), Math.round(car.z), car.hit];
        return log;
      }
      resetCar(world, car);
      since = 0;
    }
  }
  log.stuck = ['sin tiempo', Math.round(car.x), Math.round(car.z)];
  return log;
}

test('se conduce desde la salida hasta el faro de Navidad por la carretera del monte', () => {
  const world = setup();
  const mark = world.data.landmarks.find((m) => m.n === 'Faro de Navidad');
  const path = route(world, [world.data.start.x, world.data.start.z], [mark.x, mark.z]);
  assert.ok(path.some(([x]) => x < -1100), 'no rodea por la Algameca');
  assert.equal(drive(world, path).stuck, null);
  assert.equal(drive(world, [...path].reverse()).stuck, null, 'a la vuelta');
});

test('se conduce hasta Cala Cortina pasando por dentro del túnel', () => {
  const world = setup();
  const path = route(world, [world.data.start.x, world.data.start.z], [930, 2090]);
  const log = drive(world, path);
  assert.equal(log.stuck, null);
  assert.ok(log.tunnels.get('Túnel de Cala Cortina')?.cover > 20, 'no ha pasado bajo el monte');
  assert.equal(drive(world, [...path].reverse()).stuck, null, 'a la vuelta');
});

test('desde el monte de encima no se cae dentro del túnel', () => {
  const world = setup();
  const tunnel = world.tunnels.find((t) => t.n === 'Túnel de Cala Cortina');
  const s = tunnel.length / 2;
  const [x, z] = [tunnel.a[0] + tunnel.u[0] * s, tunnel.a[1] + tunnel.u[1] * s];
  // Cruzando de lado por encima.
  assert.equal(world.tunnelAt(null, x - tunnel.u[1] * 8, z + tunnel.u[0] * 8, x, z), null);
  assert.ok(world.groundAt(x, z, null) > tunnelFloor(tunnel, s) + 20);
});

test('por la calle Gisbert se pasa en los dos sentidos bajo la Muralla del Mar', () => {
  const world = setup();
  const tunnel = world.tunnels.find((t) => t.deck);
  assert.equal(tunnel?.n, 'Calle Gisbert');
  const path = route(world, [384, -4], [467, 193]);
  for (const way of [path, [...path].reverse()]) {
    const log = drive(world, way);
    assert.equal(log.stuck, null);
    assert.ok(log.tunnels.get('Calle Gisbert')?.cover > 5.5, 'no ha pasado bajo la muralla');
  }
  // Ni al entrar ni al salir hay escalón: fuera de las bocas la calzada sigue a su altura.
  for (let s = -3; s <= 3; s += 0.5) {
    for (const [mouth, along] of [[0, -Math.abs(s)], [tunnel.length, tunnel.length + Math.abs(s)]]) {
      const [x, z] = [tunnel.a[0] + tunnel.u[0] * along, tunnel.a[1] + tunnel.u[1] * along];
      assert.ok(Math.abs(world.heightAt(x, z) - tunnelFloor(tunnel, mouth)) < 0.5, `escalón de ${(world.heightAt(x, z) - tunnelFloor(tunnel, mouth)).toFixed(1)} m a ${Math.abs(s)} m de la boca`);
    }
  }
});

test('la calle de arriba cruza sobre el túnel de Gisbert sin caerse ni tropezar', () => {
  const world = setup();
  const tunnel = world.tunnels.find((t) => t.deck);
  const path = route(world, [320, 140], [457, 90]);
  assert.ok(path.some(([x, z]) => Math.abs(tunnelFrame(tunnel, x, z).side) < 1.5 && tunnelFrame(tunnel, x, z).s > 0), 'el camino no pasa por encima');
  for (const way of [path, [...path].reverse()]) {
    const log = drive(world, way);
    assert.equal(log.stuck, null);
    assert.equal(log.resets, 0);
    assert.equal(log.tunnels.size, 0, 'se ha metido en el túnel');
  }
  // Y sin hundirse: sobre el hueco la calle queda por encima del techo.
  for (const [x, z] of path) {
    const { s, side } = tunnelFrame(tunnel, x, z);
    if (s > 0 && s < tunnel.length && Math.abs(side) < tunnel.half) assert.ok(world.heightAt(x, z) - tunnelFloor(tunnel, s) > 5.3, `se hunde en ${x.toFixed(0)},${z.toFixed(0)}`);
  }
});

test('la muralla no tapa las bocas de los túneles', () => {
  const world = setup();
  const pieces = wallPieces(world, read('data/detail.json'));
  for (const tunnel of world.tunnels) {
    for (const { mid } of pieces) {
      const { s, side } = tunnelFrame(tunnel, ...mid);
      assert.ok(!(s > -3 && s < tunnel.length + 3 && Math.abs(side) < tunnel.half), `muralla ante ${tunnel.n}`);
    }
  }
});

test('a la bajada de Gisbert no se entra saltándose los muros', () => {
  const world = setup();
  const tunnel = world.tunnels.find((t) => t.deck);
  const at = (s, side) => [tunnel.a[0] + tunnel.u[0] * s - tunnel.u[1] * side, tunnel.a[1] + tunnel.u[1] * s + tunnel.u[0] * side];
  for (let s = 4; s < tunnel.open; s += 3) {
    for (const sign of [-1, 1]) {
      const [x, z] = at(s, sign * 9);
      const [ax, az] = at(s, 0);
      const car = createCar({ x, z, heading: Math.atan2(ax - x, az - z) });
      for (let i = 0; i < 90; i++) {
        stepCar(world, car, { throttle: 0.7, steer: 0 }, 1 / 30);
        const here = tunnelFrame(tunnel, car.x, car.z);
        const inside = here.s > 0 && here.s < tunnel.length && Math.abs(here.side) < tunnel.half;
        assert.ok(!inside || car.tunnel, `se cuela por el lado ${sign > 0 ? 'oeste' : 'este'} a ${s} m`);
      }
    }
  }
});

// Un punto cada 3 m, como el resto de pruebas.
const dense = (points) => points.flatMap((p, k) => {
  if (!k) return [p];
  const q = points[k - 1];
  const parts = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3));
  return Array.from({ length: parts }, (_, j) => [q[0] + ((p[0] - q[0]) * (j + 1)) / parts, q[1] + ((p[1] - q[1]) * (j + 1)) / parts]);
});

test('se conduce hasta el Museo Naval y hasta el submarino Peral de la rotonda, en los dos sentidos', () => {
  const world = setup();
  const net = createRoadNet(world);
  const { sights } = tourStops(net, world);
  for (const id of ['museonaval', 'peral']) {
    const stop = sights.find((s) => s.id === id);
    const found = routeFrom(net, routeField(net, stop.x, stop.z), world.data.start.x, world.data.start.z);
    assert.ok(found, id);
    const path = dense(found.points);
    assert.equal(drive(world, path).stuck, null, id);
    // La vuelta tiene su propia ruta: los sentidos únicos no son los mismos.
    const home = routeFrom(net, routeField(net, world.data.start.x, world.data.start.z), stop.x, stop.z);
    assert.ok(home, id + ' a la vuelta');
    assert.equal(drive(world, dense(home.points)).stuck, null, id + ' a la vuelta');
  }
});

// ---------- el mapa ampliado: Parque Mediterráneo, Cabezo Beaza, la Ronda hasta el escudo, Tentegorra y los Canales ----------

// El vértice de calzada de coches más cercano a un sitio con nombre (los parques no tienen la calle en la puerta).
const roadPointNear = (world, [x, z]) => {
  let best = null;
  for (const road of world.data.roads) {
    // Solo calles de verdad: dentro de los parques hay viales sueltos que no llevan a ningún sitio.
    if (!/^(trunk|primary|secondary|tertiary|unclassified|residential)/.test(road.k) || !isDrivable(road)) continue;
    for (const q of road.p) if (!best || Math.hypot(q[0] - x, q[1] - z) < best.d) best = { p: q, d: Math.hypot(q[0] - x, q[1] - z) };
  }
  return best;
};
const markOf = (world, name) => {
  const m = world.data.landmarks.find((l) => l.n === name);
  assert.ok(m, `falta ${name}`);
  return [m.x, m.z];
};
const startOf = (world) => [world.data.start.x, world.data.start.z];

test('desde Alfonso XIII se llega a Cabezo Beaza por la A-30 y se vuelve por su incorporación', () => {
  const world = setup();
  const graph = createNavGraph(world);
  const entry = markOf(world, 'Acceso A-30 a Cabezo Beaza');
  for (const [from, to] of [[[880, -780], entry], [entry, [880, -792]]]) {
    const route = findRoute(graph, graph.nearest(...from), graph.nearest(...to));
    assert.ok(route);
    assert.ok(route.roads.some((road) => road.k === 'motorway' && road.p.some(([x, z]) => x > 1800 && z > -1750)));
    assert.ok(route.roads.some((road) => road.k === 'motorway_link'));
    assert.ok(route.roads.some((road) => road.n === 'Avenida de Luxemburgo'));
    const log = drive(world, dense(route.points));
    assert.equal(log.stuck, null, JSON.stringify(log.stuck));
    assert.equal(log.resets, 0);
    assert.ok(log.maxStep < 0.7, `salto de ${log.maxStep.toFixed(2)} m`);
  }
});

for (const [name, maxGap] of [['Polígono Cabezo Beaza', 120], ['Parque Mediterráneo', 160], ['Polideportivo de Tentegorra', 120], ['Parque de los Canales', 200]]) {
  test(`se conduce del centro a ${name} y se vuelve`, () => {
    const world = setup();
    const near = roadPointNear(world, markOf(world, name));
    assert.ok(near.d < maxGap, `la calle más cercana a ${name} queda a ${near.d.toFixed(0)} m`);
    const path = route(world, startOf(world), near.p);
    for (const way of [path, [...path].reverse()]) {
      const log = drive(world, way);
      assert.equal(log.stuck, null, name);
    }
  });
}

test('la Ronda de La Unión (Jorge Juan) rodea Cartagena desde el escudo y se vuelve al centro', () => {
  const world = setup();
  const pieces = world.data.roads.filter((r) => ['Calle Jorge Juan', 'Ronda Ciudad de La Unión', 'Ronda del Ferrol'].includes(r.n) && /^(primary|tertiary)$/.test(r.k));
  assert.ok(pieces.length >= 20, 'faltan las calles de la Ronda');
  const escudo = roadPointNear(world, markOf(world, 'Escudo de Cartagena')).p;
  const onRonda = ([x, z]) => pieces.some((r) => r.p.some((q, j) => j && Math.hypot((q[0] + r.p[j - 1][0]) / 2 - x, (q[1] + r.p[j - 1][1]) / 2 - z) < 25));
  // Jorge Juan, la glorieta de Severo Ochoa, la Ronda hacia el sureste y su extremo este.
  const stops = [escudo, [29.9, -1769.2], [255.4, -1682.5], [418.1, -1474.3], [617.5, -1007.5]];
  let ronda = 0;
  let total = 0;
  for (let i = 1; i < stops.length; i++) {
    const path = route(world, stops[i - 1], stops[i]);
    assert.equal(drive(world, path).stuck, null, `tramo ${i}`);
    ronda += path.filter(onRonda).length;
    total += path.length;
  }
  assert.ok(ronda / total > 0.8, `solo el ${((ronda / total) * 100).toFixed(0)} % va por la Ronda`);
  // Y de vuelta al centro.
  assert.equal(drive(world, route(world, stops.at(-1), startOf(world))).stuck, null, 'de vuelta al centro');
});
