// Navegación: red de calzadas, A*, destinos, controlador, cinta de chevrones y cuentas del mapa, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, stepCar, resetCar, carBlocked, tunnelFrame, tunnelFloor } from '../src/world.js';
import { solidLandmarks } from '../src/landmarks.js';
import { solidSites } from '../src/sites.js';
import { solidPlaces } from '../src/places.js';
import { solidForts } from '../src/forts.js';
import { solidCivic } from '../src/civic.js';
import { buildMonuments } from '../src/monuments.js';
import { buildSeamarks } from '../src/seamarks.js';
import { buildTunnels } from '../src/tunnels.js';
import { buildDetails } from '../src/details.js';
import { buildStatues } from '../src/statues.js';
import { buildProps } from '../src/props.js';
import { createNavigation, createNavGraph, findRoute, locate, pointAt, timeLeft, buildChevrons, chevronRange, surfaceY, buildPois, buildStreets, fmtDistance, fmtTime, normalize, CATS, MIN_WEIGHT } from '../src/navigation.js';
import { createNavMap, toScreen, toWorld, zoomAt, fitView, filterPois, pickPoi, visibleAt } from '../src/navmap.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

// El mundo con los mismos obstáculos que en el juego.
const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
for (const solid of [solidLandmarks, solidSites, solidPlaces, solidForts, solidCivic]) solid(world);
if (existsSync(new URL('../src/ancient.js', import.meta.url))) (await import('../src/ancient.js')).solidAncient(world);
const detail = read('data/detail.json');
for (const build of [buildMonuments, buildSeamarks, buildTunnels, buildProps]) build(world);
buildDetails(world, detail);
buildStatues(world, detail);

const graph = createNavGraph(world);
const nav = createNavigation(world, { detail, doc: null });
const mark = (name) => world.data.landmarks.find((m) => m.n === name);
const poi = (text) => nav.pois.find((p) => normalize(p.name).includes(normalize(text)));

// Los seis sitios de siempre: el centro, el estadio, el faro de Navidad, Cala Cortina, el escudo y el Museo Naval.
const PLACES = {
  centro: [world.data.start.x, world.data.start.z],
  cartagonova: [mark('Estadio Cartagonova').x, mark('Estadio Cartagonova').z],
  navidad: [mark('Faro de Navidad').x, mark('Faro de Navidad').z],
  cortina: [mark('Cala Cortina').x, mark('Cala Cortina').z],
  escudo: [mark('Escudo de Cartagena').x, mark('Escudo de Cartagena').z],
  museo: [poi('Museo Naval').x, poi('Museo Naval').z],
};
const at = ([x, z], options) => graph.nearest(x, z, options);
const routeBetween = (a, b, options) => findRoute(graph, at(PLACES[a]), at(PLACES[b]), options);
const length = (points) => points.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);

test('la red conserva la parte desde la que se llega a todas partes y se vuelve, y lleva los extremos sueltos', () => {
  assert.ok(graph.edges.length > 5000, `${graph.edges.length} tramos`);
  const seed = graph.nearest(world.data.start.x, world.data.start.z);
  assert.ok(seed.d < 30);
  assert.ok(graph.all.length > graph.edges.length, 'hay tramos fuera de la red principal');
  assert.ok(graph.all.some((e) => e.link), 'ningún extremo suelto unido');
  assert.ok(MIN_WEIGHT < 1);
});

test('los túneles, puentes y calles de encima no se unen con lo que cruzan', () => {
  const nodesOf = (road) => new Set(graph.all.filter((e) => e.road === road).flatMap((e) => [e.a, e.b]));
  const gisbert = world.data.roads.find((r) => r.y && r.n === 'Calle Gisbert');
  const fleming = world.data.roads.filter((r) => r.n === 'Calle Doctor Fleming');
  const inner = graph.nearest(...gisbert.p[1], { tunnel: true });
  // El vértice del medio del túnel no pertenece a ninguna otra calle.
  for (const road of fleming) assert.ok(![...nodesOf(road)].some((n) => Math.hypot(graph.X[n] - inner.x, graph.Z[n] - inner.z) < 3), 'Gisbert unido con Fleming');
  const viaduct = world.data.roads.filter((r) => r.n === 'Autovía de Murcia' && r.span);
  const below = world.data.roads.filter((r) => r.n === 'Calle Juan Muñoz Delgado');
  assert.ok(viaduct.length && below.length);
  // Solo se tocan donde la rampa nace de la calle (el extremo del viaducto, a la misma altura).
  for (const ramp of viaduct) {
    const ends = [ramp.p[0], ramp.p.at(-1)];
    const shared = [...nodesOf(ramp)].filter((n) => below.some((r) => nodesOf(r).has(n)) && !ends.some(([x, z]) => Math.hypot(graph.X[n] - x, graph.Z[n] - z) < 3));
    assert.equal(shared.length, 0, 'el viaducto se une con la calle de abajo');
  }
});

test('los destinos: monumentos, museos, iglesias, castillos, faros, estatuas, plazas y el estadio, con nombre y sitio', () => {
  const names = new Set();
  for (const p of nav.pois) {
    assert.ok(CATS[p.cat], p.name);
    assert.ok(p.name && Number.isFinite(p.x) && Number.isFinite(p.z), p.name);
    assert.ok(world.data.limits.some(([a, b, c, d]) => p.x > a - 50 && p.x < b + 50 && p.z > c - 50 && p.z < d + 50), `${p.name} fuera del mapa`);
    names.add(p.cat);
  }
  for (const cat of ['museo', 'iglesia', 'castillo', 'faro', 'estatua', 'plaza', 'deporte', 'ruinas', 'edificio']) assert.ok(names.has(cat), `sin destinos de ${cat}`);
  assert.ok(nav.pois.length > 120, `${nav.pois.length} destinos`);
  for (const name of ['Teatro Romano', 'Estadio Cartagonova', 'Faro de Navidad', 'Faro de la Curra', 'Escudo de Cartagena', 'Castillo de la Concepción', 'Museo Naval', 'monumento de la rotonda', 'Plaza del Rey', 'Catedral', 'Castillo de los Moros', 'Fortaleza de San José', 'Cristóbal Colón']) assert.ok(poi(name), `falta ${name}`);
  // Sin repetidos exactos cerca.
  const seen = new Map();
  for (const p of nav.pois) {
    const near = seen.get(normalize(p.name)) ?? [];
    assert.ok(near.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 250), `${p.name} repetido`);
    seen.set(normalize(p.name), [...near, p]);
  }
  assert.ok(nav.streets.length > 200 && nav.streets.every((s) => s.cat === 'calle'));
  // El museo y el submarino de la rotonda son dos destinos.
  const [museum, replica] = ['sight:museonaval', 'sight:peral'].map((id) => nav.pois.find((p) => p.id === id));
  assert.ok(Math.hypot(museum.x - replica.x, museum.z - replica.z) > 500);
});

test('el modo a pie usa calles peatonales que el GPS de coche excluye', () => {
  const destination = nav.pois.find((p) => p.name === 'Palacio Consistorial');
  const driver = { ...world.data.start, spec: {} };
  const carRoute = nav.preview(destination, driver);
  const footRoute = nav.preview(destination, { ...driver, spec: { walking: true } });
  assert.ok(carRoute && carRoute.roads.every((road) => road.k !== 'pedestrian'));
  assert.ok(footRoute && footRoute.roads.some((road) => road.k === 'pedestrian'));
  assert.ok(footRoute.speeds.every((speed) => speed <= 1.4));
});

test('hay ruta en coche entre los seis sitios, en los 30 sentidos, y no es más corta que la línea recta', () => {
  const ids = Object.keys(PLACES);
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      const route = routeBetween(a, b);
      assert.ok(route && Number.isFinite(route.distance), `${a} → ${b}`);
      assert.ok(route.distance >= Math.hypot(PLACES[a][0] - PLACES[b][0], PLACES[a][1] - PLACES[b][1]) - 100, `${a} → ${b} más corta que la recta`);
      assert.ok(Math.abs(length(route.points) - route.distance) < 0.5, 'largo de la ruta');
      const goal = at(PLACES[b]);
      assert.ok(Math.hypot(route.points.at(-1)[0] - goal.x, route.points.at(-1)[1] - goal.z) < 0.1, `${a} → ${b} no acaba en el destino`);
      assert.ok(route.seconds > route.distance / 30, 'tiempo');
    }
  }
});

test('con muchos pares al azar también hay ruta', () => {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const list = nav.pois;
  for (let i = 0; i < 80; i++) {
    const a = list[Math.floor(next() * list.length)];
    const b = list[Math.floor(next() * list.length)];
    if (a === b) continue;
    const route = findRoute(graph, at([a.x, a.z]), at([b.x, b.z]));
    assert.ok(route, `${a.name} → ${b.name}`);
  }
});

// Mira a qué tramo de la calle pertenece cada tramo de la ruta y que lo recorre en el sentido permitido.
function wrongWay(route) {
  const bad = [];
  route.points.slice(1).forEach(([x, z], i) => {
    const road = route.roads[i];
    if (!road?.o) return;
    const [ax, az] = route.points[i];
    const [mx, mz] = [(ax + x) / 2, (az + z) / 2];
    let best = null;
    for (let j = 1; j < road.p.length; j++) {
      const [p, q] = [road.p[j - 1], road.p[j]];
      const len2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((mx - p[0]) * (q[0] - p[0]) + (mz - p[1]) * (q[1] - p[1])) / len2));
      const d = Math.hypot(mx - p[0] - (q[0] - p[0]) * t, mz - p[1] - (q[1] - p[1]) * t);
      if (!best || d < best.d) best = { d, dx: q[0] - p[0], dz: q[1] - p[1] };
    }
    // Los conectores entre calles sueltas no van sobre la calle: solo cuentan los tramos que la siguen.
    if (best.d < 1.5 && (x - ax) * best.dx + (z - az) * best.dz < 0) bad.push([Math.round(mx), Math.round(mz), road.n]);
  });
  return bad;
}

test('las rutas respetan los sentidos únicos, en el orden de los puntos de cada calle', () => {
  const ids = Object.keys(PLACES);
  let oneways = 0;
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      const route = routeBetween(a, b);
      oneways += route.roads.filter((r) => r?.o).length;
      assert.deepEqual(wrongWay(route), [], `${a} → ${b}`);
    }
  }
  assert.ok(oneways > 50, `solo ${oneways} tramos de sentido único recorridos`);
  // Y de arista en arista: cada arista de sentido único se toma de a hacia b.
  for (const edge of graph.edges) if (edge.oneway) assert.ok(graph.out[edge.a].some((l) => l.id === edge.id) && !graph.out[edge.b].some((l) => l.id === edge.id), 'sentido único mal armado');
});

test('la ruta no cruza edificios ni el mar y los túneles se usan', () => {
  let tunnel = 0;
  for (const [a, b] of [['centro', 'cortina'], ['cartagonova', 'museo'], ['escudo', 'navidad'], ['navidad', 'centro']]) {
    const route = routeBetween(a, b);
    route.points.slice(1).forEach((p, i) => {
      const q = route.points[i];
      const road = route.roads[i];
      if (!road) return;
      if (road.y) { tunnel++; return; }
      const parts = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2);
      for (let k = 0; k <= parts; k++) {
        const x = q[0] + ((p[0] - q[0]) * k) / parts;
        const z = q[1] + ((p[1] - q[1]) * k) / parts;
        const blocked = world.blockedAt(x, z);
        assert.ok(blocked !== 'edificio' && blocked !== 'mar', `${a} → ${b}: ${blocked} en ${x.toFixed(0)},${z.toFixed(0)} (${road.n})`);
      }
    });
  }
  assert.ok(tunnel > 0, 'ninguna ruta pasa por un túnel');
  const cortina = routeBetween('centro', 'cortina');
  assert.ok(cortina.roads.some((r) => r?.n === 'Túnel de Cala Cortina'));
});

test('A* encuentra el camino más barato: no hay otro mejor con un Dijkstra sin heurística', () => {
  const dijkstra = (from, to) => {
    const dist = new Map([[from, 0]]);
    const open = new Set([from]);
    while (open.size) {
      let current;
      for (const n of open) if (!current || dist.get(n) < dist.get(current)) current = n;
      open.delete(current);
      for (const link of graph.out[current]) {
        const edge = graph.all[link.id];
        if (!graph.alive[edge.a] || !graph.alive[edge.b]) continue;
        const c = dist.get(current) + edge.cost;
        if (c < (dist.get(link.to) ?? Infinity)) { dist.set(link.to, c); open.add(link.to); }
      }
    }
    return dist;
  };
  // Entre nudos: se usa el nudo más cercano a cada punto con un tramo que parte de él.
  for (const [a, b] of [['centro', 'escudo'], ['museo', 'cartagonova']]) {
    const A = at(PLACES[a]);
    const B = at(PLACES[b]);
    const route = findRoute(graph, A, B);
    const dist = dijkstra(A.edge.b);
    const viaEnd = (1 - A.t) * A.edge.cost + (dist.get(B.edge.a) ?? Infinity) + B.t * B.edge.cost;
    assert.ok(route.cost <= viaEnd + 1e-6, `${a} → ${b}: ${route.cost} frente a ${viaEnd}`);
  }
});

test('prefiere las vías grandes: una ruta larga va sobre todo por primarias y secundarias', () => {
  const route = routeBetween('escudo', 'museo');
  let big = 0;
  let total = 0;
  route.roads.forEach((r, i) => {
    const len = route.cum[i + 1] - route.cum[i];
    total += len;
    if (['primary', 'secondary', 'trunk', 'motorway', 'primary_link', 'secondary_link'].includes(r?.k)) big += len;
  });
  assert.ok(big / total > 0.4, `${Math.round((100 * big) / total)} % por vías grandes`);
});

test('el rumbo del coche decide hacia dónde se sale: dar la vuelta cuesta', () => {
  const car = at(PLACES.centro);
  const goal = at(PLACES.cartagonova);
  const free = findRoute(graph, car, goal);
  const [ax, az, bx, bz] = [graph.X[car.edge.a], graph.Z[car.edge.a], graph.X[car.edge.b], graph.Z[car.edge.b]];
  const towardB = Math.atan2(bx - ax, bz - az);
  const withHeading = (h) => findRoute(graph, car, goal, { heading: h });
  const a = withHeading(towardB);
  const b = withHeading(towardB + Math.PI);
  assert.ok(a.cost <= free.cost + 26 && b.cost <= free.cost + 26);
  assert.ok(Math.min(a.cost, b.cost) <= free.cost + 1e-6);
});

test('en una calle de sentido único no se puede volver atrás: hay que dar la vuelta a la manzana', () => {
  const edge = graph.edges.find((e) => e.oneway && e.len > 20 && !e.road.y);
  const spot = (t) => ({ edge, t, x: graph.X[edge.a] + (graph.X[edge.b] - graph.X[edge.a]) * t, z: graph.Z[edge.a] + (graph.Z[edge.b] - graph.Z[edge.a]) * t, d: 0 });
  const ahead = findRoute(graph, spot(0.2), spot(0.8));
  assert.ok(Math.abs(ahead.distance - edge.len * 0.6) < 0.5, 'hacia delante va recto');
  const back = findRoute(graph, spot(0.8), spot(0.2));
  assert.ok(!back || back.distance > edge.len * 0.6 + 20, `atrás por una calle de sentido único (${back?.distance} m)`);
});

// ---------- se conduce de verdad ----------

function drive(path, limit = 30 * 1200) {
  const dense = path.flatMap((p, i) => {
    if (!i) return [p];
    const q = path[i - 1];
    const parts = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3));
    return Array.from({ length: parts }, (_, k) => [q[0] + ((p[0] - q[0]) * (k + 1)) / parts, q[1] + ((p[1] - q[1]) * (k + 1)) / parts]);
  });
  const car = createCar({ x: dense[0][0], z: dense[0][1], heading: Math.atan2(dense[3][0] - dense[0][0], dense[3][1] - dense[0][1]) });
  if (carBlocked(world, car.x, car.z, car.heading)) resetCar(world, car);
  const log = { tunnels: new Set(), resets: 0, stuck: null };
  let index = 0;
  let since = 0;
  let best = 0;
  for (let step = 0; step < limit; step++) {
    for (let i = index; i < Math.min(dense.length, index + 12); i++) {
      if (Math.hypot(dense[i][0] - car.x, dense[i][1] - car.z) < Math.hypot(dense[index][0] - car.x, dense[index][1] - car.z)) index = i;
    }
    if (index >= dense.length - 3) return log;
    const aim = dense[Math.min(dense.length - 1, index + 3)];
    const want = Math.atan2(aim[0] - car.x, aim[1] - car.z);
    const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const speed = Math.abs(turn) > 0.5 ? 4 : 9;
    stepCar(world, car, { throttle: car.speed < speed ? 0.7 : car.speed > speed + 2 ? -0.5 : 0, steer: Math.max(-1, Math.min(1, turn * 2.5)) }, 1 / 30);
    if (car.tunnel) log.tunnels.add(car.tunnel.n);
    if (index > best) [best, since] = [index, 0];
    else if (++since > 150) {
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

test('un piloto automático que sigue la ruta llega de Cartagonova a Cala Cortina por el túnel y al Museo Naval', () => {
  const cortina = routeBetween('cartagonova', 'cortina');
  const log = drive(cortina.points);
  assert.equal(log.stuck, null);
  assert.ok(log.tunnels.has('Túnel de Cala Cortina'));
  assert.equal(drive(routeBetween('cortina', 'museo').points).stuck, null);
});

// ---------- controlador ----------

const spec = { half: [0.9, 2.1], top: 33 };
const carAt = (x, z, heading = 0) => ({ ...createCar({ x, z, heading }, spec), speed: 8 });
const alongRoute = (route, s) => {
  const p = pointAt(route, s);
  return carAt(p.x, p.z, Math.atan2(p.tx, p.tz));
};

test('elegir destino traza la ruta, cuenta la distancia y el tiempo y avanza al conducir', () => {
  const n = createNavigation(world, { detail, doc: null });
  const car = carAt(...PLACES.centro);
  n.update(0.1, car, 33);
  assert.equal(n.active, false);
  assert.equal(n.go(poi('Cala Cortina') ?? { name: 'Cala Cortina', x: PLACES.cortina[0], z: PLACES.cortina[1] }, car), true);
  assert.equal(n.active, true);
  const route = n.route;
  assert.ok(n.ribbon.visible && n.beacon.visible);
  assert.ok(n.chevrons.marks.length > route.distance / 10);
  n.update(0.1, car, 33);
  const first = n.remaining;
  assert.ok(first > 2000 && first <= route.distance + 1);
  assert.match(n.message.info, /km · \d+ min|km · \d+ h/);
  // Se avanza 800 m por la ruta.
  const moved = alongRoute(route, 800);
  n.update(0.1, moved, 33);
  assert.ok(Math.abs(n.remaining - (route.distance - 800)) < 5, `${n.remaining}`);
  assert.equal(n.route, route, 'no se recalcula yendo por la ruta');
  assert.ok(n.message.info.startsWith(fmtDistance(n.remaining).slice(0, 2)));
  // El minimapa pinta la ruta y deja el punto dentro del círculo.
  const arcs = [];
  let lines = 0;
  const g = new Proxy({ canvas: { width: 200, height: 200 } }, { get: (o, k) => o[k] ?? (k === 'arc' ? (...a) => arcs.push(a) : k === 'lineTo' ? () => lines++ : () => {}), set: () => true });
  n.drawMinimap(g, moved, 0.9);
  assert.equal(arcs.length, 1);
  assert.ok(Math.hypot(arcs[0][0] - 100, arcs[0][1] - 100) <= 90);
  assert.ok(lines > 10);
});

test('si el coche se sale de la ruta más de 25 m se recalcula, como mucho una vez por segundo', () => {
  const n = createNavigation(world, { detail, doc: null });
  const car = carAt(...PLACES.centro);
  n.go({ name: 'Museo Naval', x: PLACES.museo[0], z: PLACES.museo[1] }, car);
  const before = n.route;
  // A 60 m de la ruta, en otra calle.
  const p = pointAt(before, 300);
  const off = carAt(p.x - p.tz * 70, p.z + p.tx * 70, 0);
  assert.ok(locate(before, off.x, off.z).d > 25, 'el punto no está lejos de la ruta');
  n.update(0.1, off, 33);
  assert.equal(n.route, before, 'recalcula sin esperar');
  n.update(1.2, off, 33);
  assert.notEqual(n.route, before);
  assert.equal(n.active, true);
  n.update(0.1, off, 33);
  assert.ok(locate(n.route, off.x, off.z).d < 25);
});

test('al llegar se limpia la ruta con un aviso, y se puede cancelar antes', () => {
  const n = createNavigation(world, { detail, doc: null });
  const car = carAt(...PLACES.centro);
  n.go({ name: 'Estadio Cartagonova', x: PLACES.cartagonova[0], z: PLACES.cartagonova[1] }, car);
  const route = n.route;
  n.update(0.1, alongRoute(route, route.distance - 150), 33);
  assert.equal(n.active, true);
  n.update(0.1, alongRoute(route, route.distance - 5), 33);
  assert.equal(n.active, false);
  assert.equal(n.route, null);
  assert.ok(!n.ribbon.visible && !n.beacon.visible);
  assert.match(n.message.title, /Has llegado/);
  for (let i = 0; i < 80; i++) n.update(0.1, car, 33);
  assert.equal(n.message, null);

  n.go({ name: 'Museo Naval', x: PLACES.museo[0], z: PLACES.museo[1] }, car);
  assert.equal(n.active, true);
  n.cancel();
  assert.equal(n.active, false);
  assert.ok(!n.ribbon.visible && !n.beacon.visible);
  assert.equal(n.message, null);
});

test('un destino lejos de toda calzada se ajusta a la más cercana', () => {
  const route = findRoute(graph, at(PLACES.centro), at([-1100, 1900]));
  assert.ok(route && route.goal.d >= 0);
});

// ---------- cinta de chevrones ----------

test('los chevrones van sobre la calzada: sobre el terreno, sobre el puente y dentro del túnel', () => {
  const route = routeBetween('centro', 'cortina');
  const { marks, positions, index } = buildChevrons(world, route);
  assert.equal(positions.length, marks.length * 18);
  assert.equal(index.length, marks.length * 12);
  assert.ok(Math.max(...index) < positions.length / 3);
  let inTunnel = 0;
  marks.forEach((s, k) => {
    const apex = [positions[k * 18 + 3], positions[k * 18 + 4], positions[k * 18 + 5]];
    const road = route.roads[pointAt(route, s).seg];
    if (road.y) {
      inTunnel++;
      const tunnel = world.tunnels.find((t) => t.a === road.p[0]);
      const floor = tunnelFloor(tunnel, Math.max(0, Math.min(tunnel.length, tunnelFrame(tunnel, apex[0], apex[2]).s)));
      assert.ok(apex[1] > floor + 0.35 && apex[1] < floor + 0.6, `en el túnel a ${apex[1] - floor} m del suelo`);
    } else {
      const ground = Math.max(world.heightAt(apex[0], apex[2]), world.groundAt(apex[0], apex[2], null, undefined) - 100);
      // Por encima del asfalto (que city.js levanta 0,22) y a ras de él, nunca enterrada ni flotando.
      assert.ok(apex[1] >= ground + 0.3 && apex[1] < ground + 8, `chevrón a ${(apex[1] - ground).toFixed(2)} m del terreno en ${apex[0].toFixed(0)},${apex[2].toFixed(0)}`);
    }
  });
  assert.ok(inTunnel > 0, 'ningún chevrón en el túnel');
});

test('bajo el viaducto la cinta va por la calle de abajo y en Gisbert por el túnel, no por lo que pasa por encima', () => {
  // Donde la calle pasa bajo el viaducto: su superficie propia, no la del puente.
  let checked = 0;
  for (const [x, z] of [[1234, -799], [1232, -808]]) {
    const hit = graph.nearest(x, z, { tunnel: false, level: 6, within: 12 });
    assert.ok(hit, 'sin calle bajo el viaducto');
    const own = surfaceY(world, hit.edge.road, hit.x, hit.z);
    const deck = world.decks.at(hit.x, hit.z, undefined);
    assert.ok(deck?.bridge, 'ahí no hay puente');
    assert.ok(deck.y - own > 3, `la calle de abajo sube hasta el puente (${own.toFixed(1)} frente a ${deck.y.toFixed(1)})`);
    checked++;
  }
  assert.equal(checked, 2);
  const gisbert = world.data.roads.find((r) => r.y && r.n === 'Calle Gisbert');
  const tunnel = world.tunnels.find((t) => t.a === gisbert.p[0]);
  // En el tramo cubierto, bajo la Muralla del Mar, el monte queda a más de 5 m por encima del suelo del túnel.
  const mid = [tunnel.a[0] + tunnel.u[0] * tunnel.length * 0.85, tunnel.a[1] + tunnel.u[1] * tunnel.length * 0.85];
  assert.ok(Math.abs(surfaceY(world, gisbert, ...mid) - tunnelFloor(tunnel, tunnel.length * 0.85)) < 1e-6);
  assert.ok(world.heightAt(...mid) - surfaceY(world, gisbert, ...mid) > 5, 'la cinta de Gisbert iría por la calle de encima');
});

test('solo se dibujan los chevrones de los próximos 600 m', () => {
  const route = routeBetween('escudo', 'museo');
  const { marks } = buildChevrons(world, route);
  const { first, count } = chevronRange(marks, 1000 - 12, 1000 + 600);
  assert.ok(count > 70 && count < 100, `${count} chevrones`);
  assert.ok(marks[first] >= 988 && marks[first + count - 1] <= 1600);
  assert.equal(chevronRange(marks, route.distance + 10, route.distance + 600).count, 0);
});

test('la cinta se actualiza con setDrawRange, sin rehacer nada por fotograma', () => {
  const n = createNavigation(world, { detail, doc: null });
  const car = carAt(...PLACES.escudo);
  n.go({ name: 'Museo Naval', x: PLACES.museo[0], z: PLACES.museo[1] }, car);
  const geometry = n.ribbon.geometry;
  const positions = geometry.getAttribute('position');
  assert.ok(Number.isFinite(geometry.drawRange.count) && geometry.drawRange.count <= 12 * 100, 'sin recorte nada más fijar la ruta');
  n.update(0.1, car, 33);
  const range = { ...geometry.drawRange };
  assert.ok(range.count > 0 && range.count <= 12 * 100);
  for (const s of [300, 700, 1200]) n.update(0.016, alongRoute(n.route, s), 33);
  assert.equal(n.ribbon.geometry, geometry);
  assert.equal(geometry.getAttribute('position'), positions);
  assert.notDeepEqual(geometry.drawRange, range);
  const m = n.ribbon.material;
  assert.equal(m.depthWrite, false);
  assert.equal(m.polygonOffset, true);
  assert.equal(n.beacon.children[0].material.fog, false, 'la columna se ve de lejos');
});

// ---------- textos y mapa ----------

test('distancias y tiempos legibles', () => {
  assert.equal(fmtDistance(42), '40 m');
  assert.equal(fmtDistance(480), '480 m');
  assert.equal(fmtDistance(1240), '1,2 km');
  assert.equal(fmtTime(20), 'menos de 1 min');
  assert.equal(fmtTime(300), '5 min');
  assert.equal(fmtTime(4000), '1 h 07 min');
  assert.equal(normalize('Cristóbal Colón'), 'cristobal colon');
});

test('el tiempo estimado no pasa de la velocidad del vehículo', () => {
  const route = routeBetween('centro', 'cortina');
  assert.ok(timeLeft(route, 0, 3) > timeLeft(route, 0, 33));
  assert.ok(timeLeft(route, route.distance / 2) < timeLeft(route, 0));
  assert.ok(timeLeft(route, route.distance) < 1);
});

test('vista del mapa: zoom bajo el cursor, arrastre y encuadre', () => {
  const view = { x: 100, z: -50, k: 0.5 };
  const [w, h] = [1000, 700];
  const [sx, sy] = toScreen(view, w, h, 300, 40);
  const [x, z] = toWorld(view, w, h, sx, sy);
  assert.ok(Math.abs(x - 300) < 1e-9 && Math.abs(z - 40) < 1e-9);
  const zoomed = zoomAt(view, 3, w, h, 700, 200);
  const [before, after] = [toWorld(view, w, h, 700, 200), toWorld(zoomed, w, h, 700, 200)];
  assert.ok(Math.hypot(before[0] - after[0], before[1] - after[1]) < 1e-9);
  assert.ok(zoomed.k > view.k);
  assert.ok(zoomAt(view, 1000, w, h, 0, 0).k <= 8 && zoomAt(view, 0.0001, w, h, 0, 0).k >= 0.12);
  const fit = fitView([[0, 0], [2000, 1000]], w, h);
  const [a, b] = [toScreen(fit, w, h, 0, 0), toScreen(fit, w, h, 2000, 1000)];
  assert.ok(a[0] >= 0 && b[0] <= w && a[1] >= 0 && b[1] <= h);
});

test('la lista se busca sin acentos ni mayúsculas, por cercanía y con las calles solo al buscar', () => {
  const all = [...nav.pois, ...nav.streets];
  const car = { x: world.data.start.x, z: world.data.start.z };
  const base = filterPois(all, '', 'todos', car);
  assert.ok(base.length > 100 && base.every((p) => p.cat !== 'calle'));
  assert.ok(Math.hypot(base[0].x - car.x, base[0].z - car.z) <= Math.hypot(base.at(-1).x - car.x, base.at(-1).z - car.z), 'por cercanía');
  assert.ok(filterPois(all, 'CRISTOBAL colon', 'todos', car).some((p) => p.name === 'Cristóbal Colón'));
  assert.ok(filterPois(all, 'museo', 'todos', car).every((p) => normalize(p.name).includes('museo')));
  assert.ok(filterPois(all, '', 'faro', car).every((p) => p.cat === 'faro'));
  assert.ok(filterPois(all, 'gisbert', 'todos', car).some((p) => p.cat === 'calle'));
  assert.deepEqual(filterPois(all, 'zzzzqq', 'todos', car), []);
});

test('tocar cerca de un destino lo elige y los pequeños solo se ven de cerca', () => {
  const faro = poi('Faro de Navidad');
  const view = { x: faro.x, z: faro.z, k: 0.3 };
  assert.equal(pickPoi(nav.pois, view, 800, 600, 405, 303), faro);
  assert.equal(pickPoi(nav.pois, view, 800, 600, 700, 500), null);
  const plaza = nav.pois.find((p) => p.cat === 'plaza');
  assert.equal(visibleAt(plaza, 0.3), false);
  assert.equal(visibleAt(plaza, 1.5), true);
  assert.equal(visibleAt(faro, 0.12), true);
});

test('la búsqueda de calles y los destinos se pueden construir sin la lista de OSM', () => {
  assert.ok(buildPois(world, undefined).length > 50);
  assert.ok(buildStreets(world).length > 200);
});

test('index.html lleva todos los elementos que usa el mapa y main.js lo conecta', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const code = readFileSync(new URL('../src/navmap.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/navigation.js', import.meta.url), 'utf8');
  const ids = new Set([...code.matchAll(/(?:\$|getElementById)\('([a-z-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size > 12);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `falta #${id} en index.html`);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const line of ['createNavigation(world', 'nav.update(', 'nav.drawMinimap(', 'nav.toggleMap', 'nav.open']) assert.ok(main.includes(line), `main.js sin ${line}`);
  assert.ok(readFileSync(new URL('../src/gamepad.js', import.meta.url), 'utf8').includes('onMap'));
});

test('el teclado del mapa deja a los botones su activación nativa', (t) => {
  const elements = new Map();
  const element = () => ({
    handlers: {},
    children: [],
    addEventListener(type, handler) { this.handlers[type] = handler; },
    getContext() { return {}; },
    setAttribute() {},
    append(child) { this.children.push(child); },
  });
  const doc = {
    createElement: element,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
  };
  globalThis.addEventListener = () => {};
  t.after(() => { delete globalThis.addEventListener; });
  let routes = 0;
  const map = createNavMap(doc, {
    graph: { world }, pois: [], streets: [], cats: {}, car: world.data.start,
    preview: () => ({ distance: 100, seconds: 20, goal: { d: 0 } }),
    fmtDistance, fmtTime,
    go: () => { routes++; return true; },
  });
  map.choose({ name: 'Faro de Navidad', x: 0, z: 0 }, false);

  const keydown = elements.get('map-screen').handlers.keydown;
  const key = (target, code) => {
    const event = {
      target, code, stopped: false, defaultPrevented: false,
      stopPropagation() { this.stopped = true; },
      preventDefault() { this.defaultPrevented = true; },
    };
    keydown(event);
    return event;
  };
  const button = elements.get('map-close');
  for (const code of ['Space', 'Enter']) {
    const event = key(button, code);
    assert.ok(event.stopped);
    assert.equal(event.defaultPrevented, false);
  }
  assert.equal(routes, 0);
  assert.ok(key(elements.get('map-canvas'), 'Enter').defaultPrevented);
  assert.equal(routes, 1);
});

test('el mapa ampliado tiene sus destinos: Parque Mediterráneo, Cabezo Beaza, el polideportivo, el parque de los Canales y el Roldán, con ruta de ida y vuelta', () => {
  const wanted = [['Parque Mediterráneo', 'edificio'], ['Polígono Cabezo Beaza', 'edificio'], ['Polideportivo de Tentegorra', 'deporte'], ['Parque de los Canales', 'parque'], ['Monte Roldán', 'parque'], ['Senda del Roldán (portillo)', 'parque']];
  for (const [name, cat] of wanted) {
    const p = poi(name);
    assert.ok(p, `falta el destino ${name}`);
    assert.equal(p.cat, cat, name);
    assert.ok(world.data.limits.some(([a, b, c, d]) => p.x > a && p.x < b && p.z > c && p.z < d), `${name} fuera del mapa jugable`);
    const out = findRoute(graph, at(PLACES.centro), at([p.x, p.z]));
    const back = findRoute(graph, at([p.x, p.z]), at(PLACES.centro));
    assert.ok(out && back, `${name}: sin ruta de ida y vuelta`);
    assert.ok(out.distance > 3000 && out.distance < 12000, `${name}: ${out.distance.toFixed(0)} m`);
  }
  // A la senda se llega por su portillo, y a la cima del Roldán la ruta acaba en la calzada más cercana (en bici se sube después).
  const gate = poi('Senda del Roldán (portillo)');
  const senda = world.data.roads.find((r) => r.bike);
  assert.ok(Math.hypot(gate.x - senda.p[0][0], gate.z - senda.p[0][1]) < 1);
  const route = findRoute(graph, at(PLACES.centro), at([gate.x, gate.z]));
  const end = route.points.at(-1);
  assert.ok(Math.hypot(end[0] - gate.x, end[1] - gate.z) < 150, 'la ruta no acaba junto al portillo');
  assert.ok(!route.roads.some((r) => r.bike), 'la ruta de coche pasa por la senda');
});

test('la Ronda de La Unión (Jorge Juan) se recorre desde el escudo respetando los sentidos únicos, y se vuelve', () => {
  const stops = [mark('Escudo de Cartagena'), { x: 29.9, z: -1769.2 }, { x: 255.4, z: -1682.5 }, { x: 418.1, z: -1474.3 }, { x: 617.5, z: -1007.5 }].map((m) => at([m.x, m.z]));
  const names = new Set();
  for (let i = 1; i < stops.length; i++) {
    const route = findRoute(graph, stops[i - 1], stops[i]);
    assert.ok(route, `tramo ${i} de la Ronda`);
    assert.equal(wrongWay(route).length, 0, `tramo ${i} contra el sentido`);
    for (const road of route.roads) if (road?.n) names.add(road.n);
  }
  assert.ok(names.has('Calle Jorge Juan') && names.has('Ronda Ciudad de La Unión'), [...names].join(', '));
  const back = findRoute(graph, stops.at(-1), at(PLACES.centro));
  assert.ok(back, 'de vuelta al centro');
});
