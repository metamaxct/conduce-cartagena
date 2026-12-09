// El paso elevado de la calle Gisbert: gálibo, coche por debajo, apoyos en sus vecinos y calle sin edificios en medio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, carBlocked, stepCar, applyHeights, pointInRing } from '../src/world.js';
import { buildingSpan } from '../src/city.js';
import { gisbertSpan, buildGisbert, GISBERT_ID, WEST_ID, CLEARANCE } from '../src/gisbert.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

const map = read('data/cartagena.json');
applyHeights(map.buildings, read('data/heights.json').heights);
const world = createWorld({ ...map, extras: read('data/extras.json') });
const span = gisbertSpan(world);
const group = buildGisbert(world);

// Vértices de la malla, en metros del mundo, con su posición en el sistema de la calle.
function* vertices() {
  for (const mesh of group.children) {
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
      const [dx, dz] = [x - span.a[0], z - span.a[1]];
      yield { x, y, z, s: dx * span.u[0] + dz * span.u[1], t: dx * span.v[0] + dz * span.v[1] };
    }
  }
}

test('el edificio de OSM se conserva sin el paso y ya no está marcado como quitado', () => {
  const b = world.data.buildings[span.index];
  assert.equal(b.id, GISBERT_ID);
  assert.ok(!b.gone, 'sigue marcado como gone');
  // Solo el bloque del este: ningún vértice del contorno cae en la calzada ni al oeste.
  for (const [x, z] of b.p) {
    const [dx, dz] = [x - span.a[0], z - span.a[1]];
    assert.ok(dx * span.v[0] + dz * span.v[1] < -4.5, `el contorno invade la calle en ${x},${z}`);
  }
  assert.ok(buildingSpan(world, b).top > span.roof - 1, 'el bloque queda más bajo que el paso');
});

test('el paso deja al menos 4,5 m libres sobre toda la calzada y las aceras', () => {
  assert.ok(CLEARANCE >= 4.5);
  const [a, b] = [0, span.length];
  for (let s = a; s <= b; s += 0.5) {
    for (let t = -5; t <= span.kerb; t += 0.5) {
      const ground = world.groundAt(...span.at(s, t), null);
      assert.ok(span.soffit - ground >= 4.5, `gálibo de ${(span.soffit - ground).toFixed(2)} m en s=${s} t=${t}`);
    }
  }
  // Y lo que se dibuja: ningún vértice del paso baja de 4,5 m dentro del pasillo de la calle.
  let seen = 0;
  for (const v of vertices()) {
    if (v.t > -5 && v.t < span.kerb && v.s > -0.5 && v.s < span.length + 0.5) {
      seen++;
      const ground = world.groundAt(v.x, v.z, null);
      assert.ok(v.y - ground >= 4.5, `un vértice queda a ${(v.y - ground).toFixed(2)} m de la calzada en s=${v.s.toFixed(1)} t=${v.t.toFixed(1)}`);
    }
  }
  assert.ok(seen > 100);
});

test('por debajo no hay edificio ni pared: el coche cruza en los dos sentidos sin tropezar', () => {
  for (let s = -3; s <= span.length + 3; s += 0.5) {
    for (let t = -3; t <= 3; t += 1) {
      const [x, z] = span.at(s, t);
      assert.ok(!world.buildingAt(x, z), `edificio en la calzada, s=${s} t=${t}`);
    }
    const [x, z] = span.at(s, 0);
    assert.equal(carBlocked(world, x, z, Math.atan2(span.u[0], span.u[1])), null, `bloqueado en s=${s}`);
  }
  for (const way of [1, -1]) {
    const [x, z] = span.at(way === 1 ? -14 : span.length + 14, 0);
    const car = createCar({ x, z, heading: Math.atan2(span.u[0] * way, span.u[1] * way) });
    let along = way === 1 ? -14 : span.length + 14;
    let blocked = 0;
    for (let i = 0; i < 600 && (way === 1 ? along < span.length + 10 : along > -10); i++) {
      stepCar(world, car, { throttle: 0.6, steer: 0 }, 1 / 30);
      const [dx, dz] = [car.x - span.a[0], car.z - span.a[1]];
      along = dx * span.u[0] + dz * span.u[1];
      const side = dx * span.v[0] + dz * span.v[1];
      if (along > 0 && along < span.length) assert.ok(Math.abs(side) < 4.5, `se sale de la calzada bajo el paso (t=${side.toFixed(1)})`);
      if (car.hit) blocked++;
    }
    assert.ok(way === 1 ? along >= span.length + 10 : along <= -10, 'no ha cruzado');
    assert.equal(blocked, 0, 'ha chocado');
  }
});

test('el paso se apoya en el bloque del este y en el edificio del oeste', () => {
  const east = world.data.buildings[span.index];
  const west = world.data.buildings[span.west];
  assert.equal(west?.id, WEST_ID, 'no está el edificio del oeste');
  // Cada extremo del cuerpo entra 0,4 m en su vecino y no sobresale por detrás.
  for (let s = 0.5; s < span.length; s += 1) {
    for (const [building, inside, outside] of [[east, span.east + 0.1, span.east + 0.8], [west, span.wall - 0.1, span.wall - 0.8]]) {
      const a = span.at(s, inside);
      assert.ok(pointInRing(a[0], a[1], building.p), `el apoyo en ${building.id} no toca el edificio en s=${s}`);
      const b = span.at(s, outside);
      assert.ok(!pointInRing(b[0], b[1], building.p), `el cuerpo se queda dentro de ${building.id} en s=${s}`);
    }
  }
  // Techo y suelo del cuerpo caben en la altura de los dos vecinos: ni flota ni asoma de más.
  for (const building of [east, west]) {
    const { low, top } = buildingSpan(world, building);
    assert.ok(span.soffit > low, `el suelo del paso queda por debajo de ${building.id}`);
    assert.ok(span.roof <= top + 0.01, `el techo (${span.roof.toFixed(1)}) asoma sobre ${building.id} (${top.toFixed(1)})`);
  }
  // Los dos vecinos siguen en pie y no están marcados como quitados.
  assert.ok(!east.gone && !west.gone);
});

test('ningún edificio queda en mitad de la calle Gisbert', () => {
  for (const road of world.data.roads) {
    if (road.n !== 'Calle Gisbert' || road.t) continue;
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d <= length; d += 1) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * d) / length, a[1] + ((b[1] - a[1]) * d) / length];
        const hit = world.buildingAt(x, z);
        assert.ok(!hit, `edificio ${hit?.n ?? hit?.id} sobre la calle en ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
  }
});

test('el paso es una sola malla pequeña', () => {
  assert.equal(group.name, 'gisbert');
  const meshes = group.children.filter((c) => c.isMesh && c.geometry.attributes.color);
  assert.equal(meshes.length, 1);
  const triangles = meshes[0].geometry.attributes.position.count / 3;
  assert.ok(triangles > 100 && triangles < 1200, `triángulos: ${triangles}`);
});
