// Fortificaciones y monumentos: Castillo de los Moros, Castillo de Despeñaperros, Fortaleza de San
// José, Castillo de Galeras y Torre Ciega. Huellas y trazas de OpenStreetMap; formas aproximadas a
// partir de fotos de Wikimedia Commons (de San José no hay ninguna: es una suposición). Ninguna
// imagen va en el juego.
import * as THREE from '../vendor/three.module.js';
import { mesher, quad, edgesOf, inset, wall, box, slab, opening, cap, lathe, noise, textures } from './landmarks-kit.js';
import { pointInRing } from './world.js';

export const FORT_IDS = {
  galeras: 'r14229031',
  ciega: 'w56061935',
  sanJose: 'w223136367',
};

// Los Moros no tiene huella de edificio. Sus murallas (barrier=city_wall) ya las levanta details.js;
// aquí van las ruinas de dentro, que en OSM son barrier=wall y nadie dibuja.
const MOROS_SHELLS = [
  { id: 'w1250605263', high: 6.4, closed: true, p: [[1011.2, -109.7], [1006.3, -108.1], [1000.9, -123.6], [1006.2, -125.1]] },
  { id: 'w1122706111', high: 5.6, closed: false, p: [[1003.4, -140.8], [997.9, -139.5], [999.9, -133.4]] },
];
const MOROS_WALLS = [
  [[1011.5, -128.8], [1017.8, -120.7], [1017.4, -112.9]], // w1122706112
  [[1022.8, -102.5], [1023.9, -123.2], [1010.8, -138.3]], // w1122706113
  [[1018.2, -96.2], [1012, -93.9], [1010.4, -98.9]], // w1122706114
  [[964.8, -204.2], [963.8, -206.9], [968.5, -209.2], [972.7, -197.1], [970.9, -196.4]], // w1250605261
  [[965.8, -200.9], [967.8, -195.8]], // w1250605262
  [[1011.2, -109.7], [1013.1, -104.1]], // w1250605264
];

// Despeñaperros (nodo n10262846221, en 563,-286): la traza es la muralla w50824448, cerrada por el
// oeste. details.js ya la dibuja baja; estos lienzos son más anchos y altos y la envuelven.
const CRAG_RING = [[554.2, -262.4], [579, -264.2], [588.1, -287.3], [594.7, -286.8], [602.7, -305.8], [593.4, -317.9], [561.1, -294.2], [546.9, -276.2], [544.6, -279.4], [540.3, -275.2], [528.8, -275.6]];
const CRAG_HALF = 1.5;

// Lado del Castillo de Galeras donde va la portada (centro aproximado, el que mira al nordeste).
const GATE_AT = [-838, 1145.4];

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const buildingOf = (world, id) => world.data.buildings[indexOf(world, id)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const at = ([x, z], y) => [x, y, z];
const lowest = (world, points) => Math.min(...points.map(([x, z]) => world.heightAt(x, z)));
const highest = (world, points) => Math.max(...points.map(([x, z]) => world.heightAt(x, z)));
const pick = (list, a, b) => list[Math.floor(noise(a, b) * list.length)];

export function fortBuildings(world) {
  return new Set(Object.values(FORT_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

// Puntos cada `every` metros como mucho, extremos incluidos.
function along(a, b, every) {
  const n = Math.max(1, Math.ceil(dist(a, b) / every));
  return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
}

const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
const roadNear = (world, [x, z], r) => world.onRoad(x, z) || AROUND.some(([dx, dz]) => world.onRoad(x + dx * r, z + dz * r) || world.onRoad(x + (dx * r) / 2, z + (dz * r) / 2));

// Puntos del contorno y de su interior, para saber hasta dónde sube y baja el terreno.
function samples(ring, every = 2) {
  const out = ring.flatMap((a, i) => along(a, ring[(i + 1) % ring.length], every));
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += every) {
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += every) if (pointInRing(x, z, ring)) out.push([x, z]);
  }
  return out;
}

// Trozos rectos de los muros de los Moros que no se acercan a una calzada.
function morosPieces(world) {
  const split = (points, closed, every) => (closed ? [...points, points[0]] : points).slice(1).flatMap((b, i) => {
    const run = along(points[i], b, every);
    return run.slice(1).map((q, k) => ({ a: run[k], b: q, side: i }));
  });
  const free = ({ a, b }) => !along(a, b, 0.8).some((p) => roadNear(world, p, 1.5));
  return {
    shells: MOROS_SHELLS.map((s) => ({ ...s, sides: split(s.p, s.closed, 40).filter(free) })),
    low: MOROS_WALLS.flatMap((p) => split(p, false, 2.4)).filter(free),
  };
}

// Peñascos blancos al pie de Despeñaperros.
function cragRocks(world) {
  const out = [];
  const outer = inset(CRAG_RING, -(CRAG_HALF + 2));
  outer.forEach((a, i) => {
    along(a, outer[(i + 1) % outer.length], 4.2).slice(1).forEach((p, k) => {
      // A grupos, con calvas entre ellos.
      if (noise(i * 2.2, k * 5.3) < 0.35) return;
      const r = 1.1 + noise(i * 3.7, k * 1.9) * 2.3;
      const x = p[0] + (noise(k, i) - 0.5) * 2.4;
      const z = p[1] + (noise(i, k + 9) - 0.5) * 2.4;
      // Que no asomen dentro del recinto ni lleguen a una calzada.
      if (!pointInRing(x, z, CRAG_RING) && !roadNear(world, [x, z], r + 1.5)) out.push({ x, z, r });
    });
  });
  return out;
}

// Marca las huellas como sólidas y pone los obstáculos de lo que no es un edificio.
export function solidForts(world) {
  for (const i of fortBuildings(world)) world.data.buildings[i].solid = true;
  const add = (p, r) => {
    if (!world.onRoad(...p)) world.addObstacle(p[0], p[1], r);
  };
  const { shells, low } = morosPieces(world);
  for (const { a, b } of [...shells.flatMap((s) => s.sides), ...low]) for (const p of along(a, b, 0.8)) add(p, 0.8);
  // El recinto de Despeñaperros: el eje del muro y, en las esquinas, los ingletes.
  CRAG_RING.forEach((a, i) => {
    for (const p of along(a, CRAG_RING[(i + 1) % CRAG_RING.length], 1)) add(p, CRAG_HALF + 0.15);
  });
  for (const d of [-CRAG_HALF, CRAG_HALF]) inset(CRAG_RING, d).forEach((p, i) => add(mix(CRAG_RING[i], p, 0.65), CRAG_HALF * 0.8));
  for (const { x, z, r } of cragRocks(world)) add([x, z], r);
}

// Lienzo de mampostería cerrado entre dos contornos paralelos, con la cara exterior en talud y la
// coronación que diga `top`. Los tonos cambian por tramos e hiladas.
function rampart(m, outer, inner, base, top, batter, tones) {
  outer.forEach((a, i) => {
    const j = (i + 1) % outer.length;
    const n = Math.max(1, Math.ceil(dist(a, outer[j]) / 2.5));
    const column = (k) => {
      const o = mix(a, outer[j], k / n);
      const q = mix(inner[i], inner[j], k / n);
      const y = top(mix(o, q, 0.5));
      return { o, q, y, lip: mix(o, q, batter) };
    };
    for (let k = 0; k < n; k++) {
      const [p, r] = [column(k), column(k + 1)];
      const rows = Math.max(1, Math.ceil((Math.max(p.y, r.y) - base) / 2.2));
      for (let row = 0; row < rows; row++) {
        const [f0, f1] = [row / rows, (row + 1) / rows];
        const face = (c, f) => at(mix(c.o, c.lip, f), base + (c.y - base) * f);
        quad(m, face(p, f0), face(r, f0), face(r, f1), face(p, f1), pick(tones, i * 7 + k, row * 3));
      }
      quad(m, at(p.q, base), at(r.q, base), at(r.q, r.y), at(p.q, p.y), tones[0]);
      quad(m, at(p.lip, p.y), at(r.lip, r.y), at(r.q, r.y), at(p.q, p.y), '#c7b090');
    }
  });
}

// Mata baja en lo alto de un muro o una roca.
function tuft(m, x, y, z, r) {
  lathe(m, x, z, [[r * 0.8, y - 0.2], [r, y + r * 0.35], [0.01, y + r * 0.9]], 5, noise(x, z) < 0.5 ? '#6f7a45' : '#7f8450');
}

// Las dos casas sin cubierta de lo alto, con sus huecos, y los muretes.
function moros(world, { rubble }) {
  const { shells, low } = morosPieces(world);
  for (const shell of shells) {
    const ground = shell.p.map(([x, z]) => world.heightAt(x, z));
    const floor = Math.max(...ground);
    const base = Math.min(...ground) - 1;
    for (const { a, b, side } of shell.sides) {
      const length = dist(a, b);
      const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const f = { at: (s, y, t = 0) => [a[0] + u[0] * s - u[1] * t, y, a[1] + u[1] * s + u[0] * t] };
      // Coronación rota.
      const teeth = Math.max(2, Math.round(length / 1.4));
      const crest = Array.from({ length: teeth + 1 }, (_, k) => [(length * k) / teeth, floor + shell.high - noise(side * 5 + k, shell.high) * 1.5]);
      const holes = [];
      const bays = Math.floor(length / 3);
      for (let k = 0; k < bays; k++) {
        const s = ((k + 0.5) * length) / bays;
        for (const [y0, y1] of [[floor + 1.1, floor + 2.4], [floor + 3.2, floor + 4.3]]) {
          if (y1 < floor + shell.high - 1.8) holes.push([[s - 0.55, y0], [s + 0.55, y0], [s + 0.55, y1], [s - 0.55, y1]]);
        }
      }
      slab(rubble, f, [[0, base], [length, base], ...crest.reverse()], -0.35, 0.35, side % 2 ? '#b39a75' : '#bea681', holes);
    }
  }
  for (const [i, { a, b }] of low.entries()) {
    const length = dist(a, b);
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const heights = [a, mix(a, b, 0.5), b].map((p) => world.heightAt(...p));
    const f = { at: (s, y, t = 0) => [a[0] + u[0] * s - u[1] * t, y, a[1] + u[1] * s + u[0] * t] };
    box(rubble, f, 0, length, Math.min(...heights) - 1, Math.max(...heights) + 1 + noise(i, 4.2) * 0.8, -0.4, 0.4, pick(['#b09873', '#a8906c', '#bba47f'], i, 1));
  }
}

const CRAG_TONES = ['#b4946c', '#a88a65', '#bd9d74', '#ab8566', '#b59a77'];

// Recinto de mampostería con vetas de ladrillo sobre el peñasco, con un ala más baja al oeste.
function despenaperros(world, { rubble, plain }) {
  const outer = inset(CRAG_RING, -CRAG_HALF);
  const inner = inset(CRAG_RING, CRAG_HALF);
  const rim = [outer, CRAG_RING, inner].flatMap((ring) => ring.flatMap((a, i) => along(a, ring[(i + 1) % ring.length], 2)));
  const base = lowest(world, rim) - 1;
  const peak = highest(world, rim);
  const top = ([x, z]) => peak + (x < 548 ? 2.6 : 4.6) - noise(x * 0.3, z * 0.3) * 0.35;
  rampart(rubble, outer, inner, base, top, 0.12, CRAG_TONES);
  CRAG_RING.forEach((a, i) => {
    along(a, CRAG_RING[(i + 1) % CRAG_RING.length], 3.5).forEach((p, k) => {
      if (noise(i * 1.7, k * 2.9) < 0.55) tuft(plain, p[0], top(p), p[1], 0.5 + noise(k, i) * 0.5);
    });
  });
  for (const [i, { x, z, r }] of cragRocks(world).entries()) {
    const sides = 6;
    const foot = Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2 + noise(i, 2) * 2;
      const q = [x + Math.cos(a) * r * (0.75 + noise(i, k) * 0.25), z + Math.sin(a) * r * (0.75 + noise(k, i) * 0.25)];
      return at(q, world.heightAt(...q) - 1);
    });
    const crown = foot.map(([px, , pz], k) => {
      const q = mix([px, pz], [x, z], 0.4);
      return at(q, world.heightAt(...q) + r * (0.35 + noise(i + k, 8) * 0.55));
    });
    const apex = [x, world.heightAt(x, z) + r * (0.8 + noise(i, 6) * 0.5), z];
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const col = pick(['#d6cdb8', '#c6bba4', '#bfae8c', '#cfc3a8'], i, k);
      quad(plain, foot[k], foot[n], crown[n], crown[k], col);
      plain.tri(crown[k], crown[n], apex, col);
    }
  }
}

// Recinto arruinado que sigue el terreno de la cima: sin foto que lo confirme.
function sanJose(world, { rubble, plain }, ring) {
  const outer = inset(ring, 0.1);
  const inner = inset(ring, 1.5);
  const base = lowest(world, samples(ring)) - 1;
  const top = ([x, z]) => world.heightAt(x, z) + 3.4 + noise(Math.round(x / 3), Math.round(z / 3)) * 1.6;
  rampart(rubble, outer, inner, base, top, 0.3, ['#ac9370', '#a18865', '#b69e7b', '#9d8566']);
  ring.forEach((a, i) => {
    along(inset(ring, 0.9)[i], inset(ring, 0.9)[(i + 1) % ring.length], 4).forEach((p, k) => {
      if (noise(i * 4.1, k * 1.3) < 0.35) tuft(plain, p[0], top(p) - 0.2, p[1], 0.5);
    });
  });
}

const SCARP = ['#bfa47b', '#b59970', '#c6ac84', '#b09670'];
const DRESSED = '#d2bd94';
const HOLE = '#2c261f';

// Baluartes en talud con cordón y parapeto, patio, garitas en las puntas y la portada con frontón.
function galeras(world, { rubble, ashlar, plain }, { p: ring, holes = [] }) {
  const ground = samples(ring);
  const base = lowest(world, ground) - 1;
  const deck = highest(world, ground) + 5;
  const cordon = deck - 0.3;
  const lip = inset(ring, 1.2);
  const edge = inset(ring, 0.9);
  const back = inset(ring, 2.4);
  const parapet = deck + 1.3;

  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const rows = 4;
    for (let row = 0; row < rows; row++) {
      const [f0, f1] = [row / rows, (row + 1) / rows];
      const face = (k, f) => at(mix(ring[k], lip[k], f), base + (cordon - base) * f);
      quad(rubble, face(i, f0), face(j, f0), face(j, f1), face(i, f1), pick(SCARP, i, row));
    }
    quad(plain, at(lip[i], cordon), at(lip[j], cordon), at(edge[j], cordon + 0.15), at(edge[i], cordon + 0.15), DRESSED);
    quad(plain, at(edge[i], cordon + 0.15), at(edge[j], cordon + 0.15), at(edge[j], cordon + 0.5), at(edge[i], cordon + 0.5), DRESSED);
    quad(plain, at(edge[i], cordon + 0.5), at(edge[j], cordon + 0.5), at(lip[j], cordon + 0.5), at(lip[i], cordon + 0.5), DRESSED);
    quad(ashlar, at(lip[i], cordon + 0.5), at(lip[j], cordon + 0.5), at(lip[j], parapet), at(lip[i], parapet), SCARP[2]);
    quad(plain, at(lip[i], parapet), at(lip[j], parapet), at(back[j], parapet), at(back[i], parapet), DRESSED);
    quad(ashlar, at(back[i], deck), at(back[j], deck), at(back[j], parapet), at(back[i], parapet), SCARP[1]);
  });

  // Explanada: la tapa lleva el hueco del patio.
  const flat = (r) => r.map(([x, z]) => new THREE.Vector2(x, z));
  const all = [...lip, ...holes.flat()];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat(lip), holes.map(flat))) {
    plain.tri(at(all[i], deck), at(all[j], deck), at(all[k], deck), '#b3a184');
  }
  for (const hole of holes) {
    const floor = highest(world, samples(hole));
    const foot = lowest(world, samples(hole)) - 1;
    for (const e of edgesOf(hole)) {
      // edgesOf mira hacia fuera del patio, o sea hacia la muralla: las fachadas van al revés.
      const f = { at: (s, y, t = 0) => e.f.at(s, y, -t) };
      wall(ashlar, f, 0, e.len, foot, deck + 0.9, '#c4aa81');
      const bays = Math.floor(e.len / 4);
      for (let k = 0; k < bays; k++) {
        const s = ((k + 0.5) * e.len) / bays;
        opening(plain, f, s - 1.1, s + 1.1, foot, floor + 3, 0.06, HOLE, true);
        if (floor + 5.4 < deck - 0.6) opening(plain, f, s - 0.5, s + 0.5, floor + 4, floor + 5.4, 0.06, HOLE);
      }
    }
  }

  const edges = edgesOf(ring);
  // Troneras en el parapeto de los lienzos largos.
  for (const e of edgesOf(lip)) {
    if (e.len < 14) continue;
    for (let s = 4; s < e.len - 3; s += 7) wall(plain, e.f, s, s + 1.1, deck + 0.45, parapet - 0.1, HOLE, 0.05);
  }

  // Garitas en las cinco puntas más agudas.
  const salient = ring
    .map((p, i) => {
      const [n1, n2] = [edges[(i + ring.length - 1) % ring.length].out, edges[i].out];
      const probe = [p[0] - (n1[0] + n2[0]) * 0.4, p[1] - (n1[1] + n2[1]) * 0.4];
      return { i, convex: pointInRing(probe[0], probe[1], ring), dot: n1[0] * n2[0] + n1[1] * n2[1] };
    })
    .filter((v) => v.convex && v.dot < 0.45)
    .sort((a, b) => a.dot - b.dot)
    .slice(0, 5);
  for (const { i } of salient) {
    const [x, z] = mix(ring[i], lip[i], 0.5);
    lathe(plain, x, z, [[0.2, cordon - 1.8], [1.25, cordon + 0.2]], 8, DRESSED);
    lathe(ashlar, x, z, [[1.05, cordon + 0.2], [1.05, cordon + 3]], 8, '#c2aa84');
    lathe(plain, x, z, [[1.25, cordon + 3], [1.25, cordon + 3.2], [0.95, cordon + 3.8], [0.01, cordon + 4.1]], 8, '#a99575');
    const out = [ring[i][0] - lip[i][0], ring[i][1] - lip[i][1]];
    const l = Math.hypot(...out) || 1;
    const [ux, uz] = [out[0] / l, out[1] / l];
    const slit = { at: (s, y, t = 0) => [x + ux * (1.07 + t) - uz * s, y, z + uz * (1.07 + t) + ux * s] };
    wall(plain, slit, -0.14, 0.14, cordon + 1.3, cordon + 2.3, HOLE);
  }

  // La portada: sillería, pilastras, frontón y la puerta de medio punto.
  const gate = edges.reduce((a, b) => (dist(b.mid, GATE_AT) < dist(a.mid, GATE_AT) ? b : a));
  const { f, len } = gate;
  const mid = len / 2;
  const floor = highest(world, [gate.a, gate.mid, gate.b]);
  box(ashlar, f, mid - 3.5, mid + 3.5, base, floor + 6.2, -1.3, 0.05, DRESSED);
  for (const s of [-3, -2.1, 2.1, 3]) box(plain, f, mid + s - 0.25, mid + s + 0.25, base, floor + 5.4, 0.05, 0.22, '#dccaa4');
  box(plain, f, mid - 3.7, mid + 3.7, floor + 5.4, floor + 5.7, -0.2, 0.32, '#dccaa4');
  box(plain, f, mid - 3.7, mid + 3.7, floor + 6.2, floor + 6.45, -0.2, 0.32, '#dccaa4');
  slab(ashlar, f, [[mid - 3.7, floor + 6.45], [mid + 3.7, floor + 6.45], [mid, floor + 8.3]], -1.2, 0.18, DRESSED);
  opening(plain, f, mid - 1.75, mid + 1.75, base, floor + 4.6, 0.08, '#e0cfaa', true);
  opening(plain, f, mid - 1.4, mid + 1.4, base, floor + 4.25, 0.12, '#2a2f31', true);
}

const RETICULATE = ['#6e6455', '#7d715e', '#65594a'];

// Torre funeraria: basamento, cuerpo de opus reticulatum con esquinas de caliza, cornisa, la lápida
// que mira a la avenida y el remate troncocónico liso de la restauración.
function torreCiega(world, { ashlar, plain }, { p: ring }) {
  const ground = ring.map(([x, z]) => world.heightAt(x, z));
  const floor = Math.max(...ground);
  const base = Math.min(...ground) - 1;
  const foot = floor + 0.9;
  const head = foot + 5.2;
  const body = inset(ring, 0.25);
  for (const e of edgesOf(ring)) wall(ashlar, e.f, 0, e.len, base, foot - 0.25, '#cfbd98');
  cap(plain, ring, foot - 0.25, '#bfae8c');
  for (const e of edgesOf(inset(ring, 0.12))) wall(ashlar, e.f, 0, e.len, foot - 0.25, foot, '#d8c8a4');
  cap(plain, inset(ring, 0.12), foot, '#bfae8c');

  const road = edgesOf(body).reduce((a, b) => (b.out[0] > a.out[0] ? b : a));
  for (const e of edgesOf(body)) {
    const { f, len } = e;
    const front = e.i === road.i;
    wall(plain, f, 0, len, foot, head, '#c9b58f');
    // Los rombos oscuros: en la cara de la avenida solo quedan manchas.
    const half = 0.19;
    for (let row = 0, y = foot + half; y + half <= head; row++, y += half) {
      for (let s = 0.55 + (row % 2) * half; s <= len - 0.55; s += half * 2) {
        if (front && noise(Math.floor(s / 1.2), Math.floor(y / 1.1)) < 0.5) continue;
        quad(plain, f.at(s - half * 0.85, y, 0.03), f.at(s, y - half * 0.85, 0.03), f.at(s + half * 0.85, y, 0.03), f.at(s, y + half * 0.85, 0.03), pick(RETICULATE, s, y));
      }
    }
    // Sillares de las esquinas, alternos.
    for (let k = 0, y = foot; y < head - 0.1; k++, y += 0.4) {
      const w = k % 2 ? 0.6 : 0.42;
      for (const [s0, s1] of [[0, w], [len - w, len]]) wall(ashlar, f, s0, s1, y, Math.min(head, y + 0.37), '#ddcca6', 0.06);
    }
    if (front) {
      box(plain, f, len / 2 - 0.95, len / 2 + 0.95, foot + 2.5, foot + 3.7, 0, 0.1, '#bba67f');
      box(plain, f, len / 2 - 0.65, len / 2 + 0.65, foot + 2.75, foot + 3.5, 0.1, 0.13, '#e9e5da');
    }
  }
  for (const [d, y0, y1] of [[0.12, head, head + 0.18], [0.02, head + 0.18, head + 0.45]]) {
    const ledge = inset(ring, d);
    for (const e of edgesOf(ledge)) wall(ashlar, e.f, 0, e.len, y0, y1, '#dccba5');
    cap(plain, ledge, y0, '#cbb993');
    cap(plain, ledge, y1, '#d3c29d');
  }

  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const y = head + 0.45;
  const crest = y + 3.5;
  lathe(plain, cx, cz, [[2.25, y], [1.65, crest]], 18, '#c3ac86', { ribs: 9 });
  lathe(plain, cx, cz, [[1.65, crest], [0.01, crest + 0.05]], 18, '#a8957a');
}

export function buildForts(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), rubble: mesher(3) };
  const group = new THREE.Group();
  group.name = 'forts';
  moros(world, m);
  despenaperros(world, m);
  const hill = buildingOf(world, FORT_IDS.sanJose);
  if (hill) sanJose(world, m, hill.p);
  const castle = buildingOf(world, FORT_IDS.galeras);
  if (castle) galeras(world, m, castle);
  const tomb = buildingOf(world, FORT_IDS.ciega);
  if (tomb) torreCiega(world, m, tomb);
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  return group;
}
