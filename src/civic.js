// Iglesias de Santo Domingo y San Diego, mercados de Santa Florentina y de la calle Gisbert, Casa
// Zapata, fachada de la Casa Llagostera y CIM (Universidad Politécnica), sobre sus huellas.
// Formas aproximadas a partir de fotos de Wikimedia Commons; ninguna imagen va en el juego.
// El mercado de la calle Gisbert no tiene foto de referencia: su alzado es inventado.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT, pointInRing } from './world.js';
import { mesher, quad, frame, edgesOf, ringDistance, wall, box, slab, arch, disc, opening, cap, lathe, pitched, noise, textures } from './landmarks-kit.js';

export const CIVIC_IDS = {
  florentina: 'w48683516',
  gisbert: 'w367853460',
  zapata: 'w225751429',
  cim: 'r5571548',
  // El mapa trae además una franja de 1,4 m que envuelve el CIM y un bloque que rellena su patio:
  // si city.js los levantara, taparían las fachadas y el patio.
  cimSkin: 'w375781882',
  cimCourt: 'r5596200',
};

// El contorno exterior del CIM: la unión de su huella y la franja que lo envuelve. El camino de la
// plaza del CIM va trazado sobre esas mismas paredes, así que donde coinciden (extremo noroeste,
// pabellón oeste y esquina suroeste) se meten unos 2 m para no pisar la calzada más de medio metro.
export const CIM_OUTLINE = [[-260.4, 138.5], [-189.9, 121.1], [-187.2, 131.7], [-215.5, 138.6], [-213.9, 145], [-186, 138.2], [-185.6, 140], [-174.8, 182.7], [-169.3, 181.3], [-170.1, 178.2], [-164.9, 176.9], [-161.3, 191.2], [-166.5, 192.5], [-166.9, 190.7], [-172.5, 192.1], [-161.7, 235.5], [-232.8, 251.1], [-244.8, 209.9], [-250.35, 211.1], [-254.9, 212.1], [-257.5, 202.45], [-252.6, 201.8], [-247.2, 200.5], [-256.1, 156.9], [-228.2, 148.5], [-229.7, 142.3], [-257.8, 149.2]];

// Las dos iglesias no están en data.buildings: en su sitio hay un solar. Contornos simplificados de
// las partes de edificio del Catastro (INSPIRE, raw/catastro), ajustados a los vecinos del mapa.
export const CHURCHES = {
  domingo: [[-141.9, -97.6], [-109.9, -112.3], [-101.8, -102.4], [-107.7, -99.3], [-106, -95.3], [-118.2, -88.1], [-115.8, -83.3], [-123.8, -79.3], [-122.5, -77.1], [-132.6, -71.6]],
  diego: [[418, -425.4], [420.2, -418.8], [424.5, -416], [447.6, -423.9], [443.8, -434.9], [447.7, -436.5], [443.3, -448.6], [443.9, -449.4], [441.4, -455.4], [421.2, -448], [415.6, -446], [419.4, -435.2], [414.7, -433.6], [417.2, -426.6]],
};

// Solar arbolado visible en el PNOA, al sur del antiguo local de Mayor 27–29.
export const LLAGOSTERA_LOT = [
  [-140.1, -73.3], [-155.7, -68.9], [-173.0, -72.0], [-184.2, -76.7], [-182.8, -84.4],
  [-148.1, -94.3], [-146.0, -89.1],
];

// En estas ninguna calzada pisa la huella, así que sus paredes pueden mandar sobre la calle. En las
// demás una calle del mapa muerde el borde y marcarlas sólidas la estrecharía.
const SOLID = ['gisbert', 'zapata'];

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const buildingOf = (world, key) => world.data.buildings[indexOf(world, CIVIC_IDS[key])];
const ground = (world, x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at = ([x, z], y) => [x, y, z];

// Alturas del suelo cada metro a lo largo del contorno.
function soil(world, ring) {
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    return Array.from({ length: n }, (_, k) => ground(world, ...mix(a, b, k / n)));
  });
}
const baseOf = (world, ring) => Math.min(...soil(world, ring)) - 0.5;

// Frente de a hacia b, con t hacia el lado contrario al punto `inside`.
function face(a, b, inside) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let out = [along[1], -along[0]];
  if ((inside[0] - a[0]) * out[0] + (inside[1] - a[1]) * out[1] > 0) out = [-out[0], -out[1]];
  return { f: frame(a, along, out), len, out };
}

const plan = (f, s, t) => {
  const p = f.at(s, 0, t);
  return [p[0], p[2]];
};
const rect = (f, s0, s1, t0, t1) => [plan(f, s0, t0), plan(f, s1, t0), plan(f, s1, t1), plan(f, s0, t1)];

function walls(m, ring, y0, y1, col) {
  for (const e of edgesOf(ring)) wall(m, e.f, 0, e.len, y0, y1, col);
}

// Prisma con tapa.
function block(m, ring, y0, y1, col, roof = col) {
  walls(m, ring, y0, y1, col);
  cap(m, ring, y1, roof);
}

function pyramid(m, ring, y, top, col) {
  const c = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  ring.forEach((a, i) => m.tri(at(a, y), at(ring[(i + 1) % ring.length], y), at(c, top), col));
}

// Hueco con su recercado.
// t es el plano de la pared (puede ir retranqueada) y side el lado hacia el que mira.
function hueco(m, f, s, w, y0, y1, glass, trim, arched = true, t = 0, side = 1) {
  opening(m, f, s - w / 2 - 0.18, s + w / 2 + 0.18, y0 - 0.15, y1 + 0.18, t + side * 0.04, trim, arched);
  opening(m, f, s - w / 2, s + w / 2, y0, y1, t + side * 0.07, glass, arched);
}

// Centros repartidos a lo ancho de un paño.
function bays(len, every, margin = 0) {
  const n = Math.max(1, Math.floor((len - margin * 2) / every));
  return Array.from({ length: n }, (_, i) => margin + ((i + 0.5) * (len - margin * 2)) / n);
}

export function civicBuildings(world) {
  return new Set(Object.values(CIVIC_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

// Las iglesias frenan con círculos, que nunca cierran una calzada.
function fence(world, ring) {
  for (const { f, len } of edgesOf(ring)) {
    const n = Math.max(1, Math.ceil(len / 0.8));
    for (let i = 0; i <= n; i++) world.addObstacle(...plan(f, (len * i) / n, -0.35), 0.65);
  }
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1.6) {
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1.6) {
      if (pointInRing(x, z, ring) && ringDistance(x, z, ring) > 0.9) world.addObstacle(x, z, 1.2);
    }
  }
}

export function solidCivic(world) {
  for (const key of SOLID) {
    const building = buildingOf(world, key);
    if (building) building.solid = true;
  }
  for (const ring of Object.values(CHURCHES)) fence(world, ring);
}

const CREAM = '#e0d4b6';
const PALE = '#eee7d4';
const GRANITE = '#5d5450';
const WOOD = '#6b4028';
const GLASS = '#344954';
const HOLE = '#2b241d';
const IRON = '#2a2e31';
const TILE = '#a8573f';

// Santo Domingo: costado a la calle Mayor con zócalo de mármol oscuro, dos portadas, óculo bajo su
// remate, el retablo de azulejos y, detrás, la cúpula amarilla de la capilla marraja.
function domingo({ world, m: { plain, tile } }) {
  const ring = CHURCHES.domingo;
  const base = baseOf(world, ring);
  const front = face([-132.6, -71.6], [-141.9, -97.6], [-120, -92]);
  const { f, len } = front;
  const floor = ground(world, ...plan(f, len / 2, 0.5));
  const top = floor + 10.5;
  block(plain, ring, base, top, CREAM, '#b9ab92');
  wall(plain, f, 0, len, base, floor + 1.25, GRANITE, 0.05);
  box(plain, f, 0, len, floor + 4.6, floor + 4.9, 0, 0.18, PALE);
  box(plain, f, 0, len, top - 0.25, top + 0.25, -0.3, 0.28, PALE);
  for (const s of [0.3, 6, 11, 23, len - 0.3]) box(plain, f, s - 0.28, s + 0.28, floor + 1.25, top - 0.25, 0, 0.14, PALE);
  // Las dos portadas, con arquivolta y gablete.
  for (const s of [8.5, 15.5]) {
    hueco(plain, f, s, 2.6, base + 0.3, floor + 4.1, HOLE, PALE);
    opening(plain, f, s - 0.95, s + 0.95, floor + 0.35, floor + 3.5, 0.1, WOOD, true);
    arch(plain, f, s, floor + 2.78, 1.5, 1.8, 0, 0.2, PALE);
    for (const side of [-1.75, 1.75]) box(plain, f, s + side - 0.2, s + side + 0.2, floor + 1.25, floor + 2.9, 0, 0.22, PALE);
    slab(plain, f, [[s - 1.5, floor + 4.9], [s + 1.5, floor + 4.9], [s, floor + 5.9]], 0, 0.2, PALE);
  }
  // Escudo ovalado en el paño sur.
  disc(plain, f, 4.2, floor + 6.4, 0.75, 0.08, '#4a433d', 12);
  box(plain, f, 3.85, 4.55, floor + 7, floor + 7.45, 0, 0.12, '#4a433d');
  // Retablo de azulejos bajo su tejadillo azul.
  box(plain, f, 18.8, 21.2, floor + 4.9, floor + 8, 0, 0.12, '#a8742f');
  wall(plain, f, 19, 21, floor + 5.1, floor + 7.8, '#2f63a8', 0.14);
  wall(plain, f, 19.5, 20.5, floor + 5.5, floor + 7.3, '#d9c9a4', 0.16);
  disc(plain, f, 20, floor + 7.1, 0.28, 0.18, '#c9952f', 8);
  arch(plain, f, 20, floor + 7.6, 1.15, 1.5, 0, 0.3, '#2b4a86', 8);
  // Hornacina redonda del extremo norte.
  arch(plain, f, 25.2, floor + 3.1, 0.7, 1, 0, 0.25, CREAM, 12, true);
  disc(plain, f, 25.2, floor + 3.1, 0.7, 0.06, HOLE, 12);
  // Nave con cubierta a dos aguas perpendicular a la calle y su remate curvo con el óculo.
  const nave = rect(f, 11, 23, -0.15, -21);
  pitched(tile, plain, nave, plan(f, 17, 0), plan(f, 17, -21), top, top + 0.9, top + 2.9, TILE, CREAM);
  slab(plain, f, [[11, top], [23, top], [23, top + 1.1], [20.5, top + 1.6], [19, top + 3.1], [17, top + 3.9], [15, top + 3.1], [13.5, top + 1.6], [11, top + 1.1]], -0.35, 0.08, CREAM);
  for (const [s, y] of [[11.3, 1.1], [22.7, 1.1], [17, 3.9]]) box(plain, f, s - 0.2, s + 0.2, top + y, top + y + 0.9, -0.3, 0.05, PALE);
  arch(plain, f, 17, top - 1.4, 0.95, 1.3, 0, 0.22, PALE, 14, true);
  disc(plain, f, 17, top - 1.4, 0.95, 0.07, GLASS, 14);
  // Campanario de un cuerpo y dos vanos.
  const belfry = rect(f, 23.2, 27.2, -1, -3.6);
  block(plain, belfry, top, top + 3.6, CREAM, PALE);
  for (const s of [24.3, 26.1]) opening(plain, f, s - 0.55, s + 0.55, top + 1, top + 3, -0.95, HOLE, true);
  pyramid(tile, belfry, top + 3.6, top + 4.9, TILE);
  // Cúpula de la capilla marraja.
  const [cx, cz] = plan(f, 8, -7.5);
  lathe(plain, cx, cz, [[3.7, top], [3.7, top + 2.6], [4, top + 2.7], [4, top + 3]], 8, '#e3cd98', { turn: Math.PI / 8 });
  lathe(plain, cx, cz, [[3.6, top + 3], [3.35, top + 4.3], [2.6, top + 5.4], [1.4, top + 6.1], [0.7, top + 6.3]], 16, '#d8b45e', { ribs: 4 });
  lathe(plain, cx, cz, [[0.7, top + 6.3], [0.7, top + 7.4], [0.9, top + 7.5], [0, top + 8.4]], 8, PALE);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const u = [Math.cos(a), -Math.sin(a)];
    const out = [Math.sin(a), Math.cos(a)];
    opening(plain, frame([cx, cz], u, out), -0.45, 0.45, top + 0.9, top + 2.2, 3.7 * Math.cos(Math.PI / 8) + 0.04, GLASS, true);
  }
}

const OCHRE = '#d9ba78';
const BRICK = '#a8654a';

// San Diego: terraza con balaustrada sobre la plaza, fachada ocre de piñón con rosetón y portada
// neorrománica, la imagen en lo alto y la torre de ladrillo a la izquierda.
function diego({ world, m: { plain, brick, tile, ashlar } }) {
  const ring = CHURCHES.diego;
  const base = baseOf(world, ring);
  const front = face([424.5, -416], [447.6, -423.9], [432, -436]);
  const { f, len } = front;
  const street = ground(world, ...plan(f, len / 2, 0.5));
  const deck = Math.max(street + 3.4, Math.max(...soil(world, ring)) + 0.25);
  block(ashlar, ring, base, deck, '#d3b77f', '#b8aa90');
  for (const e of edgesOf(ring)) box(plain, e.f, 0, e.len, deck - 0.25, deck, 0, 0.15, PALE);
  // Balaustrada del frente.
  box(plain, f, 0, len, deck + 0.95, deck + 1.15, -0.35, -0.05, PALE);
  for (let s = 0.3; s < len - 0.2; s += 0.55) box(plain, f, s - 0.07, s + 0.07, deck, deck + 0.95, -0.27, -0.13, PALE);
  for (const s of [0.2, 6, 12.2, 18.4, len - 0.2]) box(plain, f, s - 0.2, s + 0.2, deck, deck + 1.3, -0.4, 0, PALE);
  // El frontón de piedra gris del muro de la terraza.
  const low = Math.min(...[7, 12, 17].map((s) => ground(world, ...plan(f, s, 0.3)))) - 0.4;
  slab(ashlar, f, [[7, low], [17, low], [17, street + 1.7], [12, street + 3], [7, street + 1.7]], 0, 0.12, '#8f9194');

  // Nave: fachada retranqueada cuatro metros.
  const eave = deck + 7.6;
  const ridge = deck + 11;
  const nave = rect(f, 5, 19, -4, -29.5);
  pitched(tile, plain, nave, plan(f, 12, -4), plan(f, 12, -29.5), deck, eave, ridge, TILE, OCHRE);
  slab(plain, f, [[4.9, eave - 0.1], [5.6, eave - 0.1], [12, ridge - 0.35], [18.4, eave - 0.1], [19.1, eave - 0.1], [19.1, eave + 0.45], [12, ridge + 0.5], [4.9, eave + 0.45]], -4.3, -3.75, PALE);
  // Arquillos y pináculos del piñón.
  for (let k = 1; k < 8; k++) {
    for (const side of [-1, 1]) {
      const s = 12 + side * (7 - k * 0.85);
      const y = eave + ((ridge - eave) * k * 0.85) / 7;
      box(plain, f, s - 0.14, s + 0.14, y + 0.2, y + 0.75, -4.2, -3.85, PALE);
      opening(plain, f, s - 0.22, s + 0.22, y - 0.9, y - 0.35, -3.94, '#a98c55', true);
    }
  }
  for (const s of [5.2, 18.8]) box(plain, f, s - 0.3, s + 0.3, deck, eave + 1.4, -4.2, -3.7, PALE);
  // La imagen sobre la cumbre.
  box(plain, f, 11.55, 12.45, ridge + 0.4, ridge + 0.9, -4.35, -3.7, PALE);
  box(plain, f, 11.72, 12.28, ridge + 0.9, ridge + 2.2, -4.2, -3.85, '#f4f1e8');
  disc(plain, f, 12, ridge + 2.4, 0.24, -3.85, '#f4f1e8', 8);
  // Rosetón.
  arch(plain, f, 12, deck + 6.7, 1.15, 1.55, -4, -3.8, PALE, 16, true);
  disc(plain, f, 12, deck + 6.7, 1.15, -3.93, GLASS, 16);
  for (let k = 0; k < 6; k++) disc(plain, f, 12 + Math.cos((k * Math.PI) / 3) * 0.7, deck + 6.7 + Math.sin((k * Math.PI) / 3) * 0.7, 0.24, -3.9, '#b9c6c9', 6);
  disc(plain, f, 12, deck + 6.7, 0.28, -3.9, PALE, 8);
  // Portada y ventanas laterales.
  hueco(plain, f, 12, 3.4, deck, deck + 4, '#c9bfa6', PALE, true, -4);
  opening(plain, f, 10.9, 13.1, deck, deck + 3, -3.9, WOOD, true);
  arch(plain, f, 12, deck + 2.3, 2, 2.35, -4, -3.78, PALE);
  slab(plain, f, [[9.4, deck + 4.3], [14.6, deck + 4.3], [12, deck + 5.2]], -4, -3.82, PALE);
  for (const s of [7, 17]) {
    hueco(plain, f, s, 1, deck + 2, deck + 4, GLASS, PALE, true, -4);
    hueco(plain, f, s, 0.8, deck + 5.6, deck + 7, GLASS, PALE, true, -4);
  }
  for (const e of edgesOf(nave)) {
    if (e.len < 20) continue;
    for (const s of bays(e.len, 5, 1)) hueco(plain, e.f, s, 1.1, deck + 4.4, deck + 6.6, GLASS, PALE);
  }

  // Naves laterales.
  for (const aisle of [rect(f, 1.5, 5, -8, -25.5), rect(f, 19, 21.3, -6, -14)]) block(plain, aisle, deck, deck + 4.8, OCHRE, '#a89a80');

  // Torre de ladrillo con el cuerpo de campanas.
  const tower = rect(f, 1.5, 4.9, -9, -12.4);
  block(brick, tower, deck, deck + 13.6, BRICK);
  for (const y of [deck + 8.6, deck + 13.2]) block(plain, rect(f, 1.3, 5.1, -8.8, -12.6), y, y + 0.35, PALE);
  for (const e of edgesOf(tower)) {
    hueco(plain, e.f, e.len / 2, 1.3, deck + 9.8, deck + 12.4, HOLE, PALE);
    hueco(plain, e.f, e.len / 2, 0.6, deck + 6, deck + 7.4, HOLE, PALE);
  }
  pyramid(tile, tower, deck + 13.55, deck + 16.2, '#8d4a38');
  box(plain, f, 3.14, 3.26, deck + 16, deck + 17.2, -10.76, -10.64, IRON);
  box(plain, f, 2.85, 3.55, deck + 16.7, deck + 16.82, -10.75, -10.65, IRON);
}

const SAND = '#c9a35c';
const SAND_DARK = '#a98948';
const SAND_LIGHT = '#dcc184';

// Santa Florentina (1953): frente ocre racionalista con la entrada de pilastras altas bajo la
// marquesina, las escaleras dentro del hueco y el nombre en grande.
function florentina({ world, m: { plain, tile } }) {
  // El borde norte se mete 45 cm: la calle de servicio del mapa lo pisa.
  const ring = buildingOf(world, 'florentina').p.map(([x, z]) => [x, z < -660 ? z + 0.45 : z]);
  const base = baseOf(world, ring);
  const front = face(ring[3], ring[0], [-240, -660]);
  const { f, len } = front;
  const floor = Math.max(...[0.2, 0.5, 0.8].map((t) => ground(world, ...plan(f, len * t, 0.5))));
  const plinth = floor + 1.2;
  const side = floor + 8;
  const crown = floor + 10.6;
  const mid = len / 2;
  const [s0, s1] = [mid - 7.75, mid + 7.75];

  for (const e of edgesOf(ring)) {
    if (Math.abs(e.out[0] - front.out[0]) < 0.1 && Math.abs(e.out[1] - front.out[1]) < 0.1) continue;
    wall(plain, e.f, 0, e.len, base, side, SAND);
    wall(plain, e.f, 0, e.len, base, plinth, SAND_DARK, 0.04);
    box(plain, e.f, 0, e.len, side - 0.2, side + 0.3, -0.3, 0.1, SAND_LIGHT);
    for (const s of bays(e.len, 4.8, 1)) hueco(plain, e.f, s, 2.2, floor + 4.4, floor + 6.4, GLASS, SAND_LIGHT, false);
  }
  for (const [a, b] of [[0, s0], [s1, len]]) {
    wall(plain, f, a, b, base, side, SAND);
    wall(plain, f, a, b, base, plinth, SAND_DARK, 0.04);
    box(plain, f, a, b, floor + 5.6, floor + 5.85, 0, 0.2, SAND_LIGHT);
    box(plain, f, a, b, side - 0.2, side + 0.35, -0.3, 0.2, SAND_LIGHT);
    for (const s of bays(b - a, 3, 0.8)) hueco(plain, f, a + s, 1.3, floor + 2.4, floor + 4.6, GLASS, SAND_DARK, false);
  }
  // Cuerpo central: más alto, con los hombros escalonados.
  wall(plain, f, s0, s1, floor + 5.6, crown, SAND);
  for (const s of [s0, s1]) quad(plain, f.at(s, side, 0), f.at(s, side, -1), f.at(s, crown, -1), f.at(s, crown, 0), SAND);
  wall(plain, f, s0, s1, side, crown, SAND, -1);
  box(plain, f, s0 - 0.2, s1 + 0.2, crown, crown + 0.4, -1, 0.2, SAND_LIGHT);
  box(plain, f, mid - 4.5, mid + 4.5, crown + 0.4, crown + 1, -0.8, 0.05, SAND);
  for (const s of [s0 + 1.4, s1 - 1.4]) {
    box(plain, f, s - 0.6, s + 0.6, floor + 8.4, floor + 9.7, 0, 0.14, PALE);
    disc(plain, f, s, floor + 9.9, 0.4, 0.14, PALE, 8);
  }
  // Marquesina, hueco de la entrada, peldaños y pilastras.
  box(plain, f, s0 - 0.4, s1 + 0.4, floor + 5.4, floor + 5.9, -0.9, 0.3, SAND_LIGHT);
  wall(plain, f, s0, s1, base, floor + 5.4, SAND_DARK, -0.85);
  for (const s of [s0, s1]) quad(plain, f.at(s, base, 0), f.at(s, base, -0.85), f.at(s, floor + 5.4, -0.85), f.at(s, floor + 5.4, 0), SAND);
  for (let k = 0; k < 5; k++) box(plain, f, s0, s1, base, floor + 0.24 * (k + 1), -0.17 * (k + 1), -0.17 * k, '#b3a894');
  for (let i = 0; i < 5; i++) {
    const s = s0 + 1.55 + i * 3.1;
    wall(plain, f, s - 0.85, s + 0.85, plinth, floor + 4.5, HOLE, -0.8);
    for (const d of [-0.45, 0, 0.45]) box(plain, f, s + d - 0.03, s + d + 0.03, plinth, floor + 4.5, -0.8, -0.74, IRON);
  }
  for (let i = 0; i <= 5; i++) {
    const s = Math.min(s1 - 0.3, Math.max(s0 + 0.3, s0 + i * 3.1));
    box(plain, f, s - 0.3, s + 0.3, floor + 1, floor + 5.4, -0.6, -0.05, SAND_LIGHT);
    for (const d of [-0.12, 0.12]) box(plain, f, s + d - 0.025, s + d + 0.025, floor + 1.4, floor + 5, -0.05, -0.02, SAND_DARK);
  }
  // Cubierta de dos aguas muy tendida con el lucernario corrido, oculta tras el antepecho.
  const inner = [[-269.5, -671.6], [-216.9, -673.9], [-215.7, -646.8], [-268.3, -644.5]];
  cap(plain, ring, side - 0.1, '#b4ab9a');
  pitched(tile, plain, inner, mix(inner[0], inner[3], 0.5), mix(inner[1], inner[2], 0.5), side - 0.1, side + 0.1, side + 1.9, '#b0765a', SAND);
  const lantern = [[-262, -662.6], [-224, -664.3], [-223.8, -657], [-261.7, -655.3]];
  block(plain, lantern, side + 1, side + 3, SAND_LIGHT, '#9d958a');
  for (const e of edgesOf(lantern)) for (const s of bays(e.len, 3, 0.3)) wall(plain, e.f, s - 1, s + 1, side + 1.9, side + 2.7, GLASS, 0.04);

  const p = f.at(mid, floor + 8.1, 0.08);
  return { lines: ['MERCADO', 'DE', 'SANTA FLORENTINA'], x: p[0], y: p[1], z: p[2], angle: Math.atan2(front.out[0], front.out[1]), width: 12, height: 4.2, colour: '#4a3a24' };
}

// Mercado de la calle Gisbert: alzado inventado (arcos abajo, ventanas arriba y lucernario), contra
// la ladera, que detrás sube ocho metros.
function gisbert({ world, m: { plain, brick, tile } }) {
  const ring = buildingOf(world, 'gisbert').p;
  const base = baseOf(world, ring);
  const front = face(ring[1], ring[2], [320, -150]);
  const { f, len } = front;
  const floor = Math.max(...[0.1, 0.5, 0.9].map((t) => ground(world, ...plan(f, len * t, 0.5))));
  const top = Math.max(floor + 9.6, Math.max(...soil(world, ring)) + 2.7);
  block(plain, ring, base, top, '#e2d3b0', '#a79e8e');
  for (const e of edgesOf(ring)) box(plain, e.f, 0, e.len, top, top + 0.5, -0.35, 0.08, '#b5694c');
  wall(brick, f, 0, len, base, floor + 1, '#b0634a', 0.04);
  box(plain, f, 0, len, floor + 4.7, floor + 5, 0, 0.2, '#b5694c');
  const centres = bays(len, 5.4, 0.8);
  const step = (len - 1.6) / centres.length;
  for (const s of centres) {
    hueco(plain, f, s, 2.8, base + 0.3, floor + 3.9, '#5a3a28', '#b5694c');
    for (const d of [-0.8, 0.8]) hueco(plain, f, s + d, 1.1, floor + 6, floor + 8.2, GLASS, PALE);
  }
  for (let i = 0; i <= centres.length; i++) box(brick, f, 0.8 + i * step - 0.3, 0.8 + i * step + 0.3, floor + 1, top, 0, 0.18, '#b5694c');
  const mid = len / 2;
  slab(plain, f, [[mid - 6, top], [mid + 6, top], [mid + 6, top + 1], [mid + 3, top + 2.4], [mid, top + 2.8], [mid - 3, top + 2.4], [mid - 6, top + 1]], -0.4, 0.12, '#e2d3b0');
  box(plain, f, mid - 6.2, mid + 6.2, top + 0.9, top + 1.05, -0.45, 0.2, '#b5694c');
  const monitor = rect(f, 5, len - 5, -3.2, -8.6);
  pitched(tile, plain, monitor, plan(f, 5, -5.9), plan(f, len - 5, -5.9), top, top + 1.4, top + 2.6, TILE, '#d8c9a8');
  for (const e of edgesOf(monitor)) if (e.len > 20) for (const s of bays(e.len, 3.2, 1)) wall(plain, e.f, s - 1, s + 1, top + 0.4, top + 1.15, GLASS, 0.04);
  const p = f.at(mid, top + 1.7, 0.16);
  return { lines: ['MERCADO'], x: p[0], y: p[1], z: p[2], angle: Math.atan2(front.out[0], front.out[1]), width: 7, height: 1.2, colour: '#7a3b2a' };
}

const STONE = '#c6a87e';
const DRESS = '#dccaa6';
const EAVE = '#5a3b28';

// Casa Zapata (Beltrí, 1909): mampostería, pórtico con dos columnas y balcón, cuerpo central de
// tejado apuntado, hastial con alero de madera a la izquierda y torre almenada a la derecha.
function zapata({ world, m: { ashlar, plain, tile } }) {
  const ring = buildingOf(world, 'zapata').p;
  const base = baseOf(world, ring);
  const floor = Math.max(...soil(world, ring));
  const porch = face([-516.4, -785.4], [-507, -782], [-508, -794]);
  const { f, len } = porch;
  const eave = floor + 7.4;
  const body = [[-516.2, -805.2], [-492.9, -796.1], [-494.4, -792.4], [-498.2, -782.5], [-500.2, -783.2], [-507, -782], plan(f, len, -1.7), plan(f, 0, -1.7), [-516.4, -785.4], [-518.1, -780.7], [-524.5, -783.1]];
  block(ashlar, body, base, eave, STONE, '#9a8c74');
  for (const e of edgesOf(body)) {
    box(plain, e.f, 0, e.len, floor + 3.8, floor + 4, 0, 0.12, DRESS);
    box(plain, e.f, 0, e.len, eave - 0.2, eave + 0.2, -0.2, 0.2, DRESS);
    if (e.len < 4) continue;
    // El paño del pórtico lleva sus propios huecos.
    if (Math.abs(Math.hypot(e.mid[0] - plan(f, len / 2, -1.7)[0], e.mid[1] - plan(f, len / 2, -1.7)[1])) < 0.5) continue;
    for (const s of bays(e.len, 3.4, 0.3)) {
      hueco(plain, e.f, s, 1.1, floor + 1.2, floor + 3.1, GLASS, DRESS);
      hueco(plain, e.f, s, 1.1, floor + 4.8, floor + 6.5, GLASS, DRESS);
    }
  }
  // Pórtico.
  hueco(plain, f, len / 2, 2.2, floor + 0.5, floor + 3.7, WOOD, DRESS, true, -1.7);
  hueco(plain, f, len / 2, 2, floor + 5, floor + 6.9, GLASS, DRESS, true, -1.7);
  for (const s of [1.6, len - 1.6]) hueco(plain, f, s, 1, floor + 4.9, floor + 6.5, GLASS, DRESS, true, -1.7);
  for (let k = 0; k < 3; k++) box(plain, f, 2.4, len - 2.4, base, floor + 0.17 * (3 - k), -1.7 + 0.45 * k, -1.25 + 0.45 * k, '#b9ad96');
  for (const s of [2.5, len - 2.5]) {
    box(plain, f, s - 0.4, s + 0.4, base, floor + 1, -0.8, 0, DRESS);
    const [x, z] = plan(f, s, -0.4);
    lathe(plain, x, z, [[0.3, floor + 1], [0.24, floor + 1.3], [0.22, floor + 3.7], [0.34, floor + 4]], 10, '#d3b988', { ribs: 5 });
  }
  box(plain, f, 1.8, len - 1.8, floor + 4, floor + 4.6, -1.7, 0, DRESS);
  box(plain, f, 1.8, len - 1.8, floor + 5.4, floor + 5.55, -0.2, 0, DRESS);
  for (let s = 2.1; s < len - 1.8; s += 0.45) box(plain, f, s - 0.07, s + 0.07, floor + 4.6, floor + 5.4, -0.17, -0.05, DRESS);

  // Cuerpo central sobre la entrada.
  const crown = rect(f, 2.6, len - 2.6, -1.7, -5.6);
  block(ashlar, crown, eave, floor + 10.4, STONE);
  block(plain, rect(f, 2.35, len - 2.35, -1.45, -5.85), floor + 10.3, floor + 10.7, DRESS);
  hueco(plain, f, len / 2, 0.9, floor + 8.4, floor + 9.8, GLASS, DRESS, true, -1.7);
  pyramid(tile, crown, floor + 10.7, floor + 13.8, '#6f625c');
  const [px, pz] = plan(f, len / 2, -3.65);
  lathe(plain, px, pz, [[0.35, floor + 13.5], [0.12, floor + 14], [0.22, floor + 14.4], [0, floor + 15]], 6, DRESS);

  // Hastial del ala oeste.
  const wing = [[-524.5, -783.1], [-518.1, -780.7], [-514.9, -789.2], [-521.3, -791.6]];
  const ridge = [mix(wing[0], wing[1], 0.5), mix(wing[3], wing[2], 0.5)];
  pitched(tile, ashlar, wing, ...ridge, eave, floor + 8.4, floor + 11.2, TILE, STONE);
  const gable = face(wing[0], wing[1], [-518, -790]);
  const half = gable.len / 2;
  for (const [a, b] of [[[0, floor + 8.4], [half, floor + 11.2]], [[half, floor + 11.2], [gable.len, floor + 8.4]]]) {
    slab(plain, gable.f, [[a[0], a[1] - 0.15], [b[0], b[1] - 0.15], [b[0], b[1] + 0.25], [a[0], a[1] + 0.25]], 0, 0.35, EAVE);
  }
  box(plain, gable.f, half - 0.12, half + 0.12, floor + 11.2, floor + 12.2, 0, 0.25, EAVE);
  hueco(plain, gable.f, half, 0.7, floor + 8, floor + 9.3, GLASS, DRESS);

  // Tejado del resto, con la montera de cristales de colores del patio árabe.
  const roof = [[-515.6, -803.4], [-495, -795.4], [-498.8, -785.6], [-519.2, -793.6]];
  pitched(tile, ashlar, roof, mix(roof[0], roof[3], 0.5), mix(roof[1], roof[2], 0.5), eave, eave + 0.2, floor + 9.6, TILE, STONE);
  const skylight = [[-509.8, -797], [-505.2, -795.2], [-506.9, -790.9], [-511.5, -792.7]];
  walls(plain, skylight, eave, floor + 10, DRESS);
  skylight.forEach((a, i) => plain.tri(at(a, floor + 10), at(skylight[(i + 1) % 4], floor + 10), [-508.35, floor + 11.3, -793.95], ['#5d8fa6', '#c9a04a', '#7a9a6c', '#a9604c'][i]));

  // Torre octogonal almenada, el saliente redondeado de la huella.
  const [tx, tz] = [-503.7, -780];
  lathe(ashlar, tx, tz, [[3.35, base], [3.35, floor + 11.2], [3.65, floor + 11.7], [3.65, floor + 12.4], [3.1, floor + 12.4]], 8, STONE, { turn: Math.PI / 8 });
  lathe(plain, tx, tz, [[3.1, floor + 12.1], [0, floor + 12.6]], 8, '#8d8272', { turn: Math.PI / 8 });
  const apothem = 3.35 * Math.cos(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const side = frame([tx, tz], [Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]);
    for (const d of [-0.85, 0.85]) box(plain, side, d - 0.4, d + 0.4, floor + 12.4, floor + 13.2, apothem - 0.1, apothem + 0.25, DRESS);
    box(plain, side, -1.35, 1.35, floor + 7.6, floor + 7.85, apothem - 0.1, apothem + 0.12, DRESS);
    // Solo las caras que no quedan dentro de la casa.
    if (Math.cos(a) < -0.1) continue;
    hueco(plain, side, 0, 0.8, floor + 1.4, floor + 3.1, GLASS, DRESS, true, apothem);
    hueco(plain, side, 0, 0.8, floor + 4.8, floor + 6.4, GLASS, DRESS, true, apothem);
    hueco(plain, side, 0, 0.7, floor + 8.8, floor + 10.2, GLASS, DRESS, true, apothem);
  }
}

// Casa Llagostera: desde 2010 solo queda en pie la fachada modernista de azulejos a la calle Mayor,
// apeada con andamios, delante de un solar con maleza.
function llagostera({ world, m: { plain, brick, ashlar } }) {
  const building = world.data.buildings.find(({ id }) => id === 'w273735364');
  if (!building || building.gone) return;
  const lot = LLAGOSTERA_LOT;
  const base = baseOf(world, lot);
  const front = face(lot.at(-1), lot[0], [-162, -82]);
  const { f, len } = front;
  const floor = ground(world, ...plan(f, len / 2, 0.5));
  const top = floor + 14.3;
  const storey = (k) => floor + 4.2 + k * 3.2;

  slab(plain, f, [[0, base], [len, base], [len, top], [0, top]], -0.55, 0, '#c9b58f');
  wall(ashlar, f, 0, len, base, floor + 4.1, '#a99a84', 0.04);
  wall(brick, f, 0, len, base, top - 0.1, '#a8674c', -0.59);
  for (const s of bays(len, 3.6, 0.3)) hueco(plain, f, s, 2, base + 0.3, floor + 3.2, '#3b2f27', '#8d7f6b');
  // Coronación ondulada.
  slab(plain, f, [[0, top], [len, top], [len, top + 0.5], [len - 3, top + 1.5], [len - 5.5, top + 0.6], [len / 2 + 2, top + 0.9], [len / 2, top + 1.8], [len / 2 - 2, top + 0.9], [5.5, top + 0.6], [3, top + 1.5], [0, top + 0.5]], -0.45, 0.05, '#d5c39c');

  const TILES = ['#4f8a74', '#c99a3c', '#47699a', '#b5603f', '#7f9a52'];
  for (let k = 0; k < 3; k++) {
    const y = storey(k);
    box(plain, f, 0, len, y - 0.18, y, 0, 0.2, '#d5c39c');
    for (const s of [6.6, len / 2, len - 6.6]) {
      wall(plain, f, s - 0.75, s + 0.75, y, y + 2.5, '#5a3f2c', 0.05);
      wall(plain, f, s - 0.6, s + 0.6, y + 0.1, y + 2.35, GLASS, 0.07);
      box(plain, f, s - 0.04, s + 0.04, y, y + 2.4, 0.07, 0.1, '#5a3f2c');
    }
    // Paneles cerámicos entre balcones.
    for (const [j, s] of [4.9, len / 2 - 1.9, len / 2 + 1.9, len - 4.9].entries()) {
      wall(plain, f, s - 0.6, s + 0.6, y + 0.15, y + 2.75, '#d9b86a', 0.05);
      // Mosaico de piezas de colores con un medallón.
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 3; col++) {
          const u = s - 0.51 + col * 0.35;
          const v = y + 0.25 + row * 0.35;
          wall(plain, f, u, u + 0.32, v, v + 0.32, TILES[Math.floor(noise(k * 7 + row, j * 5 + col) * TILES.length)], 0.07);
        }
      }
      disc(plain, f, s, y + 1.65, 0.32, 0.09, '#e3cf9a', 10);
    }
    // Balcón corrido de forja.
    box(plain, f, 4.4, len - 4.4, y - 0.12, y + 0.02, 0, 0.55, '#b9a888');
    box(plain, f, 4.4, len - 4.4, y + 1, y + 1.07, 0.48, 0.55, IRON);
    for (let s = 4.5; s < len - 4.4; s += 0.45) box(plain, f, s - 0.025, s + 0.025, y, y + 1, 0.5, 0.54, IRON);
    // Miradores de los extremos.
    for (const [a, b] of [[0.3, 4.2], [len - 4.2, len - 0.3]]) {
      box(plain, f, a, b, y - 0.1, y + 2.85, 0, 0.55, '#6b5844');
      for (let s = a + 0.18; s < b - 0.4; s += 0.92) {
        wall(plain, f, s, s + 0.75, y + 0.95, y + 2.65, '#6f93a8', 0.58);
        wall(plain, f, s, s + 0.75, y + 0.15, y + 0.8, TILES[k % TILES.length], 0.58);
      }
      box(plain, f, a - 0.1, b + 0.1, y + 2.85, y + 3, 0, 0.62, '#d5c39c');
    }
    // Los huecos vistos por detrás.
    for (const s of bays(len, 3.1, 0.5)) wall(plain, f, s - 0.7, s + 0.7, y + 0.2, y + 2.5, HOLE, -0.62);
  }

  // Apeos de acero por detrás.
  const STEEL = '#6d6f72';
  const posts = [0.5, 5, 9.5, 14, len - 0.5];
  for (const t of [-1, -3.4]) {
    for (const s of posts) box(plain, f, s - 0.1, s + 0.1, base, top - 1.5, t - 0.1, t + 0.1, STEEL);
    for (let y = floor + 3.8; y < top - 1; y += 3.2) box(plain, f, 0.5, len - 0.5, y, y + 0.18, t - 0.08, t + 0.08, '#8a4636');
  }
  for (let y = floor + 3.8; y < top - 1; y += 3.2) for (const s of posts) box(plain, f, s - 0.07, s + 0.07, y, y + 0.14, -3.4, -0.55, STEEL);
  for (const s of posts) quad(plain, f.at(s, floor, -3.4), f.at(s, floor + 0.2, -3.4), f.at(s, floor + 7, -0.6), f.at(s, floor + 6.8, -0.6), STEEL);

  // Valla del solar, salvo donde ya hay medianera.
  edgesOf(lot).forEach((e, i) => {
    if (i === lot.length - 1) return;
    const beyond = world.buildingAt(e.mid[0] + e.out[0] * 0.5, e.mid[1] + e.out[1] * 0.5);
    if (beyond && beyond !== building) return;
    wall(plain, e.f, 0, e.len, base, floor + 2.6, '#8f8a80');
    const count = Math.ceil(e.len / 0.8);
    for (let k = 0; k <= count; k++) {
      const s = e.len * k / count;
      const [x, z] = plan(e.f, s, 0);
      world.addObstacle(x, z, 0.47);
      if (k % 2 === 0) box(plain, e.f, s - 0.06, s + 0.06, base, floor + 2.6, -0.1, 0.02, '#7a756c');
    }
  });
  cap(plain, lot, floor + 0.06, '#6f7348');
  for (let x = -181; x < -141; x += 2.4) {
    for (let z = -93; z < -69; z += 2.4) {
      if (!pointInRing(x, z, lot) || ringDistance(x, z, lot) < 1.4 || noise(x, z) < 0.35) continue;
      const r = 0.5 + noise(z, x) * 0.7;
      pyramid(plain, [[x - r, z], [x, z - r], [x + r, z], [x, z + r]], floor, floor + 0.5 + noise(x * 3, z) * 1.1, noise(x, z * 2) < 0.5 ? '#55703a' : '#6d8247');
      if (!world.buildingAt(x, z)) world.addObstacle(x, z, r);
    }
  }
}

const ROSE = '#cdb494';
const TRIM = '#e4d6bd';

// CIM, antiguo cuartel de marinería: dos plantas de sillería en torno al patio, ventanas en arco y
// la planta de vidrio de la universidad con su rótulo hacia la dársena.
function cim({ world, m: { ashlar, plain } }) {
  const building = buildingOf(world, 'cim');
  const ring = CIM_OUTLINE;
  const hole = building.holes?.[0];
  const base = baseOf(world, ring);
  const floor = Math.max(...soil(world, ring));
  const top = floor + 9.2;
  const south = face([-232.8, 251.1], [-161.7, 235.5], [-200, 190]);
  const door = south.f.at(south.len / 2, 0, 0);
  const dress = (e, out) => {
    wall(ashlar, e.f, 0, e.len, base, top, ROSE);
    box(plain, e.f, 0, e.len, floor + 4.5, floor + 4.75, 0, out * 0.15, TRIM);
    box(plain, e.f, 0, e.len, top - 0.3, top + 0.35, -out * 0.25, out * 0.22, TRIM);
    if (e.len < 3.5) return;
    for (const s of bays(e.len, 4.2, 0.4)) {
      // La puerta del dique no lleva ventana baja detrás.
      const [x, , z] = e.f.at(s, 0, 0);
      if (Math.hypot(x - door[0], z - door[2]) > 3) hueco(plain, e.f, s, 1.5, floor + 1.1, floor + 3.5, GLASS, TRIM, true, 0, out);
      hueco(plain, e.f, s, 1.4, floor + 5.6, floor + 7.8, GLASS, TRIM, true, 0, out);
    }
  };
  for (const e of edgesOf(ring)) dress(e, 1);
  // En el patio la normal del contorno entra en el edificio.
  if (hole) for (const e of edgesOf(hole)) dress(e, -1);
  const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), hole ? [hole.map(([x, z]) => new THREE.Vector2(x, z))] : []);
  const points = [...ring, ...(hole ?? [])];
  for (const [i, j, k] of faces) plain.tri(...[i, j, k].map((n) => at(points[n], top)), '#b9ae9c');
  // Portada hacia el agua.
  const { f, len } = south;
  hueco(plain, f, len / 2, 3.4, base + 0.3, floor + 4.2, '#3b2f27', TRIM, true, 0.04);
  box(plain, f, len / 2 - 3, len / 2 + 3, floor + 4.75, floor + 5.1, 0, 0.35, TRIM);

  // Planta de vidrio retranqueada, sobre las crujías sur y oeste.
  const west = face([-247.2, 200.5], [-256.1, 156.9], [-230, 180]);
  for (const [side, s0, s1, depth] of [[south, 2.4, len - 2.4, 12], [west, 1.2, west.len - 1.2, 10]]) {
    const attic = rect(side.f, s0, s1, -1.2, -depth);
    block(plain, attic, top, top + 3.2, '#6f8794');
    for (const e of edgesOf(attic)) for (let s = 0; s <= e.len; s += 2.4) box(plain, e.f, s - 0.05, s + 0.05, top, top + 3.2, 0, 0.08, '#c9d0d3');
    block(plain, rect(side.f, s0 - 0.6, s1 + 0.6, -0.5, -depth - 0.4), top + 3.2, top + 3.45, '#55595e');
    // Barandilla de la terraza.
    box(plain, side.f, s0, s1, top + 1.3, top + 1.38, -0.4, -0.32, '#9aa2a6');
    for (let s = s0; s <= s1; s += 2.4) box(plain, side.f, s - 0.04, s + 0.04, top, top + 1.35, -0.4, -0.32, '#9aa2a6');
  }
  const p = f.at(len / 2, top + 2, -1.05);
  return { lines: ['Universidad Politécnica de Cartagena'], x: p[0], y: p[1], z: p[2], angle: Math.atan2(south.out[0], south.out[1]), width: 40, height: 2.2, colour: '#f4f4f2' };
}

function signboard({ lines, x, y, z, angle, width, height, colour }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * height) / width);
  const g = canvas.getContext('2d');
  g.fillStyle = colour;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const row = canvas.height / lines.length;
  g.font = `700 ${Math.round(row * 0.8)}px system-ui, sans-serif`;
  lines.forEach((text, i) => g.fillText(text, 512, row * (i + 0.5), 1010));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  mesh.name = 'rótulo';
  return mesh;
}

export function buildCivic(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), brick: mesher(1.2), tile: mesher(2) };
  const c = { world, m };
  const group = new THREE.Group();
  group.name = 'civic';
  domingo(c);
  diego(c);
  llagostera(c);
  const signs = [];
  for (const [key, make] of Object.entries({ florentina, gisbert, zapata, cim })) {
    if (buildingOf(world, key)) signs.push(make(c));
  }
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  if (typeof document !== 'undefined') for (const sign of signs) if (sign) group.add(signboard(sign));
  return group;
}
