// Plaza de toros sobre el Anfiteatro Romano, ascensor panorámico, ARQUA y auditorio El Batel,
// sobre sus huellas de OpenStreetMap. Formas aproximadas a partir de fotos de Wikimedia Commons y
// de la ortofoto PNOA del IGN; ninguna imagen va en el juego.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';
import { mesher, quad, frame, centroid, edgesOf, wall, box, slab, opening, cap, lathe, noise, textures } from './landmarks-kit.js';

export const PLACE_IDS = {
  bullring: 'w1258302849', // cuerpo de la portada de la plaza de toros
  lift: 'w276569228',
  arquaStreet: 'w226768566', // barra larga junto al paseo
  arquaDock: 'w226768567', // cuerpo quebrado del lado del muelle
  batel: 'w84541151',
  batelWest: 'w263802589',
  batelEast: 'w263802588',
};

// El ruedo no tiene huella de edificio: círculo ajustado a sus muros (OSM w992923335 y w1258302848).
// Ángulos en grados desde el este hacia el sur. El muro va de `from` restando `span`; el hueco es el suroeste.
const RING = { x: 426.8, z: -71.2, r: 34.3, from: 101, span: 302, pieces: 60 };
// Restos del anfiteatro al sureste, fuera del ruedo (OSM w120426599).
const RUIN = [[446.5, -30.8], [463.6, -34.5], [471.5, -45.7], [475.9, -53.8], [479.2, -60], [475, -62], [468.1, -57.7], [459.2, -44], [451.1, -37], [445.6, -33.2]];
// La arena romana, ovalada, dentro del ruedo: semiejes y giro del eje mayor (inventados).
const OVAL = { a: 21, b: 15, turn: -45, pieces: 48 };
// Final de la pasarela en el cerro del castillo (nodo del camino de OSM).
const BRIDGE_END = [333.6, -4.6];
// Mástiles con banderas en la explanada del ARQUA.
const FLAGS = [[298, 256, '#c8232c', '#f2c230'], [301.5, 256, '#9b1b3a', '#9b1b3a'], [305, 256, '#1f3f8f', '#1f3f8f']];

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const footprint = (world, id) => world.data.buildings[indexOf(world, id)]?.p;
const ground = (world, x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
const lowest = (world, ring) => Math.min(...ring.map(([x, z]) => ground(world, x, z)));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at = ([x, z], y) => [x, y, z];
const rad = (deg) => (deg * Math.PI) / 180;
const polar = (r, deg) => [RING.x + Math.cos(rad(deg)) * r, RING.z + Math.sin(rad(deg)) * r];

export function placeBuildings(world) {
  return new Set(Object.values(PLACE_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

// Puntos cada `every` metros de un segmento.
function along(a, b, every) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
  return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
}

const roadNear = (world, [x, z], r) => world.onRoad(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => world.onRoad(x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r));

// Muretes de las ruinas (anfiteatro y arena ovalada), ya sin los tramos que tocan la calzada.
function ruinWalls(world) {
  const out = [];
  const add = (a, b, height) => {
    if (!along(a, b, 0.8).some((p) => roadNear(world, p, 1.4))) out.push({ a, b, height });
  };
  RUIN.forEach((a, i) => {
    const pieces = along(a, RUIN[(i + 1) % RUIN.length], 2.5);
    for (let k = 0; k + 1 < pieces.length; k++) add(pieces[k], pieces[k + 1], 0.9 + noise(i * 2.3, k * 5.1) * 1.7);
  });
  // Muros radiales de las bóvedas, entre el borde exterior (índices 0-4) y el interior (6-9).
  for (const [i, j] of [[1, 8], [2, 7], [3, 6]]) add(RUIN[i], RUIN[j], 1.1);

  const turn = rad(OVAL.turn);
  const point = (k) => {
    const t = (k / OVAL.pieces) * Math.PI * 2;
    const u = Math.cos(t) * OVAL.a;
    const v = Math.sin(t) * OVAL.b;
    return [RING.x + u * Math.cos(turn) - v * Math.sin(turn), RING.z + u * Math.sin(turn) + v * Math.cos(turn)];
  };
  for (let k = 0; k < OVAL.pieces; k++) {
    // Dos accesos en los extremos del eje mayor y algún tramo perdido.
    if (k % (OVAL.pieces / 2) < 2 || noise(k, 7.7) < 0.12) continue;
    add(point(k), point(k + 1), 1.1 + noise(k * 1.3, 2) * 0.8);
  }
  return out;
}

const SHORING = [99, -197, -176, -108, -95];

// El eje de la pasarela, desde el centro de la torre hasta el cerro.
function liftLayout(world) {
  const ring = footprint(world, PLACE_IDS.lift);
  if (!ring) return null;
  const c = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  const r = ring.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / ring.length;
  const length = Math.hypot(BRIDGE_END[0] - c[0], BRIDGE_END[1] - c[1]);
  const u = [(BRIDGE_END[0] - c[0]) / length, (BRIDGE_END[1] - c[1]) / length];
  return { ring, c, r, u, v: [-u[1], u[0]], length, deck: ground(world, ...BRIDGE_END) + 0.3, base: lowest(world, ring) - 0.5 };
}

// Marca las huellas como sólidas y pone los obstáculos de lo que no es un edificio.
export function solidPlaces(world) {
  for (const i of placeBuildings(world)) world.data.buildings[i].solid = true;
  // El ruedo entero, hueco incluido: el muro, las galerías y el derrumbe no se cruzan.
  for (let deg = 0; deg < 360; deg += 3) world.addObstacle(...polar(RING.r - 2.8, deg), 3.2);
  for (const deg of SHORING) for (const d of [-1.5, 0, 1.5]) world.addObstacle(...polar(RING.r + 1.1, deg + d), 1);
  for (const { a, b } of ruinWalls(world)) for (const p of along(a, b, 1)) world.addObstacle(...p, 0.9);
  const lift = liftLayout(world);
  // Junto al cerro la pasarela queda a ras de suelo.
  if (lift) {
    for (let s = lift.r; s <= lift.length + 1; s += 1) {
      const p = [lift.c[0] + lift.u[0] * s, lift.c[1] + lift.u[1] * s];
      if (lift.deck - ground(world, ...p) < 4.5) for (const side of [-1.3, 0, 1.3]) world.addObstacle(p[0] + lift.v[0] * side, p[1] + lift.v[1] * side, 0.9);
    }
  }
  for (const [x, z] of FLAGS) world.addObstacle(x, z, 0.4);
  const portal = arquaPortal(world);
  if (portal) for (let s = 0.4; s < portal.len; s += 0.8) {
    const p = portal.f.at(s, 0, 0.5);
    world.addObstacle(p[0], p[2], 0.8);
  }
}

// Barra de sección cuadrada entre dos puntos [x, y, z].
function beam(m, p, q, half, col) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(d);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize().multiplyScalar(half);
  const v = d.clone().cross(u).normalize().multiplyScalar(half);
  const corner = (o, a, b) => [o[0] + u.x * a + v.x * b, o[1] + u.y * a + v.y * b, o[2] + u.z * a + v.z * b];
  const around = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  around.forEach(([a, b], i) => {
    const [c, e] = around[(i + 1) % 4];
    quad(m, corner(p, a, b), corner(p, c, e), corner(q, c, e), corner(q, a, b), col);
  });
}

// Franjas horizontales y verticales de un paño.
function bands(m, f, s0, s1, y0, y1, step, colours, t = 0) {
  for (let k = 0, y = y0; y < y1 - 0.01; k++, y += step) wall(m, f, s0, s1, y, Math.min(y1, y + step), colours[k % colours.length], t);
}
function ribs(m, f, s0, s1, y0, y1, step, colours, t = 0) {
  for (let k = 0, s = s0; s < s1 - 0.01; k++, s += step) wall(m, f, s, Math.min(s1, s + step), y0, y1, colours[k % colours.length], t);
}

const STONE = '#c3a06e';
const TRIM = '#dcc9a2';
const WHITE = '#e6e0d2';
const RED = '#9c4634';
const HOLE = '#2b241d';
const SHORE = '#a8452f';

// Ruedo en ruina y restauración: muro exterior con dos filas de ventanas, grada baja de piedra,
// galería alta encalada y los apeos de acero rojo.
function bullring(c) {
  const { world, m: { ashlar, plain, rubble } } = c;
  const { r, from, span, pieces } = RING;
  const floor = ground(world, RING.x, RING.z);
  const step = span / pieces;
  const inner = r - 5.5;
  const gallery = r - 4.2;
  const back = r - 0.9;
  for (let i = 0; i < pieces; i++) {
    const a0 = from - i * step;
    const a1 = a0 - step;
    const mid = a0 - step / 2;
    const [p, q] = [polar(r, a0), polar(r, a1)];
    const probes = [r + 0.5, r, inner].flatMap((d) => [polar(d, a0), polar(d, a1)]);
    const base = Math.min(...probes.map((s) => ground(world, ...s))) - 0.8;
    const outside = Math.max(ground(world, ...p), ground(world, ...q));
    // Los extremos rotos bajan en escalones; el lado del cerro está mellado.
    const broken = Math.min(1, 0.4 + Math.min(i, pieces - 1 - i) / 9);
    const ragged = mid < -115 ? noise(i, 3.3) * 2.4 : 0;
    const top = Math.max(floor + 11.5 * broken - ragged, outside + 1.6);

    quad(ashlar, at(p, base), at(q, base), at(q, top), at(p, top), STONE);
    quad(ashlar, at(polar(back, a0), base), at(polar(back, a1), base), at(polar(back, a1), top), at(polar(back, a0), top), '#b8996b');
    quad(plain, at(p, top), at(q, top), at(polar(back, a1), top), at(polar(back, a0), top), TRIM);

    const side = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const out = [Math.cos(rad(mid)), Math.sin(rad(mid))];
    const f = frame(p, [(q[0] - p[0]) / side, (q[1] - p[1]) / side], out);
    const covered = mid > -34 && mid < 14; // tras el cuerpo de la portada
    if (!covered) {
      for (const y of [floor + 5.2, floor + 8.4]) if (y > outside + 0.4 && y + 1.9 < top) opening(plain, f, side / 2 - 0.4, side / 2 + 0.4, y, y + 1.4, 0.06, HOLE, true);
      if (i % 2 === 0 && outside < floor + 0.6) opening(plain, f, side / 2 - 0.9, side / 2 + 0.9, base + 0.3, floor + 3.2, 0.07, '#6f5a40', true);
      if (broken === 1) box(plain, f, 0, side, top - 0.7, top - 0.35, 0, 0.2, TRIM);
    }

    // Hacia el ruedo: muro bajo con vomitorios, forjado y galería encalada.
    const [d, e] = [polar(inner, a0), polar(inner, a1)];
    const deck = floor + 4;
    quad(ashlar, at(d, base), at(e, base), at(e, deck), at(d, deck), '#b99863');
    quad(plain, at(d, deck), at(e, deck), at(polar(back, a1), deck), at(polar(back, a0), deck), '#a89a80');
    const chord = Math.hypot(e[0] - d[0], e[1] - d[1]);
    const face = frame(d, [(e[0] - d[0]) / chord, (e[1] - d[1]) / chord], [-out[0], -out[1]]);
    if (i % 5 === 2) opening(plain, face, chord / 2 - 0.9, chord / 2 + 0.9, floor - 0.2, floor + 2.9, 0.06, HOLE, true);
    const crown = Math.min(top - 0.8, floor + 9);
    if (crown > deck + 1.5 && broken > 0.7) {
      const [g, h] = [polar(gallery, a0), polar(gallery, a1)];
      quad(plain, at(g, deck), at(h, deck), at(h, crown), at(g, crown), WHITE);
      const arc = Math.hypot(h[0] - g[0], h[1] - g[1]);
      const white = frame(g, [(h[0] - g[0]) / arc, (h[1] - g[1]) / arc], [-out[0], -out[1]]);
      if (crown > deck + 3) opening(plain, white, 0.5, arc - 0.5, deck + 1, deck + 2.9, 0.06, '#4a4238');
      box(plain, white, 0, arc, crown, crown + 0.3, -0.2, 0.2, TRIM);
      // El tramo sur conserva la cubierta.
      if (mid > 35) quad(plain, at(g, crown + 0.3), at(h, crown + 0.3), at(polar(back, a1), crown + 0.8), at(polar(back, a0), crown + 0.8), '#ded9ce');
    }
    // Testeros de las roturas.
    if (i === 0 || i === pieces - 1) {
      const angle = i === 0 ? a0 : a1;
      quad(rubble, at(polar(inner, angle), base), at(polar(r, angle), base), at(polar(r, angle), top), at(polar(inner, angle), floor + 4), '#a98558');
    }
  }

  // El derrumbe del suroeste: mampostería suelta.
  for (let deg = from + 2; deg < 360 + from - span - 2; deg += 5) {
    const [p, q] = [polar(r - 3, deg), polar(r - 3, deg + 5)];
    const heights = [ground(world, ...p), ground(world, ...q)];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const f = frame(p, [(q[0] - p[0]) / length, (q[1] - p[1]) / length], [Math.cos(rad(deg)), Math.sin(rad(deg))]);
    box(rubble, f, 0, length, Math.min(...heights) - 0.6, Math.max(...heights) + 0.8 + noise(deg, 1) * 2.2, -1, 1, '#a58a64');
  }

  // Apeos: parejas de pies derechos con travesaños y cruces.
  for (const deg of SHORING) {
    const feet = [-2.2, 0, 2.2].map((d) => [polar(r + 0.25, deg + d), polar(r + 1.7, deg + d)]);
    const base = Math.min(...feet.flat().map((s) => ground(world, ...s))) - 0.5;
    const high = Math.max(floor + 9, ...feet.flat().map((s) => ground(world, ...s) + 3));
    const levels = [0.35, 0.65, 1].map((t) => base + (high - base) * t);
    feet.forEach(([near, far], k) => {
      beam(plain, at(near, base), at(near, high), 0.12, SHORE);
      beam(plain, at(far, base), at(far, high), 0.12, SHORE);
      levels.forEach((y) => beam(plain, at(near, y), at(far, y), 0.1, SHORE));
      if (!k) return;
      levels.forEach((y) => beam(plain, at(feet[k - 1][1], y), at(far, y), 0.1, SHORE));
      beam(plain, at(feet[k - 1][1], levels[0]), at(far, levels[1]), 0.07, SHORE);
    });
  }

  for (const { a, b, height } of ruinWalls(world)) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const heights = [a, mix(a, b, 0.5), b].map((p) => ground(world, ...p));
    box(rubble, frame(a, u, [-u[1], u[0]]), 0, length, Math.min(...heights) - 0.6, Math.max(...heights) + height, -0.4, 0.4, '#ab8f66');
  }
}

// La portada blanca y rojiza de 1854, con tres arcos, balcones y el remate escalonado.
function portada(c, ring) {
  const { world, m: { ashlar, plain } } = c;
  const floor = ground(world, RING.x, RING.z);
  const base = lowest(world, ring) - 0.8;
  const top = floor + 12;
  const edges = edgesOf(ring);
  const front = edges.filter((e) => e.out[0] > 0.7).sort((a, b) => b.len - a.len)[0];
  for (const e of edges) {
    wall(ashlar, e.f, 0, e.len, base, floor + 4.6, '#c9b695');
    wall(plain, e.f, 0, e.len, floor + 4.6, top, e === front ? WHITE : '#d3c8b2');
    box(plain, e.f, 0, e.len, floor + 4.5, floor + 4.8, 0, 0.18, TRIM);
    box(plain, e.f, 0, e.len, top - 0.35, top + 0.35, -0.2, 0.25, RED);
  }
  cap(plain, ring, top, '#a8907a');
  if (!front) return null;
  const { f, len } = front;
  const arched = (s, w, y0, y1, col, t = 0.08) => opening(plain, f, s - w / 2, s + w / 2, y0, y1, t, col, true);
  const mid = len / 2;
  for (const d of [-5.4, 0, 5.4]) {
    arched(mid + d, 3.8, base + 0.3, floor + 4.35, TRIM, 0.06);
    arched(mid + d, 3.1, base + 0.3, floor + 4, '#6d3f2b', 0.1);
    arched(mid + d, 2.1, floor + 5, floor + 8, RED, 0.06);
    arched(mid + d, 1.5, floor + 5, floor + 7.7, HOLE, 0.1);
    box(plain, f, mid + d - 1.3, mid + d + 1.3, floor + 4.8, floor + 5.05, 0, 0.35, TRIM);
    box(plain, f, mid + d - 1.3, mid + d + 1.3, floor + 5.85, floor + 5.95, 0.28, 0.34, '#4a4440');
    for (const s of [-0.45, 0.45]) arched(mid + d + s, 0.55, floor + 9.2, floor + 10.5, HOLE);
  }
  for (const s of [2.2, len - 2.2]) {
    arched(s, 1.5, base + 0.3, floor + 2.9, '#6d3f2b');
    for (const y of [floor + 6, floor + 9.2]) for (const d of [-0.45, 0.45]) arched(s + d, 0.55, y, y + 1.3, HOLE);
  }
  for (const d of [-len / 2 + 0.2, -8.4, -2.7, 2.7, 8.4, len / 2 - 0.2]) box(plain, f, mid + d - 0.22, mid + d + 0.22, floor + 4.8, top - 0.3, 0, 0.16, RED);
  for (const [half, y0, y1] of [[6, top + 0.35, top + 1.4], [4.4, top + 1.4, top + 2.4], [2.4, top + 2.4, top + 3.1]]) {
    box(plain, f, mid - half, mid + half, y0, y1, -0.3, 0.12, WHITE);
    box(plain, f, mid - half - 0.2, mid + half + 0.2, y1 - 0.15, y1 + 0.1, -0.35, 0.2, RED);
  }
  for (const s of [0.4, 6.5, len - 6.5, len - 0.4]) box(plain, f, s - 0.25, s + 0.25, top + 0.35, top + 1.7, -0.4, 0.1, TRIM);
  const p = f.at(mid, top + 1.35, 0.24);
  return { text: 'PLAZA DE TOROS', x: p[0], y: p[1], z: p[2], angle: Math.atan2(front.out[0], front.out[1]), width: 7.6, height: 1.5, colour: '#5a3226' };
}

const STEEL = '#8d949a';
const BRIGHT = '#cfd4d7';
const TRUSS = '#5b554d';

// Torre cilíndrica de chapa calada con la linterna de aros arriba y la pasarela de celosía.
function lift(c, layout) {
  const { world, m: { plain, veil } } = c;
  const { c: [cx, cz], r, u, v, length, deck, base } = layout;
  const street = ground(world, cx + r + 1, cz);
  const lobby = street + 4.2;
  const drum = (y0, y1, radius, col, m = plain, seg = 20) => lathe(m, cx, cz, [[radius, y0], [radius, y1]], seg, col);
  const disc = (y, radius, col) => lathe(plain, cx, cz, [[radius, y], [0.01, y]], 20, col);

  drum(base, lobby, r, STEEL);
  drum(lobby - 0.35, lobby, r + 0.12, '#565c62');
  drum(street + 3, street + 3.6, r + 0.04, '#2f4f7a');
  // Puerta hacia la calle Gisbert (este).
  const door = frame([cx + r - 0.05, cz + 1], [0, -1], [1, 0]);
  box(plain, door, 0.1, 1.9, base, street + 2.7, 0, 0.14, '#2e3439');
  disc(lobby, r, '#6b7176');

  drum(lobby, deck, 1.25, '#464c52', plain, 10);
  drum(lobby, deck, r - 0.12, '#9a9385', veil);
  const posts = Array.from({ length: 16 }, (_, k) => [cx + Math.sin((k / 16) * Math.PI * 2) * (r - 0.06), cz + Math.cos((k / 16) * Math.PI * 2) * (r - 0.06)]);
  for (const p of posts) beam(plain, at(p, lobby), at(p, deck), 0.07, STEEL);
  for (let y = lobby + 3.2; y < deck - 1; y += 3.2) drum(y, y + 0.18, r, BRIGHT);

  // Linterna: aros y montantes claros sobre la parada de arriba.
  drum(deck - 0.35, deck, r + 0.15, '#565c62');
  disc(deck, r + 0.15, '#6b7176');
  drum(deck, deck + 3, 1.25, '#5d7585', plain, 10);
  disc(deck + 3, 1.35, STEEL);
  for (const p of posts) beam(plain, at(p, deck), at(p, deck + 11), 0.08, BRIGHT);
  for (const y of [3, 5.6, 8.2, 10.8]) drum(deck + y, deck + y + 0.22, r + 0.03, BRIGHT);
  beam(plain, [cx, deck + 3, cz], [cx, deck + 14.5, cz], 0.07, '#6b7176');

  // Celosía a ambos lados del tablero: hasta el cerro y un mirador corto al otro lado.
  const span = (s0, s1) => {
    const point = (s, side, y) => [cx + u[0] * s + v[0] * side, y, cz + u[1] * s + v[1] * side];
    const f = frame([cx, cz], u, v);
    box(plain, f, s0, s1, deck - 0.3, deck, -1.2, 1.2, '#77716a');
    const n = Math.max(1, Math.round((s1 - s0) / 2.6));
    for (const side of [-1.25, 1.25]) {
      for (const y of [deck - 0.15, deck + 2.7]) beam(plain, point(s0, side, y), point(s1, side, y), 0.13, TRUSS);
      for (let k = 0; k <= n; k++) {
        const s = s0 + ((s1 - s0) * k) / n;
        beam(plain, point(s, side, deck - 0.15), point(s, side, deck + 2.7), 0.09, TRUSS);
        if (k < n) {
          const next = s0 + ((s1 - s0) * (k + 1)) / n;
          beam(plain, point(s, side, k % 2 ? deck + 2.7 : deck - 0.15), point(next, side, k % 2 ? deck - 0.15 : deck + 2.7), 0.09, TRUSS);
        }
      }
      // Barandilla de lamas.
      for (let s = s0 + 0.3; s < s1; s += 0.65) beam(plain, point(s, side * 0.96, deck), point(s, side * 0.96, deck + 1.1), 0.035, '#8a7a62');
    }
  };
  span(r, length);
  span(-r - 4.5, -r);
}

const PINK = '#cc9c80';
const LOUVRES = ['#62666a', '#3a3f44'];

// La embocadura de la entrada, en el testero este de la barra larga.
function arquaPortal(world) {
  const ring = footprint(world, PLACE_IDS.arquaStreet);
  return ring && edgesOf(ring).filter((e) => e.out[0] > 0.9).sort((a, b) => b.len - a.len)[0];
}

// Barra de hormigón rosado con el nombre en letras grandes y cuerpo quebrado de vidrio y lamas.
function arqua(c) {
  const { world, m: { ashlar, plain } } = c;
  const street = footprint(world, PLACE_IDS.arquaStreet);
  const dock = footprint(world, PLACE_IDS.arquaDock);
  let sign = null;
  if (street) {
    const floor = ground(world, ...centroid(street));
    const base = lowest(world, street) - 0.6;
    const top = floor + 6.6;
    for (const e of edgesOf(street)) {
      wall(ashlar, e.f, 0, e.len, base, top, PINK);
      box(plain, e.f, 0, e.len, top, top + 0.2, -0.3, 0.08, '#a9a49a');
    }
    cap(plain, street, top, '#bdb6a8');
    // Lucernario corrido y casetones de la cubierta.
    const roof = frame([312, 242.9], [0.9988, -0.0485], [0.0485, 0.9988]);
    box(plain, roof, 0, 108, top, top + 0.55, 0, 1.8, '#928d83');
    box(plain, roof, 25, 39, top, top + 1.4, -5, -1.5, '#d3cdbf');
    box(plain, roof, 75, 78.5, top, top + 0.9, -5, -2, '#4b4a46');
    const south = edgesOf(street).filter((e) => e.out[1] > 0.9).sort((a, b) => b.len - a.len)[0];
    if (south) {
      wall(plain, south.f, 4, south.len - 4, base, floor + 0.35, '#8d8780', 0.04);
      // Las letras van de oeste a este vistas desde la explanada.
      const p = mix([south.a[0], south.a[1]], south.b, 0.5);
      sign = { text: 'MUSEO NACIONAL DE ARQUEOLOGÍA SUBACUÁTICA', x: p[0] + south.out[0] * 0.15, y: floor + 1.45, z: p[1] + south.out[1] * 0.15, angle: Math.atan2(south.out[0], south.out[1]), width: 84, height: 2.2, colour: '#e9e7e1', clear: true };
    }
    const portal = arquaPortal(world);
    if (portal) {
      const { f, len } = portal;
      wall(plain, f, 1.6, len - 1.6, base, floor + 5.4, '#52707f', 0.06);
      for (let s = 2.4; s < len - 1.7; s += 1.4) box(plain, f, s, s + 0.08, base, floor + 5.4, 0.06, 0.12, '#c4c9cb');
      slab(ashlar, f, [[0, base], [1, base], [1.9, floor + 5.5], [len - 1.5, floor + 6.3], [len - 1, base], [len, base], [len - 0.3, floor + 8.4], [0.5, floor + 7.3]], 0, 0.9, '#d6a789');
    }
  }
  if (dock) {
    const floor = ground(world, ...centroid(dock));
    const base = lowest(world, dock) - 0.6;
    const knee = floor + 4;
    const top = floor + 8.4;
    for (const e of edgesOf(dock)) {
      if (e.out[1] < -0.3) {
        // Muro cortina hacia la explanada.
        wall(plain, e.f, 0, e.len, base, top, '#587a92');
        for (let s = 0; s < e.len; s += 2.4) box(plain, e.f, s, s + 0.09, base, top, 0, 0.1, '#b9c2c8');
        for (const y of [floor + 3, floor + 5.8]) box(plain, e.f, 0, e.len, y, y + 0.09, 0, 0.09, '#b9c2c8');
      } else {
        wall(ashlar, e.f, 0, e.len, base, knee, PINK);
        bands(plain, e.f, 0, e.len, knee, top, 0.55, LOUVRES);
        for (let y = knee + 0.4; y < top - 0.3; y += 1.1) box(plain, e.f, 0, e.len, y, y + 0.14, 0, 0.18, '#777c80');
      }
      box(plain, e.f, 0, e.len, top, top + 0.2, -0.25, 0.08, '#8b8f92');
    }
    cap(plain, dock, top, '#bcb4a5');
    // La caja alta de lamas del extremo oeste.
    const tower = [[330.8, 260.2], [340, 261.6], [342.4, 268.9], [333, 267.3]];
    for (const e of edgesOf(tower)) {
      bands(plain, e.f, 0, e.len, top, floor + 11.5, 0.55, LOUVRES, 0.03);
      for (let y = top + 0.4; y < floor + 11.2; y += 1.1) box(plain, e.f, 0, e.len, y, y + 0.14, 0, 0.2, '#777c80');
    }
    cap(plain, tower, floor + 11.5, '#8b8f92');
  }
  for (const [x, z, a, b] of FLAGS) {
    const y = ground(world, x, z);
    beam(plain, [x, y - 0.3, z], [x, y + 9, z], 0.07, '#b9bfc4');
    const f = frame([x, z], [1, 0], [0, 1]);
    wall(plain, f, 0.07, 2.2, y + 7.4, y + 8.9, a);
    wall(plain, f, 0.07, 2.2, y + 7.9, y + 8.4, b, 0.02);
  }
  return sign;
}

// Bloques del auditorio: x de oeste y este, franja de norte (0) a sur (1) y altura.
const BATEL = [
  { x: [null, 505.5], w: [0, 1], h: 5.6, roof: '#4c5055', west: 'mural' },
  { x: [505.5, 517.4], w: [0, 1], h: 12.6 },
  { x: [517.4, 555.5], w: [0, 0.5], h: 12.6 },
  { x: [517.4, 555.5], w: [0.5, 1], h: 7, pergola: true },
  { x: [555.5, 611], w: [0, 0.5], h: 7, pergola: true },
  { x: [555.5, 611], w: [0.5, 1], h: 11 },
  { x: [611, 626], w: [0, 1], h: 11 },
  { x: [626, 630], w: [0, 1], h: 12, red: true },
  { x: [630, 671], w: [0, 1], h: 12, roof: '#2b3444' },
  { x: [671, 673], w: [0, 1], h: 8, red: true },
  { x: [673, null], w: [0, 1], h: 10 },
];
// Esquinas oeste y este de la huella, [norte, sur].
const BATEL_ENDS = [[[487.7, 233.9], [489.4, 262.7]], [[693.1, 224.4], [694.4, 252.9]]];
// Lamas translúcidas: verdes y grises con alguna veta amarilla, naranja y azulada.
const SLATS = ['#b9c2ae', '#9fada4', '#c4c6b2', '#a6b7b4', '#cdbf8e', '#abb8a6', '#bcc3b8', '#c9a278', '#a8b6a9', '#8fa6ad'];

function batel(c) {
  const { world, m: { plain, veil }, ring } = c;
  const floor = ground(world, 590, 244);
  const base = lowest(world, ring) - 0.8;
  const [west, east] = BATEL_ENDS;
  // Punto a la abscisa x, a la fracción w de ancho entre las fachadas norte y sur.
  const point = (x, w) => (x === null ? null : mix(mix(west[0], east[0], (x - west[0][0]) / (east[0][0] - west[0][0])), mix(west[1], east[1], (x - west[1][0]) / (east[1][0] - west[1][0])), w));
  for (const block of BATEL) {
    const [w0, w1] = block.w;
    const corners = [point(block.x[0], w0) ?? mix(...west, w0), point(block.x[1], w0) ?? mix(...east, w0), point(block.x[1], w1) ?? mix(...east, w1), point(block.x[0], w1) ?? mix(...west, w1)];
    const top = floor + block.h;
    edgesOf(corners).forEach((e, side) => {
      if (block.red) wall(plain, e.f, 0, e.len, base, top, side % 2 ? '#a9372c' : '#b5503a');
      else if (side === 3 && block.west === 'mural') mural(plain, e, base, floor, top);
      else if (side % 2) ribs(plain, e.f, 0, e.len, base, top, 0.75, ['#d3d4c6', '#bcc2b2']);
      else bands(plain, e.f, 0, e.len, base, top, 0.42, SLATS);
      box(plain, e.f, 0, e.len, top, top + 0.18, -0.2, 0.06, block.red ? '#a9372c' : '#8d9390');
    });
    cap(plain, corners, top, block.roof ?? '#dedbd2');
    if (block.pergola) {
      const high = top + 2.7;
      quad(veil, at(corners[0], high), at(corners[1], high), at(corners[2], high), at(corners[3], high), '#e9962f');
      // Lado a la calle (o al muelle) de la terraza.
      const e = edgesOf(corners)[w0 === 0 ? 0 : 2];
      box(plain, e.f, 0, e.len, high - 0.12, high + 0.12, -0.25, 0, '#c9812c');
      for (let s = 0.2; s < e.len; s += 4.2) box(plain, e.f, s, s + 0.14, top, high, -0.2, -0.06, '#6e665a');
      wall(plain, e.f, 0, e.len, top, top + 1, '#5f7280', -0.3);
    }
  }
}

// Testero oeste: rayas verticales anaranjadas con el trazo azul y el hueco de la entrada.
function mural(m, e, base, floor, top) {
  // El lado 3 arranca en la esquina sur: s = 0 es el sur.
  const { f, len } = e;
  ribs(m, f, 0, len, base, top, 0.55, ['#d98f45', '#e6c48c', '#cf7c3c', '#e9d6a8', '#c9a060', '#6f7f9c']);
  const stroke = (a, b, half) => slab(m, f, [[a[0] - half, a[1]], [a[0] + half, a[1]], [b[0] + half, b[1]], [b[0] - half, b[1]]], 0.03, 0.06, '#2f4673');
  stroke([len * 0.42, floor + 0.1], [len * 0.42, top - 0.2], 0.35);
  stroke([len * 0.43, floor + 2.7], [len * 0.62, top - 0.2], 0.8);
  stroke([len * 0.43, floor + 2.7], [len * 0.64, floor + 0.1], 0.9);
  stroke([len * 0.82, floor + 2.4], [len * 0.82, top - 0.2], 0.2);
  wall(m, f, 0.8, len * 0.28, base, floor + 4.2, '#23282c', 0.09);
  box(m, f, 0.4, len * 0.3, floor + 4.2, floor + 4.7, 0, 0.35, '#2b2e31');
  box(m, f, len * 0.28, len * 0.3 + 0.3, base, floor + 4.2, 0, 0.3, '#e09a2d');
}

function signboard({ text, x, y, z, angle, width, height, colour, clear }) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = Math.round((2048 * height) / width);
  const g = canvas.getContext('2d');
  if (!clear) {
    g.fillStyle = '#e9e3d6';
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  g.fillStyle = colour;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(canvas.height * (clear ? 0.9 : 0.6))}px system-ui, sans-serif`;
  // Letras exentas: con su sombra, para que destaquen sobre el hormigón.
  if (clear) Object.assign(g, { shadowColor: '#4a3a32', shadowOffsetX: 4, shadowOffsetY: 3 });
  g.fillText(text, 1024, canvas.height / 2, 2000);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: clear ? 0.4 : 0 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  mesh.name = 'rótulo';
  return mesh;
}

export function buildPlaces(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), rubble: mesher(3), veil: mesher(1) };
  const c = { world, m };
  const group = new THREE.Group();
  group.name = 'places';
  const signs = [];
  const entrance = footprint(world, PLACE_IDS.bullring);
  if (entrance) {
    bullring(c);
    signs.push(portada(c, entrance));
  }
  const tower = liftLayout(world);
  if (tower) lift(c, tower);
  signs.push(arqua(c));
  const hall = footprint(world, PLACE_IDS.batel);
  if (hall) batel({ ...c, ring: hall });
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    // El velo es la chapa calada del ascensor y los toldos naranjas.
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide,
      ...(key === 'veil' ? { transparent: true, opacity: 0.6, depthWrite: false } : {}),
    });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  if (typeof document !== 'undefined') for (const sign of signs) if (sign) group.add(signboard(sign));
  return group;
}
