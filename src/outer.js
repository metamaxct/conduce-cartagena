// Palacio de Capitanía General, Gobierno Militar, baterías de costa (San Fulgencio, General Fajardo y
// San Leandro) y, fuera del mapa, las siluetas de los castillos de la Atalaya y de San Julián.
// Huellas de OpenStreetMap; formas aproximadas a partir de fotos de Wikimedia Commons (ninguna imagen
// va en el juego). Catastro da la planta y número de pisos de las alas de Capitanía. Son aproximados
// la trasera y el ala este del Gobierno Militar, los interiores de las baterías, el emplazamiento
// Fajardo nº 3 y el perfil del monte de la Atalaya.
import * as THREE from '../vendor/three.module.js';
import { mesher, quad, frame, edgesOf, inset, ringDistance, wall, box, slab, arch, opening, cap, lathe, noise, textures } from './landmarks-kit.js';
import { pointInRing } from './world.js';
import { CAPITANIA_WINGS } from './rey-plan.js';

export const OUTER_IDS = {
  capitania: 'w359180048', // en OSM, «Fuerza de Acción Marítima»
  gobierno: 'w49261221', // en OSM, «Residencia del Coronel del Regimiento de Artillería»
  fulgencio: 'w223126673',
  fajardo1: 'w1067733018',
  fajardo2: 'w223129526',
  muralla: 'w223129528', // barrier=wall sin nombre pegada a la nº 2: city.js la alzaba como un bloque de pisos
  cuartel: 'r955151',
  leandro: 'w223133917',
};

// Ninguna calzada pisa estas huellas, así que pueden ser macizas. En las demás no se marca nada: una
// calle o una pista las muerde y la huella tiene que seguir dejando pasar por la calzada.
const SOLID = ['fulgencio', 'fajardo1', 'cuartel', 'leandro'];

// La batería Fajardo nº 3 es solo un punto en OSM (n3065082020, en -347, 1678): va 3 m al sureste,
// para dejar libre la carretera que pasa pegada.
export const FAJARDO3 = [-345.5, 1681.2];

// Contornos levantados donde la huella la muerde una calle (como CIM_OUTLINE en civic.js). El primer
// lado del de Capitanía es la fachada principal; el último del Gobierno Militar, la de la plaza.
export const RETRACTED = {
  capitania: [[-185.6, -176.4], [-195.9, -193.9], [-238.5, -179.4], [-267.1, -169.6], [-265.4, -164.7], [-254.1, -128.7], [-253.5, -126.9], [-235.9, -73.6], [-227.7, -75.5], [-213.2, -81.1], [-215.3, -91.6], [-221.9, -126.3], [-223.9, -133.2], [-231.2, -158.9]],
  gobierno: [[-19.4, 142.6], [-2.6, 134.5], [-3, 156], [-0.3, 162.3], [-19.6, 162.3]],
  // El ala baja del Gobierno Militar, que trepa la ladera.
  ala: [[-3, 156], [-0.1, 156], [0, 156.7], [9.1, 157], [9.1, 159.4], [13.8, 157], [20.6, 171], [14.9, 173.6], [9.1, 162.3], [-0.3, 162.3]],
};

// Posiciones verdaderas (Wikidata Q23987623 y Q5757565), con la proyección del mapa.
export const SILHOUETTES = { atalaya: [-2095, -285], sanJulian: [1683, 2039] };

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const buildingOf = (world, key) => world.data.buildings[indexOf(world, OUTER_IDS[key])];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const at = ([x, z], y) => [x, y, z];
const pick = (list, a, b) => list[Math.floor(noise(a, b) * list.length)];
const plan = (f, s, t) => {
  const p = f.at(s, 0, t);
  return [p[0], p[2]];
};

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
const lowest = (world, points) => Math.min(...points.map(([x, z]) => world.heightAt(x, z)));
const highest = (world, points) => Math.max(...points.map(([x, z]) => world.heightAt(x, z)));

// Los contornos que de verdad se levantan.
export function outerRings(world) {
  const out = {};
  if (buildingOf(world, 'capitania')) out.capitania = RETRACTED.capitania;
  if (buildingOf(world, 'gobierno')) Object.assign(out, { gobierno: RETRACTED.gobierno, ala: RETRACTED.ala });
  for (const key of SOLID) if (buildingOf(world, key)) out[key] = buildingOf(world, key).p;
  return out;
}

export function outerBuildings(world) {
  return new Set(Object.values(OUTER_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

export function solidOuter(world) {
  for (const key of SOLID) {
    const building = buildingOf(world, key);
    if (building) building.solid = true;
  }
  if (!roadNear(world, FAJARDO3, 5.4)) world.addObstacle(...FAJARDO3, 5.2);
}

const GLASS = '#33454f';
const HOLE = '#26201b';
const IRON = '#22262a';

// ---------------------------------------------------------------------------------------------------
// Palacio de Capitanía General: tres huecos de sillería clara a la plaza de San Sebastián.

const CREAM = '#e4d8bd';
const TRIM = '#f1e9d4';
const GRANITE = '#8f8a80';

// Balcón con losa, ménsulas y barandilla de forja.
function balcony({ plain }, f, s, half, y, depth = 0.7, col = TRIM) {
  box(plain, f, s - half, s + half, y - 0.22, y, 0, depth, col);
  for (const d of [-half + 0.35, half - 0.35]) box(plain, f, s + d - 0.14, s + d + 0.14, y - 0.55, y - 0.22, 0, depth * 0.6, col);
  box(plain, f, s - half, s + half, y + 0.98, y + 1.05, depth - 0.09, depth - 0.02, IRON);
  for (let u = s - half + 0.05; u <= s + half; u += 0.24) wall(plain, f, u - 0.025, u + 0.025, y, y + 1, IRON, depth - 0.05);
}

// Ventana con recercado y parteluz.
function sash({ plain }, f, s, w, y0, y1, trim, arched = false) {
  opening(plain, f, s - w / 2 - 0.22, s + w / 2 + 0.22, y0 - 0.05, y1 + 0.22, 0.04, trim, arched);
  opening(plain, f, s - w / 2, s + w / 2, y0, y1, 0.07, GLASS, arched);
  wall(plain, f, s - 0.04, s + 0.04, y0, y1, trim, 0.09);
}

function pediment({ plain }, f, s, y, half, rise, curved) {
  const shape = curved
    ? [[s - half, y], [s + half, y], [s + half * 0.72, y + rise * 0.7], [s + half * 0.35, y + rise * 0.95], [s, y + rise], [s - half * 0.35, y + rise * 0.95], [s - half * 0.72, y + rise * 0.7]]
    : [[s - half, y], [s + half, y], [s, y + rise]];
  slab(plain, f, shape, 0, 0.18, TRIM);
}

function palaceFront(m, { f, len }, floor, top) {
  const { plain } = m;
  const mid = len / 2;
  const sides = [len * 0.17, len * 0.83];
  // Almohadillado de la planta baja.
  for (let y = floor + 1.5; y < floor + 5.2; y += 0.55) wall(plain, f, 0, len, y, y + 0.05, '#bfb298', 0.03);
  // Pilastras que enmarcan el cuerpo central y las esquinas.
  for (const s of [0.4, len * 0.33, len * 0.67, len - 0.4]) box(plain, f, s - 0.4, s + 0.4, floor + 5.6, top - 1.4, 0, 0.14, TRIM);
  // Puerta de medio punto, toldo azul, faroles y escudo.
  opening(plain, f, mid - 2.2, mid + 2.2, floor, floor + 4.55, 0.06, TRIM, true);
  opening(plain, f, mid - 1.65, mid + 1.65, floor, floor + 4.2, 0.09, '#1c1a19', true);
  wall(plain, f, mid - 0.04, mid + 0.04, floor, floor + 4.1, '#4a4037', 0.11);
  box(plain, f, mid - 3.1, mid + 3.1, floor + 4.55, floor + 4.85, 0, 0.8, '#2c4c8f');
  wall(plain, f, mid - 3.1, mid + 3.1, floor + 4.62, floor + 4.72, '#e9e6dc', 0.82);
  for (const s of [mid - 3.6, mid + 3.6]) box(plain, f, s - 0.18, s + 0.18, floor + 3.2, floor + 3.95, 0.05, 0.4, '#3a3426');
  box(plain, f, mid + 3.1, mid + 4, floor + 1.9, floor + 2.9, 0, 0.08, '#c9bb9a');
  // Ventanas bajas enrejadas.
  for (const s of sides) {
    sash(m, f, s, 2.1, floor + 1.2, floor + 4.1, TRIM);
    for (let u = -0.9; u <= 0.91; u += 0.3) wall(plain, f, s + u - 0.025, s + u + 0.025, floor + 1.2, floor + 4.1, IRON, 0.13);
    for (const y of [1.5, 2.6, 3.8]) wall(plain, f, s - 1, s + 1, floor + y, floor + y + 0.06, IRON, 0.13);
  }
  // Principal: balcones corridos, frontones curvos a los lados y triangular sobre el arco central.
  for (const s of sides) {
    sash(m, f, s, 1.8, floor + 5.9, floor + 9.1, TRIM);
    pediment(m, f, s, floor + 9.55, 1.55, 0.75, true);
    balcony(m, f, s, 2, floor + 5.9);
  }
  sash(m, f, mid, 1.8, floor + 5.9, floor + 9.2, TRIM, true);
  pediment(m, f, mid, floor + 9.6, 1.8, 0.8, false);
  for (const d of [-1.65, 1.65]) box(plain, f, mid + d - 0.22, mid + d + 0.22, floor + 5.9, floor + 9.6, 0, 0.18, TRIM);
  balcony(m, f, mid, 2.8, floor + 5.9, 0.8);
  // Segundo piso.
  for (const s of sides) {
    sash(m, f, s, 1.2, floor + 10.8, floor + 12.9, TRIM);
    balcony(m, f, s, 1.7, floor + 10.8);
  }
  sash(m, f, mid, 1.2, floor + 10.8, floor + 12.9, TRIM);
  pediment(m, f, mid, floor + 13.15, 1.1, 0.55, false);
  balcony(m, f, mid, 2.5, floor + 10.8);
  // La bandera del balcón principal y la del tejado.
  quad(plain, f.at(mid - 0.04, floor + 6.5, 0.8), f.at(mid + 0.04, floor + 6.5, 0.8), f.at(mid + 0.04, floor + 10.4, 1.15), f.at(mid - 0.04, floor + 10.4, 1.15), '#8d7a52');
  for (const [y0, y1, col] of [[9.4, 10.2, '#b3242a'], [8, 9.4, '#e8b62c'], [7.2, 8, '#b3242a']]) wall(plain, f, mid + 0.08, mid + 0.95, floor + y0, floor + y1, col, 1);
  box(plain, f, mid - 0.05, mid + 0.05, top, top + 3.4, -1.05, -0.95, '#6d6a64');
  wall(plain, f, mid + 0.05, mid + 1.3, top + 2.6, top + 3.35, '#c4332c', -1);
}

function capitania(world, m, ring) {
  const { ashlar, plain } = m;
  const edges = edgesOf(ring);
  const [front] = edges;
  const base = lowest(world, samples(ring)) - 1;
  const floor = highest(world, along(front.a, front.b, 2));
  const top = floor + 15.4;
  const serviceRoof = floor + 4.75;
  for (const e of edges) {
    const { f, len } = e;
    if (e.i === front.i) {
      wall(ashlar, f, 0, len, base, top, CREAM);
      wall(ashlar, f, 0, len, base, floor + 0.9, GRANITE, 0.04);
      box(plain, f, 0, len, floor + 5.25, floor + 5.6, 0, 0.18, TRIM);
      box(plain, f, 0, len, top - 1.4, top - 1.1, 0, 0.22, TRIM);
      box(plain, f, 0, len, top - 0.35, top, -0.1, 0.45, TRIM);
      box(plain, f, 0, len, top, top + 0.55, -0.3, 0, CREAM);
      palaceFront(m, e, floor, top);
      continue;
    }
    // Las dependencias bajas dan al jardín. Los pabellones altos arrancan más atrás.
    const gardens = e.i >= 3 && e.i <= 8;
    wall(gardens ? plain : ashlar, f, 0, len, base, serviceRoof, gardens ? '#dbceb4' : CREAM);
    wall(ashlar, f, 0, len, base, floor + 0.72, '#9f9787', 0.035);
    box(plain, f, 0, len, serviceRoof - 0.36, serviceRoof, -0.11, 0.24, TRIM);
    for (const h of [0.92, 1.46, 1.99, 2.52, 3.05, 3.58]) {
      wall(plain, f, 0, len, floor + h, floor + h + 0.025, '#c2b9a2', 0.021);
    }
    const n = Math.floor(len / (gardens ? 4.9 : 4.45));
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) * len) / n;
      if (gardens && k % 5 === 3 && (e.i === 4 || e.i === 6)) {
        sash(m, f, s, 1.73, floor + 0.11, floor + 3.45, TRIM, true);
        box(plain, f, s - 0.97, s + 0.97, floor - 0.04, floor + 0.13, 0.0, 0.37, '#ccc2ae');
      } else {
        sash(m, f, s, gardens ? 1.52 : 1.32, floor + 1.18, floor + 3.53, TRIM);
        for (const u of [-0.55, -0.30, -0.05, 0.20, 0.45]) {
          wall(plain, f, s + u - 0.014, s + u + 0.014, floor + 1.16, floor + 3.57, IRON, 0.114);
        }
        for (const h of [1.32, 2.19, 3.32]) wall(plain, f, s - 0.70, s + 0.70, floor + h, floor + h + 0.036, IRON, 0.118);
      }
    }
    if (e.i === 4 || e.i === 6) {
      box(plain, f, 0, len, serviceRoof + 0.59, serviceRoof + 0.73, -0.19, 0.08, TRIM);
      for (let s = 0.26; s < len - 0.10; s += 0.40) {
        const [x, z] = plan(f, s, -0.07);
        lathe(plain, x, z, [[0.10, serviceRoof], [0.114, serviceRoof + 0.18], [0.068, serviceRoof + 0.43],
          [0.103, serviceRoof + 0.62]], 6, TRIM);
      }
    }
  }
  cap(plain, ring, serviceRoof, '#b0a38e');
  for (const [i, [floors, outline, ...patios]] of CAPITANIA_WINGS.entries()) {
    const roof = floor + (floors === 3 ? 11.62 : floors === 4 ? 15.42 : 16.75);
    cap(plain, outline, roof, floors === 3 ? '#ab8976' : '#9d8b7b', patios);
    for (const patio of patios) {
      for (const { f, len } of edgesOf(patio)) wall(plain, f, 0, len, serviceRoof - 0.024, roof, '#c6b59b');
    }
    for (const e of edgesOf(outline)) {
      const { f, len, out, mid } = e;
      if (len < 0.11 || (i === 9 && out[0] > 0.67 && mid[0] > -196)) continue;
      const outside = plan(f, len / 2, 0.21);
      const neighbor = CAPITANIA_WINGS.some(([level, p], j) => i !== j && level >= floors && pointInRing(...outside, p));
      if (neighbor) continue;
      wall(plain, f, 0, len, serviceRoof - 0.024, roof, '#ded1b5');
      box(plain, f, 0, len, roof - 0.25, roof + 0.13, -0.09, 0.16, TRIM);
      const amount = Math.floor(len / (out[0] < -0.4 ? 3.7 : 4.15));
      for (const h of [5.4, 9.18, 12.30]) {
        if (floor + h + 1.93 >= roof) continue;
        const y = floor + h;
        wall(plain, f, 0, len, y - 0.21, y - 0.10, '#c6b59b', 0.023);
        for (let j = 0; j < amount; j++) {
          const s = ((j + 0.50) * len) / amount;
          sash(m, f, s, h === 12.3 ? 1.02 : 1.34, y, y + 1.90, TRIM);
          box(plain, f, s - 0.82, s + 0.82, y - 0.17, y - 0.04, 0.015, 0.21, TRIM);
          if (h === 5.4 && out[0] < -0.44) balcony(m, f, s, 0.91, y - 0.04, 0.36);
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------
// Gobierno Militar (1870): gris azulado con esquinas y recercados blancos, tres plantas de huecos en
// arco rebajado y, a la plaza, tres arcos con abanico de forja.

const BLUE = '#a9b4c3';
const WHITE = '#ece9e1';
const SOCLE = '#b9a283';

function gobierno(world, m, block, wing) {
  const { plain, ashlar } = m;
  const edges = edgesOf(block);
  const west = edges.at(-1); // del vértice suroeste al noroeste
  const base = lowest(world, samples(block)) - 1;
  const floor = highest(world, along(west.a, west.b, 2));
  const top = floor + 16.8;
  for (const e of edges) {
    const { f, len } = e;
    wall(plain, f, 0, len, base, top, BLUE);
    wall(plain, f, 0, len, base, floor + 0.9, SOCLE, 0.05);
    for (const y of [5.4, 9.2, 12.9]) box(plain, f, 0, len, floor + y, floor + y + 0.2, 0, 0.12, WHITE);
    box(plain, f, 0, len, top - 0.6, top, -0.1, 0.4, WHITE);
    box(plain, f, 0, len, top, top + 0.6, -0.3, 0.05, '#b6bcc6');
    if (len < 4) continue;
    // Sillares alternos de las esquinas.
    for (let k = 0, y = floor + 0.9; y < top - 0.75; k++, y += 0.5) {
      const w = k % 2 ? 0.9 : 0.55;
      for (const [s0, s1] of [[0, w], [len - w, len]]) wall(plain, f, s0, s1, y, y + 0.45, WHITE, 0.07);
    }
    const n = len > 14 ? 4 : Math.floor(len / 3.6);
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) * len) / n;
      for (const y of [6.1, 9.8, 13.5]) {
        sash(m, f, s, 1.25, floor + y, floor + y + 2.2, WHITE, true);
        wall(plain, f, s - 0.6, s + 0.6, floor + y + 0.8, floor + y + 0.86, '#d8d6cf', 0.14);
        for (let u = -0.5; u <= 0.51; u += 0.25) wall(plain, f, s + u - 0.025, s + u + 0.025, floor + y, floor + y + 0.8, '#d8d6cf', 0.14);
      }
      // Rejas de la planta baja, donde la cuesta no las tapa.
      if (e.i !== west.i && world.heightAt(...plan(f, s, 0.5)) < floor + 1.4) {
        sash(m, f, s, 1.1, floor + 2, floor + 4.3, WHITE);
        for (let u = -0.36; u <= 0.37; u += 0.24) wall(plain, f, s + u - 0.025, s + u + 0.025, floor + 2, floor + 4.3, IRON, 0.12);
      }
    }
  }
  cap(plain, block, top, '#a29e95');
  // Los tres arcos; el del norte es ventana y los otros dos, portones blancos.
  const { f, len } = west;
  for (const [i, d] of [-3.9, 0, 3.9].entries()) {
    const s = len / 2 + d;
    const spring = floor + 3.2;
    arch(plain, f, s, spring, 1.5, 1.9, 0, 0.14, WHITE, 12);
    opening(plain, f, s - 1.5, s + 1.5, floor, spring + 1.5, 0.06, '#4b4a46', true);
    for (let k = 1; k < 8; k++) {
      const a = (k / 8) * Math.PI;
      quad(plain, f.at(s - 0.04, spring, 0.09), f.at(s + 0.04, spring, 0.09), f.at(s + Math.cos(a) * 1.45 + 0.04, spring + Math.sin(a) * 1.45, 0.09), f.at(s + Math.cos(a) * 1.45 - 0.04, spring + Math.sin(a) * 1.45, 0.09), WHITE);
    }
    box(plain, f, s - 1.5, s + 1.5, spring - 0.2, spring, 0, 0.12, WHITE);
    if (i === 2) {
      wall(plain, f, s - 1.35, s + 1.35, floor + 1, floor + 3, WHITE, 0.08);
      for (let u = -1.05; u <= 1.06; u += 0.7) wall(plain, f, s + u - 0.25, s + u + 0.25, floor + 1.1, floor + 2.9, GLASS, 0.1);
    } else {
      wall(plain, f, s - 1.4, s + 1.4, floor, floor + 3, '#dfe0dd', 0.08);
      wall(plain, f, s - 0.03, s + 0.03, floor, floor + 3, '#9a9c9c', 0.1);
    }
  }
  // Ala este, baja y ocre.
  const low = lowest(world, samples(wing)) - 1;
  const eave = highest(world, samples(wing)) + 2.8;
  for (const e of edgesOf(wing)) {
    wall(ashlar, e.f, 0, e.len, low, eave, '#c8a779');
    box(plain, e.f, 0, e.len, eave, eave + 0.35, -0.25, 0.1, '#b58f63');
  }
  cap(plain, wing, eave, '#a9906c');
}

// ---------------------------------------------------------------------------------------------------
// Baterías de costa.

const MASONRY = ['#b9a37f', '#ad9672', '#c2ad89', '#a99373'];
const CONCRETE = '#b8ae9a';

// Parapeto cerrado que sigue el terreno, entre el contorno y otro metido hacia dentro.
function parapet(world, { rubble }, ring, high, thick = 0.9) {
  const outer = inset(ring, 0.05);
  const inner = inset(ring, thick);
  const base = lowest(world, samples(ring)) - 1;
  outer.forEach((a, i) => {
    const j = (i + 1) % outer.length;
    const n = Math.max(1, Math.ceil(dist(a, outer[j]) / 2.5));
    const column = (k) => {
      const o = mix(a, outer[j], k / n);
      const q = mix(inner[i], inner[j], k / n);
      return { o, q, y: world.heightAt(...o) + high };
    };
    for (let k = 0; k < n; k++) {
      const [p, r] = [column(k), column(k + 1)];
      const tone = pick(MASONRY, i * 7 + k, 3);
      quad(rubble, at(p.o, base), at(r.o, base), at(r.o, r.y), at(p.o, p.y), tone);
      quad(rubble, at(p.q, base), at(r.q, base), at(r.q, r.y), at(p.q, p.y), tone);
      quad(rubble, at(p.o, p.y), at(r.o, r.y), at(r.q, r.y), at(p.q, p.y), '#cdbd9c');
    }
  });
}

// Pozo de cañón: anillo de hormigón con su piso y el perno central.
function gunPit(world, { plain }, [x, z], r) {
  const ground = [[x, z], ...AROUND.map(([dx, dz]) => [x + dx * r, z + dz * r])];
  const base = lowest(world, ground) - 1;
  const deck = highest(world, ground) + 0.15;
  lathe(plain, x, z, [[r, base], [r, deck + 0.8], [r - 0.7, deck + 0.8], [r - 0.7, deck], [0.01, deck]], 14, CONCRETE);
  lathe(plain, x, z, [[0.8, deck], [0.7, deck + 0.35], [0.25, deck + 0.4], [0.2, deck + 0.75], [0.01, deck + 0.8]], 8, '#6e675c');
}

// Nave abovedada con la boca en arco hacia `out`.
function casemate(world, { rubble, plain }, centre, out, width, depth) {
  const f = frame(centre, [-out[1], out[0]], out);
  const half = width / 2;
  const ground = samples([plan(f, -half, 0), plan(f, half, 0), plan(f, half, -depth), plan(f, -half, -depth)]);
  const base = lowest(world, ground) - 1;
  const floor = world.heightAt(...centre);
  const spring = Math.max(floor + 1.8, highest(world, ground) - 0.6);
  const curve = Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * half, spring + Math.sin((k / 8) * Math.PI) * half * 0.65]);
  slab(rubble, f, [[-half, base], [half, base], ...curve], -0.5, 0, '#c4ad87');
  opening(plain, f, -half + 0.9, half - 0.9, base, spring + 1, 0.04, HOLE, true);
  arch(plain, f, 0, spring - 0.3, half - 0.9, half - 0.55, 0, 0.12, '#cfbb95', 10);
  for (let k = 0; k < 8; k++) {
    const [a, b] = [curve[k], curve[k + 1]];
    quad(plain, f.at(a[0], a[1], 0), f.at(b[0], b[1], 0), f.at(b[0], b[1], -depth), f.at(a[0], a[1], -depth), CONCRETE);
  }
  slab(rubble, f, [[-half, base], [half, base], ...curve], -depth, -depth + 0.4, MASONRY[1]);
  for (const s of [-half, half]) wall(rubble, frame(plan(f, s, 0), [-out[0], -out[1]], f.along), 0, depth, base, spring, MASONRY[0]);
}

// San Fulgencio: parapeto, dos naves abovedadas hacia el camino, dos pozos y una escalera.
function fulgencio(world, m, ring) {
  parapet(world, m, ring, 1.5);
  const out = [0.97, -0.24];
  for (const s of [-3.2, 3.2]) casemate(world, m, [-700.5 + 0.24 * s, 1555.5 + 0.97 * s], out, 6.2, 9);
  for (const p of [[-716, 1541], [-732.5, 1553]]) gunPit(world, m, p, 3.6);
  const f = frame([-715, 1549], [0.97, -0.24], [0.24, 0.97]);
  const foot = lowest(world, [plan(f, 0, 0), plan(f, 4, 1.8)]) - 1;
  const head = world.heightAt(...plan(f, 0, 0.9));
  for (let k = 0; k < 8; k++) box(m.plain, f, k * 0.45, (k + 1) * 0.45, foot, head + 2.4 - k * 0.28, 0, 1.8, CONCRETE);
}

// Fajardo nº 1: la plataforma larga con sus pozos.
function fajardo1(world, m, ring) {
  parapet(world, m, ring, 1.8);
  for (const [p, r] of [[[-588.5, 1714], 3], [[-574.5, 1731], 3.6], [[-559.5, 1746], 3]]) {
    if (pointInRing(...p, ring) && ringDistance(...p, ring) >= r + 0.2) gunPit(world, m, p, r);
  }
}

// Tramos de las murallas de Fajardo que dejan libres las pistas.
function fajardo2Pieces(world, ring) {
  return edgesOf(ring).flatMap((e) => {
    const run = along(e.a, e.b, 1.6).map((p) => [p[0] - e.out[0] * 0.3, p[1] - e.out[1] * 0.3]);
    return run.slice(1).map((b, k) => ({ a: run[k], b, e }));
    // Fuera también lo que se sale de la traza en las puntas agudas.
  }).filter(({ a, b }) => along(a, b, 0.5).every((p) => !roadNear(world, p, 1.2) && (pointInRing(...p, ring) || ringDistance(...p, ring) < 0.1)));
}

function fajardo2(world, { rubble }, ring) {
  for (const [i, { a, b }] of fajardo2Pieces(world, ring).entries()) {
    const length = dist(a, b);
    if (length < 0.05) continue;
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const f = frame(a, u, [-u[1], u[0]]);
    const ground = [a, mix(a, b, 0.5), b].map((p) => world.heightAt(...p));
    box(rubble, f, 0, length, Math.min(...ground) - 1, Math.max(...ground) + 2, -0.25, 0.25, pick(MASONRY, i, 5));
  }
}

// Fajardo nº 3: sin huella ni foto propia, un pozo con su abrigo.
function fajardo3(world, m) {
  gunPit(world, m, FAJARDO3, 4.2);
  const f = frame([FAJARDO3[0], FAJARDO3[1] + 4], [1, 0], [0, -1]);
  const ground = [plan(f, -2.4, -0.6), plan(f, 2.4, -0.6), plan(f, -2.4, 0.6), plan(f, 2.4, 0.6)];
  const top = highest(world, ground) + 2.2;
  box(m.rubble, f, -2.4, 2.4, lowest(world, ground) - 1, top, -0.6, 0.6, MASONRY[1]);
  opening(m.plain, f, -0.7, 0.7, top - 2.4, top - 0.4, 0.64, HOLE, true);
}

// Cuartel defensivo de Fajardo: sillería en torno a un patio estrecho, con aspilleras y una garita.
function cuartel(world, { ashlar, plain }, { p: ring, holes = [] }) {
  const ground = samples(ring);
  const base = lowest(world, ground) - 1;
  const top = highest(world, ground) + 3.8;
  const stone = '#bfa983';
  const faces = (r, flip) => {
    for (const e of edgesOf(r)) {
      const f = flip ? { at: (s, y, t = 0) => e.f.at(s, y, -t) } : e.f;
      wall(ashlar, f, 0, e.len, base, top, stone);
      box(plain, f, 0, e.len, top - 0.4, top - 0.1, 0, 0.18, '#d3c09c');
      const n = Math.floor(e.len / 3.6);
      for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) * e.len) / n;
        const y = f.at(s, 0, 0.5);
        const soil = world.heightAt(y[0], y[2]);
        for (const sill of [top - 2.6, top - 6, top - 9.2]) {
          if (sill > soil + 0.5) opening(plain, f, s - 0.45, s + 0.45, sill, sill + 1.5, 0.05, HOLE, true);
        }
      }
    }
  };
  faces(ring, false);
  for (const hole of holes) faces(hole, true);
  for (const e of edgesOf(ring)) box(plain, e.f, 0, e.len, top, top + 0.7, -0.45, 0, '#c8b48f');
  const flat = (r) => r.map(([x, z]) => new THREE.Vector2(x, z));
  const all = [...ring, ...holes.flat()];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat(ring), holes.map(flat))) plain.tri(at(all[i], top), at(all[j], top), at(all[k], top), '#a8977a');
  const [x, z] = inset(ring, 3)[0];
  lathe(ashlar, x, z, [[1.5, top], [1.5, top + 3], [1.75, top + 3.2], [0.9, top + 4.2], [0.01, top + 4.5]], 8, '#c6b08a');
}

// San Leandro: casamatas enlucidas con la cubierta de tierra, puertas en arco (varias tapiadas) y la
// gran bóveda de un extremo. La coronación sigue la ladera.
function leandro(world, { rubble, plain }, ring) {
  const base = lowest(world, samples(ring)) - 1;
  const tops = ring.map(([x, z]) => world.heightAt(x, z) + 4.8);
  const edges = edgesOf(ring);
  const longest = edges.reduce((a, b) => (b.len > a.len ? b : a));
  for (const e of edges) {
    const { f, len, i } = e;
    const [y0, y1] = [tops[i], tops[(i + 1) % ring.length]];
    const top = (s) => y0 + ((y1 - y0) * s) / len;
    quad(rubble, f.at(0, base), f.at(len, base), f.at(len, y1), f.at(0, y0), pick(['#bcab8c', '#b3a183', '#c4b497'], i, 2));
    quad(plain, f.at(0, y0 - 0.35, 0.14), f.at(len, y1 - 0.35, 0.14), f.at(len, y1, 0.14), f.at(0, y0, 0.14), '#cfc3a9');
    quad(plain, f.at(0, y0, 0), f.at(len, y1, 0), f.at(len, y1, 0.14), f.at(0, y0, 0.14), '#cfc3a9');
    if (len < 12) continue;
    const big = i === longest.i;
    if (big) {
      const s = len - 4;
      const soil = world.heightAt(...plan(f, s, 0.3));
      arch(plain, f, s, soil + 1.4, 2.5, 3, 0, 0.14, '#c9b999', 12);
      opening(plain, f, s - 2.5, s + 2.5, soil - 0.6, soil + 3.9, 0.06, HOLE, true);
    }
    const n = Math.floor((len - (big ? 8 : 0)) / 3.3);
    for (let k = 0; k < n; k++) {
      const s = 1.8 + k * 3.3;
      const soil = world.heightAt(...plan(f, s, 0.3));
      if (soil + 3.2 > top(s) - 0.4) continue;
      opening(plain, f, s - 0.85, s + 0.85, soil - 0.4, soil + 3.15, 0.04, '#d0c2a4', true);
      opening(plain, f, s - 0.62, s + 0.62, soil - 0.4, soil + 2.9, 0.07, noise(i, k) < 0.5 ? HOLE : '#9c7356', true);
    }
  }
  const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
  for (const [i, j, k] of faces) plain.tri(at(ring[i], tops[i] - 0.05), at(ring[j], tops[j] - 0.05), at(ring[k], tops[k] - 0.05), '#7d8055');
}

// ---------------------------------------------------------------------------------------------------
// Siluetas lejanas. Van en su sitio verdadero, fuera del mapa, sin niebla y con una calima propia. El
// sombreador acerca cada vértice a lo largo de su visual cuando queda más allá del plano lejano de la
// cámara: en pantalla no se mueve nada y no hace falta ampliar camera.far.

const SKY = '#a9d3ee'; // Color de reserva para vistas sin ciclo de luz.

const VERTEX = `
uniform float cerca;
uniform float lejos;
varying vec3 vTone;
varying float vHaze;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vec3 ray = p.xyz - cameraPosition;
  float d = length(ray);
  vHaze = 0.7 * smoothstep(350.0, 3500.0, d);
  vTone = color;
  if (d > cerca) p.xyz = cameraPosition + ray * ((cerca + (lejos - cerca) * (d - cerca) / (d - cerca + 1500.0)) / d);
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

const FRAGMENT = `
uniform vec3 sky;
uniform float day;
varying vec3 vTone;
varying float vHaze;
void main() {
  vec3 light = mix(vec3(0.23, 0.32, 0.50), vec3(1.0), day);
  gl_FragColor = vec4(mix(vTone * light, sky, vHaze), 1.0);
  #include <colorspace_fragment>
}`;

// DEM del proyecto (raw/dem.asc) al este del borde del mapa, que llega hasta x = 1675.
const DEM_X = [1610, 1645, 1675];
const DEM_Z = [1450, 1500, 1550, 1600, 1650, 1700, 1750, 1800, 1850, 1900, 1950, 2000, 2050];
const DEM = [[91, 97, 103], [104, 107, 113], [122, 125, 122], [140, 137, 135], [132, 141, 142], [137, 147, 157], [142, 155, 168], [168, 172, 180], [183, 197, 204], [204, 221, 234], [230, 251, 268], [262, 276, 287], [279, 284, 288]];

const lerp = (a, b, t) => a + (b - a) * t;
function interpolate(stops, v) {
  if (v <= stops[0]) return [0, 0, 0];
  for (let i = 1; i < stops.length; i++) if (v <= stops[i]) return [i - 1, i, (v - stops[i - 1]) / (stops[i] - stops[i - 1])];
  return [stops.length - 1, stops.length - 1, 0];
}

// Relieve del monte de San Julián a levante del mapa: casa con el terreno en el borde.
export function sanJulianHeight(world, x, z) {
  const { maxX, maxZ } = world.data.bounds;
  const edge = world.heightAt(maxX, Math.min(z, maxZ));
  const [i0, i1, tz] = interpolate(DEM_Z, z);
  const row = DEM_X.map((_, k) => lerp(DEM[i0][k], DEM[i1][k], tz));
  const xs = [maxX, ...DEM_X];
  const ys = [edge, ...(z < DEM_Z[0] ? DEM_X.map((px) => Math.max(-3, edge - (px - maxX) * 0.45)) : row)];
  const [a, b, t] = interpolate(xs, x);
  let y = lerp(ys[a], ys[b], t);
  // Más allá del DEM: la cumbre aguanta hasta el castillo y cae hacia el mar.
  if (x > 1725) y -= (x - 1725) * 0.95;
  // En el propio borde manda el terreno del mapa; pasada su esquina sureste, todo baja al agua.
  const k = Math.min(1, (x - maxX) / 22);
  y -= (Math.max(0, z - 2075) * k + Math.max(0, z - maxZ) * (1 - k)) * 1.1;
  return Math.max(-3, y);
}

function sanJulianHill(world, m) {
  const { maxX } = world.data.bounds;
  const xs = [maxX + 0.3, 1610, 1645, 1683, 1725, 1770, 1830, 1900, 1980, 2060];
  const zs = [];
  for (let z = 1200; z <= 2400; z += 10) zs.push(z);
  const point = (x, z) => [x, sanJulianHeight(world, x, z), z];
  for (let i = 1; i < xs.length; i++) {
    for (let k = 1; k < zs.length; k++) {
      const [a, b, c, d] = [point(xs[i - 1], zs[k - 1]), point(xs[i], zs[k - 1]), point(xs[i], zs[k]), point(xs[i - 1], zs[k])];
      if (Math.max(a[1], b[1], c[1], d[1]) < 0) continue;
      quad(m, a, b, c, d, pick(['#9a8e63', '#9a8e63', '#8a8559', '#a49370'], Math.floor(i * 1.7), Math.floor(k / 3)));
    }
  }
  // El corte del borde, para que desde lejos (con el mapa tapado por la niebla) no se vea hueco.
  for (let k = 1; k < zs.length; k++) {
    const [a, b] = [point(xs[0], zs[k - 1]), point(xs[0], zs[k])];
    quad(m, [a[0], -3, a[2]], [b[0], -3, b[2]], b, a, '#928862');
  }
}

// Fuerte de San Julián: recinto bajo y alargado, la torre Martello redonda y las antenas.
function sanJulianFort(m) {
  const ring = [[1650, 2018], [1692, 2008], [1722, 2026], [1716, 2056], [1672, 2062], [1648, 2044]];
  const top = 295;
  for (const e of edgesOf(ring)) {
    wall(m, e.f, 0, e.len, 262, top, '#c0ac86');
    box(m, e.f, 0, e.len, top, top + 0.9, -1.6, 0.4, '#d2c19c');
    for (let s = 4; s < e.len - 3; s += 6) wall(m, e.f, s, s + 2, top - 4.5, top - 2, '#4a4034', 0.2);
  }
  cap(m, ring, top - 0.2, '#a9987a');
  const [x, z] = SILHOUETTES.sanJulian;
  lathe(m, x, z, [[13, top - 3], [12, top + 9], [13, top + 9.6], [13, top + 11], [0.01, top + 11]], 16, '#b7a581');
  for (const [dx, high] of [[-4, 22], [4, 28]]) {
    box(m, frame([x + dx, z], [1, 0], [0, 1]), -0.5, 0.5, top + 11, top + 11 + high, -0.5, 0.5, '#6b6a66');
  }
}

// Monte de la Atalaya: cono abrupto con el fuerte de baluartes en la cima.
function atalaya(m) {
  const [cx, cz] = SILHOUETTES.atalaya;
  const profile = [[620, -3], [470, 26], [340, 66], [230, 122], [135, 186], [66, 226], [0.01, 230]];
  const sides = 26;
  const point = (j, k) => {
    const a = ((k % sides) / sides) * Math.PI * 2;
    const [r, y] = profile[j];
    const wobble = j < 5 ? 0.9 + noise(j, k % sides) * 0.2 : 1;
    return [cx + Math.cos(a) * r * wobble, y + (j && j < 5 ? (noise(k % sides, j) - 0.5) * 12 : 0), cz + Math.sin(a) * r * wobble];
  };
  for (let j = 1; j < profile.length; j++) {
    for (let k = 0; k < sides; k++) quad(m, point(j - 1, k), point(j - 1, k + 1), point(j, k + 1), point(j, k), pick(['#938a62', '#857e55', '#a08f6a', '#8c8a60'], j, k));
  }
  // Cuadrado con un baluarte en punta en cada esquina.
  const star = [];
  for (let q = 0; q < 4; q++) {
    for (const [r, deg] of [[40, -22], [58, -9], [66, 0], [58, 9], [40, 22]]) {
      const a = ((q * 90 + 30 + deg) * Math.PI) / 180;
      star.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  const top = 243;
  const lip = inset(star, 2.5);
  star.forEach((a, i) => {
    const j = (i + 1) % star.length;
    quad(m, at(a, 214), at(star[j], 214), at(lip[j], top), at(lip[i], top), '#bfa57a');
    quad(m, at(lip[i], top), at(lip[j], top), at(lip[j], top + 3), at(lip[i], top + 3), '#cdb78f');
  });
  cap(m, lip, top + 1, '#a69574');
  box(m, frame([cx, cz], [1, 0], [0, 1]), -0.6, 0.6, top, top + 30, -0.6, 0.6, '#66645f');
}

// Luz horneada: la misma del sol y del cielo de main.js, porque estas siluetas no usan luces.
// El corte del borde (x = seam) se alumbra como una ladera, para que no se vea como un paredón.
function bakeLight(geometry, seam) {
  const p = geometry.attributes.position.array;
  const normal = geometry.attributes.normal.array;
  const color = geometry.attributes.color.array;
  const sun = new THREE.Vector3(200, 400, 260).normalize();
  const [warm, sky, earth] = ['#fff2d6', '#eaf6ff', '#8a7a5c'].map((c) => new THREE.Color(c));
  for (let i = 0; i < p.length; i += 9) {
    const n = new THREE.Vector3(normal[i], normal[i + 1], normal[i + 2]);
    // Hacia fuera de su monte, sea cual sea el orden de los vértices.
    const [cx, cz] = p[i] < 0 ? SILHOUETTES.atalaya : SILHOUETTES.sanJulian;
    const out = new THREE.Vector3((p[i] + p[i + 3] + p[i + 6]) / 3 - cx, (p[i + 1] + p[i + 4] + p[i + 7]) / 3 + 40, (p[i + 2] + p[i + 5] + p[i + 8]) / 3 - cz);
    if (n.dot(out) < 0) n.negate();
    if ([0, 3, 6].every((v) => Math.abs(p[i + v] - seam) < 0.01)) n.set(-0.4, 0.9, 0);
    const direct = Math.max(0, n.dot(sun));
    const up = n.y * 0.5 + 0.5;
    const light = ['r', 'g', 'b'].map((c) => (1.7 * direct * warm[c] + 1.7 * lerp(earth[c], sky[c], up)) / Math.PI);
    for (let v = 0; v < 9; v += 3) for (let k = 0; k < 3; k++) color[i + v + k] *= light[k];
  }
}

function silhouettes(world) {
  const m = mesher(1);
  atalaya(m);
  sanJulianHill(world, m);
  sanJulianFort(m);
  const geometry = m.geometry();
  bakeLight(geometry, world.data.bounds.maxX + 0.3);
  const material = new THREE.ShaderMaterial({
    uniforms: { sky: { value: new THREE.Color(SKY) }, day: { value: 1 }, cerca: { value: 1400 }, lejos: { value: 1595 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    vertexColors: true,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = Object.assign(new THREE.Mesh(geometry, material), { name: 'siluetas', frustumCulled: false });
  mesh.onBeforeRender = (renderer, scene, camera) => {
    material.uniforms.sky.value.set(scene?.fog?.color ?? SKY);
    material.uniforms.day.value = scene?.userData?.daylight?.day ?? 1;
    material.uniforms.lejos.value = camera.far * 0.997;
    material.uniforms.cerca.value = Math.min(1400, camera.far * 0.875);
  };
  return mesh;
}

export function buildOuter(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), rubble: mesher(3) };
  const group = new THREE.Group();
  group.name = 'outer';
  const rings = outerRings(world);
  if (rings.capitania) capitania(world, m, rings.capitania);
  if (rings.gobierno) gobierno(world, m, rings.gobierno, rings.ala);
  if (rings.fulgencio) fulgencio(world, m, rings.fulgencio);
  if (rings.fajardo1) fajardo1(world, m, rings.fajardo1);
  for (const key of ['fajardo2', 'muralla']) {
    const trace = buildingOf(world, key);
    if (trace) fajardo2(world, m, trace.p);
  }
  fajardo3(world, m);
  if (rings.cuartel) cuartel(world, m, buildingOf(world, 'cuartel'));
  if (rings.leandro) leandro(world, m, rings.leandro);
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  group.add(silhouettes(world));
  return group;
}
