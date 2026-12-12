import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AUTO_TOUR_IDS, createAutoTour } from '../src/auto-tour.js';
import { solidAncient } from '../src/ancient.js';
import { buildCaballero } from '../src/caballero.js';
import { solidCivic } from '../src/civic.js';
import { buildDetails } from '../src/details.js';
import { solidForts } from '../src/forts.js';
import { solidLandmarks } from '../src/landmarks.js';
import { buildMonuments } from '../src/monuments.js';
import { createNavigation } from '../src/navigation.js';
import { buildPlazaSpaces } from '../src/plazas.js';
import { solidPlaces } from '../src/places.js';
import { buildPortPlaza, portPlazaGround, preparePortPlaza } from '../src/port-plaza.js';
import { buildProps } from '../src/props.js';
import { buildSeamarks } from '../src/seamarks.js';
import { solidSites } from '../src/sites.js';
import { buildStatues } from '../src/statues.js';
import { createTours } from '../src/tours.js';
import { VEHICLES } from '../src/vehicles.js';
import { applyHeights, carBlocked, createCar, createWorld } from '../src/world.js';

const read = (file) => JSON.parse(readFileSync(new URL('../data/' + file + '.json', import.meta.url), 'utf8'));
const data = read('cartagena');
const detail = read('detail');
applyHeights(data.buildings, read('heights').heights);
preparePortPlaza(data);
const world = createWorld({ ...data, extras: read('extras') }, { groundOverlay: portPlazaGround });
for (const set of [solidLandmarks, solidCivic, solidForts, solidPlaces, solidSites, solidAncient]) set(world);
for (const build of [buildMonuments, buildSeamarks, buildPortPlaza, buildPlazaSpaces, buildCaballero, buildProps]) build(world);
buildDetails(world, detail);
buildStatues(world, detail);
const nav = createNavigation(world, { detail, doc: null });
const { sights } = createTours(world, { doc: null });

test('el tuk-tuk recorre el frente portuario sin saltos y hace las seis paradas en unos cinco minutos', () => {
  const car = createCar(world.data.start, VEHICLES.tuktuk);
  const tour = createAutoTour(world, nav, sights);
  assert.ok(tour.start(car));
  const arrivals = [];
  let previous;
  const dt = 0.04;
  for (let elapsed = 0; elapsed < 330 && tour.active; elapsed += dt) {
    const { x, z } = car;
    tour.update(car, dt);
    assert.ok(Math.hypot(car.x - x, car.z - z) < 0.85, 'el vehículo debe desplazarse sin saltos');
    if (tour.current !== previous && tour.current) {
      arrivals.push(tour.current.id);
      assert.equal(car.speed, 0);
      assert.equal(tour.remaining, 28);
      assert.equal(carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level), null);
      if (arrivals.length === AUTO_TOUR_IDS.length + 1) break;
    }
    previous = tour.current;
  }
  assert.deepEqual(arrivals, [...AUTO_TOUR_IDS, AUTO_TOUR_IDS[0]]);
});

test('la siguiente parada se puede adelantar y se puede retomar el recorrido desde donde se paró', () => {
  const car = createCar(world.data.start, VEHICLES.tuktuk);
  const tour = createAutoTour(world, nav, sights);
  assert.ok(tour.start(car));
  for (let i = 0; i < 250 && !tour.current; i++) tour.update(car, 0.04);
  assert.equal(tour.current?.id, 'cavite');
  tour.skip();
  tour.update(car, 0.04);
  assert.equal(tour.target?.id, 'museonaval');
  assert.equal(tour.current, null);
  const { x, z } = car;
  tour.stop();
  assert.equal(tour.active, false);
  assert.equal(car.speed, 0);
  assert.ok(tour.start(car));
  assert.equal(tour.target?.id, 'museonaval');
  assert.equal(car.x, x);
  assert.equal(car.z, z);
});
