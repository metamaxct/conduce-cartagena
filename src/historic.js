// Edificios históricos y patrimoniales del centro de Cartagena con modelo propio, sobre sus huellas del
// mapa. Formas aproximadas a partir de fotos de Wikimedia Commons (raw/photos/historic, ninguna imagen
// va en el juego). Cada constructor dice al principio de qué foto sale y qué es inventado.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT, pointInRing } from './world.js';
import { mesher, quad, frame, edgesOf, inset, centroid, ringDistance, wall, box, slab, arch, disc, opening, cap, lathe, pitched, noise, textures } from './landmarks-kit.js';

// Edificios por su identificador de OpenStreetMap (los índices de data.buildings no cambian nunca,
// pero así el código sigue valiendo si cambia el recuadro).
export const HISTORIC_IDS = {
  antiguones: 'r399403', // Cuartel de Antiguones
  autopsias: 'w48683508', // Pabellón de Autopsias del Hospital de Marina
  artilleria: 'r1174403', // Parque de Artillería, hoy Museo Histórico Militar
  estacion: 'w901154205', // Estación de ferrocarril (sin nombre en OSM)
  guardiamarinas: 'r399402', // Escuela de Guardiamarinas (Servicios Generales de la Armada)
  portada: 'w223279312', // Antigua Portada CIM (Portada de Aranguren, 1910)
  asamblea: 'w279395882', // Asamblea Regional de Murcia
  capitania: 'w49261231', // Capitanía Marítima de Cartagena
  cofradia: 'w49261242', // Cofradía de Pescadores y Lonja de Pescado
  regatas: 'w49261223', // Real Club de Regatas de Cartagena (nuevo edificio del puerto deportivo)
  cuartel: 'w1343824576', // Cuartel de la Guardia Civil
  obras: 'w49261212', // Autoridad Portuaria, antiguo edificio de la Junta de Obras del Puerto (1926)
};

// Sólo se marcan sólidos los que ninguna calzada del mapa pisa.
const SOLID = ['antiguones', 'autopsias', 'obras', 'artilleria', 'estacion', 'guardiamarinas', 'portada', 'asamblea', 'capitania', 'cofradia', 'regatas', 'cuartel'];

// Contorno exterior simplificado de Antiguones (los dos salientes redondos van aparte).
export const ANTIGUONES = {
  outer: [[596.1, -97.6], [593.3, -126.7], [587.1, -195.6], [584.6, -224.9], [521.8, -218.8], [534, -92.3]],
  turrets: [[598.4, -123.7, 3.7], [592.6, -199.5, 3.2]],
};

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const buildingOf = (world, key) => world.data.buildings[indexOf(world, HISTORIC_IDS[key])];
export const historicBuildings = (world) => new Set(Object.values(HISTORIC_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));

// Los contornos que de verdad se levantan (algunos se retranquean o se simplifican), por clave.
export function historicShells(world) {
  const shells = historicRings(world);
  if (shells.antiguones) shells.antiguones = ANTIGUONES.outer;
  if (shells.obras) shells.obras = inset(shells.obras, 1);
  if (shells.estacion) {
    const P = shells.estacion;
    shells.estacion = [P[6], P[11], P[12], P[5], P[4], P[3], P[2], P[1], P[0], P[13], P[14], P[15]];
  }
  return shells;
}

// Las huellas del mapa de los edificios que se levantan, por clave.
export function historicRings(world) {
  return Object.fromEntries(Object.keys(HISTORIC_IDS).filter((k) => buildingOf(world, k)).map((k) => [k, buildingOf(world, k).p]));
}

export function solidHistoric(world) {
  for (const key of SOLID) {
    const b = buildingOf(world, key);
    if (b) b.solid = true;
  }
}

const ground = (world, x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at = ([x, z], y) => [x, y, z];

// Alturas del suelo cada metro a lo largo del contorno y en su interior.
function soil(world, ring, holes = []) {
  const pts = ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    return Array.from({ length: n }, (_, k) => mix(a, b, k / n));
  });
  for (const h of holes) h.forEach((a, i) => { const b = h[(i + 1) % h.length]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = 0; k < n; k++) pts.push(mix(a, b, k / n)); });
  return pts.map(([x, z]) => ground(world, x, z));
}
const lowest = (world, ring, holes) => Math.min(...soil(world, ring, holes)) - 0.5;
const highest = (world, ring, holes) => Math.max(...soil(world, ring, holes));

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

// Centros repartidos a lo ancho de un paño.
function bays(len, every, margin = 0) {
  const n = Math.max(1, Math.floor((len - margin * 2) / every));
  return Array.from({ length: n }, (_, i) => margin + ((i + 0.5) * (len - margin * 2)) / n);
}

function walls(m, ring, y0, y1, col) {
  for (const e of edgesOf(ring)) wall(m, e.f, 0, e.len, y0, y1, col);
}

// Hueco con su recercado.
function hueco(m, f, s, w, y0, y1, glass, trim, arched = false, t = 0, side = 1) {
  opening(m, f, s - w / 2 - 0.16, s + w / 2 + 0.16, y0 - 0.12, y1 + 0.16, t + side * 0.04, trim, arched);
  opening(m, f, s - w / 2, s + w / 2, y0, y1, t + side * 0.07, glass, arched);
}

// Reja: barrotes verticales sobre un hueco.
function grille(m, f, s, w, y0, y1, t, col, step = 0.22) {
  for (let u = -w / 2 + step / 2; u < w / 2; u += step) wall(m, f, s + u - 0.018, s + u + 0.018, y0, y1, col, t);
}

// Tejado de faldones sobre un contorno convexo: cada paso es [fracción de la planta, altura sobre y].
function hip(m, ring, y, steps, col, [cx, cz] = centroid(ring), fill = true) {
  const at2 = (k, dy) => ring.map(([x, z]) => at([cx + (x - cx) * k, cz + (z - cz) * k], y + dy));
  const rings = [at2(1, 0), ...steps.map(([k, dy]) => at2(k, dy))];
  for (let r = 0; r < rings.length - 1; r++) {
    rings[r].forEach((a, i) => {
      const j = (i + 1) % ring.length;
      quad(m, a, rings[r][j], rings[r + 1][j], rings[r + 1][i], col);
    });
  }
  const top = rings.at(-1);
  if (fill && steps.at(-1)[0] > 0.02) for (let i = 1; i < top.length - 1; i++) m.tri(top[0], top[i], top[i + 1], col);
}

const CREAM = '#e3d8bf';
const PALE = '#efe8d6';
const GRANITE = '#a79d8d';
const GLASS = '#34454e';
const HOLE = '#2b241d';
const IRON = '#2a2e31';
const TILE = '#b0674c';

// ---------------------------------------------------------------------------------------------------
// Cuartel de Antiguones (1785-1790), hoy de la Universidad Politécnica: cuatro crujías de tres plantas
// en torno a un patio, zócalo de sillería con talud, paños crema con ventanas pequeñas en tres filas,
// remate de cornisa y dos garitas redondas al este. Fotos antigones-1 y antigones-2 (P4K1T0, CC BY-SA 4.0).
// Aproximado: la altura, el reparto de ventanas y los tejados bajos; no se ve la cubierta de vidrio del
// patio ni la portada del lado de la ciudad. Inventadas las crujías interiores del patio.
function antiguones({ world, m: { plain, ashlar, tile } }) {
  const building = buildingOf(world, 'antiguones');
  const hole = building.holes?.[0] ?? [];
  const ring = ANTIGUONES.outer;
  const base = lowest(world, building.p);
  const deck = Math.max(...soil(world, building.p, [hole])) + 0.6; // plataforma sobre la que se alza el cuartel
  const sill = deck + 1.2;
  const top = deck + 13.2;
  const cx = centroid(ring);

  for (const e of edgesOf(ring)) {
    const { f, len } = e;
    // Zócalo con talud: sillería hasta la plataforma y paño más oscuro que se retranquea.
    wall(ashlar, f, 0, len, base, deck, GRANITE);
    quad(plain, f.at(0, deck, 0), f.at(len, deck, 0), f.at(len, deck, -0.3), f.at(0, deck, -0.3), PALE);
    wall(plain, f, 0, len, deck, top, CREAM, -0.3);
    box(plain, f, 0, len, deck + 0.0, deck + 0.35, -0.3, 0.45, PALE);
    // Cornisa y antepecho.
    box(plain, f, 0, len, top - 0.7, top, -0.3, 0.55, PALE);
    box(plain, f, 0, len, top, top + 0.7, -0.3, 0.1, CREAM);
    // Bandas de planta.
    for (const y of [deck + 4.8, deck + 8.9]) box(plain, f, 0, len, y, y + 0.2, -0.3, 0.12, PALE);
    // Pilastras cada 18 m aproximadamente.
    for (const s of bays(len, 18, 0).map((v, i, a) => (i ? (v + a[i - 1]) / 2 : 0)).slice(1)) box(plain, f, s - 0.4, s + 0.4, deck, top - 0.7, -0.3, 0.2, PALE);
    for (const s of [0.4, len - 0.4]) box(plain, f, s - 0.4, s + 0.4, deck, top - 0.7, -0.3, 0.2, PALE);
    // Ventanas: tres filas de huecos estrechos con recercado.
    for (const s of bays(len, 4.2, 1.2)) {
      for (const [y, h] of [[deck + 1.3, 2.1], [deck + 5.4, 2.2], [deck + 9.5, 2.2]]) hueco(plain, f, s, 1.1, y, y + h, GLASS, PALE, false, -0.3);
    }
  }
  // La puerta principal, al lado del oeste de la ciudad: portón con dintel y escudo.
  const west = face(ring[4], ring[5], [560, -160]);
  hueco(plain, west.f, west.len / 2, 3, deck, deck + 3.8, '#3d2f26', PALE, true, -0.3);
  box(plain, west.f, west.len / 2 - 2.2, west.len / 2 + 2.2, deck + 4.2, deck + 4.55, -0.3, 0.6, PALE);

  // Plataforma del tejado: faldón bajo de teja hacia fuera y azotea al centro.
  const k = 0.84;
  hip(tile, ring, top, [[0.9, 1.4], [k, 1.9]], TILE, cx, false);
  const inner = ring.map(([x, z]) => [cx[0] + (x - cx[0]) * k, cx[1] + (z - cx[1]) * k]);
  const faces = THREE.ShapeUtils.triangulateShape(inner.map(([x, z]) => new THREE.Vector2(x, z)), [hole.map(([x, z]) => new THREE.Vector2(x, z))]);
  const pts = [...inner, ...hole];
  for (const [i, j, l] of faces) tile.tri(...[i, j, l].map((n) => at(pts[n], top + 1.9)), '#b4705a');
  // Patio: suelo y paños interiores.
  for (const e of edgesOf(hole)) {
    wall(plain, e.f, 0, e.len, deck, top + 1.9, CREAM);
    box(plain, e.f, 0, e.len, top + 1.4, top + 1.9, -0.2, 0.3, PALE);
    for (const s of bays(e.len, 4.4, 1)) {
      for (const [y, h] of [[deck + 1.3, 2.1], [deck + 5.4, 2.2], [deck + 9.5, 2.2]]) hueco(plain, e.f, s, 1.1, y, y + h, GLASS, PALE, false, 0, -1);
    }
  }
  cap(plain, hole, deck, '#bfb398');

  // Las dos garitas redondas del este.
  for (const [x, z, r] of ANTIGUONES.turrets) {
    lathe(ashlar, x, z, [[r, base], [r, deck], [r - 0.3, deck + 0.01]], 14, GRANITE);
    lathe(plain, x, z, [[r - 0.3, deck], [r - 0.3, top - 0.7], [r + 0.1, top - 0.7], [r + 0.1, top + 0.1], [r - 0.1, top + 0.1], [r - 0.1, top + 0.8]], 14, CREAM);
    lathe(plain, x, z, [[r - 0.1, top + 0.8], [0, top + 0.8]], 14, '#b9ae9c');
    for (const th of [-0.9, -0.3, 0.3, 0.9]) {
      const out = [Math.cos(th), Math.sin(th)];
      const f = frame([x, z], [-out[1], out[0]], out);
      for (const y of [deck + 2.4, deck + 6.5, deck + 10.5]) hueco(plain, f, 0, 0.9, y, y + 2, GLASS, PALE, false, r - 0.25);
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// Pabellón de Autopsias del antiguo Hospital de Marina: sala hexagonal de mampostería con pilastras
// de ladrillo en las esquinas, ventanas altas enrejadas y cúpula de teja a seis aguas con remate de
// piedra. Foto autopsias-1 (Wikimedia Commons). Aproximado: la altura; las caras ocultas.
function autopsias({ world, m: { plain, rubble, brick, tile } }) {
  const ring = buildingOf(world, 'autopsias').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.15;
  const top = floor + 7.4;
  const edges = edgesOf(ring);
  const RUBBLE = '#b7996f';
  const BRICK = '#d6b685';
  for (const e of edges) {
    const { f, len } = e;
    wall(rubble, f, 0, len, base, top, RUBBLE);
    wall(plain, f, 0, len, base, floor + 0.7, '#a99f91', 0.04);
    // Pilastras de ladrillo en las esquinas y cornisa escalonada.
    for (const s of [0.4, len - 0.4]) box(brick, f, s - 0.4, s + 0.4, base, top, -0.2, 0.1, BRICK);
    box(brick, f, 0, len, top - 0.35, top, -0.3, 0.25, BRICK);
    box(brick, f, 0, len, top, top + 0.2, -0.45, 0.45, BRICK);
    // Ventana alta con arco de ladrillo y reja en tres caras; hornacina ciega en las otras.
    const big = e.i === 0;
    const w = big ? 1.5 : 0.9;
    const y0 = floor + 2.2;
    const y1 = y0 + (big ? 3.1 : 2.8);
    opening(plain, f, len / 2 - w / 2 - 0.4, len / 2 + w / 2 + 0.4, y0 - 0.2, y1 + 0.3, 0.03, BRICK, true);
    opening(plain, f, len / 2 - w / 2, len / 2 + w / 2, y0, y1, 0.07, e.i < 4 ? HOLE : '#7a6c58', true);
    if (e.i < 4) grille(plain, f, len / 2, w, y0, y1 - w / 2, 0.1, IRON, 0.16);
  }
  // Cúpula de teja a seis aguas, algo abombada, y remate.
  const c = centroid(ring);
  const eave = ring.map(([x, z]) => [c[0] + (x - c[0]) * 1.1, c[1] + (z - c[1]) * 1.1]);
  hip(tile, eave, top + 0.2, [[0.97, 0.25], [0.8, 1.6], [0.6, 2.6], [0.36, 3.3], [0.14, 3.8]], '#b86e50', c);
  lathe(plain, c[0], c[1], [[0.3, top + 4], [0.4, top + 4.2], [0.25, top + 4.6], [0.35, top + 4.8], [0, top + 5.1]], 8, '#c9bfae');
  cap(plain, ring, top, '#a8a090');
}

// ---------------------------------------------------------------------------------------------------
// Parque de Artillería (siglo XVIII), hoy Museo Histórico Militar: dos plantas ocre con recercados
// blancos, ventanas en arco, balconcillos de forja arriba y rejas abajo, portada blanca con arco, dos
// cañones de guardia y balcón, y un antepecho de ladrillo con frontón central. Fotos artilleria-1 y
// artilleria-2 (Tordo12 y otra, Commons). Aproximado: el reparto de huecos, los laterales, el patio y
// la cubierta (plana tras el antepecho); la portada se pone en el lado de la calle del Parque.
function artilleria({ world, m: { plain, brick } }) {
  const building = buildingOf(world, 'artilleria');
  const ring = building.p;
  const hole = building.holes?.[0] ?? [];
  const base = lowest(world, ring, [hole]);
  const floor = highest(world, ring, [hole]) + 0.15;
  const mid = floor + 4.7;
  const eave = floor + 9.4;
  const OCHRE = '#e4c780';
  const WHITE = '#efe9dc';
  const BRICK = '#d2b27c';
  const edges = edgesOf(ring);
  const front = edges[8];
  const bay = (m, f, s, w, y0, y1, trim, arched, side = 1, t = 0) => hueco(m, f, s, w, y0, y1, GLASS, trim, arched, t, side);
  for (const e of edges) {
    const { f, len } = e;
    wall(plain, f, 0, len, base, eave, OCHRE);
    wall(plain, f, 0, len, base, floor + 0.8, '#b9ad98', 0.04);
    box(plain, f, 0, len, mid - 0.12, mid + 0.12, 0, 0.25, WHITE);
    box(plain, f, 0, len, eave - 0.35, eave, -0.2, 0.45, WHITE);
    wall(brick, f, 0, len, eave, eave + 1.5, BRICK, -0.1);
    box(plain, f, 0, len, eave + 1.4, eave + 1.6, -0.2, 0.3, WHITE);
    if (len < 6) continue;
    for (const s of bays(len, 5, 1.4)) {
      if (e === front && Math.abs(s - len / 2) < 6) continue;
      bay(plain, f, s, 1.3, floor + 1.4, floor + 3.8, WHITE, true);
      grille(plain, f, s, 1.3, floor + 1.4, floor + 3.2, 0.11, IRON, 0.18);
      bay(plain, f, s, 1.3, mid + 1.0, mid + 3.6, WHITE, true);
      box(plain, f, s - 0.85, s + 0.85, mid + 0.95, mid + 1.0, 0, 0.5, IRON);
      box(plain, f, s - 0.85, s + 0.85, mid + 1.9, mid + 1.95, 0.42, 0.47, IRON);
      grille(plain, f, s, 1.6, mid + 1.0, mid + 1.9, 0.45, IRON, 0.25);
    }
  }
  // Portada del frente.
  {
    const { f, len } = front;
    const c = len / 2;
    box(plain, f, c - 4.9, c + 4.9, base, eave, 0, 0.3, WHITE);
    wall(plain, f, c - 4.9, c + 4.9, floor + 1.0, eave, '#f4efe3', 0.31);
    for (let y = floor + 1.5; y < eave - 0.5; y += 0.75) wall(plain, f, c - 4.7, c + 4.7, y, y + 0.05, '#d9d2c1', 0.33);
    opening(plain, f, c - 1.9, c + 1.9, floor, floor + 4.6, 0.34, WHITE, true);
    opening(plain, f, c - 1.6, c + 1.6, floor, floor + 4.3, 0.37, '#4a1f1a', true);
    for (const d of [-2.7, 2.7]) lathe(plain, ...plan(f, c + d, 0.38), [[0.28, floor], [0.2, floor + 0.1], [0.2, floor + 2.3], [0.26, floor + 2.5], [0, floor + 2.7]], 8, '#2b2d2f');
    box(plain, f, c - 3.5, c + 3.5, mid + 0.1, mid + 0.4, 0.3, 0.68, WHITE);
    box(plain, f, c - 3.5, c + 3.5, mid + 1.35, mid + 1.42, 0.6, 0.66, IRON);
    grille(plain, f, c, 6.8, mid + 0.4, mid + 1.35, 0.64, IRON, 0.22);
    for (const d of [-1.3, 1.3]) {
      bay(plain, f, c + d, 1.5, mid + 0.8, mid + 3.8, '#f4efe3', true, 1, 0.31);
    }
    // Frontón de ladrillo con el emblema.
    slab(plain, f, [[c - 3.6, eave + 1.5], [c + 3.6, eave + 1.5], [c + 3.6, eave + 2.0], [c + 2.6, eave + 2.0], [c + 2.6, eave + 2.9], [c - 2.6, eave + 2.9], [c - 2.6, eave + 2.0], [c - 3.6, eave + 2.0]], -0.1, 0.2, BRICK);
    disc(plain, f, c, eave + 2.2, 0.5, 0.22, '#4a4036', 8);
  }
  // Azotea con un pequeño pretil y el patio.
  const k = 0.985;
  const [cx, cz] = centroid(ring);
  const inner = ring.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  const faces = THREE.ShapeUtils.triangulateShape(inner.map(([x, z]) => new THREE.Vector2(x, z)), [hole.map(([x, z]) => new THREE.Vector2(x, z))]);
  const pts = [...inner, ...hole];
  for (const [i, j, l] of faces) plain.tri(...[i, j, l].map((n) => at(pts[n], eave + 0.1)), '#9a8f82');
  for (const e of edgesOf(hole)) {
    wall(plain, e.f, 0, e.len, floor - 0.2, eave + 0.1, OCHRE);
    box(plain, e.f, 0, e.len, eave - 0.3, eave + 0.1, -0.15, 0.25, WHITE);
    box(plain, e.f, 0, e.len, mid - 0.12, mid + 0.12, -0.2, 0, WHITE);
    for (const s of bays(e.len, 5, 1.2)) {
      bay(plain, e.f, s, 1.3, floor + 1.4, floor + 3.8, WHITE, true, -1);
      bay(plain, e.f, s, 1.3, mid + 1.0, mid + 3.6, WHITE, true, -1);
    }
  }
  cap(plain, hole, floor - 0.2, '#b7ab93');
}

// ---------------------------------------------------------------------------------------------------
// Estación de ferrocarril (1907, Marqués de Fuente el Sol; compañía MZA): ladrillo visto con
// recercados de piedra, gran arco central con vidriera y marquesina de cristal, reloj en el frontón,
// arcos abajo y ventanas con frontones y balconcillos arriba, y dos alas bajas hacia las vías. Fotos
// estacion-2 (Holmstad, CC BY-SA 4.0) y estacion-3 (Ricote, CC BY 2.0). Aproximado: reparto de huecos y
// alturas; los laterales de las alas son inventados y faltan las marquesinas de los andenes.
function estacion({ world, m: { plain, brick, ashlar } }) {
  const outline = buildingOf(world, 'estacion').p;
  const P = outline;
  const base = lowest(world, outline);
  const floor = highest(world, outline) + 0.1;
  const BRICK = '#c89f6b';
  const STONE = '#e3d2a6';
  const GREEN = '#33483a';
  const top = floor + 11.4;
  const main = [P[6], P[11], P[12], P[5]];
  const front = face(P[6], P[11], [880, -552]);
  const { f, len } = front;
  const c = len / 2;
  // Cuerpo central: ladrillo, zócalo de piedra y cornisa.
  for (const e of edgesOf(main)) {
    const isFront = e.i === 0;
    wall(brick, e.f, 0, e.len, base, top, BRICK);
    wall(ashlar, e.f, 0, e.len, base, floor + 1.0, '#cbbfa6', 0.04);
    box(plain, e.f, 0, e.len, floor + 5.5, floor + 5.85, -0.05, 0.3, STONE);
    box(plain, e.f, 0, e.len, top - 0.55, top, -0.1, 0.5, STONE);
    box(plain, e.f, 0, e.len, top, top + 0.15, -0.2, 0.4, STONE);
    box(plain, e.f, 0, e.len, top + 0.85, top + 1.0, -0.2, 0.4, STONE);
    for (let s = 0.3; s < e.len; s += 1.1) box(plain, e.f, s - 0.12, s + 0.12, top + 0.15, top + 0.85, -0.05, 0.3, '#d9c897');
    if (isFront) continue;
    for (const s of bays(e.len, 4.4, 1.5)) {
      hueco(plain, e.f, s, 1.3, floor + 1.3, floor + 4.4, GREEN, STONE, true);
      hueco(plain, e.f, s, 1.2, floor + 6.9, floor + 9.6, GREEN, STONE, false);
    }
  }
  // Esquinas de piedra del frente.
  for (const s of [0.5, len - 0.5]) box(plain, f, s - 0.5, s + 0.5, floor + 1, top, -0.05, 0.3, STONE);
  // Planta baja: arcos de piedra con puertas verdes; el pórtico central, más grande.
  for (const s of bays(len, 4.4, 1.6)) {
    const gate = Math.abs(s - c) < 6.5;
    if (!gate) {
      opening(plain, f, s - 1.35, s + 1.35, floor + 0.9, floor + 4.9, 0.05, STONE, true);
      opening(plain, f, s - 1.05, s + 1.05, floor + 1.0, floor + 4.6, 0.09, GREEN, true);
      box(plain, f, s - 0.04, s + 0.04, floor + 1.0, floor + 3.4, 0.1, 0.13, '#1f2b23');
    }
    // Primera planta: balconcillo, ventana y frontón triangular.
    if (Math.abs(s - c) > 6.5) {
      box(plain, f, s - 1.15, s + 1.15, floor + 6.0, floor + 6.35, 0, 0.55, STONE);
      wall(plain, f, s - 1.1, s + 1.1, floor + 6.35, floor + 7.2, '#cfc19a', 0.5);
      box(plain, f, s - 1.15, s + 1.15, floor + 7.2, floor + 7.3, 0.1, 0.55, STONE);
      hueco(plain, f, s, 1.25, floor + 7.4, floor + 10.0, GREEN, '#e9dbb0', true);
      slab(plain, f, [[s - 1.1, floor + 10.2], [s + 1.1, floor + 10.2], [s, floor + 10.9]], 0, 0.18, STONE);
    }
  }
  // Portal central: gran arco con vidriera, pilastras y frontón del reloj.
  box(plain, f, c - 5.5, c + 5.5, floor + 1, top, 0, 0.3, STONE);
  opening(plain, f, c - 4.2, c + 4.2, floor + 5.2, floor + 10.8, 0.35, '#e9dbb0', true);
  opening(plain, f, c - 3.7, c + 3.7, floor + 5.2, floor + 10.5, 0.4, '#6e4b37', true);
  for (let u = -3.2; u <= 3.3; u += 0.8) wall(plain, f, c + u - 0.03, c + u + 0.03, floor + 5.2, floor + 9.6, '#3b2a20', 0.43);
  for (const d of [-3.6, 0, 3.6]) {
    opening(plain, f, c + d - 1.4, c + d + 1.4, floor + 0.9, floor + 4.6, 0.35, STONE, true);
    opening(plain, f, c + d - 1.1, c + d + 1.1, floor + 1.0, floor + 4.4, 0.4, '#1d1c1a', true);
  }
  for (const d of [-5.6, 5.6]) {
    box(plain, f, c + d - 0.5, c + d + 0.5, top, top + 2.1, 0, 0.35, STONE);
    disc(plain, f, c + d, top + 2.5, 0.35, 0.3, STONE, 8);
  }
  slab(plain, f, [[c - 4.6, top], [c + 4.6, top], [c + 4, top + 1.1], [c + 2.4, top + 1.6], [c + 2.2, top + 3.4], [c, top + 4.4], [c - 2.2, top + 3.4], [c - 2.4, top + 1.6], [c - 4, top + 1.1]], -0.1, 0.3, STONE);
  disc(plain, f, c, top + 2.4, 1.05, 0.34, '#f2eee2', 14);
  box(plain, f, c - 0.04, c + 0.04, top + 2.4, top + 3.25, 0.36, 0.4, '#2b2a28');
  box(plain, f, c, c + 0.6, top + 2.36, top + 2.44, 0.36, 0.4, '#2b2a28');
  // Marquesina de cristal sobre el pórtico.
  box(plain, f, c - 5.2, c + 5.2, floor + 5.0, floor + 5.12, 0.3, 0.7, '#4c6a5a');
  for (let u = -4.8; u <= 4.85; u += 1.6) box(plain, f, c + u - 0.05, c + u + 0.05, floor + 4.3, floor + 5.0, 0.3, 0.7, '#242628');
  // Las dos alas bajas hacia las vías.
  const wings = [[P[4], P[3], P[2], P[1]], [P[0], P[12], P[13], P[14], P[15]]];
  wings.forEach((ring) => {
    const eave = floor + 8.6;
    for (const e of edgesOf(ring)) {
      if (e.len < 1) continue;
      wall(brick, e.f, 0, e.len, base, eave, BRICK);
      wall(ashlar, e.f, 0, e.len, base, floor + 1.0, '#cbbfa6', 0.04);
      box(plain, e.f, 0, e.len, floor + 5.5, floor + 5.8, -0.05, 0.25, STONE);
      box(plain, e.f, 0, e.len, eave - 0.45, eave, -0.1, 0.45, STONE);
      box(plain, e.f, 0, e.len, eave, eave + 0.8, -0.2, 0.1, '#d9c897');
      if (e.len < 5) continue;
      for (const s of bays(e.len, 4.4, 1.2)) {
        hueco(plain, e.f, s, 1.3, floor + 1.3, floor + 4.4, GREEN, STONE, true);
        hueco(plain, e.f, s, 1.2, floor + 6.5, floor + 8.0, GREEN, STONE, false);
      }
    }
    cap(plain, ring, eave + 0.1, '#8b857a');
  });
  cap(plain, main, top + 0.1, '#8b857a');
}

// ---------------------------------------------------------------------------------------------------
// Escuela de Guardiamarinas (hoy Servicios Generales de la Armada): bloque crema de cuatro plantas con
// sillares en las esquinas, cornisas marcadas, balconcillos en la planta noble, paños rehundidos a los
// lados, balaustrada y un cuerpo octogonal sobre el centro. Fotos guardia-1 (P4K1T0, CC0) y guardia-3
// (Ortega, CC BY-SA 2.0). Aproximado: reparto de huecos y alturas; el patio y los costados sin foto son
// inventados; la terraza con escalinata de la foto no se ve en el relieve y no se dibuja.
function guardiamarinas({ world, m: { plain, ashlar } }) {
  const building = buildingOf(world, 'guardiamarinas');
  const ring = building.p;
  const hole = building.holes?.[0] ?? [];
  const base = lowest(world, ring, [hole]);
  const floor = highest(world, ring, [hole]) + 0.2;
  const CREAM2 = '#ead9a8';
  const QUOIN = '#dccb98';
  const WHITE = '#f1e8cf';
  const m1 = floor + 4.4;
  const m2 = floor + 9.2;
  const top = floor + 13.0;
  const edges = edgesOf(ring);
  const mainEdge = edges[1];
  for (const e of edges) {
    const { f, len } = e;
    const main = e === mainEdge;
    wall(plain, f, 0, len, base, top, CREAM2);
    wall(ashlar, f, 0, len, base, m1, QUOIN, 0.05);
    box(plain, f, 0, len, m1 - 0.3, m1 + 0.12, -0.05, 0.4, WHITE);
    box(plain, f, 0, len, m2 - 0.1, m2 + 0.25, -0.05, 0.5, WHITE);
    box(plain, f, 0, len, top - 0.7, top, -0.1, 0.6, WHITE);
    box(plain, f, 0, len, top, top + 0.2, -0.2, 0.5, WHITE);
    box(plain, f, 0, len, top + 0.9, top + 1.1, -0.2, 0.5, WHITE);
    for (let s = 0.3; s < len; s += 1.0) box(plain, f, s - 0.1, s + 0.1, top + 0.2, top + 0.9, -0.05, 0.3, '#e8dfc4');
    // Sillares alternos en las esquinas.
    for (let k = 0, y = floor + 4.4; y < top - 0.7; k++, y += 0.6) {
      const w = k % 2 ? 1.5 : 0.9;
      for (const [s0, s1] of [[0, w], [len - w, len]]) wall(plain, f, s0, s1, y, y + 0.55, QUOIN, 0.07);
    }
    for (const s of bays(len, 4.2, 2.2)) {
      // Planta baja: ventana enrejada.
      hueco(plain, f, s, 1.3, floor + 1.0, floor + 3.4, GLASS, WHITE, false);
      grille(plain, f, s, 1.3, floor + 1.0, floor + 3.4, 0.12, IRON, 0.2);
      // Planta noble con balconcillo.
      hueco(plain, f, s, 1.25, m1 + 0.9, m1 + 3.7, GLASS, WHITE, false);
      box(plain, f, s - 1.0, s + 1.0, m1 + 0.4, m1 + 0.6, 0, 0.6, WHITE);
      box(plain, f, s - 1.0, s + 1.0, m1 + 1.4, m1 + 1.5, 0.5, 0.58, WHITE);
      grille(plain, f, s, 2, m1 + 0.6, m1 + 1.4, 0.54, WHITE, 0.2);
      // Segunda planta.
      hueco(plain, f, s, 1.1, m2 + 0.9, m2 + 3.0, GLASS, WHITE, false);
    }
    if (main) {
      const c = len / 2;
      // Entrada central: arco, escudo y balcón sobre ménsulas.
      opening(plain, f, c - 1.6, c + 1.6, floor, floor + 4.1, 0.08, WHITE, true);
      opening(plain, f, c - 1.3, c + 1.3, floor, floor + 3.8, 0.11, '#1d1a18', true);
      box(plain, f, c - 2.2, c + 2.2, m1 + 0.4, m1 + 0.6, 0, 0.6, WHITE);
      // Cuerpo octogonal con balaustrada sobre el centro.
      const [px, pz] = plan(f, c, -9);
      lathe(plain, px, pz, [[3.2, top], [3.2, top + 3.6], [3.55, top + 3.7], [3.55, top + 4], [3.2, top + 4], [3.2, top + 4.9]], 8, CREAM2, { turn: Math.PI / 8 });
      lathe(plain, px, pz, [[3.2, top + 4.9], [3.6, top + 4.9], [3.6, top + 5.1], [0, top + 5.1]], 8, WHITE, { turn: Math.PI / 8 });
      const apothem = 3.2 * Math.cos(Math.PI / 8);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const side = frame([px, pz], [Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]);
        hueco(plain, side, 0, 1.0, top + 1.2, top + 3.0, GLASS, WHITE, false, apothem);
      }
    }
  }
  // Azotea y patio.
  const [cx, cz] = centroid(ring);
  const inner = ring.map(([x, z]) => [cx + (x - cx) * 0.99, cz + (z - cz) * 0.99]);
  const faces = THREE.ShapeUtils.triangulateShape(inner.map(([x, z]) => new THREE.Vector2(x, z)), [hole.map(([x, z]) => new THREE.Vector2(x, z))]);
  const pts = [...inner, ...hole];
  for (const [i, j, l] of faces) plain.tri(...[i, j, l].map((n) => at(pts[n], top + 0.1)), '#8f877b');
  for (const e of edgesOf(hole)) {
    wall(plain, e.f, 0, e.len, floor, top + 0.1, CREAM2);
    box(plain, e.f, 0, e.len, top - 0.5, top + 0.1, -0.15, 0.3, WHITE);
    for (const s of bays(e.len, 4.2, 1.5)) for (const y of [floor + 1.0, m1 + 0.9, m2 + 0.9]) hueco(plain, e.f, s, 1.1, y, y + 2.4, GLASS, WHITE, false, 0, -1);
  }
  cap(plain, hole, floor, '#b9ab8e');
}

// ---------------------------------------------------------------------------------------------------
// Portada de Aranguren (1910), antigua puerta del cuartel de marinería: frente blanco de dos alturas
// con dos pilonos altos, gran arco con ventanas enrejadas y puerta de forja, remate con «1910» y alas
// bajas con ventana enrejada. Foto aranguren-1 (P4K1T0, CC0). Aproximado: el grosor y el reverso; la
// reja curva de detrás del ala derecha no se dibuja.
function portada({ world, m: { plain } }) {
  const ring = buildingOf(world, 'portada').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.1;
  const WHITE = '#eeeadb';
  const SHADE = '#d9d3bf';
  const front = face(ring[0], ring[1], [-230, 116]);
  const { f, len } = front;
  const c = len / 2;
  const h = (y) => floor + y;
  // Silueta del frente, de izquierda a derecha, extruida hacia el interior.
  const sil = [[0, base], [len, base], [len, h(5.4)], [len - 6.4, h(5.4)], [len - 6.4, h(8)], [c + 3.7, h(8.2)], [c + 3.7, h(12.4)], [c + 2.1, h(12.4)], [c + 2.1, h(10.4)], [c + 1.2, h(10.4)], [c + 1.2, h(11.9)], [c - 1.2, h(11.9)], [c - 1.2, h(10.4)], [c - 2.1, h(10.4)], [c - 2.1, h(12.4)], [c - 3.7, h(12.4)], [c - 3.7, h(8.2)], [6.4, h(8)], [6.4, h(5.4)], [0, h(5.4)]];
  slab(plain, f, sil, -1.4, 0, WHITE);
  wall(plain, f, 0, len, base, floor + 0.9, '#bdb6a3', 0.04);
  // Cornisas y remates.
  box(plain, f, 0, 6.4, h(5.4), h(5.75), -0.2, 0.35, SHADE);
  box(plain, f, len - 6.4, len, h(5.4), h(5.75), -0.2, 0.35, SHADE);
  for (const s of [c - 2.9, c + 2.9]) {
    box(plain, f, s - 1.05, s + 1.05, h(12.4), h(12.9), -0.2, 0.35, SHADE);
    for (const y of [h(6.4), h(9.4)]) wall(plain, f, s - 0.55, s + 0.55, y, y + 0.9, SHADE, 0.06);
  }
  box(plain, f, c - 1.5, c + 1.5, h(11.9), h(12.3), -0.1, 0.3, SHADE);
  // Gran arco con las ventanas altas enrejadas.
  arch(plain, f, c, h(6.4), 2.9, 3.5, 0, 0.35, SHADE, 12);
  opening(plain, f, c - 2.9, c + 2.9, h(4.9), h(6.4) + 2.9, 0.08, '#3a3733', true);
  for (const d of [-1.2, 1.2]) {
    opening(plain, f, c + d - 0.55, c + d + 0.55, h(6.2), h(8.6), 0.11, '#6f7c84', true);
    grille(plain, f, c + d, 1.1, h(6.2), h(8.2), 0.13, IRON, 0.18);
  }
  box(plain, f, c - 3.2, c + 3.2, h(4.7), h(5.0), 0, 0.4, SHADE);
  // Puerta de forja.
  opening(plain, f, c - 1.5, c + 1.5, floor, h(4.3), 0.1, SHADE, true);
  opening(plain, f, c - 1.25, c + 1.25, floor, h(4.1), 0.13, '#26241f', true);
  grille(plain, f, c, 2.5, floor, h(3.4), 0.15, '#4a4640', 0.16);
  // Ventanas enrejadas de las alas.
  for (const s of [2.3, len - 3.4]) {
    hueco(plain, f, s, 1.0, h(1.6), h(4.0), '#2f2d29', WHITE, false);
    grille(plain, f, s, 1.0, h(1.6), h(4.0), 0.12, IRON, 0.17);
  }
  disc(plain, f, len - 6.9, h(6.7), 0.5, 0.15, SHADE, 8);
  // Costados y trasera lisos.
  for (const e of edgesOf(ring).slice(1)) {
    wall(plain, e.f, 0, e.len, base, h(5.6), WHITE);
    box(plain, e.f, 0, e.len, h(5.4), h(5.7), -0.1, 0.25, SHADE);
  }
  cap(plain, ring, h(5.65), '#a9a396');
}

// ---------------------------------------------------------------------------------------------------
// Asamblea Regional de Murcia (1998, Martorell, Bohigas y Mackay): zócalo oscuro con columnas de mármol
// con anillos de bronce, plataforma oval de cristal sobre ménsulas, banda de mosaico gris azulado de
// trencadís y piso superior de ventanas en arco con columnillas blancas bajo un borde ondulado. Fotos
// asamblea-1 (Beatriz90, CC BY-SA 3.0) y asamblea-2 (Zarateman, CC0). Muy esquemático: la forma
// verdadera es curva y aquí se sigue la huella recta; faltan los arbotantes inclinados, el escudo y
// los relieves; las columnas se ponen en los lados que miran al sur, donde está el Paseo de Alfonso XIII.
function asamblea({ world, m: { plain, ashlar } }) {
  const ring = buildingOf(world, 'asamblea').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.15;
  const DARK = '#55524f';
  const MOSAIC = '#a2b3ba';
  const MOSAIC2 = '#c4cdc8';
  const MARBLE = '#dcd9d0';
  const deck = floor + 5.6;
  const mid = floor + 9.4;
  const top = floor + 13.0;
  for (const e of edgesOf(ring)) {
    const { f, len } = e;
    wall(ashlar, f, 0, len, base, deck, DARK);
    // Plataforma de cristal sobre el zócalo.
    box(plain, f, 0, len, deck, deck + 0.55, -0.1, 0.6, MOSAIC);
    wall(plain, f, 0, len, deck + 0.55, mid, '#8fa3ad', 0.01);
    box(plain, f, 0, len, mid - 0.45, mid, -0.1, 0.6, MOSAIC);
    for (let s = 0.6; s < len; s += 1.7) box(plain, f, s - 0.05, s + 0.05, deck + 0.55, mid - 0.45, 0.01, 0.12, '#f1eee6');
    // Piso superior de arcos con columnillas, bajo el borde ondulado de mosaico.
    wall(plain, f, 0, len, mid, top - 0.5, '#c9d4d8', 0.0);
    for (let s = 0.9; s < len - 0.4; s += 1.45) {
      opening(plain, f, s - 0.45, s + 0.45, mid + 0.6, top - 0.8, 0.05, '#46565d', true);
      box(plain, f, s + 0.65 - 0.06, s + 0.65 + 0.06, mid, top - 0.5, 0.02, 0.15, '#f1eee6');
    }
    box(plain, f, 0, len, top - 0.5, top + 0.3, -0.15, 0.5, MOSAIC2);
    // Columnas de mármol en los lados que miran al sur.
    if (e.out[1] > 0.5 && len > 4.5) {
      for (let s = 1.5; s < len - 1.0; s += 4.6) {
        const [x, z] = plan(f, s, 0);
        lathe(plain, x, z, [[0.6, floor], [0.6, floor + 0.3], [0.48, floor + 0.4], [0.48, deck - 0.5], [0.6, deck - 0.4], [0.6, deck]], 10, MARBLE);
        lathe(plain, x, z, [[0.52, floor + 2.2], [0.52, floor + 2.4]], 10, '#8a5a2f');
      }
    }
  }
  cap(plain, ring, top + 0.3, '#9aa7ac');
}

// ---------------------------------------------------------------------------------------------------
// Capitanía Marítima: palacete neoclásico de piedra clara, tres plantas y azotea con cornisa. Zócalo
// almohadillado con puerta de arco en el centro y dos ventanas enrejadas; piso noble con tres balcones
// de forja sobre ménsulas; segundo piso con tres balcones y frontón sobre el hueco central. Foto
// capitania-1 (Puntin1969, CC BY 2.0). Aproximado: el reparto exacto de huecos; la altura total (unos
// 17 m) se deduce de la proporción de la foto; los otros tres lados son inventados (huecos simples).
function capitania({ world, m: { plain, ashlar } }) {
  const ring = buildingOf(world, 'capitania').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.1;
  const STONE = '#e4dbc8';
  const SHADE = '#cfc5b0';
  const [cx, cz] = centroid(ring);
  const front = face(ring[2], ring[3], [cx, cz]);
  const m1 = floor + 5.2;
  const m2 = floor + 10.2;
  const top = floor + 15.6;
  for (const e of edgesOf(ring)) {
    const { f, len } = e;
    const main = e.i === 2;
    wall(plain, f, 0, len, base, top, STONE);
    wall(ashlar, f, 0, len, base, m1, '#d6ccb6', 0.05);
    box(plain, f, 0, len, m1 - 0.2, m1 + 0.2, -0.05, 0.4, SHADE);
    box(plain, f, 0, len, m2 - 0.15, m2 + 0.15, -0.05, 0.35, SHADE);
    box(plain, f, 0, len, top - 0.8, top, -0.1, 0.6, SHADE);
    box(plain, f, 0, len, top, top + 0.8, -0.05, 0.3, STONE);
    box(plain, f, 0, len, top + 0.8, top + 1.0, -0.1, 0.4, SHADE);
    for (const sc of [0.8, len - 0.8]) box(plain, f, sc - 0.5, sc + 0.5, m1, top - 0.8, 0.0, 0.12, SHADE);
    if (len < 3) continue;
    if (!main) {
      for (const sc of bays(len, 4.3, 1.4)) {
        hueco(plain, f, sc, 1.1, floor + 1.2, floor + 3.8, GLASS, SHADE, false);
        hueco(plain, f, sc, 1.2, m1 + 1.0, m1 + 3.8, GLASS, SHADE, false);
        hueco(plain, f, sc, 1.1, m2 + 0.9, m2 + 3.3, GLASS, SHADE, false);
      }
    }
  }
  const { f, len } = front;
  const c = len / 2;
  const xs = [4.0, c, len - 4.0];
  // Planta baja: puerta de arco al centro y ventanas enrejadas.
  for (const sc of [xs[0], xs[2]]) {
    hueco(plain, f, sc, 2.0, floor + 1.3, floor + 4.0, '#2d3033', SHADE, false);
    grille(plain, f, sc, 2.0, floor + 1.3, floor + 4.0, 0.15, IRON, 0.2);
  }
  opening(plain, f, c - 1.9, c + 1.9, floor, floor + 4.5, 0.08, SHADE, true);
  opening(plain, f, c - 1.6, c + 1.6, floor, floor + 4.2, 0.11, '#17181a', true);
  box(plain, f, c - 2.1, c + 2.1, floor + 4.7, floor + 5.0, 0.0, 0.5, '#2f5a9a');
  // Piso noble y segundo piso: balcones.
  xs.forEach((sc, k) => {
    for (const [y0, w, arched] of [[m1, 1.5, k === 1], [m2, 1.3, false]]) {
      hueco(plain, f, sc, w, y0 + 1.0, y0 + 3.9, GLASS, SHADE, arched);
      box(plain, f, sc - 1.5, sc + 1.5, y0 + 0.25, y0 + 0.5, 0.0, 0.65, SHADE);
      box(plain, f, sc - 1.45, sc + 1.45, y0 + 1.45, y0 + 1.55, 0.55, 0.62, IRON);
      grille(plain, f, sc, 2.9, y0 + 0.5, y0 + 1.45, 0.6, IRON, 0.18);
      if (k === 1 && y0 === m2) slab(plain, f, [[sc - 1.2, y0 + 4.0], [sc + 1.2, y0 + 4.0], [sc, y0 + 4.8]], 0, 0.25, SHADE);
    }
  });
  cap(plain, ring, top + 0.15, '#9a9486');
}

// ---------------------------------------------------------------------------------------------------
// Cofradía de Pescadores y Lonja (años 1940): bloque blanco con franjas azules, cuerpo central de dos
// plantas con portal de arco azul y torre con reloj, alas más bajas con persianas, y detrás la nave
// larga de la lonja. Foto cofradia-1 (P4K1T0, CC0). Aproximado: el fondo de la nave, su altura y los
// costados (huecos simples, inventados); la torre se ha medido sobre la foto.
function cofradia({ world, m: { plain } }) {
  const ring = buildingOf(world, 'cofradia').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.15;
  const WHITE = '#f1f0ea';
  const BLUE = '#2f5bb8';
  const front = face(ring[0], ring[1], [767, 170]);
  const { f, len } = front;
  const c = len / 2;
  const roof = floor + 8.4;
  const wing = floor + 4.7;
  const hall = floor + 6.2;
  // Nave larga y costados: paredes blancas con zócalo azul y ventanas sencillas.
  for (const e of edgesOf(ring)) {
    if (e.i === 0) continue;
    wall(plain, e.f, 0, e.len, base, hall, WHITE);
    wall(plain, e.f, 0, e.len, base, floor + 0.8, BLUE, 0.03);
    box(plain, e.f, 0, e.len, hall - 0.15, hall + 0.5, -0.05, 0.2, BLUE);
    if (e.len > 10) for (const sc of bays(e.len, 5.0, 3)) {
      if (e.i === 1 && sc < 16) continue;
      hueco(plain, e.f, sc, 2.4, floor + 2.2, floor + 4.6, '#3c5b72', '#ffffff', false);
      box(plain, e.f, sc - 1.4, sc + 1.4, floor + 2.0, floor + 2.12, 0.0, 0.2, BLUE);
    }
  }
  cap(plain, ring, hall + 0.1, '#9fa09b');
  // Frente: cuerpo central de dos plantas y alas bajas.
  const wallsFront = (s0, s1, y) => {
    wall(plain, f, s0, s1, base, y, WHITE);
    wall(plain, f, s0, s1, base, floor + 0.7, BLUE, 0.04);
  };
  wallsFront(0, len, wing);
  wallsFront(c - 6, c + 6, roof);
  box(plain, f, c - 6.1, c + 6.1, roof, roof + 0.18, -0.1, 0.3, BLUE);
  box(plain, f, 0, c - 6, wing, wing + 0.14, -0.1, 0.3, BLUE);
  box(plain, f, c + 6, len, wing, wing + 0.14, -0.1, 0.3, BLUE);
  // Planta alta de las alas, retrasada.
  for (const [s0, s1] of [[1.2, c - 6.1], [c + 6.1, len - 1.2]]) {
    box(plain, f, s0, s1, wing, wing + 2.5, -3.5, -0.1, WHITE);
    box(plain, f, s0, s1, wing + 2.5, wing + 2.65, -3.6, 0.0, BLUE);
  }
  // Portal de arco azul con puerta y rótulo.
  opening(plain, f, c - 2.3, c + 2.3, floor, floor + 4.4, 0.4, BLUE, true);
  opening(plain, f, c - 1.7, c + 1.7, floor, floor + 3.9, 0.46, WHITE, true);
  opening(plain, f, c - 1.1, c + 1.1, floor, floor + 2.6, 0.5, '#8a5a30', false);
  // Ventanas: rejas a los lados del portal y persianas arriba.
  for (const sc of [c - 6.8, c - 4.1, c + 4.1, c + 6.8]) {
    const [s0, s1] = [sc - 1.2, sc + 1.2];
    opening(plain, f, s0, s1, floor + 1.4, floor + 3.2, 0.06, BLUE, false);
    for (let u = s0 + 0.3; u < s1; u += 0.35) wall(plain, f, u - 0.02, u + 0.02, floor + 1.45, floor + 3.15, '#dfe6f2', 0.1);
  }
  for (const sc of [c - 3.1, c + 3.1]) opening(plain, f, sc - 0.9, sc + 0.9, floor + 5.0, floor + 6.8, 0.08, '#d8d7d0', false);
  opening(plain, f, c - 0.6, c + 0.6, floor + 5.0, floor + 7.0, 0.08, '#3f4a55', false);
  for (const sc of [c - 9.8, c + 9.8]) {
    opening(plain, f, sc - 1.3, sc + 1.3, floor + 1.4, floor + 3.2, 0.06, BLUE, false);
    for (let u = sc - 1.0; u < sc + 1.3; u += 0.4) wall(plain, f, u - 0.02, u + 0.02, floor + 1.45, floor + 3.15, '#dfe6f2', 0.1);
  }
  // Torre del reloj con campanario.
  box(plain, f, c - 1.7, c + 1.7, roof, roof + 6.7, -3.4, -0.05, WHITE);
  box(plain, f, c - 1.7, c + 1.7, roof + 6.7, roof + 8.0, -3.4, -0.05, BLUE);
  box(plain, f, c - 2.2, c + 2.2, roof + 8.0, roof + 8.35, -3.9, 0.3, '#8b4a33');
  for (const row of [2.0, 3.1, 4.2, 5.3]) for (const du of [-0.9, 0, 0.9]) opening(plain, f, c + du - 0.18, c + du + 0.18, roof + row, roof + row + 0.5, 0.0, '#3c4651', false);
  disc(plain, f, c, roof + 5.9, 0.62, 0.05, '#f4f1e6', 14);
  box(plain, f, c - 0.03, c + 0.03, roof + 5.9, roof + 6.35, 0.06, 0.1, '#222');
  box(plain, f, c - 0.01, c + 0.35, roof + 5.9, roof + 5.95, 0.06, 0.1, '#222');
  for (const du of [-0.9, 0, 0.9]) opening(plain, f, c + du - 0.3, c + du + 0.3, roof + 6.9, roof + 7.8, 0.0, '#27455e', true);
  box(plain, f, c - 0.03, c + 0.03, roof + 8.35, roof + 11.0, -2.0, -1.94, '#444');
}

// ---------------------------------------------------------------------------------------------------
// Real Club de Regatas (años 2000): caja baja de dos alturas con la planta baja acristalada y entre
// pilares, y el piso superior envuelto en lamas horizontales de lámina verde, con el escudo del club
// (corona, áncora y gallardete naranja) sobre un lienzo de lamas. Fotos regatas-1 (P4K1T0, CC BY-SA 4.0)
// y regatas-2 (Zarateman, CC0). Aproximado: el número de lamas, y que el escudo se pone en ambos
// extremos y en un lado largo; la escuela de vela de la foto (otro volumen) no se dibuja.
function regatas({ world, m: { plain } }) {
  const ring = buildingOf(world, 'regatas').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.2;
  const GREEN = '#3f6c58';
  const GREEN2 = '#2f5545';
  const DARK = '#232a2d';
  const glassTop = floor + 3.5;
  const top = floor + 8.8;
  for (const e of edgesOf(ring)) {
    const { f, len } = e;
    // Planta baja: vidrio oscuro entre pilares.
    wall(plain, f, 0, len, base, glassTop, '#4a6670');
    for (let sc = 0.6; sc < len; sc += 4.2) box(plain, f, sc - 0.3, sc + 0.3, base, glassTop, -0.05, 0.3, '#6a5946');
    // Piso superior: fondo oscuro y lamas.
    wall(plain, f, 0, len, glassTop, top, DARK);
    box(plain, f, 0, len, glassTop, glassTop + 0.25, -0.05, 0.45, '#44464a');
    for (let y = glassTop + 0.3, k = 0; y < top - 0.4; y += 0.62, k++) wall(plain, f, 0, len, y, y + 0.5, k % 2 ? GREEN2 : GREEN, 0.25);
    for (let sc = 0; sc <= len + 0.01; sc += 5.0) box(plain, f, Math.max(0, sc - 0.07), Math.min(len, sc + 0.07), glassTop, top + 0.2, 0.0, 0.5, '#9aa0a3');
    box(plain, f, 0, len, top, top + 0.2, -0.05, 0.45, '#44464a');
    // Escudo: lienzo liso con gallardete naranja y corona.
    if (e.i !== 2 && len > 10) {
      const c = len / 2;
      wall(plain, f, c - 5.5, c + 5.5, glassTop + 0.3, top - 0.2, '#3a7a6a', 0.28);
      slab(plain, f, [[c - 2.8, glassTop + 1.8], [c + 3.2, glassTop + 3.0], [c - 2.8, glassTop + 4.2]], 0.3, 0.36, '#e0833a');
      disc(plain, f, c - 0.8, top - 1.6, 0.6, 0.36, '#d6b24a', 8);
      box(plain, f, c - 3.4, c - 3.0, glassTop + 0.9, top - 1.0, 0.3, 0.36, '#d6b24a');
    }
  }
  cap(plain, ring, top + 0.25, '#7b8083');
}

// ---------------------------------------------------------------------------------------------------
// Cuartel de la Guardia Civil (años 60): bloque bajo de dos plantas, con testeros de sillería de
// piedra y entre ellos fajas continuas de ventanas con montantes de color crema, cubierta plana con
// cornisa fina. Foto guardiacivil-1 (P4K1T0, CC BY-SA 4.0). Aproximado: las alturas y el reparto de
// los costados; el cuerpo trasero más alto de la foto se resuelve como un solo nivel.
function cuartel({ world, m: { plain, rubble } }) {
  const ring = buildingOf(world, 'cuartel').p;
  const base = lowest(world, ring);
  const floor = highest(world, ring) + 0.1;
  const STONE = '#c7b48e';
  const CREAM = '#e3d9bc';
  const top = floor + 7.8;
  for (const e of edgesOf(ring)) {
    const { f, len } = e;
    wall(rubble, f, 0, len, base, top, STONE);
    box(plain, f, 0, len, top - 0.1, top + 0.35, -0.05, 0.4, CREAM);
    box(plain, f, 0, len, floor + 3.95, floor + 4.35, -0.02, 0.3, CREAM);
    if (len < 12) continue;
    const s0 = Math.min(5, len * 0.2);
    for (const [y0, y1] of [[floor + 1.1, floor + 3.8], [floor + 4.7, floor + 7.2]]) {
      wall(plain, f, s0, len - s0, y0 - 0.15, y1 + 0.15, CREAM, 0.06);
      wall(plain, f, s0 + 0.2, len - s0 - 0.2, y0, y1, '#2f3a40', 0.1);
      for (let sc = s0; sc <= len - s0 + 0.01; sc += 1.3) box(plain, f, sc - 0.07, sc + 0.07, y0 - 0.15, y1 + 0.15, 0.04, 0.16, CREAM);
    }
  }
  cap(plain, ring, top + 0.35, '#8c8a84');
}

// ---------------------------------------------------------------------------------------------------
// Edificio de la Junta de Obras del Puerto, hoy Autoridad Portuaria (1926): planta baja de sillería
// con grandes ventanas en arco y rejas de forja, cornisa con modillones, planta noble blanca con
// balconcillos y ventanas con frontones triangulares y curvos alternos, y balaustrada. Fotos obras-1,
// obras-2 y obras-3 (Ricote, Ortega y P4K1T0). Aproximado: el reparto de huecos, la altura y el pabellón
// de entrada (puesto en el lado sur, sin comprobar); inventadas las fachadas que no salen en las fotos.
function obras({ world, m: { plain, ashlar } }) {
  const outline = buildingOf(world, 'obras').p;
  // El muro se mete un metro: la cornisa, los balcones y el pabellón salen hasta la línea de la huella.
  const ring = inset(outline, 1);
  const base = lowest(world, outline);
  const floor = highest(world, outline) + 0.1;
  const noble = floor + 5.8;
  const top = floor + 12.2;
  const WHITE = '#ece7da';
  const STONE = '#dcc59c';
  const MARBLE = '#c9c4b8';
  const edges = edgesOf(ring);
  for (const e of edges) {
    const { f, len } = e;
    wall(plain, f, 0, len, base, floor + 0.9, MARBLE, 0.05);
    wall(ashlar, f, 0, len, base, noble, STONE);
    wall(plain, f, 0, len, noble, top, WHITE);
    // Cornisa con modillones entre plantas.
    box(plain, f, 0, len, noble - 0.45, noble, -0.1, 0.65, '#efe9da');
    box(plain, f, 0, len, noble, noble + 0.15, -0.1, 0.55, '#d9d2c0');
    // Pilastras de esquina de la planta noble y cornisa alta con balaustrada.
    for (const s of [0.9, len - 0.9]) box(plain, f, s - 0.9, s + 0.9, noble, top, -0.05, 0.3, WHITE);
    box(plain, f, 0, len, top - 0.55, top, -0.1, 0.8, '#efe9da');
    box(plain, f, 0, len, top, top + 0.22, -0.2, 0.6, '#efe9da');
    box(plain, f, 0, len, top + 0.82, top + 1.02, -0.2, 0.6, '#efe9da');
    for (let s = 0.3; s < len; s += 1.2) box(plain, f, s - 0.12, s + 0.12, top + 0.22, top + 0.82, 0, 0.4, '#e4ddca');
    for (const s of [0.5, len - 0.5, len / 2]) box(plain, f, s - 0.3, s + 0.3, top, top + 1.5, -0.2, 0.6, '#efe9da');
    const entrance = e.i === 2;
    for (const s of bays(len, 4.2, 1.8)) {
      const gate = entrance && Math.abs(s - len / 2) < 4.3;
      // Ventana baja en arco con reja (el pabellón de entrada lleva tres arcos abiertos).
      if (!gate) {
        hueco(plain, f, s, 1.6, floor + 0.9, floor + 4.9, '#1d1b19', '#efe6cf', true);
        grille(plain, f, s, 1.6, floor + 0.9, floor + 4.1, 0.12, IRON, 0.19);
        for (const y of [1.8, 3.0]) wall(plain, f, s - 0.8, s + 0.8, floor + y, floor + y + 0.05, IRON, 0.13);
        box(plain, f, s - 0.2, s + 0.2, noble - 0.95, noble - 0.45, 0.0, 0.3, '#efe9da');
      }
      // Planta noble: balconcillo, ventana y frontón.
      if (!gate) {
        box(plain, f, s - 1.1, s + 1.1, noble + 0.15, noble + 0.5, 0, 0.7, '#efe9da');
        wall(plain, f, s - 1, s + 1, noble + 0.5, noble + 1.2, '#cfc7b3', 0.66);
        box(plain, f, s - 1.1, s + 1.1, noble + 1.2, noble + 1.3, 0.1, 0.7, '#efe9da');
      }
      hueco(plain, f, s, 1.3, noble + 1.6, noble + 5.2, '#3b4a52', '#f3eddc', false);
      const triangle = Math.round((s - 1.8) / 4.2) % 2 === 0;
      if (triangle) slab(plain, f, [[s - 1.1, noble + 5.4], [s + 1.1, noble + 5.4], [s, noble + 6.2]], 0.0, 0.2, '#efe9da');
      else arch(plain, f, s, noble + 5.4, 0, 1.1, 0.0, 0.2, '#efe9da', 8);
    }
    if (entrance) {
      // Pabellón de entrada: tres arcos con farolas y balcón corrido encima.
      const mid = len / 2;
      box(plain, f, mid - 6.4, mid + 6.4, base, noble, 0.0, 1.0, STONE);
      for (const d of [-3.6, 0, 3.6]) {
        hueco(plain, f, mid + d, 2.2, floor + 0.3, floor + 4.9, '#2a1d14', '#efe6cf', true, 1.0);
        grille(plain, f, mid + d, 2.2, floor + 0.3, floor + 3.7, 1.14, IRON, 0.25);
        box(plain, f, mid + d - 0.2, mid + d + 0.2, floor + 2.6, floor + 3.1, 1.1, 1.5, '#4a3f2a');
      }
      box(plain, f, mid - 6.9, mid + 6.9, noble - 0.45, noble + 0.1, 0.0, 1.5, '#efe9da');
      box(plain, f, mid - 6.9, mid + 6.9, noble + 1.0, noble + 1.1, 1.3, 1.5, '#efe9da');
      for (let s = mid - 6.8; s < mid + 6.9; s += 0.5) box(plain, f, s - 0.07, s + 0.07, noble + 0.1, noble + 1.0, 1.3, 1.45, '#efe9da');
      slab(plain, f, [[mid - 6, top + 1], [mid + 6, top + 1], [mid + 5, top + 2.2], [mid + 2.5, top + 2.6], [mid, top + 3.4], [mid - 2.5, top + 2.6], [mid - 5, top + 2.2]], -0.2, 0.4, '#efe9da');
      disc(plain, f, mid, top + 1.9, 0.5, 0.45, '#cfa968', 8);
    }
  }
  cap(plain, ring, top, '#5c5b5d');
}

export function buildHistoric(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), brick: mesher(1.2), tile: mesher(2), rubble: mesher(2) };
  const c = { world, m };
  const group = new THREE.Group();
  group.name = 'historic';
  const makers = { antiguones, autopsias, obras, artilleria, estacion, guardiamarinas, portada, asamblea, capitania, cofradia, regatas, cuartel };
  const count = () => Object.values(m).reduce((sum, out) => sum + out.triangles(), 0);
  // Triángulos de cada edificio, para el presupuesto.
  const triangles = {};
  for (const [key, make] of Object.entries(makers)) {
    if (!buildingOf(world, key)) continue;
    const before = count();
    make(c);
    triangles[key] = count() - before;
  }
  group.userData.triangles = triangles;
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  return group;
}
