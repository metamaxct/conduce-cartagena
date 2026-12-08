import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, stepCar, SEA_LIMIT } from '../src/world.js';
import { planFacades } from '../src/frontage.js';
import { arsenalBuildings, planArsenal, hullPoints, inArsenal, GATE, CITY_WALL } from '../src/arsenal-plan.js';
import { buildArsenal } from '../src/arsenal.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const detail = read('detail');

// Igual que main.js: alturas, mundo y fotos de fachada antes de elegir las naves.
function makeWorld() {
  const map = read('cartagena');
  const heights = read('heights');
  applyHeights(map.buildings, heights.heights);
  const world = createWorld({ ...map, extras: read('extras') });
  planFacades(world, read('facades').filter((f) => f.quad), heights.heights);
  let obstacles = 0;
  const add = world.addObstacle;
  world.addObstacle = (...args) => {
    obstacles++;
    add(...args);
  };
  world.obstacles = () => obstacles;
  return world;
}

const world = makeWorld();
const industrial = arsenalBuildings(world);
const plan = planArsenal(world, detail);

// Puntos cada medio metro a lo largo de un tramo de muro.
function along(run, step = 0.5) {
  const out = [];
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1];
    const b = run[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 0; k <= n; k++) out.push([a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n]);
  }
  return out;
}

test('las naves del Arsenal existen y ninguna lleva foto de fachada', () => {
  const photo = new Set([...world.photoEdges].map((key) => Number(key.split(':')[0])));
  assert.ok(industrial.size > 30, `naves: ${industrial.size}`);
  assert.equal(industrial.has(GATE), false);
  for (const n of industrial) assert.equal(photo.has(n), false, `edificio ${n} con foto`);
  assert.ok(industrial.has(63), 'falta la Base de Submarinos');
});

test('nada nuevo pisa la calzada', () => {
  const points = [
    ...plan.walls.flatMap((run) => along(run).map((p) => ['muro', p])),
    // Muralla: eje, cara interior y pie del talud.
    ...plan.cityWalls.flatMap((run) => run.slice(1).flatMap((b, i) => along([run[i], b]).flatMap(([x, z]) => {
      const [ox, oz] = run[i].out;
      return [['muralla', [x, z]], ['muralla', [x - ox * CITY_WALL.inner, z - oz * CITY_WALL.inner]], ['talud', [x + ox * CITY_WALL.outer, z + oz * CITY_WALL.outer]]];
    }))),
    ...plan.bollards.map((b) => ['bolardo', [b.x, b.z]]),
    ...plan.cranes.flatMap((c) => c.legs.map((p) => ['grúa', p])),
    ...plan.big.flatMap((c) => c.legs.map((p) => ['grúa grande', p])),
    ...plan.clutter.map((c) => [c.kind, [c.x, c.z]]),
    ...(plan.gate ? [...plan.gate.booths, ...plan.gate.anchors, ...(plan.gate.flag ? [plan.gate.flag] : [])].map((p) => ['puerta', p]) : []),
  ];
  assert.ok(points.length > 500);
  for (const [what, [x, z]] of points) assert.equal(world.onRoad(x, z), false, `${what} en la calzada en ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

test('el muro no se puede atravesar fuera de la calzada', () => {
  assert.ok(plan.walls.length > 4 && plan.cityWalls.length > 0);
  for (const run of [...plan.walls, ...plan.cityWalls]) {
    for (const [x, z] of along(run)) assert.notEqual(world.blockedAt(x, z), null, `hueco en ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // Coche lanzado contra el tramo largo del muro de la calle Real, desde fuera.
  const [p, q] = [{ x: -614.2, z: -448.8 }, { x: -374.6, z: -266.7 }];
  const len = Math.hypot(q.x - p.x, q.z - p.z);
  let out = [(q.z - p.z) / len, -(q.x - p.x) / len];
  if (inArsenal((p.x + q.x) / 2 + out[0] * 5, (p.z + q.z) / 2 + out[1] * 5)) out = [-out[0], -out[1]];
  let tried = 0;
  for (const t of [0.3, 0.5, 0.7]) {
    const mx = p.x + (q.x - p.x) * t;
    const mz = p.z + (q.z - p.z) * t;
    if (world.onRoad(mx, mz)) continue;
    const car = createCar({ x: mx + out[0] * 7, z: mz + out[1] * 7, heading: Math.atan2(-out[0], -out[1]) });
    for (let i = 0; i < 240; i++) stepCar(world, car, { throttle: 1, steer: 0, handbrake: false }, 1 / 60);
    const side = (car.x - mx) * out[0] + (car.z - mz) * out[1];
    assert.ok(side > 0 && side < 4, `el coche acaba a ${side.toFixed(1)} m del muro`);
    tried++;
  }
  assert.ok(tried > 0);
});

test('los buques flotan y hay submarinos junto a su base', () => {
  assert.ok(plan.ships.length >= 5, `buques: ${plan.ships.length}`);
  assert.ok(plan.ships.filter((s) => s.kind === 'sub').length >= 2);
  for (const ship of plan.ships) {
    for (const [x, z] of hullPoints(ship)) assert.ok(world.heightAt(x, z) < SEA_LIMIT, `${ship.label} en tierra en ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  for (const sub of plan.ships.filter((s) => s.kind === 'sub')) assert.ok(Math.hypot(sub.x + 750, sub.z + 180) < 150);
});

test('el Arsenal cabe en el presupuesto de triángulos, mallas y obstáculos', () => {
  assert.ok(world.obstacles() < 4000, `obstáculos: ${world.obstacles()}`);
  const fresh = makeWorld();
  fresh.industrial = arsenalBuildings(fresh);
  const group = buildArsenal(fresh, detail);
  let meshes = 0;
  let triangles = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const position = o.geometry.attributes.position;
    triangles += (o.geometry.index?.count ?? position.count) / 3;
    assert.ok(position.array.every(Number.isFinite), 'vértices no finitos');
  });
  assert.ok(meshes <= 15, `mallas: ${meshes}`);
  assert.ok(triangles > 10000 && triangles <= 200000, `triángulos: ${triangles}`);
});
