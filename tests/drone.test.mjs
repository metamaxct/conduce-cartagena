// El dron, sin navegador: no atraviesa el suelo, los edificios ni las calzadas en alto, sobrevuela el mar,
// aterriza donde cabe un vehículo de suelo y su cámara no se mete en las paredes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, carBlocked, applyHeights, SEA_LIMIT } from '../src/world.js';
import { solidLandmarks } from '../src/landmarks.js';
import { buildTunnels } from '../src/tunnels.js';
import { buildingSpan } from '../src/city.js';
import { VEHICLES, TURBO_DRONE } from '../src/vehicles.js';
import { takeOff, land, stepDrone, airBlocked, surface, roofTop, droneCamera, createRoofScan, CLEARANCE } from '../src/drone.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
solidLandmarks(world);
buildTunnels(world);

const DT = 1 / 60;
const spec = VEHICLES.dron;
const nothing = { throttle: 0, steer: 0, rise: 0, fall: 0 };

function drone(x, z, heading = 0, y) {
  const car = createCar({ x, z, heading }, spec);
  takeOff(world, car);
  if (y !== undefined) car.air.y = y;
  return car;
}

// Vuela con las órdenes dadas y comprueba cada fotograma que no esté dentro de nada.
function fly(car, input, seconds, each) {
  for (let i = 0; i < seconds * 60; i++) {
    stepDrone(world, car, input, DT);
    assert.ok(car.air.y >= surface(world, car.x, car.z, car.air.y) + CLEARANCE - 1e-6, `bajo el suelo en ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`);
    assert.ok(Math.hypot(car.vx, car.vz) <= spec.top + 1e-6, `pasa de ${spec.top} m/s`);
    each?.(car);
  }
  return car;
}

test('el dron existe como vehículo que vuela y no usa los datos de calzada', () => {
  assert.equal(VEHICLES.dron.fly, true);
  assert.equal(spec.top, 18);
  assert.ok(spec.ceiling >= 150 && spec.floor === 1.5);
  assert.ok(!VEHICLES.coche.fly && !VEHICLES.camioneta.fly && !VEHICLES.moto.fly);
});

test('despega a 1,5 m o más sobre el suelo y no se hunde por mucho que baje', () => {
  for (const [x, z] of [[-65.7, 241.1], [300, -300], [800, 900]]) {
    const car = drone(x, z);
    assert.ok(car.air.y >= surface(world, x, z, car.air.y) + CLEARANCE);
    fly(car, { ...nothing, fall: 1 }, 6);
    assert.ok(Math.abs(car.air.agl - CLEARANCE) < 0.01, `se queda a ${car.air.agl} m`);
  }
});

test('sobrevuela el mar sin hundirse ni chocar', () => {
  // Un punto de mar abierto dentro del mapa.
  let sea;
  const { minX, maxX, minZ, maxZ } = world.data.bounds;
  for (let x = minX + 40; x < maxX - 40 && !sea; x += 25) {
    for (let z = minZ + 40; z < maxZ - 40 && !sea; z += 25) {
      if (world.blockedAt(x, z) === 'mar' && world.blockedAt(x + 60, z) === 'mar') sea = [x, z];
    }
  }
  assert.ok(sea, 'no hay mar abierto');
  const car = drone(sea[0], sea[1], Math.PI / 2);
  assert.ok(Math.abs(car.air.y - (SEA_LIMIT + CLEARANCE + 0.5)) < 0.01);
  let hits = 0;
  fly(car, { ...nothing, throttle: 1, fall: 1 }, 3, (c) => { if (c.hit === 'mar') hits++; });
  assert.equal(hits, 0);
  assert.ok(car.air.y >= SEA_LIMIT + CLEARANCE - 1e-6 && car.air.y < SEA_LIMIT + CLEARANCE + 0.5);
});

// Edificios normales de 12 a 20 m con sitio libre delante para acercarse volando a 2,5 m del suelo.
function approach() {
  const found = [];
  for (const b of world.data.buildings) {
    if (b.gone || b.solid || b.holes?.length || b.p.length > 6) continue;
    const { low, top } = buildingSpan(world, b);
    if (top - low < 12 || top - low > 20) continue;
    const cx = b.p.reduce((a, p) => a + p[0], 0) / b.p.length;
    const cz = b.p.reduce((a, p) => a + p[1], 0) / b.p.length;
    for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const at = (d) => [cx - Math.sin(heading) * d, cz - Math.cos(heading) * d];
      const [x, z] = at(45);
      const y = Math.max(world.heightAt(x, z), SEA_LIMIT) + 2.5;
      // Libre de otros edificios y objetos hasta pegarse al edificio, y más bajo que su azotea.
      let free = y < top - 5;
      for (let d = 45; d >= 25 && free; d -= 1.5) free = airBlocked(world, ...at(d), y) === null;
      if (free) found.push({ b, cx, cz, heading, x, z, y, top });
    }
    if (found.length > 5) break;
  }
  return found;
}

test('a poca altura un edificio es una pared: se para fuera de su huella', () => {
  const sites = approach();
  assert.ok(sites.length, 'sin edificio de prueba');
  let stopped = 0;
  for (const { x, z, heading, y, top } of sites.slice(0, 4)) {
    const car = drone(x, z, heading);
    car.air.y = y;
    assert.ok(car.air.y < top - 3);
    fly(car, { ...nothing, throttle: 1 }, 6);
    // Nunca dentro del edificio, y hay un choque contra él.
    assert.ok(!world.buildingAt(car.x, car.z), 'ha entrado en el edificio');
    if (car.hit === 'edificio') stopped++;
    assert.ok(Math.hypot(car.vx, car.vz) < 3, 'sigue empujando contra la pared a gran velocidad');
  }
  assert.ok(stopped >= 1);
});

test('subiendo por encima de la azotea lo pasa por arriba y ve el tejado por debajo', () => {
  const [{ b, x, z, heading, cx, cz, top, y }] = approach();
  const car = drone(x, z, heading);
  car.air.y = y;
  // Sube hasta pasar la azotea y entra.
  fly(car, { ...nothing, rise: 1 }, 5);
  assert.ok(car.air.y > top + CLEARANCE);
  let inside = false;
  fly(car, { ...nothing, throttle: 1 }, 5, (c) => {
    if (world.buildingAt(c.x, c.z) === b) {
      inside = true;
      assert.ok(c.air.y >= roofTop(world, b) + CLEARANCE - 1e-6);
    }
  });
  assert.ok(inside, 'no ha pasado por encima');
  assert.ok(Math.hypot(car.x - cx, car.z - cz) > 10);
  // Ahora baja: se posa en la azotea, a 1,5 m, no dentro.
  car.x = cx;
  car.z = cz;
  fly(car, { ...nothing, fall: 1 }, 8);
  assert.ok(Math.abs(car.air.y - (roofTop(world, b) + CLEARANCE)) < 0.01);
});

test('despega desde la azotea del Palacio Consistorial a su altura y no la atraviesa', () => {
  const palace = world.buildingAt(-80, 122);
  assert.ok(palace, 'no hay palacio');
  const car = drone(-80, 122);
  assert.ok(car.air.y >= roofTop(world, palace) + CLEARANCE, `a ${car.air.y.toFixed(1)} de ${roofTop(world, palace).toFixed(1)}`);
  fly(car, { ...nothing, fall: 1, throttle: 1 }, 4);
  // Moviéndose sobre su huella sigue sobre la azotea.
  assert.ok(world.buildingAt(car.x, car.z) !== palace || car.air.y >= roofTop(world, palace) + CLEARANCE - 1e-6);
});

test('la subida se detiene a 150 m sobre el suelo, también sobre el monte más alto', () => {
  let best = [0, 0, -1];
  const { x0, z0, step, nx, nz } = world.data.terrain;
  for (let iz = 0; iz < nz; iz += 4) for (let ix = 0; ix < nx; ix += 4) {
    const h = world.heightAt(x0 + ix * step, z0 + iz * step);
    if (h > best[2] && !world.blockedAt(x0 + ix * step, z0 + iz * step)) best = [x0 + ix * step, z0 + iz * step, h];
  }
  assert.ok(best[2] > 100, 'no se halló un monte');
  for (const [x, z, ground] of [[-65.7, 241.1, world.heightAt(-65.7, 241.1)], best]) {
    const car = drone(x, z);
    fly(car, { ...nothing, rise: 1 }, 40);
    assert.ok(car.air.y <= ground + spec.ceiling + 0.01, `llega a ${car.air.y}`);
    assert.ok(car.air.y > ground + spec.ceiling - 3, 'no llega al techo');
    assert.ok(car.air.agl > 140);
  }
});

test('la velocidad horizontal no pasa de 18 m/s, sube y baja con sus límites y gira parado', () => {
  const car = drone(-65.7, 241.1, 0);
  car.air.y += 60;
  const top = { v: 0, up: 0, down: 0 };
  fly(car, { ...nothing, throttle: 1, rise: 1 }, 1.5, (c) => { top.up = Math.max(top.up, c.air.vy); });
  fly(car, { ...nothing, throttle: 1, steer: 0.3 }, 10, (c) => { top.v = Math.max(top.v, Math.hypot(c.vx, c.vz)); });
  fly(car, { ...nothing, fall: 1 }, 2, (c) => { top.down = Math.min(top.down, c.air.vy); });
  assert.ok(top.v > 15 && top.v <= 18 + 1e-6, `máxima ${top.v}`);
  assert.ok(top.up <= spec.climb + 1e-6 && top.up > 3);
  assert.ok(-top.down <= spec.sink + 1e-6 && -top.down > 3);
  const spin = drone(-65.7, 241.1, 0);
  const before = spin.heading;
  fly(spin, { ...nothing, steer: 1 }, 1);
  assert.ok(spin.heading > before + 1 && Math.hypot(spin.x + 65.7, spin.z - 241.1) < 1);
  // Se inclina hacia delante al avanzar.
  assert.ok(car.air.pitch !== undefined);
});

const flatAirspace = {
  heightAt: () => 0,
  buildingAt: () => undefined,
  blockedAt: () => null,
  decks: { at: () => null },
};

test('el dron turbo alcanza 300 km/h y recupera el límite normal al cambiar de modo', () => {
  const car = createCar({ x: 0, z: 0, heading: 0 }, TURBO_DRONE);
  takeOff(flatAirspace, car);
  for (let i = 0; i < 160; i++) stepDrone(flatAirspace, car, { throttle: 1 }, 0.05);
  assert.equal(Math.round(car.speed * 3.6), 300);
  assert.ok(Math.hypot(car.vx, car.vz) <= TURBO_DRONE.top + 1e-6);
  const height = car.air.y;
  car.spec = spec;
  stepDrone(flatAirspace, car, { throttle: 1 }, 0.05);
  assert.ok(Math.hypot(car.vx, car.vz) <= spec.top + 1e-6);
  assert.equal(car.air.y, height);
});

test('el turbo encuentra un obstáculo estrecho entre dos posiciones de un fotograma', () => {
  const wall = { p: [[-5, 1.75], [5, 1.75], [5, 1.95], [-5, 1.95]], h: 5 };
  const airspace = { ...flatAirspace, buildingAt: (x, z) => Math.abs(x) < 5 && z > 1.75 && z < 1.95 ? wall : undefined };
  const car = createCar({ x: 0, z: 0, heading: 0 }, TURBO_DRONE);
  takeOff(airspace, car);
  car.vz = TURBO_DRONE.top;
  stepDrone(airspace, car, { throttle: 1 }, 0.05);
  assert.equal(car.hit, 'edificio');
  assert.ok(car.z < 1.75);
});

test('de frente contra el viaducto, ni lo cruza ni pasa por debajo de él hacia arriba', () => {
  const [x, z] = [1234, -799];
  const deck = world.decks.at(x, z);
  assert.ok(deck && deck.road.span);
  const car = drone(x, z);
  car.air.y = world.heightAt(x, z) + 2.5;
  const jumps = [];
  let last = car.air.y;
  fly(car, { ...nothing, rise: 1 }, 6, (c) => { jumps.push(Math.abs(c.air.y - last)); last = c.air.y; });
  assert.ok(car.air.y < deck.y - 1, `ha atravesado el tablero (${car.air.y.toFixed(1)} y el tablero a ${deck.y.toFixed(1)})`);
  assert.ok(Math.max(...jumps) < 0.5, 'salto vertical sospechoso');
  // Y por encima se vuela sobre él sin hundirse.
  const over = drone(x, z);
  over.air.y = deck.y + 4;
  fly(over, { ...nothing, fall: 1 }, 6);
  assert.ok(over.air.y >= deck.y + CLEARANCE - 1e-6);
});

test('las paredes de objetos bajos paran al dron pero no a más de 5 m', () => {
  // Un obstáculo cualquiera (tronco o farola) fuera de calzada.
  let spot;
  for (let x = -900; x < 900 && !spot; x += 2) for (let z = -900; z < 900 && !spot; z += 2) {
    if (world.blockedAt(x, z) === 'objeto' && !world.buildingAt(x, z)) spot = [x, z];
  }
  assert.ok(spot, 'no hay objetos');
  const ground = world.heightAt(...spot);
  assert.equal(airBlocked(world, spot[0], spot[1], ground + 2), 'objeto');
  assert.equal(airBlocked(world, spot[0], spot[1], ground + 9), null);
});

test('los bordes del mapa paran al dron', () => {
  // El oeste del centro ya no es borde (el mapa se amplió por ahí): el este, a esa altura, sí.
  const { maxX } = world.data.bounds;
  assert.equal(airBlocked(world, maxX - 1, 1500, 100), 'limite');
});

test('al volver al suelo queda en un sitio donde cabe cada vehículo', () => {
  const places = [[-80, 122], [300, -300], [-65.7, 241.1]];
  // Sobre el mar y sobre un edificio también.
  const roofs = world.data.buildings.filter((b) => !b.gone).slice(100, 140).map((b) => b.p[0]);
  for (const p of [...places, ...roofs]) {
    for (const id of ['coche', 'camioneta', 'moto', 'tuktuk', 'bici', 'tesla']) {
      const car = drone(p[0], p[1]);
      fly(car, { ...nothing, rise: 1 }, 1);
      car.spec = VEHICLES[id];
      land(world, car);
      assert.equal(car.air, null);
      assert.equal(carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level), null, `${id} en ${p}`);
      assert.equal(car.tunnel, null);
      assert.equal(car.level, undefined);
    }
  }
});

test('desde un túnel el dron sale por la boca, no por el monte', () => {
  const tunnel = world.tunnels[0];
  const car = createCar({ x: tunnel.a[0] + tunnel.u[0] * 60, z: tunnel.a[1] + tunnel.u[1] * 60, heading: 0 }, spec);
  car.tunnel = tunnel;
  takeOff(world, car);
  assert.equal(car.tunnel, null);
  const s = (car.x - tunnel.a[0]) * tunnel.u[0] + (car.z - tunnel.a[1]) * tunnel.u[1];
  assert.ok(s < 0 || s > tunnel.length, `queda en s = ${s.toFixed(1)}`);
});

test('la cámara de persecución no se mete en los edificios', () => {
  let tested = 0;
  for (const { x, z, heading, y } of approach().slice(0, 5)) {
    // El dron pegado a la pared por delante y la cámara detrás, dentro del edificio de detrás.
    const car = drone(x, z, heading);
    car.air.y = y;
    fly(car, { ...nothing, throttle: 1 }, 6);
    car.heading += Math.PI;
    const eye = droneCamera(world, car, 14, 5);
    const b = world.buildingAt(eye.x, eye.z);
    assert.ok(!b || eye.y >= roofTop(world, b) + 0.5 - 1e-6, 'cámara dentro de un edificio');
    assert.ok(eye.y >= world.heightAt(eye.x, eye.z) + 0.5 - 1e-6);
    tested++;
  }
  assert.ok(tested);
  // En campo abierto y a mucha altura, a su distancia completa.
  const high = drone(-65.7, 241.1, 0, 200);
  const eye = droneCamera(world, high, 14, 5);
  assert.ok(Math.abs(Math.hypot(eye.x - high.x, eye.z - high.z) - 14) < 1e-6 && Math.abs(eye.y - 205) < 1e-6);
});

test('la medida de los modelos sube la azotea de un edificio con una torre', () => {
  const b = world.data.buildings.find((o) => !o.gone && !o.solid && o.p.length === 4 && o.h > 8);
  const before = roofTop(world, b);
  const [x, z] = [(b.p[0][0] + b.p[2][0]) / 2, (b.p[0][1] + b.p[2][1]) / 2];
  const mesh = { isMesh: true, geometry: { attributes: { position: { count: 2, getX: () => x, getY: (i) => before + 5 + i * 20, getZ: () => z } } }, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
  const scan = createRoofScan(world, [{ traverse: (f) => f(mesh) }]);
  assert.equal(scan.meshes, 1);
  while (!scan.step(5));
  assert.equal(roofTop(world, b), before + 25);
  // Con el edificio más alto, el dron ya no puede entrar a esa altura.
  assert.equal(airBlocked(world, x, z, before + 10), 'edificio');
  // Una malla movida (matrixWorld) cuenta en su sitio.
  const moved = { ...mesh, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 100, 0, 1] } };
  const scan2 = createRoofScan(world, [{ traverse: (f) => f(moved) }]);
  while (!scan2.step(5));
  assert.equal(roofTop(world, b), before + 125);
});
