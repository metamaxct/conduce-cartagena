// Remates de los edificios notables del casco antiguo (cúpulas, torres, frontones,
// miradores y antepechos), desde data/rooftops.json. Se llama después de planFacades.
import * as THREE from '../vendor/three.module.js';
import { pointInRing } from './world.js';
import { frontages } from './frontage.js';
import { buildingSpan } from './city.js';

// Estos los modela otro módulo.
const SKIP = new Set([0, 2, 8, 9, 120, 402, 450]);
const DIR = { N: [0, -1], NE: [0.707, -0.707], E: [1, 0], SE: [0.707, 0.707], S: [0, 1], SW: [-0.707, 0.707], W: [-1, 0], NW: [-0.707, -0.707] };
const GLASS = '#4d6470';
const DARK = '#2c3236';
const SIGNS = { granhotel: ['Gran Hotel', 'italic 600 64px Georgia, serif'], aduana: ['ADUANA', '600 62px Georgia, serif'], escuelas: ['ESCUELAS MUNICIPALES', '700 38px Georgia, serif'] };

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
// El punto desplazado s metros según u y d según o.
const move = (p, u, s, o, d) => [p[0] + u[0] * s + o[0] * d, p[1] + u[1] * s + o[1] * d];
// Derecha de quien mira la fachada desde la calle.
const rightOf = (o) => [o[1], -o[0]];
const shade = (tone, f) => new THREE.Color(tone).multiplyScalar(f);

// ---- Geometría ----

function piece(building, type) {
  const position = [];
  const color = [];
  const sign = [];
  const uv = [];
  const c = new THREE.Color();
  const tri = (a, b, d, tone) => {
    c.set(tone);
    position.push(...a, ...b, ...d);
    for (let i = 0; i < 3; i++) color.push(c.r, c.g, c.b);
  };
  const quad = (a, b, d, e, tone) => { tri(a, b, d, tone); tri(a, d, e, tone); };
  // Prisma vertical sobre un polígono convexo en planta.
  const prism = (plan, y0, y1, tone) => {
    const low = plan.map(([x, z]) => [x, y0, z]);
    const high = plan.map(([x, z]) => [x, y1, z]);
    plan.forEach((_, i) => {
      const j = (i + 1) % plan.length;
      quad(low[i], low[j], high[j], high[i], tone);
    });
    for (let i = 1; i + 1 < plan.length; i++) {
      tri(high[0], high[i], high[i + 1], tone);
      tri(low[0], low[i], low[i + 1], tone);
    }
  };
  // Tramo de muro entre a y b, desde d0 hasta d1 metros hacia fuera.
  const wall = (a, b, o, d0, d1, y0, y1, tone) =>
    prism([move(a, o, d0, o, 0), move(b, o, d0, o, 0), move(b, o, d1, o, 0), move(a, o, d1, o, 0)], y0, y1, tone);
  const box = (p, o, w, deep, y0, y1, tone) => {
    const u = rightOf(o);
    wall(move(p, u, -w / 2, o, 0), move(p, u, w / 2, o, 0), o, -deep / 2, deep / 2, y0, y1, tone);
  };
  // Sólido de revolución: perfil de pares [radio, altura]. Con 4 lados sale una torre cuadrada.
  const lathe = (p, profile, seg, tone, turn = 0) => {
    const at = ([r, y], j) => {
      const angle = turn + (j / seg) * Math.PI * 2;
      return [p[0] + Math.sin(angle) * r, y, p[1] + Math.cos(angle) * r];
    };
    for (let i = 0; i + 1 < profile.length; i++) {
      for (let j = 0; j < seg; j++) {
        const t = typeof tone === 'function' ? tone(i, j) : tone;
        quad(at(profile[i], j), at(profile[i], j + 1), at(profile[i + 1], j + 1), at(profile[i + 1], j), t);
      }
    }
  };
  // Hueco con arco de medio punto, pegado a un paramento que mira hacia o.
  const arch = (p, o, y, w, h, tone) => {
    const u = rightOf(o);
    const at = (s, v) => { const q = move(p, u, s, o, 0); return [q[0], y + v, q[1]]; };
    const spring = h - w / 2;
    quad(at(-w / 2, 0), at(w / 2, 0), at(w / 2, spring), at(-w / 2, spring), tone);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const b = ((i + 1) / 6) * Math.PI;
      tri(at(0, spring), at((Math.cos(a) * w) / 2, spring + (Math.sin(a) * w) / 2), at((Math.cos(b) * w) / 2, spring + (Math.sin(b) * w) / 2), tone);
    }
  };
  const finial = (p, y, size, tone) => lathe(p, [[size * 0.5, y], [size * 0.25, y + size * 0.4], [size, y + size], [size * 0.7, y + size * 1.6], [0, y + size * 2.4]], 6, tone);
  // Rótulo: cuadrilátero [abajo izq., abajo der., arriba der., arriba izq.] con un trozo del atlas.
  const letters = (corners, name, from = 0, to = 1) => {
    const row = Object.keys(SIGNS).indexOf(name);
    const top = 1 - row / 3;
    const tex = [[from, top - 1 / 3], [to, top - 1 / 3], [to, top], [from, top]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      sign.push(...corners[i]);
      uv.push(...tex[i]);
    }
  };
  return { building, type, position, color, sign, uv, tri, quad, prism, wall, box, lathe, arch, finial, letters };
}

// ---- Planta ----

function outline(building) {
  const ring = building.p;
  const edges = [];
  let total = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) return;
    const d = unit(b[0] - a[0], b[1] - a[1]);
    let o = [d[1], -d[0]];
    if (pointInRing((a[0] + b[0]) / 2 + o[0] * 0.15, (a[1] + b[1]) / 2 + o[1] * 0.15, ring)) o = [-o[0], -o[1]];
    edges.push({ i, a, b, len, d, o, s: total });
    total += len;
  });
  const point = (s) => {
    const t = ((s % total) + total) % total;
    const edge = edges.findLast((e) => e.s <= t);
    return { p: move(edge.a, edge.d, t - edge.s, edge.d, 0), o: edge.o, edge };
  };
  // Punto del contorno más cercano a (x, z).
  const nearest = ([x, z]) => {
    let best;
    for (const e of edges) {
      const t = Math.max(0, Math.min(e.len, (x - e.a[0]) * e.d[0] + (z - e.a[1]) * e.d[1]));
      const p = move(e.a, e.d, t, e.d, 0);
      const gap = Math.hypot(x - p[0], z - p[1]);
      if (!best || gap < best.gap) best = { gap, s: e.s + t, edge: e };
    }
    return best;
  };
  // Trozos rectos entre dos posiciones del contorno, de `step` metros como mucho.
  const cut = (from, to, step) => {
    const out = [];
    let s = from;
    while (to - s > 0.05) {
      const here = point(s + 0.001);
      const t = ((s % total) + total) % total;
      let left = here.edge.s + here.edge.len - t;
      if (left < 0.002) left += here.edge.len;
      const end = Math.min(to, s + left, s + step);
      const a = point(s + 0.001).p;
      const b = point(end - 0.001).p;
      out.push({ a, b, o: here.o, s0: s, s1: end });
      s = end;
    }
    return out;
  };
  return { building, edges, total, point, nearest, cut };
}

const inside = (building, x, z) => pointInRing(x, z, building.p) && !(building.holes ?? []).some((hole) => pointInRing(x, z, hole));
const fits = (plan, [x, z], slack) => inside(plan.building, x, z) || plan.nearest([x, z]).gap <= slack;

// El frente de un rasgo: el más cercano a `at`, el que mira a `side`, el de la foto o el de la calle.
function frontOf(world, plan, n, f) {
  const fronts = frontages(plan.building.p).map((group) => {
    const mine = group.edges.map((e) => plan.edges.find((q) => q.i === e.i));
    const o = unit(mine.reduce((s, e) => s + e.o[0] * e.len, 0), mine.reduce((s, e) => s + e.o[1] * e.len, 0));
    const s0 = mine[0].s;
    const length = group.length;
    return { s0, length, o, mid: plan.point(s0 + length / 2).p, mine };
  });
  if (f.at) {
    const { edge } = plan.nearest(f.at);
    return fronts.find((g) => g.mine.includes(edge));
  }
  const long = fronts.filter((g) => g.length >= 4);
  const streetward = (g) => {
    const road = world.nearestRoad(g.mid[0] + g.o[0] * 6, g.mid[1] + g.o[1] * 6, 2);
    return road && road.d < 14 ? 1 : 0;
  };
  const best = (score) => long.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (f.side) return best((g) => dot(g.o, DIR[f.side]) * 3 + streetward(g) * 0.5 + Math.min(g.length, 30) / 60);
  const photo = long.find((g) => g.mine.some((e) => world.photoEdges?.has(`${n}:${e.i}`)));
  if (photo) return photo;
  const [cx, cz] = plan.building.p.reduce(([a, b], [x, z]) => [a + x / plan.building.p.length, b + z / plan.building.p.length], [0, 0]);
  const road = world.nearestRoad(cx, cz, 12);
  const toward = road ? unit(road.x - cx, road.z - cz) : DIR.S;
  return best((g) => dot(g.o, toward) + Math.min(g.length, 20) / 40);
}

// La esquina pedida. Si es un chaflán corto, su centro.
function cornerOf(plan, f) {
  const ring = plan.building.p;
  const score = f.at ? ([x, z]) => -Math.hypot(x - f.at[0], z - f.at[1]) : (v) => dot(v, DIR[f.side]);
  const vertex = ring.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (f.side && !f.at) {
    const chamfer = plan.edges.find((e) => (e.a === vertex || e.b === vertex) && e.len >= 1 && e.len < 5 && dot(e.o, DIR[f.side]) > 0.7);
    if (chamfer) {
      const p = move(chamfer.a, chamfer.d, chamfer.len / 2, chamfer.d, 0);
      return { p, inward: [-chamfer.o[0], -chamfer.o[1]], o: chamfer.o, chamfer: chamfer.len };
    }
  }
  const i = ring.indexOf(vertex);
  const neighbour = (step) => {
    for (let k = 1; k < ring.length; k++) {
      const q = ring[(i + step * k + ring.length * k) % ring.length];
      if (Math.hypot(q[0] - vertex[0], q[1] - vertex[1]) > 1.5) return unit(q[0] - vertex[0], q[1] - vertex[1]);
    }
    return [0, 0];
  };
  const a = neighbour(-1);
  const b = neighbour(1);
  let inward = unit(a[0] + b[0], a[1] + b[1]);
  if (!pointInRing(vertex[0] + inward[0] * 0.3, vertex[1] + inward[1] * 0.3, ring)) inward = [-inward[0], -inward[1]];
  // La dirección de la fachada más larga de las dos, para orientar las torres.
  const touching = plan.edges.filter((e) => e.a === vertex || e.b === vertex).sort((p, q) => q.len - p.len)[0];
  return { p: vertex, inward, o: touching.o, arms: [a, b] };
}

// Asienta junto a la esquina un círculo (o un cuadrado orientado) sin que vuele más de lo debido.
function seat(plan, corner, radius, square) {
  for (let r = radius; r > 0.6; r *= 0.9) {
    for (let t = 0; t <= radius * 2.5; t += 0.2) {
      const centre = move(corner.p, corner.inward, t, corner.inward, 0);
      const u = rightOf(corner.o);
      const samples = square
        ? [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => move(centre, u, a * r, corner.o, b * r))
        : Array.from({ length: 12 }, (_, k) => [centre[0] + Math.sin((k * Math.PI) / 6) * r, centre[1] + Math.cos((k * Math.PI) / 6) * r]);
      if (samples.every((p) => fits(plan, p, 0.4))) return { centre, r };
    }
  }
  return { centre: move(corner.p, corner.inward, radius, corner.inward, 0), r: 0.6 };
}

// ---- Rasgos ----

function dome(g, plan, f, top) {
  const corner = cornerOf(plan, f);
  const { centre, r } = seat(plan, corner, f.width / 2, false);
  const face = Math.atan2(corner.o[0], corner.o[1]);
  const turn = face + Math.PI / 8;
  const H = f.height;
  const drum = top + H * 0.36;
  g.lathe(centre, [[r, top], [r, drum], [r * 1.12, drum + 0.15], [r * 1.12, drum + 0.4], [r * 0.95, drum + 0.4]], 8, f.colour, turn);
  const apothem = r * Math.cos(Math.PI / 8) + 0.04;
  for (let k = 0; k < 8; k++) {
    const angle = face + (k * Math.PI) / 4;
    const o = [Math.sin(angle), Math.cos(angle)];
    const p = move(centre, o, apothem, o, 0);
    g.box(p, o, r * 0.62, 0.05, top + 0.15, top + 0.65, k % 2 ? '#4f6d8f' : '#a8644e');
    g.arch(move(p, o, 0.05, o, 0), o, top + 0.8, r * 0.36, drum - top - 0.95, GLASS);
  }
  const base = drum + 0.4;
  const rise = H * 0.4;
  const curve = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * 1.25;
    return [r * 0.98 * Math.cos(a), base + (rise * Math.sin(a)) / Math.sin(1.25)];
  });
  g.lathe(centre, curve, 16, (i, j) => shade(f.roof, (i + j) % 2 ? 1.3 : 0.9), turn);
  // Nervios claros sobre las aristas del tambor.
  for (let k = 0; k < 8; k++) {
    const angle = turn + (k * Math.PI) / 4;
    const o = [Math.sin(angle), Math.cos(angle)];
    const u = rightOf(o);
    const at = ([radius, y], s) => { const p = move(centre, u, s, o, radius + 0.07); return [p[0], y, p[1]]; };
    for (let i = 0; i + 1 < curve.length; i++) g.quad(at(curve[i], -0.11), at(curve[i], 0.11), at(curve[i + 1], 0.11), at(curve[i + 1], -0.11), f.colour);
  }
  const lantern = base + rise;
  g.lathe(centre, [[r * 0.4, lantern - 0.1], [r * 0.34, lantern + 0.5], [r * 0.42, lantern + 0.65], [r * 0.3, lantern + 1], [0, lantern + 1.25]], 8, f.colour, turn);
  g.lathe(centre, [[0.09, lantern + 1.2], [0.2, lantern + 1.45], [0.05, lantern + 1.7], [0.04, top + H + 1.2]], 6, f.colour);
}

// Torreón redondo del Gran Hotel: tambor rotulado, anillo, cúpula de escamas y linterna.
function turret(g, plan, f, top) {
  const corner = cornerOf(plan, f);
  const { centre, r } = seat(plan, corner, f.width / 2, false);
  const face = Math.atan2(corner.o[0], corner.o[1]);
  g.lathe(centre, [[r, top], [r, top + 2.8], [r * 1.12, top + 3.1], [r * 1.14, top + 3.5], [r * 0.92, top + 3.6]], 20, f.colour);
  for (let k = -3; k <= 3; k++) {
    const angle = face + k * 0.42;
    const o = [Math.sin(angle), Math.cos(angle)];
    g.arch(move(centre, o, r + 0.03, o, 0), o, top + 0.3, 0.5, 1.15, GLASS);
  }
  const curve = [[r * 0.9, top + 3.6], [r * 0.9, top + 4.2], [r * 0.78, top + 5], [r * 0.58, top + 5.6], [r * 0.35, top + 5.95]];
  g.lathe(centre, curve, 20, (i, j) => shade(f.roof, (i + j) % 2 ? 1.12 : 0.88));
  for (let k = 0; k < 4; k++) {
    const angle = face + (k * Math.PI) / 2;
    const o = [Math.sin(angle), Math.cos(angle)];
    g.box(move(centre, o, r * 0.82, o, 0), o, 1, 0.45, top + 4, top + 5, f.colour);
    g.arch(move(centre, o, r * 0.82 + 0.25, o, 0), o, top + 4.15, 0.55, 0.7, DARK);
  }
  g.lathe(centre, [[r * 0.4, top + 5.9], [r * 0.34, top + 6.8], [r * 0.44, top + 7], [r * 0.2, top + 7.5], [0.1, top + 7.9]], 10, f.colour);
  g.finial(centre, top + 7.8, 0.25, f.roof);
  g.box(centre, corner.o, 0.07, 0.07, top + 8.3, top + f.height + 1.6, DARK);
  g.box(centre, corner.o, 1.1, 0.05, top + f.height + 0.9, top + f.height + 1, DARK);
  if (f.sign) {
    const arc = Math.min(2.1, 6 / r);
    const at = (t, y) => {
      const angle = face + (t - 0.5) * arc;
      return [centre[0] + Math.sin(angle) * (r + 0.05), y, centre[1] + Math.cos(angle) * (r + 0.05)];
    };
    for (let i = 0; i < 8; i++) g.letters([at(i / 8, top + 1.65), at((i + 1) / 8, top + 1.65), at((i + 1) / 8, top + 2.75), at(i / 8, top + 2.75)], f.sign, i / 8, (i + 1) / 8);
  }
}

// Centro y orientación de una torre cuadrada de lado `width` en una esquina.
function towerSite(plan, f) {
  const half = f.width / 2;
  const corner = cornerOf(plan, f);
  const [a, b] = corner.arms;
  // Esquina casi recta: se apoya en las dos fachadas.
  const o = corner.o;
  const u = Math.abs(dot(a, rightOf(o))) > Math.abs(dot(b, rightOf(o))) ? a : b;
  const flush = move(corner.p, u, half, o, -half);
  const samples = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => move(flush, rightOf(o), p * half * 0.97, o, q * half * 0.97));
  if (samples.every((p) => fits(plan, p, 0.4))) return { centre: flush, o, half };
  const { centre, r } = seat(plan, corner, half, true);
  return { centre, o, half: r };
}

const faces = ({ centre, o, half }) => [o, rightOf(o), [-o[0], -o[1]], [-rightOf(o)[0], -rightOf(o)[1]]].map((n) => ({ n, p: move(centre, n, half, n, 0), u: rightOf(n) }));
// Cuerpo o pirámide de base cuadrada: perfil de pares [semilado, altura].
const square = (g, { centre, o }, profile, tone) => g.lathe(centre, profile.map(([h, y]) => [h * Math.SQRT2, y]), 4, tone, Math.atan2(o[0], o[1]) + Math.PI / 4);

function tower(g, site, f, top) {
  const { half } = site;
  const eave = top + f.height - 1.2;
  const brick = '#b5624e';
  square(g, site, [[half, top], [half, eave]], f.colour);
  for (const { n, p, u } of faces(site)) {
    for (const s of [-1, 1]) g.box(move(p, u, s * (half - 0.35), n, 0.04), n, 0.7, 0.12, top, eave, brick);
    g.box(move(p, n, 0.04, n, 0), n, half * 2, 0.12, top + 0.9, top + 1.15, brick);
    g.box(move(p, n, 0.04, n, 0), n, 0.9, 0.06, top + 0.25, top + 0.65, brick);
    for (const k of [-1, 0, 1]) {
      g.arch(move(p, u, k * half * 0.42, n, 0.06), n, top + 1.35, half * 0.38, 1.85, brick);
      g.arch(move(p, u, k * half * 0.42, n, 0.08), n, top + 1.4, half * 0.27, 1.65, DARK);
    }
  }
  square(g, site, [[half, eave], [half + 0.4, eave + 0.05], [half + 0.4, eave + 0.2]], f.colour);
  square(g, site, [[half + 0.4, eave + 0.2], [0, top + f.height + 0.2]], (i, j) => shade(f.roof, j % 2 ? 1 : 0.85));
}

function spire(g, site, base, f) {
  const { centre, o } = site;
  const tip = base + f.height;
  g.lathe(centre, [[f.width, base - 0.2], [f.width * 0.45, base + 0.9], [0.06, base + 1.5], [0.04, tip]], 6, f.colour);
  g.box(centre, o, 0.9, 0.05, tip - 0.75, tip - 0.68, f.colour);
  g.box(centre, rightOf(o), 0.9, 0.05, tip - 0.75, tip - 0.68, f.colour);
  g.finial(centre, tip - 0.4, 0.14, f.colour);
}

function cupola(g, plan, f, top) {
  const corner = cornerOf(plan, f);
  const { centre, r } = seat(plan, corner, f.width / 2, false);
  g.lathe(centre, [[r, top - 0.3], [r, top + 0.6], [r * 1.12, top + 0.75], [r * 0.95, top + 0.85]], 12, f.colour);
  g.lathe(centre, [[r * 0.95, top + 0.85], [r * 0.85, top + 1.35], [r * 0.55, top + 1.75], [r * 0.15, top + f.height]], 12, (i, j) => shade(f.roof, (i + j) % 2 ? 1.1 : 0.85));
  g.finial(centre, top + f.height - 0.05, 0.14, f.roof);
}

// Galería acristalada a lo largo de una línea en planta que sobresale de la fachada.
function gallery(g, line, y0, y1, tone, glass = GLASS) {
  const floors = Math.max(1, Math.round((y1 - y0) / 3.4));
  const high = (y1 - y0) / floors;
  const sides = line.slice(1).map((b, i) => {
    const a = line[i];
    const d = unit(b[0] - a[0], b[1] - a[1]);
    return { a, b, d, o: line.turn > 0 ? [d[1], -d[0]] : [-d[1], d[0]], len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  });
  const slab = (y, h) => {
    for (const { a, b, o } of sides) g.wall(a, b, o, -0.15, 0.1, y, y + h, tone);
    for (let i = 1; i + 1 < line.length; i++) g.tri([line[0][0], y + h, line[0][1]], [line[i][0], y + h, line[i][1]], [line[i + 1][0], y + h, line[i + 1][1]], tone);
  };
  for (let k = 0; k <= floors; k++) slab(y0 + k * high - (k === floors ? 0.2 : 0), 0.2);
  for (let k = 0; k < floors; k++) {
    const base = y0 + k * high + 0.2;
    const ceiling = y0 + (k + 1) * high;
    for (const { a, b, d, o, len } of sides) {
      const band = (y, z, t, out) => {
        const p = move(a, o, out, o, 0);
        const q = move(b, o, out, o, 0);
        g.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], z, q[1]], [p[0], z, p[1]], t);
      };
      band(base, base + 0.8, shade(tone, 0.62), 0);
      band(base + 0.75, base + 0.87, tone, 0.05);
      band(base + 0.8, ceiling - 0.55, glass, -0.02);
      // Cuarterones: un travesaño a dos tercios del cristal.
      if (glass !== GLASS) band(ceiling - 1.15, ceiling - 1.07, tone, 0.04);
      band(ceiling - 0.55, ceiling, shade(tone, 0.85), 0);
      band(ceiling - 0.62, ceiling - 0.52, tone, 0.05);
      const panes = Math.max(1, Math.round(len / 0.75));
      for (let i = 0; i <= panes; i++) {
        const p = move(a, d, (len * i) / panes, o, 0.02);
        g.box(p, o, 0.09, 0.09, base, ceiling, tone);
        // Balaustre entre montantes.
        if (i < panes) g.box(move(p, d, len / panes / 2, o, 0), o, 0.07, 0.05, base, base + 0.75, tone);
      }
    }
  }
}

function mirador(g, world, plan, n, f, top) {
  let line;
  let centre;
  let out;
  if (f.style === 'round') {
    // Arco tangente a las dos fachadas, abombado hacia la calle.
    const corner = cornerOf(plan, f);
    const [a, b] = corner.arms;
    const half = Math.acos(dot(a, b)) / 2;
    const R = 4;
    const bulge = 0.75;
    const tangent = R / Math.tan(half);
    const c = move(corner.p, corner.inward, R / Math.sin(half), corner.inward, 0);
    const ends = [a, b].map((arm) => {
      const touch = move(corner.p, arm, tangent, arm, 0);
      const o = unit(touch[0] - c[0], touch[1] - c[1]);
      return { arm, o, touch };
    });
    const from = Math.atan2(ends[0].o[0], ends[0].o[1]);
    const sweep = Math.atan2(Math.sin(Math.atan2(ends[1].o[0], ends[1].o[1]) - from), Math.cos(Math.atan2(ends[1].o[0], ends[1].o[1]) - from));
    const tail = Math.max(0.5, (f.width - R * Math.abs(sweep)) / 2) + 0.6;
    const wing = ({ arm, o, touch }, d) => move(move(touch, arm, tail, arm, 0), o, d, o, 0);
    const arc = Array.from({ length: 7 }, (_, i) => {
      const angle = from + (sweep * i) / 6;
      return [c[0] + Math.sin(angle) * (R + bulge), c[1] + Math.cos(angle) * (R + bulge)];
    });
    line = [wing(ends[0], -0.1), wing(ends[0], bulge), ...arc, wing(ends[1], bulge), wing(ends[1], -0.1)];
    centre = corner.p;
    out = [-corner.inward[0], -corner.inward[1]];
  } else {
    let width = f.width;
    if (f.where === 'corner') {
      const corner = cornerOf(plan, f);
      [centre, out, width] = [corner.p, corner.o, Math.min(width, (corner.chamfer ?? width) + 0.5)];
    } else {
      const front = frontOf(world, plan, n, f);
      const here = plan.point(f.at ? plan.nearest(f.at).s : front.s0 + front.length / 2);
      [centre, out] = [here.p, here.o];
    }
    const u = rightOf(out);
    line = [[-width / 2, -0.05], [-width / 2 + 0.2, 0.75], [width / 2 - 0.2, 0.75], [width / 2, -0.05]].map(([s, d]) => move(centre, u, s, out, d));
  }
  // Sentido de giro de la línea, para saber qué cara de cada tramo es la de fuera.
  line.turn = Math.sign(dot([line.at(-1)[0] - line[0][0], line.at(-1)[1] - line[0][1]], rightOf(out))) || 1;
  const ground = Math.max(...line.map(([x, z]) => world.heightAt(x, z)), world.heightAt(centre[0] + out[0] * 1.5, centre[1] + out[1] * 1.5), 0.3);
  const y1 = top - 0.35;
  const y0 = Math.max(y1 - f.height, ground + 4);
  gallery(g, line, y0, y1, f.colour, f.glass);
  // Ménsulas bajo el vuelo.
  const u = rightOf(out);
  const deep = f.style === 'round' ? 0.35 : 0.65;
  for (const s of [-1, 0, 1]) {
    const p = move(centre, u, s * 0.9, out, 0);
    const q = move(p, out, deep, out, 0);
    for (const k of [-0.1, 0.1]) {
      const a = move(p, u, k, out, 0);
      const b = move(q, u, k, out, 0);
      g.tri([a[0], y0 - 0.6, a[1]], [a[0], y0, a[1]], [b[0], y0, b[1]], shade(f.colour, 0.85));
    }
    g.quad([p[0] - u[0] * 0.1, y0 - 0.6, p[1] - u[1] * 0.1], [p[0] + u[0] * 0.1, y0 - 0.6, p[1] + u[1] * 0.1], [q[0] + u[0] * 0.1, y0, q[1] + u[1] * 0.1], [q[0] - u[0] * 0.1, y0, q[1] - u[1] * 0.1], f.colour);
  }
}

// Altura relativa (0..1) del hastial según la posición u (0..1) a lo ancho.
const PROFILE = {
  attic: (u) => (u < 0.1 || u > 0.9 ? 0.55 : 0.62 + 0.1 * Math.sin(Math.PI * u)),
  curve: (u) => 0.28 + 0.72 * Math.sin(Math.PI * u) ** 3,
  crest: (u) => 0.18 + 0.6 * Math.exp(-(((u - 0.5) / 0.2) ** 2)) + 0.1 * Math.sin(Math.PI * u * 4) ** 2,
  segmental: (u) => (u < 0.07 || u > 0.93 ? 0.3 : 0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - ((u - 0.5) / 0.43) ** 2))),
  stepped: (u) => (Math.abs(u - 0.5) < 0.2 ? 0.85 : Math.abs(u - 0.5) < 0.36 ? 0.66 : 0.48),
  baroque: (u) => {
    const d = Math.abs(2 * u - 1);
    return d < 0.5 ? 0.72 + 0.28 * Math.cos((d / 0.5) * (Math.PI / 2)) : d < 0.78 ? 0.55 : 0.55 - (d - 0.78);
  },
};

// Escudo: un disco claro con campo rojo y corona.
function shield(g, p, o, y, size) {
  const u = rightOf(o);
  const at = (d, s, v) => { const q = move(p, u, s, o, d); return [q[0], y + v, q[1]]; };
  for (const [d, r, tone] of [[0, size, '#e9e4d6'], [0.03, size * 0.65, '#a8453a'], [0.06, size * 0.3, '#e9e4d6']]) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const b = ((i + 1) / 10) * Math.PI * 2;
      g.tri(at(d, 0, 0), at(d, Math.cos(a) * r * 0.8, Math.sin(a) * r), at(d, Math.cos(b) * r * 0.8, Math.sin(b) * r), tone);
    }
  }
  g.box(move(p, o, 0.05, o, 0), o, size, 0.1, y + size, y + size * 1.35, '#c9a24a');
}

function pediment(g, world, plan, n, f, top) {
  const front = frontOf(world, plan, n, f);
  const mid = front.s0 + front.length / 2;
  const forward = dot(plan.point(mid).edge.d, rightOf(front.o)) > 0;
  const profile = PROFILE[f.style];
  const trim = f.trim ?? shade(f.colour, 1.15);
  // Cada parte: centro y ancho como fracción del frente (vistos desde la calle) y altura relativa.
  const parts = f.parts?.map(([c, w, h]) => ({ from: front.s0 + ((forward ? c : 1 - c) - w / 2) * front.length, width: w * front.length, height: h * f.height }))
    // El ático de Aduanas dobla el chaflán; los demás no pasan de su frente.
    ?? [{ width: f.style === 'attic' ? Math.min(f.width, front.length + 4) : Math.min(f.width, front.length), height: f.height }];
  for (const part of parts) {
    const { width, height } = part;
    const from = part.from ?? mid - width / 2;
    const u = (s) => { const t = (s - from) / width; return forward ? t : 1 - t; };
    for (const { a, b, o, s0, s1 } of plan.cut(from, from + width, width / 24)) {
      const h0 = top + height * profile(u(s0));
      const h1 = top + height * profile(u(s1));
      const p = (q, d, y) => { const r = move(q, o, d, o, 0); return [r[0], y, r[1]]; };
      for (const d of [0.14, -0.3]) g.quad(p(a, d, top), p(b, d, top), p(b, d, h1), p(a, d, h0), f.colour);
      // Moldura que sigue el perfil.
      g.quad(p(a, 0.28, h0), p(b, 0.28, h1), p(b, -0.34, h1), p(a, -0.34, h0), trim);
      g.quad(p(a, 0.28, h0 - 0.25), p(b, 0.28, h1 - 0.25), p(b, 0.28, h1), p(a, 0.28, h0), trim);
      g.quad(p(a, 0.22, top), p(b, 0.22, top), p(b, 0.22, top + 0.22), p(a, 0.22, top + 0.22), trim);
    }
    // Pilastrillas y remates en los arranques y quiebros.
    const marks = f.style === 'stepped' ? [0.02, 0.15, 0.31, 0.69, 0.85, 0.98] : f.style === 'attic' ? [0.02, 0.3, 0.7, 0.98] : [0.02, 0.98];
    for (const t of marks) {
      const s = from + width * (forward ? t : 1 - t);
      const here = plan.point(s);
      const high = top + height * Math.max(profile(t - 0.03), profile(t + 0.03));
      const p = move(here.p, here.o, -0.05, here.o, 0);
      g.box(p, here.o, 0.4, 0.45, top, high + 0.25, trim);
      if (f.style === 'stepped') g.lathe(p, [[0.24, high + 0.25], [0, high + 1.1]], 4, trim);
      else g.finial(p, high + 0.25, 0.2, trim);
    }
    const centre = plan.point(from + width / 2);
    const face = move(centre.p, centre.o, 0.2, centre.o, 0);
    const peak = top + height * profile(0.5);
    if (f.style === 'segmental') shield(g, move(face, centre.o, 0.15, centre.o, 0), centre.o, peak - 0.45, 0.8);
    else if (f.style === 'baroque') g.box(face, centre.o, Math.min(1.1, width / 4), 0.1, top + height * 0.3, top + height * 0.55, GLASS);
    else {
      shield(g, face, centre.o, peak + (f.style === 'attic' ? 0.5 : -0.55), f.style === 'attic' ? 0.55 : 0.4);
      if (f.style !== 'attic') g.finial(move(centre.p, centre.o, -0.05, centre.o, 0), peak, 0.25, trim);
    }
    if (f.sign) {
      const wide = Math.min(width * 0.6, 4.6);
      const y = top + height * (f.style === 'stepped' ? 0.35 : 0.16);
      // El rótulo se parte en trozos para que doble con la fachada en las esquinas.
      const start = from + width / 2 - wide / 2;
      const pieces = plan.cut(start, start + wide, wide / 8);
      // En el quiebro los dos trozos se juntan en la bisectriz, para que no quede una rendija.
      const out = (q, o, other) => {
        const n = other && Math.hypot(other.o[0] + o[0], other.o[1] + o[1]) > 0.1 ? unit(other.o[0] + o[0], other.o[1] + o[1]) : o;
        return move(q, n, 0.31 / (n[0] * o[0] + n[1] * o[1]), n, 0);
      };
      pieces.forEach(({ a, b, o, s0, s1 }, i) => {
        const [pa, pb] = [out(a, o, pieces[i - 1]), out(b, o, pieces[i + 1])];
        const at = (q, v) => [q[0], v, q[1]];
        const [left, right] = forward ? [pa, pb] : [pb, pa];
        const u0 = forward ? (s0 - start) / wide : 1 - (s1 - start) / wide;
        const u1 = u0 + (s1 - s0) / wide;
        g.letters([at(left, y), at(right, y), at(right, y + wide / 5), at(left, y + wide / 5)], f.sign, u0, u1);
      });
    }
  }
}

function balustrade(g, world, plan, n, f, top) {
  let runs = [[0, plan.total]];
  if (f.side) {
    const front = frontOf(world, plan, n, f);
    runs = [[front.s0, front.s0 + front.length]];
  }
  const H = f.height;
  const tone = f.colour;
  const style = f.style;
  for (const [from, to] of runs) {
    for (const { a, b, o } of plan.cut(from, to, 3)) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const d = unit(b[0] - a[0], b[1] - a[1]);
      const along = (s, out = -0.15) => move(a, d, s, o, out);
      if (style === 'stone') {
        g.wall(a, b, o, -0.3, 0, top, top + 0.18, tone);
        g.wall(a, b, o, -0.32, 0.02, top + H - 0.16, top + H, tone);
        for (let s = 0.4; s < len - 0.2; s += 0.42) g.lathe(along(s), [[0.07, top + 0.18], [0.13, top + 0.42], [0.06, top + H - 0.16]], 4, tone);
        g.box(along(0.2), o, 0.4, 0.4, top, top + H + 0.15, tone);
        g.finial(along(0.2), top + H + 0.15, 0.2, '#4b5054');
      } else if (style === 'iron') {
        for (const y of [0.45, H]) g.wall(a, b, o, -0.18, -0.12, top + y - 0.05, top + y, tone);
        for (let s = 0.4; s < len; s += 0.4) {
          const p = along(s - 0.025);
          const q = along(s + 0.025);
          g.quad([p[0], top, p[1]], [q[0], top, q[1]], [q[0], top + H, q[1]], [p[0], top + H, p[1]], tone);
        }
        g.box(along(0.2), o, 0.35, 0.35, top, top + H + 0.15, '#d8cdb0');
      } else if (style === 'steel') {
        g.wall(a, b, o, -0.2, 0, top, top + H, tone);
      } else {
        const body = style === 'crests' ? H * 0.45 : H - 0.15;
        g.wall(a, b, o, -0.3, 0, top, top + body, tone);
        // El alero de Aguirre vuela más que los demás.
        g.wall(a, b, o, -0.34, style === 'eaves' ? 0.38 : 0.06, top + (style === 'eaves' ? 0 : body), top + (style === 'eaves' ? 0.2 : body + 0.15), shade(tone, 1.12));
        if (style === 'crests') {
          g.box(along(0.2), o, 0.28, 0.3, top, top + H * 0.75, tone);
          g.lathe(along(0.2), [[0.18, top + H * 0.75], [0, top + H]], 4, tone);
          // Copete curvo en medio del tramo.
          const wide = Math.min(1.5, len * 0.55);
          const at = (s, y) => { const p = along(len / 2 + s, -0.08); return [p[0], y, p[1]]; };
          const base = top + body + 0.15;
          for (let i = 0; i < 6; i++) {
            const x0 = (i / 6 - 0.5) * wide;
            const x1 = ((i + 1) / 6 - 0.5) * wide;
            const h = (x) => base + (H * 0.85 - body) * Math.cos((x / wide) * Math.PI);
            g.quad(at(x0, base), at(x1, base), at(x1, h(x1)), at(x0, h(x0)), shade(tone, 1.08));
          }
        } else if (len > 1) {
          g.box(along(0.2), o, 0.35, 0.4, top, top + H + 0.1, tone);
        }
      }
    }
  }
}

// Cubierta de teja a cuatro aguas sobre las alas que rodean los patios.
function tiledRoof(g, plan, f, top) {
  const { building } = plan;
  const deep = 6;
  // Anillo retranqueado `deep` metros hacia el interior del edificio.
  const inset = (ring) => {
    const normals = ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const d = unit(b[0] - a[0], b[1] - a[1]);
      const m = [(a[0] + b[0]) / 2 - d[1] * 0.2, (a[1] + b[1]) / 2 + d[0] * 0.2];
      return inside(building, m[0], m[1]) ? [-d[1], d[0]] : [d[1], -d[0]];
    });
    return ring.map((v, i) => {
      const a = normals[(i + ring.length - 1) % ring.length];
      const b = normals[i];
      const k = deep / Math.max(0.4, 1 + dot(a, b));
      return [v[0] + (a[0] + b[0]) * k, v[1] + (a[1] + b[1]) * k];
    });
  };
  const rings = [building.p, ...(building.holes ?? [])];
  const ridges = rings.map(inset);
  const eave = top + 0.3;
  const ridge = top + f.height;
  rings.forEach((ring, r) => {
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const b = ring[j];
      const [c, d] = [ridges[r][j], ridges[r][i]];
      g.quad([a[0], eave, a[1]], [b[0], eave, b[1]], [c[0], ridge, c[1]], [d[0], ridge, d[1]], shade(f.roof, i % 2 ? 1 : 0.9));
      g.quad([a[0], top, a[1]], [b[0], top, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], f.colour);
      // Buhardillas.
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir = unit(b[0] - a[0], b[1] - a[1]);
      const toward = unit(d[0] - a[0], d[1] - a[1]);
      let into = [-dir[1], dir[0]];
      if (dot(into, toward) < 0) into = [dir[1], -dir[0]];
      const o = [-into[0], -into[1]];
      for (let s = 9; s < len - 8; s += 8) {
        const p = move(a, dir, s, into, 2.6);
        const y = eave + (2.6 / deep) * (ridge - eave);
        g.box(p, o, 1.5, 1.8, y - 0.8, y + 1, f.colour);
        g.arch(move(p, o, 0.93, o, 0), o, y, 0.7, 0.9, DARK);
        const u = rightOf(o);
        const at = (x, z, h) => { const q = move(p, u, x, o, z); return [q[0], h, q[1]]; };
        for (const side of [-1, 1]) g.quad(at(side * 0.95, 1.1, y + 0.95), at(0, 1.1, y + 1.55), at(0, -1.2, y + 1.55), at(side * 0.95, -1.2, y + 0.95), shade(f.roof, 0.8));
        g.tri(at(-0.75, 0.9, y + 1), at(0.75, 0.9, y + 1), at(0, 0.9, y + 1.5), f.colour);
      }
    });
  });
  const flat = ridges.map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const all = flat.flat();
  for (const face of THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
    g.tri(...face.map((i) => [all[i].x, ridge, all[i].y]), shade(f.roof, 1.1));
  }
}

// Una pieza por rasgo, sin materiales. `base` es la cornisa del edificio.
export function rooftopParts(world, spec) {
  const out = [];
  for (const { building: n, features } of spec) {
    const building = world.data.buildings[n];
    if (!building || SKIP.has(n) || world.industrial?.has(n)) continue;
    const plan = outline(building);
    const { top } = buildingSpan(world, building);
    for (const f of features) {
      const g = piece(n, f.type);
      g.base = top;
      if (f.type === 'dome') dome(g, plan, f, top);
      else if (f.type === 'turret') turret(g, plan, f, top);
      else if (f.type === 'tower') tower(g, towerSite(plan, f), f, top);
      else if (f.type === 'spire') {
        // La aguja va encima de la torre que comparte su esquina.
        const under = features.find((t) => t.type === 'tower' && t.side === f.side);
        spire(g, towerSite(plan, under ?? f), top + (under?.height ?? 0), f);
      } else if (f.type === 'cupola') cupola(g, plan, f, top);
      else if (f.type === 'mirador') mirador(g, world, plan, n, f, top);
      else if (f.type === 'pediment') pediment(g, world, plan, n, f, top);
      else if (f.type === 'balustrade') balustrade(g, world, plan, n, f, top);
      else if (f.type === 'tiled-roof') tiledRoof(g, plan, f, top);
      out.push(g);
    }
  }
  return out;
}

function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const g = canvas.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#4a4438';
  Object.values(SIGNS).forEach(([text, font], row) => {
    g.font = font;
    g.fillText(text, 256, row * 128 + 64, 500);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function mesh(attributes, material) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, values, size] of attributes) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export function buildRooftops(world, spec) {
  const parts = rooftopParts(world, spec);
  const join = (key) => parts.flatMap((p) => p[key]);
  const group = new THREE.Group();
  group.add(mesh([['position', join('position'), 3], ['color', join('color'), 3]], new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // Los rótulos necesitan un lienzo: en las pruebas con node no se dibujan.
  if (typeof document !== 'undefined') {
    group.add(mesh([['position', join('sign'), 3], ['uv', join('uv'), 2]], new THREE.MeshLambertMaterial({ map: signTexture(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })));
  }
  return group;
}
