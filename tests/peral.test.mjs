import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createCar, stepCar, carBlocked, pointInRing } from '../src/world.js';
import { buildPeral, PERAL, letterSlots } from '../src/peral.js';
import { parkTrees, mappedTrees } from '../src/furniture.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const world = createWorld(data);
const group = buildPeral(world);
const { sub, letters, triangles } = group.userData;
const solid = group.getObjectByName('peral-solid').geometry.attributes.position;
const all = group.children.flatMap((mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => {
  const p = mesh.geometry.attributes.position;
  return [p.getX(i), p.getY(i), p.getZ(i)];
}));

test('tres mallas, menos de 8000 triángulos y ningún vértice roto', () => {
  assert.equal(group.name, 'peral');
  assert.deepEqual(group.children.map((c) => c.name), ['peral-solid', 'peral-water', 'peral-jets']);
  const counted = group.children.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count / 3, 0);
  assert.equal(counted, triangles);
  assert.ok(triangles > 2000 && triangles < 8000, `${triangles} triángulos`);
  assert.ok(all.every((v) => v.every(Number.isFinite)));
});

test('está dentro de la isleta de la rotonda y no pisa la calzada', () => {
  // La isleta de OSM (área park) es la que rodea el punto del submarino.
  const island = data.areas.find((a) => a.k === 'park' && pointInRing(PERAL.x, PERAL.z, a.p));
  assert.ok(island, 'no hay isleta en OSM');
  const radii = island.p.map(([x, z]) => Math.hypot(x - PERAL.x, z - PERAL.z));
  assert.ok(Math.abs(Math.max(...radii) - PERAL.r) < 0.5 && Math.min(...radii) > PERAL.r - 0.6, 'el radio no es el de la isleta');
  // Toda la geometría cae dentro del bordillo (que llega a 14,3 m, pegado a la calzada)…
  assert.ok(all.every(([x, , z]) => Math.hypot(x - PERAL.x, z - PERAL.z) <= PERAL.rim + 1e-3));
  // …y ni un punto de esa corona, ni de dentro, es calzada.
  for (let a = 0; a < 360; a += 5) {
    for (const r of [PERAL.rim, PERAL.rim - 1, 8, 0]) assert.ok(!world.onRoad(PERAL.x + Math.cos((a * Math.PI) / 180) * r, PERAL.z + Math.sin((a * Math.PI) / 180) * r), `calzada a ${r} m, ${a}°`);
  }
  // El submarino y el estanque, bien dentro (a más de 2 m del bordillo).
  assert.ok(Math.hypot(sub.x - PERAL.x, sub.z - PERAL.z) < 1.5);
  assert.ok(sub.length / 2 + 2 < PERAL.r);
});

test('el submarino: ~10 m de eslora, esbelto, sobre el estanque y con la torreta hacia la mitad del casco', () => {
  assert.ok(sub.length > 9 && sub.length < 12);
  assert.ok(sub.length / sub.diameter > 6.5 && sub.length / sub.diameter < 9, 'el original mide 22 x 2,85 m');
  // El casco es el sólido de revolución: su radio máximo es el del diámetro y cae a ambos lados.
  const samples = Array.from({ length: 41 }, (_, i) => sub.radiusAt((i / 40) * sub.length));
  const top = Math.max(...samples);
  assert.ok(Math.abs(top - sub.diameter / 2) < 0.02);
  assert.ok(samples.indexOf(top) / 40 > 0.3 && samples.indexOf(top) / 40 < 0.55);
  assert.ok(samples[0] < 0.01 && samples[40] < top * 0.3);
  // Dentro del estanque, con el eje a más de 2 m del suelo y todo el casco sobre el muro.
  assert.ok(sub.y - group.userData.y0 > 2 && sub.y - group.userData.y0 - top > PERAL.basin.wall);
  // La torreta (la parte más alta del casco) cae hacia la mitad, algo hacia la proa, que mira al sur (z creciente).
  const above = all.filter(([x, y, z]) => Math.abs(x - sub.x) < 0.8 && Math.abs(z - sub.z) < sub.length / 2 && y > sub.y + top + 0.3);
  assert.ok(above.length > 20, 'no hay torreta');
  const toward = above.reduce((s, [, , z]) => s + z, 0) / above.length - sub.z;
  assert.ok(toward > -0.5 && toward < 1.5, 'la torreta debería estar hacia la mitad');
  const third = (sub.z + sub.length / 2 - above.reduce((s, [, , z]) => s + z, 0) / above.length) / sub.length;
  assert.ok(third > 0.4 && third < 0.55, `torreta a ${third.toFixed(2)} de la eslora desde la proa`);
});

test('las letras CARTAGENA: nueve, en orden, de frente a quien llega desde el este y sin espejo', () => {
  assert.equal(PERAL.word, 'CARTAGENA');
  const slots = letterSlots();
  assert.equal(slots.map((s) => s.char).join(''), 'CARTAGENA');
  assert.equal(letters.length, 9);
  // Quien mira la isleta desde el este (por el paseo de Alfonso XIII) ve la C a la izquierda y la última A a la derecha.
  const viewer = [PERAL.x + 30, PERAL.z];
  for (const s of slots) {
    // Cada letra mira hacia fuera de la isleta y hacia el observador, y su derecha es la del lector.
    const toViewer = [viewer[0] - s.x, viewer[1] - s.z];
    assert.ok(s.front[0] * toViewer[0] + s.front[1] * toViewer[1] > 0, `${s.char}${s.index} mira hacia dentro`);
    // La derecha del lector, calculada aparte: para quien mira en la dirección f (x este, z sur, y arriba) es (-f.z, f.x).
    const look = [s.x - viewer[0], s.z - viewer[1]];
    const lookNorm = Math.hypot(...look);
    const readRight = [-look[1] / lookNorm, look[0] / lookNorm];
    assert.ok(s.right[0] * readRight[0] + s.right[1] * readRight[1] > 0.5, `${s.char}${s.index}: texto en espejo`);
    const out = [s.x - PERAL.x, s.z - PERAL.z];
    assert.ok(s.front[0] * out[0] + s.front[1] * out[1] > 0);
    assert.ok(Math.abs(s.right[0] * s.front[0] + s.right[1] * s.front[1]) < 1e-9);
  }
  // Lo que ve el lector: de izquierda a derecha avanza hacia el norte (z decrece), porque mira al oeste.
  for (let i = 1; i < slots.length; i++) assert.ok(slots[i].z < slots[i - 1].z, 'orden de lectura invertido');
  // Cada letra tiene geometría blanca y por encima de su base azul.
  const white = [];
  for (let i = 0; i < solid.count; i++) if (group.getObjectByName('peral-solid').geometry.attributes.color.getX(i) > 1.2) white.push([solid.getX(i), solid.getY(i), solid.getZ(i)]);
  for (const s of slots) {
    const mine = white.filter(([x, , z]) => Math.hypot(x - s.x, z - s.z) < 0.7);
    assert.ok(mine.length > 40, `${s.char}${s.index}: ${mine.length} vértices`);
    const ys = mine.map((v) => v[1]);
    const height = Math.max(...ys) - Math.min(...ys);
    assert.ok(Math.abs(height - PERAL.letters.height) < 0.02, `${s.char}: alto ${height.toFixed(2)}`);
    // Coordenada «a la derecha del lector» de cada vértice, desde el centro de la letra.
    const across = mine.map(([x, , z]) => (x - s.x) * s.right[0] + (z - s.z) * s.right[1]);
    const lo = Math.min(...across);
    const hi = Math.max(...across);
    // La C y la G son redondas y quedan algo más estrechas que su recuadro.
    assert.ok(hi - lo <= s.width + 0.02 && hi - lo > s.width * 0.85, `${s.char}: ancho ${(hi - lo).toFixed(2)}`);
    const spanY = (pick) => {
      const ys2 = mine.filter((_, i) => pick(across[i])).map((v) => v[1]);
      return Math.max(...ys2) - Math.min(...ys2);
    };
    // E y R tienen el asta vertical a la izquierda: sin espejo, los vértices del borde izquierdo abarcan toda la altura.
    if ('ER'.includes(s.char)) {
      assert.ok(spanY((a) => a < lo + 0.05) > PERAL.letters.height * 0.95, `${s.char} está en espejo`);
    }
    // T: la barra va arriba, así que arriba es más ancha que abajo; A al revés.
    const widthAt = (lowY, highY) => {
      const row = mine.filter((v) => v[1] >= Math.min(...ys) + lowY && v[1] <= Math.min(...ys) + highY).map(([x, , z]) => (x - s.x) * s.right[0] + (z - s.z) * s.right[1]);
      return row.length ? Math.max(...row) - Math.min(...row) : 0;
    };
    if (s.char === 'T') assert.ok(widthAt(PERAL.letters.height - 0.1, PERAL.letters.height) > widthAt(0, 0.1) + 0.3, 'T al revés');
    if (s.char === 'A') assert.ok(widthAt(0, 0.1) > widthAt(PERAL.letters.height - 0.1, PERAL.letters.height) + 0.3, 'A al revés');
    // C abierta a la derecha, G con su barra a la derecha: a media altura la C solo tiene vértices a la izquierda del centro.
    if (s.char === 'C') {
      const mid = mine.filter((v, i) => Math.abs(v[1] - (Math.min(...ys) + PERAL.letters.height / 2)) < 0.05 && across[i] > 0.15);
      assert.equal(mid.length, 0, 'la C está abierta por el lado equivocado');
    }
  }
});

test('el coche no atraviesa la isleta: ni el submarino, ni las letras, ni el estanque', () => {
  const heading = (deg) => (deg * Math.PI) / 180;
  // Desde las cuatro entradas y los cuatro puntos intermedios, a fondo hacia el centro.
  for (let a = 0; a < 360; a += 45) {
    const dx = Math.cos(heading(a));
    const dz = Math.sin(heading(a));
    const car = createCar({ x: PERAL.x + dx * 22, z: PERAL.z + dz * 22, heading: Math.atan2(-dx, -dz) });
    for (let i = 0; i < 60 * 8; i++) stepCar(world, car, { throttle: 1, steer: 0, handbrake: false }, 1 / 60);
    assert.ok(Math.hypot(car.x - PERAL.x, car.z - PERAL.z) > 12, `desde ${a}° llega a ${Math.hypot(car.x - PERAL.x, car.z - PERAL.z).toFixed(1)} m del centro`);
  }
  // Puntos concretos: el centro, el estanque y cada letra son obstáculo; la calzada del anillo, no.
  const point = (x, z) => world.blockedAt(x, z);
  assert.equal(point(PERAL.x, PERAL.z), 'objeto');
  assert.equal(point(sub.x, sub.z + 4), 'objeto');
  for (const s of letterSlots()) assert.equal(point(s.x, s.z), 'objeto', s.char);
  for (let a = 0; a < 360; a += 15) assert.equal(carBlocked(world, PERAL.x + Math.cos(heading(a)) * 19.7, PERAL.z + Math.sin(heading(a)) * 19.7, heading(a) + Math.PI / 2), null, `el anillo está cortado a ${a}°`);
});

test('en la isleta no hay árboles de parque: el jardín es el de la rotonda', () => {
  const trees = [...mappedTrees(world), ...parkTrees(world, mappedTrees(world))];
  assert.equal(trees.filter((t) => Math.hypot(t.x - PERAL.x, t.z - PERAL.z) < PERAL.rim).length, 0);
});

test('el modelo de Sketchfab del Peral ya no se usa en la rotonda', () => {
  const models = readFileSync(new URL('../src/models.js', import.meta.url), 'utf8');
  assert.ok(!/peral:\s*\{/.test(models), 'models.js todavía tiene el hueco del Peral');
  const monuments = readFileSync(new URL('../src/monuments.js', import.meta.url), 'utf8');
  assert.ok(!/function peral/.test(monuments) && /buildPeral\(world\)/.test(monuments));
});
