import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pointInRing } from '../src/world.js';
import { roofGeometry, roofPlanes, extents, ringArea, EAVE, MAX_RISE, FLAT, GABLE, HIP } from '../src/roofs.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const data = read('cartagena');
const file = read('roofs');
const rooftops = read('rooftops');
const buildings = data.buildings;

// Distancia en planta de un punto a la huella (0 si cae dentro).
function outside(ring, x, z) {
  if (pointInRing(x, z, ring)) return 0;
  return Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }));
}

const pitched = file.roofs.filter((e) => e[1] !== FLAT);
const geometryOf = (e, free) => roofGeometry(buildings[e[0]].p, e[1], (e[4] * Math.PI) / 180, e[5], buildings[e[0]].p.map(() => free));

test('roofs.json cita edificios válidos, sin repetir, con colores válidos', () => {
  assert.equal(file.v, 1);
  let last = -1;
  for (const e of file.roofs) {
    assert.ok(Number.isInteger(e[0]) && e[0] > last && e[0] < buildings.length, `índice ${e[0]}`);
    last = e[0];
    assert.match(e[2], /^#[0-9a-f]{6}$/, `color de ${e[0]}`);
    assert.ok([FLAT, GABLE, HIP].includes(e[1]), `tipo de ${e[0]}`);
    if (e[1] !== FLAT) {
      assert.ok(e[3] >= 50 && e[3] <= 100, `confianza de ${e[0]}`);
      assert.ok(e[4] >= 0 && e[4] < 180 && Number.isFinite(e[5]), `ángulo o desvío de ${e[0]}`);
    }
    const b = buildings[e[0]];
    assert.ok(!b.gone && !/^Chimenea/.test(b.n ?? ''), `${e[0]} no se dibuja`);
  }
});

test('cubre casi todos los edificios y hay tejados inclinados', () => {
  const drawn = buildings.filter((b) => !b.gone && !/^Chimenea/.test(b.n ?? '')).length;
  assert.ok(file.roofs.length >= 0.9 * drawn, `solo ${file.roofs.length} de ${drawn}`);
  assert.ok(pitched.length >= 40, `pocos tejados inclinados: ${pitched.length}`);
});

test('los edificios con remates a mano o modelo propio quedan planos', () => {
  const marked = new Set([...rooftops.map((r) => r.building), 0, 2, 8, 9, 120, 402, 450]);
  for (const e of pitched) assert.ok(!marked.has(e[0]), `${e[0]} lleva remate y tejado inclinado`);
});

test('la geometría sale para cada tejado inclinado y cubre la huella', () => {
  for (const e of pitched) {
    const ring = buildings[e[0]].p;
    const g = geometryOf(e, false);
    assert.ok(g, `edificio ${e[0]} sin geometría`);
    let area = 0;
    for (let k = 0; k < g.roof.length; k += 9) {
      area += ringArea([[g.roof[k], g.roof[k + 2]], [g.roof[k + 3], g.roof[k + 5]], [g.roof[k + 6], g.roof[k + 8]]]);
    }
    assert.ok(Math.abs(area - ringArea(ring)) < 0.03 * ringArea(ring) + 0.1, `edificio ${e[0]}: tejado ${area.toFixed(1)} m2 y huella ${ringArea(ring).toFixed(1)} m2`);
  }
});

test('las cumbreras caen dentro de la huella', () => {
  for (const e of pitched) {
    const ring = buildings[e[0]].p;
    const angle = (e[4] * Math.PI) / 180;
    const ex = extents(ring, angle);
    const { ridge } = roofPlanes(e[1], ex, e[5]);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const uMid = (ex.u0 + ex.u1) / 2;
    const vMid = e[1] === GABLE ? ridge : (ex.v0 + ex.v1) / 2;
    const x = uMid * c - vMid * s;
    const z = uMid * s + vMid * c;
    assert.ok(outside(ring, x, z) <= 0.5, `cumbrera del ${e[0]} fuera de la huella`);
    if (e[1] === GABLE) assert.ok(Math.abs(e[5]) <= 0.2 * (ex.v1 - ex.v0) + 0.05, `desvío excesivo en ${e[0]}`);
  }
});

test('el tejado no sobresale de la huella más que el alero, ni sube más de 4 m', () => {
  for (const e of pitched) {
    const ring = buildings[e[0]].p;
    const free = geometryOf(e, true);
    const shared = geometryOf(e, false);
    for (let k = 0; k < free.roof.length; k += 3) {
      const d = outside(ring, free.roof[k], free.roof[k + 2]);
      assert.ok(d <= EAVE * Math.SQRT2 + 0.02, `${e[0]} sobresale ${d.toFixed(2)} m`);
      assert.ok(free.roof[k + 1] <= 4 && free.roof[k + 1] >= -0.3, `${e[0]} altura ${free.roof[k + 1].toFixed(2)}`);
    }
    for (let k = 0; k < shared.roof.length; k += 3) {
      // El alero sale 0,4 m (hasta 0,57 m en las esquinas ingletadas). Sin aleros (medianeras en todo el contorno) no sale nada de la huella.
      assert.ok(outside(ring, shared.roof[k], shared.roof[k + 2]) <= 0.02, `${e[0]} sobresale sin alero`);
    }
    assert.ok(free.rise > 0.5 && free.rise <= MAX_RISE + 1e-9, `${e[0]} sube ${free.rise.toFixed(2)} m`);
    for (let k = 1; k < free.skirt.length; k += 3) assert.ok(free.skirt[k] <= 4, `${e[0]} hastial de ${free.skirt[k]} m`);
  }
});

test('un tejado a dos aguas de 10 x 20 m: cumbrera a 1,4 m, hastiales cerrados y normales hacia arriba', () => {
  const ring = [[0, 0], [20, 0], [20, 10], [0, 10]];
  const g = roofGeometry(ring, GABLE, 0, 0, [true, true, true, true]);
  assert.ok(g);
  assert.ok(Math.abs(g.rise - 1.4) < 1e-9);
  const top = Math.max(...g.roof.filter((_, k) => k % 3 === 1));
  assert.ok(Math.abs(top - 1.4) < 1e-9);
  // Ningún triángulo del tejado es degenerado.
  for (let k = 0; k < g.roof.length; k += 9) {
    const [a, b, c] = [0, 3, 6].map((o) => g.roof.slice(k + o, k + o + 3));
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    assert.ok(Math.abs(ny) > 1e-6);
  }
  // Hastiales cerrados en los dos extremos (x = 0 y x = 20) y nada bajo los aleros largos.
  const xs = new Set();
  for (let k = 0; k < g.skirt.length; k += 3) xs.add(Math.round(g.skirt[k] * 10) / 10);
  assert.deepEqual([...xs].sort((a, b) => a - b), [0, 20]);
  const hip = roofGeometry([[0, 0], [10, 0], [10, 10], [0, 10]], HIP, 0, 0, [true, true, true, true]);
  assert.ok(Math.abs(hip.rise - 1.4) < 1e-9);
  assert.equal(hip.skirt.length, 0);
});

test('un L o un tejado plano no generan geometría de dos aguas', () => {
  assert.equal(roofGeometry([[0, 0], [10, 0], [10, 10], [0, 10]], FLAT, 0, 0, [true, true, true, true]), null);
  // Cumbrera descentrada más del 28 % del ancho: se rechaza.
  assert.equal(roofGeometry([[0, 0], [20, 0], [20, 10], [0, 10]], GABLE, 0, 4.5, [true, true, true, true]), null);
});
