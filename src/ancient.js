// La Cartagena antigua: Barrio del Foro Romano con su gran cubierta, parque del cerro del Molinete,
// Centro de Interpretación de la Muralla Púnica y Castillo de la Concepción. Huellas y trazas de
// OpenStreetMap; formas aproximadas a partir de fotos de Wikimedia Commons (del exterior del centro
// de la Muralla Púnica no hay ninguna: es una suposición). Ninguna imagen va en el juego.
// La Muralla del Deán y la de Carlos III ya las levanta details.js.
import * as THREE from '../vendor/three.module.js';
import { mesher, quad, edgesOf, inset, centroid, wall, box, slab, opening, cap, lathe, noise, textures, beam, arch } from './landmarks-kit.js';
import { pointInRing, isDrivable } from './world.js';

export const ANCIENT_IDS = {
  castle: 'w992924060', // recinto del Castillo de la Concepción
  macho: 'w1120838280', // torre del homenaje, «El Macho»
  attic: 'w1457537914', // el cuerpo de acero corten de encima
  canopy: 'w1456103878', // cubierta del Barrio del Foro Romano (building=roof)
  forumMuseum: 'w222997534', // museo en los bajos del Centro de Salud Casco Antiguo
  punic: 'w303811415', // Centro de Interpretación de la Muralla Púnica
  mill: 'w226133428', // molino de San José
  hermitage: 'w226133438', // el otro molino del cerro (se supone el de San Cristóbal)
};

// El centro de la Muralla Púnica no se marca sólido: una calle muerde su esquina suroeste.
const SOLID = ['castle', 'macho', 'attic', 'canopy', 'mill', 'hermitage', 'forumMuseum'];

// Lienzos de data/detail.json (barrier=retaining_wall, wall y fence) que no dibuja nadie más.
const CASTLE_WALLS = [
  [[287.4, -42.4], [286.7, -40], [286.2, -38.8], [280.7, -40.6], [281.2, -41.9], [281.9, -44.1], [278.7, -45.1], [279.6, -47.6], [259.2, -53.6], [243.1, -43.6], [229.8, -29.5]],
  [[292.8, 5.4], [296.5, 2.5], [298.8, -3.6], [298.7, -14.2], [294, -16.7], [292.1, -17.8], [290.6, -40.2], [293, -40], [293.6, -43.5], [288.3, -44.5], [288, -42.2], [287.4, -42.4]],
  [[235.5, 16.9], [249.9, 17.1], [258, 15], [279.8, 8], [285.9, 8.8], [288.1, 7.8], [292.8, 5.4]],
  [[199.7, 13.3], [188, 21.2], [171.5, 32.4], [181.7, 47.2], [205, 31.4], [206, 30.8], [211.6, 27.1], [278.6, 25.1], [286.6, 23.7]],
  [[155.6, 35.6], [153.1, 34.9], [157.2, 17.9], [162.5, 14.4], [163.7, 16.3], [166.2, 19.8], [181.8, 11.8], [187.3, 8.1]],
  [[286.6, 23.7], [288.9, 26.2], [291.8, 27.5], [294.7, 27.8], [298, 27], [300.9, 25.2], [302.5, 23], [303.1, 21.1]],
];
const PARK_WALLS = [ // cerca del Parque Torres
  [[362.8, 34.6], [360.4, 29.9], [355.7, 19.6], [340.5, 1.7], [333.6, -4.6], [329.2, -11.4], [317.3, -42.9], [318.8, -61.7], [317.2, -78.5], [304, -94.7], [298.8, -91], [277, -83.4], [243.8, -84], [242.2, -90], [233.8, -84.5], [229.8, -81.4], [207.2, -58.6], [204.2, -61], [199.7, -56.2], [202.3, -53.7], [201.4, -52.3], [189.9, -26.8], [185.8, -28.5], [182.9, -22], [187.4, -19.8], [183.9, -10.9], [156.1, -1.8], [155.5, -4.5], [149.8, -2.7], [151.8, 2.7], [154, 1.9], [158.4, 8], [159.9, 10.3], [154.8, 13.6]],
];
const TERRACES = [ // bancales de gaviones del Molinete
  [[-115.1, -354.5], [-115.1, -358.7], [-125.7, -359], [-129.6, -350.9], [-131.8, -319.1], [-138, -302.8], [-133.4, -290.6], [-130.1, -283.9], [-127.1, -278], [-122.4, -275.1], [-109.7, -269.9], [-101.9, -281.2], [-99.2, -285.1], [-93.8, -298.7], [-86.1, -305.9], [-75.2, -311.8], [-59.5, -313.3], [-54.3, -313.9], [-28.2, -316.8], [-19.2, -319.6], [-11.2, -318.2], [13.9, -332.8]],
  [[-116.6, -311.6], [-99.2, -316.7], [-74.9, -322.8], [-44.8, -326.1]],
  [[-96.2, -355.7], [-116.6, -348.1], [-117, -342.1], [-115.8, -333.5], [-114, -328.2]],
  [[-53.4, -346.1], [-53.9, -350.1], [-59.6, -349.8], [-62.9, -352.9], [-75.7, -352.1], [-76.7, -345.4], [-90, -345.8], [-90.5, -350], [-94.5, -351.9], [-96.2, -355.7]],
  [[15.8, -349.6], [0.1, -339.7], [-25.2, -328.4], [-32.5, -326.3]],
  [[37.1, -356.6], [46.9, -343], [47.7, -341.8], [42.9, -338.5], [37.6, -344.4], [31.9, -339.4]],
  [[46.9, -343], [56.8, -351]],
  [[6.3, -385.2], [6, -400.7]],
];
const RUINS = [ // muros romanos a cielo abierto
  [[54.2, -290.3], [45.3, -284.5], [47.6, -280.5]],
  [[38.8, -277.6], [28.9, -272.4], [30.3, -269.9]],
  [[58.5, -299.5], [42.4, -289.6]],
  [[-15.9, -252.7], [-21.7, -264.7]],
  [[-14.2, -248.9], [-11.4, -241.9], [-29.7, -234.4]],
  [[-25.6, -258.2], [-27.1, -261.6]],
  [[-9.2, -243], [-13.1, -252.4]],
  [[8.6, -271.1], [10.2, -267.7], [37.4, -279.6], [35.1, -283.4]],
  [[5.6, -270.5], [7.4, -267], [-2.8, -261.9]],
  [[-25.5, -243.3], [-28.6, -250], [-23, -252.6], [-19.7, -245.5]],
  [[-33.4, -201.7], [-17.1, -203.3]],
  // El recinto excavado de lo alto del cerro.
  [[-47.7, -338.9], [-51.1, -354.6], [-38.9, -357.3], [-35.4, -341.5], [-47.7, -338.9]],
];
const FENCES = [
  [[19.8, -357.7], [20.7, -352.6], [20.5, -347.6], [19.4, -342.6], [16.9, -336.4], [13.9, -332.8], [11.8, -320.6], [16.7, -313.5], [21.6, -306.4], [50.3, -323.5], [64.7, -307.7], [63.6, -300.6], [65.1, -298.2], [72.3, -287], [1.7, -254.5], [-1.1, -253.3], [2.9, -244.1], [-6.6, -240.2], [-19, -235.1]],
  [[26.2, -225.6], [16.6, -254.6], [42.9, -266.2], [47.9, -251.6]],
  [[-39.1, -218.2], [-2.4, -233.7]],
  [[-105.5, -181], [-95.7, -180.9]],
  [[-105.4, -197.2], [-95.4, -197.2]],
];
const COLUMNS = [[-21.4, -256.7], [-24, -255.6], [-29, -256.7], [-22.5, -259.7]]; // historic=monument
const MOSAIC = [[38.9, -277], [29.9, -272.1], [31.2, -269.8], [40.8, -274.4]];
// Recinto OSM w48774712. La calzada peatonal moderna ocupa el borde occidental.
const DECUMANO_GLASS = [[-102.3, -196.25], [-96.65, -196.3], [-96.8, -182.1], [-102.4, -182.1]];
export const FORUM_ACCESS = { museo: [68.5, -310], tresReyes: [-104, -188] };
const PARK = [
  [[-46.2, -359], [-108.4, -362.5], [-115.1, -358.7], [-125.7, -359], [-129.6, -350.9], [-131.8, -319.1], [-138, -302.8], [-133.4, -290.6], [-130.1, -283.9], [-116.2, -293.9], [-101.9, -281.2], [-99.2, -285.1], [-93.8, -298.7], [-86.1, -305.9], [-75.2, -311.8], [-59.5, -313.3], [-54.3, -313.9], [-28.2, -316.8]],
  [[-28.2, -316.8], [-19.2, -319.6], [-11.2, -318.2], [13.9, -332.8], [16.9, -336.4], [19.4, -342.6], [20.5, -347.6], [20.7, -352.6], [19.8, -357.7], [-15.4, -358.5], [-33.9, -358.9]],
];

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);
const buildingOf = (world, key) => world.data.buildings[indexOf(world, ANCIENT_IDS[key])];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const at = ([x, z], y) => [x, y, z];
const pick = (list, a, b) => list[Math.floor(noise(a, b) * list.length)];

// Puntos cada `every` metros como mucho, extremos incluidos.
function along(a, b, every) {
  const n = Math.max(1, Math.ceil(dist(a, b) / every));
  return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
}

const AROUND = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
const roadNear = (world, [x, z], r) => world.onRoad(x, z) || AROUND.some(([dx, dz]) => world.onRoad(x + dx * r, z + dz * r) || world.onRoad(x + (dx * r) / 2, z + (dz * r) / 2));

// Distancia a la senda o escalera más cercana (no están en onRoad).
function pathsOf(world) {
  const paths = world.data.roads.filter((r) => !r.t && !isDrivable(r));
  return ([x, z]) => {
    let best = Infinity;
    for (const road of paths) {
      for (let i = 1; i < road.p.length; i++) {
        const [ax, az] = road.p[i - 1];
        const dx = road.p[i][0] - ax;
        const dz = road.p[i][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
    }
    return best;
  };
}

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

export function ancientBuildings(world) {
  return new Set(Object.values(ANCIENT_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

// Cómo es cada tipo de lienzo: medio grueso, cuánto asoma sobre el terreno más alto de sus lados y
// a qué distancia se mide ese terreno.
const KINDS = {
  castle: { lines: CASTLE_WALLS, half: 0.45, above: 1.1, reach: 2.2, mesh: 'rubble', tones: ['#b89a6e', '#ab8e66', '#c2a577', '#a2865f'], top: '#cbb38a', merlons: true },
  park: { lines: PARK_WALLS, half: 0.35, above: 0.8, reach: 1.5, mesh: 'rubble', tones: ['#b3a184', '#a8957a', '#bcab8d'], top: '#cdbd9d' },
  terrace: { lines: TERRACES, half: 0.45, above: 0.9, reach: 1.5, mesh: 'rubble', tones: ['#b0a38b', '#9f927b', '#bcae93', '#a89a82'], top: '#8f8570' },
  ruin: { lines: RUINS, half: 0.32, above: 0.7, reach: 0.5, ragged: 0.9, mesh: 'rubble', tones: ['#a9906f', '#9a8266', '#b59d7a', '#8f7a62'], top: '#c1ab88' },
  fence: { lines: FENCES, half: 0.07, above: 1.15, reach: 0, mesh: 'plain', tones: ['#8a6440', '#7c5937', '#936d48'], top: '#8a6440', slats: true },
};

// Trozos rectos de los lienzos: los que no se acercan a una calzada, no pisan un edificio ni cortan
// una senda.
function linePieces(world) {
  const path = pathsOf(world);
  const out = [];
  for (const [kind, k] of Object.entries(KINDS)) {
    k.lines.forEach((line, l) => {
      for (let i = 1; i < line.length; i++) {
        const run = along(line[i - 1], line[i], 2.4);
        for (let j = 1; j < run.length; j++) {
          const [a, b] = [run[j - 1], run[j]];
          const len = dist(a, b);
          if (len < 0.2) continue;
          const mid = mix(a, b, 0.5);
          if (along(a, b, 0.8).some((p) => roadNear(world, p, k.half + 0.6)) || world.buildingAt(...mid) || path(mid) < 0.7) continue;
          const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
          const sides = [a, b].map((p) => [-k.reach, 0, k.reach].map((s) => world.heightAt(p[0] + n[0] * s, p[1] + n[1] * s)));
          const tops = sides.map((h, e) => Math.max(...h) + k.above + (k.ragged ?? 0) * noise(l * 7.1 + i, j + e));
          out.push({ kind, a, b, len, n, tops, base: Math.min(...sides.flat(), world.heightAt(...mid)) - 1, seed: l * 31 + i * 7 + j });
        }
      }
    });
  }
  return out;
}

// Cipreses de las laderas del Molinete, repartidos por el parque.
function cypresses(world) {
  const path = pathsOf(world);
  const walls = [...TERRACES, ...RUINS, ...FENCES].flatMap((line) => line.slice(1).flatMap((b, i) => along(line[i], b, 1)));
  const planted = world.data.extras?.trees ?? [];
  const out = [];
  PARK.forEach((ring, n) => {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += 4.5) {
      for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += 4.5) {
        const p = [x + (noise(x, z) - 0.5) * 3, z + (noise(z, x) - 0.5) * 3];
        if (noise(p[0] * 0.11, p[1] * 0.17 + n) > 0.45 || !pointInRing(...p, ring)) continue;
        if (roadNear(world, p, 2.5) || path(p) < 1.8 || world.buildingAt(...p)) continue;
        if (walls.some((q) => dist(p, q) < 1.4) || planted.some(([tx, tz]) => dist(p, [tx, tz]) < 2.5)) continue;
        if (['mill', 'hermitage'].some((key) => buildingOf(world, key) && dist(p, centroid(buildingOf(world, key).p)) < 7)) continue;
        out.push({ p, high: 4 + noise(p[1], p[0]) * 3.5 });
      }
    }
  });
  return out;
}

// Columnas sueltas del foro.
function columns(world) {
  return COLUMNS.filter((p) => !roadNear(world, p, 1.2) && !world.buildingAt(...p)).map((p) => ({ p, high: 3.4 }));
}

// Marca las huellas como sólidas y pone los obstáculos de lo que no es un edificio.
export function solidAncient(world) {
  for (const key of SOLID) {
    const building = buildingOf(world, key);
    if (building) building.solid = true;
  }
  const add = (p, r) => {
    if (!world.onRoad(...p)) world.addObstacle(p[0], p[1], r);
  };
  for (const { kind, a, b } of linePieces(world)) for (const p of along(a, b, 0.8)) add(p, Math.max(0.5, KINDS[kind].half + 0.25));
  for (const { p } of columns(world)) add(p, 0.55);
  for (const { p } of cypresses(world)) add(p, 0.8);
  const { x0, z0, step } = world.data.terrain;
  const column = (x) => (x - x0) / step;
  const row = (z) => (z - z0) / step;
  world.forumTerrainPatch = {
    ix0: Math.floor(column(-103)), ix1: Math.ceil(column(-96)),
    iz0: Math.floor(row(-197)), iz1: Math.ceil(row(-181.7)),
  };
  for (const { a, b } of edgesOf(DECUMANO_GLASS)) {
    for (const p of along(a, b, 0.56)) add(p, 0.30);
  }
  for (let x = -102; x < -96.6; x += 0.8) {
    for (let z = -195.9; z < -182; z += 0.8) add([x,z], 0.59);
  }
  const museum = buildingOf(world, 'forumMuseum');
  if (museum) {
    const gate = edgesOf(museum.p)[1];
    const [x,,z] = gate.f.at(gate.len * 0.81 - 6.3, 0, 0.48);
    add([x,z], 0.15);
  }
}

// Prisma de un lienzo, con la coronación inclinada de y0 a y1.
function course(m, f, len, base, [y0, y1], half, col, topCol) {
  for (const t of [-half, half]) quad(m, f.at(0, base, t), f.at(len, base, t), f.at(len, y1, t), f.at(0, y0, t), col);
  quad(m, f.at(0, y0, -half), f.at(len, y1, -half), f.at(len, y1, half), f.at(0, y0, half), topCol);
  for (const [s, y] of [[0, y0], [len, y1]]) quad(m, f.at(s, base, -half), f.at(s, base, half), f.at(s, y, half), f.at(s, y, -half), col);
}

const frameOf = (a, b) => {
  const len = dist(a, b);
  const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { at: (s, y, t = 0) => [a[0] + u[0] * s - u[1] * t, y, a[1] + u[1] * s + u[0] * t] };
};

function lines(world, meshes) {
  for (const piece of linePieces(world)) {
    const k = KINDS[piece.kind];
    const { a, b, len, tops, base, seed } = piece;
    const m = meshes[k.mesh];
    const f = frameOf(a, b);
    if (k.slats) {
      // Valla de listones de madera.
      for (let s = 0.1; s < len; s += 0.4) {
        const ground = world.heightAt(...mix(a, b, s / len));
        box(m, f, s - 0.1, s + 0.1, ground - 0.5, ground + k.above, -0.04, 0.04, pick(k.tones, seed, s));
      }
      continue;
    }
    course(m, f, len, base, tops, k.half, pick(k.tones, seed, 1), k.top);
    if (k.merlons) {
      const y = (s) => tops[0] + ((tops[1] - tops[0]) * s) / len;
      const [s0, s1] = [len * 0.2, len * 0.65];
      box(m, f, s0, s1, Math.min(y(s0), y(s1)) - 0.1, Math.max(y(s0), y(s1)) + 0.55, -k.half, k.half, pick(k.tones, seed, 2));
    }
  }
}

// ---- Foro Romano ----

const RUBBLE = ['#a98d6c', '#997e62', '#b69b78', '#8d745c'];
const STEEL = '#5b5650';
const FORUM_SIGN = {
  A: '010101111101101', C: '111100100100111', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', I: '111010010010111',
  L: '100100100100111', M: '101111111101101', N: '101111111111101', O: '111101101101111',
  R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111',
};

function forumSign(m, f, text, s, y, size, t) {
  Array.from(text).forEach((letter, i) => {
    const glyph = FORUM_SIGN[letter];
    if (!glyph) return;
    for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
      if (glyph[row * 3 + col] !== '1') continue;
      const left = s + size * (col + 4 * i);
      const base = y + size * (4 - row);
      wall(m, f, left, left + size, base, base + size, '#fff3e7', t);
    }
  });
}

// El acceso del nº 6 se abre en el frente del centro de salud que mira al yacimiento.
// Acero pintado, vidrio y rótulo granate, según la fotografía de la entrada y la ficha de obra.
function forumMuseum(world, { plain, glass }, ring) {
  const edges = edgesOf(ring);
  const gate = edges[1];
  const entrance = gate.len * 0.81;
  const top = highest(world, ring) + 8.7;
  const base = lowest(world, ring) - 0.6;
  const [x, , z] = gate.f.at(entrance, 0, 0.7);
  const level = world.heightAt(x, z) + 0.16;
  const upperBase = level + 3.12;
  const zinc = ['#b2b0a7', '#bdbab1', '#a8a69e', '#aba9a4'];
  const dark = '#3a4242';
  const red = '#a53639';
  const jamb = entrance - 1.65;
  const end = entrance + 1.65;
  for (const { i, f, len } of edges) {
    const panels = Math.max(1, Math.round(len / 1.65));
    for (let row = 0; row < 5; row++) {
      const step = (top - upperBase) / 5;
      const low = top - step * (row + 1);
      const high = low + step;
      for (let n = 0; n < panels; n++) {
        const a = len * n / panels;
        const b = len * (n + 1) / panels;
        const tone = pick(zinc, i + row * 17, n);
        const window = row > 0 && row < 4 && n % 5 !== 0 && (i > 3 || a > 1);
        if (window) {
          wall(plain, f, a, b, low, high, tone);
          box(plain, f, a + 0.09, b - 0.07, low + 0.41, high - 0.24, 0.01, 0.032, dark);
          wall(plain, f, a + 0.13, b - 0.12, low + 0.48, high - 0.31, n % 3 ? '#536666' : '#697c7e', 0.037);
          box(plain, f, a + (b - a) * 0.52, a + (b - a) * 0.52 + 0.035, low + 0.42, high - 0.27, 0.034, 0.056, '#a3a6a2');
        } else {
          wall(plain, f, a, b, low, high, tone);
        }
        wall(plain, f, a, a + 0.017, low, high, '#777d79', 0.014);
      }
      wall(plain, f, 0, len, low, low + 0.025, '#797c74', 0.02);
    }
    if (i !== gate.i) wall(plain, f, 0, len, base, upperBase, '#b4ada1');
  }
  cap(plain, ring, top - 0.21, '#9d9a8f');
  for (const { f, len } of edges) box(plain, f, 0, len, top - 0.26, top + 0.06, -0.19, 0.03, '#a7a49a');
  const { f, len } = gate;
  // El vestíbulo se lee en profundidad desde la calle, detrás de la doble puerta.
  wall(plain, f, 0, jamb, base, upperBase, '#a5a39a');
  wall(plain, f, end, len, base, upperBase, '#a5a39a');
  wall(plain, f, jamb, end, base, level, '#77776d');
  const lintel = level + 2.85;
  wall(plain, f, jamb, end, lintel, upperBase, '#777873');
  box(plain, f, jamb, end, level - 0.15, level, -1.6, 0.38, '#b8ada0');
  wall(plain, f, jamb, end, level, lintel, '#5d5750', -1.62);
  for (const s of [jamb, entrance, end]) box(plain, f, s - 0.044, s + 0.044, level, lintel, -0.25, 0.045, dark);
  box(plain, f, jamb, end, lintel - 0.11, lintel + 0.06, -0.3, 0.05, dark);
  wall(glass, f, jamb + 0.05, end - 0.05, level + 0.07, lintel - 0.12, '#7baca7', -0.05);
  for (const s of [entrance - 0.19, entrance + 0.18]) box(plain, f, s, s + 0.03, level + 0.88, level + 1.28, 0.013, 0.08, '#d4d7ce');
  const sign = jamb - 3.9;
  box(plain, f, sign, jamb - 0.22, level + 0.82, level + 2.85, 0.035, 0.12, red);
  forumSign(plain, f, 'MUSEO FORO', sign + 0.27, level + 2.12, 0.078, 0.127);
  forumSign(plain, f, 'ROMANO', sign + 0.27, level + 1.58, 0.092, 0.127);
  forumSign(plain, f, 'MOLINETE', sign + 0.27, level + 1.1, 0.061, 0.127);
  const flag = jamb - 4.65;
  const [fx, , fz] = f.at(flag, 0, 0.48);
  const flagBase = world.heightAt(fx, fz);
  if (!world.onRoad(fx, fz)) {
    box(plain, f, flag - 0.035, flag + 0.035, flagBase - 0.27, flagBase + 5.2, 0.445, 0.515, '#7e817d');
    wall(plain, f, flag + 0.02, flag + 0.86, flagBase + 2.15, flagBase + 5.15, red, 0.48);
  }
}

// Losa que sigue el terreno, subdividida para que no asome.
function drape(m, world, f, s0, s1, t0, t1, lift, col) {
  const p = (s, t) => {
    const q = f.at(s, 0, t);
    return [q[0], world.heightAt(q[0], q[2]) + lift, q[2]];
  };
  const n = Math.max(1, Math.ceil((s1 - s0) / 1.5));
  const k = Math.max(1, Math.ceil((t1 - t0) / 1.5));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < k; j++) {
      const [a, b] = [s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n];
      const [c, d] = [t0 + ((t1 - t0) * j) / k, t0 + ((t1 - t0) * (j + 1)) / k];
      quad(m, p(a, c), p(b, c), p(b, d), p(a, d), col);
    }
  }
}

// Parte un triángulo hasta que sus lados miden menos de `max`.
function split(a, b, c, max, emit) {
  const sides = [dist(a, b), dist(b, c), dist(c, a)];
  const longest = Math.max(...sides);
  if (longest <= max) return emit(a, b, c);
  const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][sides.indexOf(longest)];
  const half = mix(p, q, 0.5);
  split(p, half, r, max, emit);
  split(half, q, r, max, emit);
}

function column(m, [x, z], base, top, radius, col) {
  lathe(m, x, z, [[radius * 1.45, base], [radius * 1.45, base + 0.2], [radius, base + 0.3], [radius * 0.88, top - 0.25], [radius * 1.3, top - 0.12], [radius * 1.3, top], [0.01, top]], 8, col);
}

// La cubierta: plancha plegada de policarbonato sobre celosía de acero, con pocos apoyos inclinados,
// pantallas de listones en el borde y debajo las manzanas romanas.
function forum(world, { rubble, plain, ashlar }, ring) {
  const ground = samples(ring);
  const floor = highest(world, ground);
  const eave = floor + 3.6;
  const edge = inset(ring, 0.35);

  // Ejes de las manzanas: a lo largo de la calle de arriba.
  const origin = [-104, -214];
  const u = [0.916, -0.401];
  const v = [-0.401, -0.916];
  const plan = (s, t) => [origin[0] + u[0] * s + v[0] * t, origin[1] + u[1] * s + v[1] * t];
  const f = { at: (s, y, t = 0) => [origin[0] + u[0] * s + v[0] * t, y, origin[1] + u[1] * s + v[1] * t] };
  const local = ([x, z]) => [(x - origin[0]) * u[0] + (z - origin[1]) * u[1], (x - origin[0]) * v[0] + (z - origin[1]) * v[1]];

  const fold = (p) => {
    const w = local(p)[0] / 11;
    return eave + 0.9 + Math.abs((w - Math.floor(w)) * 2 - 1) * 0.9;
  };
  const flat = edge.map(([x, z]) => new THREE.Vector2(x, z));
  for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) {
    split(...face.map((i) => edge[i]), 3.5, (a, b, c) => {
      plain.tri(at(a, fold(a)), at(b, fold(b)), at(c, fold(c)), '#c9c6ba');
      plain.tri(at(a, eave), at(b, eave), at(c, eave), '#4b4640');
    });
  }
  // Canto: chapa perforada con montantes.
  edge.forEach((a, i) => {
    const run = along(a, edge[(i + 1) % edge.length], 1.1);
    for (let k = 1; k < run.length; k++) {
      const [p, q] = [run[k - 1], run[k]];
      quad(plain, at(p, eave), at(q, eave), at(q, fold(q)), at(p, fold(p)), k % 2 ? '#8d877c' : '#7a746a');
    }
  });
  // Celosía vista por debajo.
  for (let t = -15; t <= 15; t += 3) {
    for (let s = 0; s < 80; s += 2) {
      if (pointInRing(...plan(s, t), edge) && pointInRing(...plan(s + 2, t), edge)) box(plain, f, s, s + 2, eave - 0.3, eave, t - 0.08, t + 0.08, STEEL);
    }
  }

  // Apoyos: un pilar en cada esquina y parejas en V por dentro.
  ring.forEach((corner, i) => {
    const l = dist(corner, edge[i]) || 1;
    const p = mix(corner, edge[i], Math.min(1, 0.4 / l));
    lathe(plain, ...p, [[0.14, world.heightAt(...p) - 1], [0.14, eave]], 6, STEEL);
  });
  const inner = inset(ring, 2.5);
  for (let s = 8; s < 75; s += 14) {
    for (const t of [-8, 3]) {
      const foot = plan(s, t);
      if (!pointInRing(...foot, inner)) continue;
      const base = world.heightAt(...foot) - 0.6;
      for (const lean of [-1.6, 1.6]) {
        const head = plan(s + lean, t);
        for (const [dx, dz] of [[0.11, 0], [0, 0.11]]) quad(plain, [foot[0] - dx, base, foot[1] - dz], [foot[0] + dx, base, foot[1] + dz], [head[0] + dx, eave, head[1] + dz], [head[0] - dx, eave, head[1] - dz], '#6d6860');
      }
    }
  }

  // Pantallas de listones de madera en el perímetro.
  for (const e of edgesOf(inset(ring, 0.15))) {
    for (let s = 0.2; s < e.len - 0.1; s += 0.55) {
      const q = e.f.at(s, 0);
      const y = world.heightAt(q[0], q[2]);
      box(plain, e.f, s - 0.15, s + 0.15, y - 1, y + 1.35 + noise(e.i, Math.floor(s / 4)) * 0.5, -0.06, 0.04, pick(['#8b6440', '#7a5636', '#94704a'], e.i, s));
    }
  }

  // Las manzanas: muros de mampostería a distinta altura, con restos de enlucido rojo.
  const keep = inset(ring, 1.6);
  const wallAt = (a, b, seed) => {
    if (noise(seed, 3.7) < 0.2 || ![a, b].every((p) => pointInRing(...plan(...p), keep))) return;
    const [p, q] = [plan(...a), plan(...b)];
    const y = world.heightAt(...mix(p, q, 0.5));
    const high = y + 0.8 + noise(seed, 1.3) * 1.9;
    const g = frameOf(p, q);
    const len = dist(p, q);
    course(rubble, g, len, Math.min(world.heightAt(...p), world.heightAt(...q)) - 0.8, [high, high - noise(seed, 9) * 0.4], 0.3, pick(RUBBLE, seed, 2), '#c0aa88');
    if (noise(seed, 5.1) < 0.28) {
      for (const t of [-0.33, 0.33]) wall(plain, g, 0.1, len - 0.1, y + 0.1, high - 0.45, '#9d4733', t);
    }
  };
  const rows = [-10.5, -4.5, 2, 8.5];
  for (let i = 0; i < rows.length; i++) for (let s = 0; s < 76; s += 2.6) wallAt([s, rows[i]], [s + 2.6, rows[i]], i * 53 + s);
  for (let s = 4; s < 76; s += 6.4) {
    for (let t = -15; t < 14; t += 2.4) wallAt([s, t], [s, t + 2.4], s * 11 + t);
  }
  for (let s = 6; s < 70; s += 6.4) {
    for (const [t0, t1] of [[-10, -5], [-4, 1.5], [2.5, 8]]) {
      if (noise(s, t0) > 0.55 || ![[s - 1.4, t0], [s + 3.4, t1]].every((p) => pointInRing(...plan(...p), keep))) continue;
      drape(plain, world, f, s - 1.4, s + 3.4, t0, t1, 0.08, pick(['#8d5a47', '#cbc1ae', '#77706a'], s, t0));
    }
  }
  // Pasarela de madera junto a la fila sur.
  for (let s = 6; s < 70; s += 3) {
    if ([[s, -12.8], [s + 3, -11]].every((p) => pointInRing(...plan(...p), keep))) drape(plain, world, f, s, s + 2.95, -12.8, -11, 0.18, '#9a764f');
  }
  // El atrio toscano: cuatro columnas alrededor del estanque.
  for (const [s, t] of [[30, -3.2], [34.5, -3.2], [30, 0.8], [34.5, 0.8]]) {
    const p = plan(s, t);
    if (!pointInRing(...p, keep)) continue;
    const y = world.heightAt(...p);
    column(ashlar, p, y - 0.6, y + 3.1, 0.26, '#c9a98a');
  }
}

// El tramo de Tres Reyes se ve bajo la cúpula acristalada junto al Palacio Molina.
function tresReyes(world, { plain, ashlar, rubble, glass }) {
  const patch = world.forumTerrainPatch;
  if (!patch) return;
  const { x0, z0, step } = world.data.terrain;
  const left = x0 + patch.ix0 * step;
  const right = x0 + patch.ix1 * step;
  const north = z0 + patch.iz0 * step;
  const south = z0 + patch.iz1 * step;
  const terrain = (p) => at(p, world.heightAt(...p) - 0.015);
  const walls = edgesOf(DECUMANO_GLASS);
  // Recorta cada triángulo de la rejilla original. Se mantiene la misma altura en
  // toda la banda que conserva su pavimento y en las juntas con el terreno de la ciudad.
  const clip = (polygon, { a, out }, facing) => {
    const side = (p) => ((p[0] - a[0]) * out[0] + (p[1] - a[1]) * out[1]) * facing;
    return polygon.flatMap((p, i) => {
      const q = polygon[(i + 1) % polygon.length];
      const s = side(p);
      const t = side(q);
      const crossing = (s < 0) !== (t < 0);
      return [...(s >= 0 ? [p] : []), ...(crossing ? [mix(p, q, s / (s - t))] : [])];
    });
  };
  for (let x = left; x < right - 0.001; x += step) for (let z = north; z < south - 0.001; z += step) {
    const a = [x, z], b = [x + step, z], c = [x, z + step], d = [x + step, z + step];
    for (let triangle of [[a, c, b], [b, c, d]]) {
      for (const edge of walls) {
        const outer = clip(triangle, edge, 1).map(terrain);
        for (let i = 1; i < outer.length - 1; i++) plain.tri(outer[0], outer[i], outer[i + 1], '#beae93');
        triangle = clip(triangle, edge, -1);
        if (triangle.length < 3) break;
      }
    }
  }
  const ground = lowest(world, samples(DECUMANO_GLASS));
  const floor = ground - 1.66;
  cap(plain, DECUMANO_GLASS, floor, '#a3886a');
  for (const e of walls) {
    const [a, b] = [e.a, e.b];
    const levels = [a, b].map((p) => world.heightAt(...p) + 0.1);
    course(rubble, e.f, e.len, floor - 0.09, levels, 0.18, '#b2a08c', '#d2c3ad');
  }

  // Calzada E–O, grandes lajas no alineadas, rodadas y bordillo de piedra.
  const f = frameOf([-102.15, -190.72], [-96.87, -190.65]);
  const stone = ['#9a8f81', '#b0a290', '#8e8174', '#ada390', '#bcb09d', '#a69b90'];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 6; col++) {
    const s = 0.1 + col * 0.84 + (row % 2) * 0.12;
    const t = -1.68 + row * 0.67;
    const y = floor + 0.06 + noise(col, row) * 0.04;
    const verts = [[0.03, 0.1], [0.33, 0.025], [0.78, 0.09], [0.78, 0.56], [0.42, 0.65], [0.03, 0.59]];
    const slab = verts.map(([x, z], i) => f.at(s + x + (noise(i, col) - 0.5) * 0.07, y, t + z + (noise(i, row) - 0.5) * 0.06));
    const c = pick(stone, row, col);
    for (let i = 1; i < slab.length - 1; i++) plain.tri(slab[0], slab[i], slab[i + 1], c);
  }
  for (const t of [-0.71, 0.68]) {
    quad(plain, f.at(0.1, floor + 0.108, t), f.at(5.15, floor + 0.106, t + 0.12),
      f.at(5.15, floor + 0.107, t + 0.145), f.at(0.1, floor + 0.109, t + 0.055), '#796d62');
  }
  for (const t of [-1.84, 1.84]) for (let s = 0.2; s < 4.9; s += 0.85) {
    box(ashlar, f, s, s + 0.81, floor, floor + 0.21, t - 0.14, t + 0.14, '#b8a892');
  }

  // Arranques del pórtico, divisiones de tabernas y la pequeña estancia termal.
  for (const x of [-101.5, -99.6, -97.65]) {
    const p = [x, -193.25];
    column(ashlar, p, floor, floor + 0.54 + noise(x, 6) * 0.65, 0.16, '#cab49b');
    const q = [x + 0.14, -195.9];
    course(rubble, frameOf(p, q), dist(p, q), floor, [floor + 0.61, floor + 0.46], 0.18, '#a8937a', '#bba58c');
  }
  const bath = frameOf([-100.2, -184.65], [-97.45, -184.65]);
  arch(rubble, bath, 1.34, floor + 0.14, 0.36, 0.68, -0.46, 0.46, '#ad8d72', 9);
  box(plain, bath, 0, 2.7, floor, floor + 0.13, -1.44, -0.52, '#b99486');
  for (let s = 0.14; s < 2.68; s += 0.41) box(ashlar, bath, s, s + 0.17, floor, floor + 0.34, 0.58, 0.8, '#b08b73');

  // La cubierta baja de vidrio protege el corte y permite mirar desde la plaza.
  const roof = frameOf([-102.32, -196.1], [-102.4, -182.27]);
  const length = 13.83;
  const width = 5.44;
  const profile = (s, i) => {
    const angle = Math.PI * i / 8;
    const t = -width * (1 - Math.cos(angle)) / 2;
    const [x, , z] = roof.at(s, 0, t);
    return [x, world.heightAt(x, z) + 0.4 + 0.88 * Math.sin(angle), z];
  };
  const metal = '#626b63';
  for (let bay = 0; bay < 7; bay++) {
    const a = length * bay / 7;
    const b = length * (bay + 1) / 7;
    for (let i = 0; i < 8; i++) {
      const p = profile(a, i);
      const q = profile(a, i + 1);
      quad(glass, p, profile(b, i), profile(b, i + 1), q, '#93bec0');
      beam(plain, p, q, 0.028, metal);
      if (bay === 6) beam(plain, profile(b, i), profile(b, i + 1), 0.028, metal);
      if (i % 2 === 0) beam(plain, p, profile(b, i), 0.019, metal);
    }
    beam(plain, profile(a, 8), profile(b, 8), 0.023, metal);
    for (const i of [0, 8]) {
      const p = profile(a, i);
      const q = profile(b, i);
      quad(glass, terrain([p[0], p[2]]), terrain([q[0], q[2]]), q, p, '#93bec0');
    }
  }
}

function openAir(world, { plain, ashlar }) {
  for (const { p, high } of columns(world)) {
    const y = world.heightAt(...p);
    column(ashlar, p, y - 0.8, y + high, 0.3, '#d3c3a2');
  }
  // Mosaico: teselas claras con una orla.
  const f = frameOf(MOSAIC[1], MOSAIC[0]);
  const len = dist(MOSAIC[1], MOSAIC[0]);
  if (!MOSAIC.some((p) => roadNear(world, p, 0.8))) {
    drape(plain, world, f, 0, len, -2.6, 0, 0.1, '#4a4744');
    drape(plain, world, f, 0.35, len - 0.35, -2.25, -0.35, 0.13, '#d6cdb8');
  }
}

// ---- Cerro del Molinete ----

// Molino harinero de mampostería: torre troncocónica sobre su huella. El de San José está desmochado;
// al otro se le pone un chapitel.
function mill(world, { rubble, plain }, ring, ruined) {
  const base = lowest(world, ring) - 1;
  const floor = highest(world, ring);
  const c = centroid(ring);
  const rim = ring.map((p) => mix(p, c, 0.14));
  const bore = ring.map((p) => mix(p, c, 0.38));
  const high = floor + (ruined ? 8.6 : 6.4);
  const crest = ring.map((_, i) => high - (ruined && (i === 4 || i === 5 || i === 6) ? 2.8 : noise(i, ring.length) * (ruined ? 0.5 : 0.05)));
  const tones = ruined ? ['#a78a60', '#98805b', '#b39569', '#8f7654'] : ['#d9d0bc', '#d2c8b2', '#ded6c4'];
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const rows = 5;
    for (let row = 0; row < rows; row++) {
      const [f0, f1] = [row / rows, (row + 1) / rows];
      const face = (k, f) => at(mix(ring[k], rim[k], f), base + (crest[k] - base) * f);
      quad(rubble, face(i, f0), face(j, f0), face(j, f1), face(i, f1), pick(tones, i, row));
    }
    quad(rubble, at(rim[i], crest[i]), at(rim[j], crest[j]), at(bore[j], crest[j]), at(bore[i], crest[i]), tones[2]);
    quad(rubble, at(bore[i], floor), at(bore[j], floor), at(bore[j], crest[j]), at(bore[i], crest[i]), tones[1]);
  });
  // Puerta y ventanuco, mirando al sur.
  const door = edgesOf(ring).reduce((a, b) => (b.out[1] > a.out[1] ? b : a));
  const g = { at: (s, y, t = 0) => door.f.at(s, y, t) };
  const s = door.len / 2;
  box(plain, g, s - 0.62, s + 0.62, floor - 0.6, floor + 2.3, -0.5, 0.06, '#c9b48c');
  wall(plain, g, s - 0.48, s + 0.48, floor - 0.2, floor + 2.12, '#4a2d1d', 0.09);
  wall(plain, g, s - 0.25, s + 0.25, floor + 4.1, floor + 4.8, '#2a231c', -0.08);
  if (ruined) return;
  const apex = high + 2.1;
  rim.forEach((a, i) => plain.tri(at(a, high), at(rim[(i + 1) % rim.length], high), at(c, apex), '#a8573f'));
  box(plain, { at: (x, y, t = 0) => [c[0] + x, y, c[1] + t] }, -0.06, 0.06, apex - 0.2, apex + 1.1, -0.06, 0.06, '#2a2e31');
  box(plain, { at: (x, y, t = 0) => [c[0] + x, y, c[1] + t] }, -0.35, 0.35, apex + 0.65, apex + 0.77, -0.06, 0.06, '#2a2e31');
}

function park(world, meshes) {
  for (const { p, high } of cypresses(world)) {
    const y = world.heightAt(...p);
    lathe(meshes.plain, ...p, [[0.3, y - 0.8], [0.75, y + 1], [0.6, y + high * 0.65], [0.01, y + high]], 6, pick(['#34492f', '#3d5434', '#2f432c'], ...p));
  }
}

// ---- Muralla Púnica ----

// Recorta un contorno a la franja z0..z1.
function band(ring, z0, z1) {
  let out = ring;
  for (const [z, sign] of [[z0, 1], [z1, -1]]) {
    const next = [];
    out.forEach((p, i) => {
      const q = out[(i + 1) % out.length];
      const [dp, dq] = [(p[1] - z) * sign, (q[1] - z) * sign];
      if (dp >= 0) next.push(p);
      if ((dp >= 0) !== (dq >= 0)) next.push([p[0] + ((q[0] - p[0]) * dp) / (dp - dq), z]);
    });
    out = next;
  }
  return out;
}

// El contorno, metiendo hacia dentro los vértices cuyos lados rozan una calzada.
function offRoad(world, ring) {
  const out = ring.map((p) => [...p]);
  const c = centroid(ring);
  const touches = (a, b) => along(a, b, 0.4).some((p) => roadNear(world, p, 0.35));
  for (let step = 0; step < 24; step++) {
    out.forEach((p, i) => {
      const n = out.length;
      // Solo cuenta la mitad de cada lado que queda del lado de este vértice.
      if (![out[(i + n - 1) % n], out[(i + 1) % n]].some((q) => touches(p, mix(p, q, 0.5)))) return;
      const l = dist(p, c);
      out[i] = mix(p, c, 0.25 / l);
    });
  }
  return out;
}

const SANDSTONE = ['#c09a66', '#b38c5c', '#cba673', '#a98558'];
const OCHRE = '#bd8f5f';
const GLAZING = '#3f4a50';

// Delante, la entrada de paños ocres por la calle San Diego; detrás, una nave escalonada ladera
// arriba, con la cara abierta entre montantes de vidrio, y dentro la muralla: dos paramentos de
// grandes bloques de arenisca unidos por muros transversales.
function punic(world, { ashlar, plain, rubble }, footprint) {
  const ring = offRoad(world, footprint);
  const cuts = [-481, -469.5, -459, -448, -437, -425];
  const bands = cuts.slice(1).map((z1, i) => {
    const part = band(ring, cuts[i], z1);
    return { z0: cuts[i], z1, part, roof: highest(world, samples(part, 1)) + 3.6, front: i >= 3 };
  });

  for (const { z0, z1, part, roof, front } of bands) {
    cap(plain, part, roof, '#77706a');
    cap(plain, part, roof + 0.55, '#9a928a');
    for (const e of edgesOf(part)) {
      if (e.len < 0.2) continue;
      wall(ashlar, e.f, 0, e.len, roof, roof + 0.55, OCHRE);
      // Los cortes entre franjas no son fachada.
      const seam = [z0, z1].some((z) => z > -480.5 && z < -426 && Math.abs(e.a[1] - z) < 0.01 && Math.abs(e.b[1] - z) < 0.01);
      if (seam) continue;
      const low = lowest(world, along(e.a, e.b, 0.5)) - 1;
      const sill = (s) => world.heightAt(...mix(e.a, e.b, s / e.len)) + 0.55;
      if (front) {
        wall(ashlar, e.f, 0, e.len, low, roof, OCHRE);
        for (let s = 1.2; s < e.len - 0.8; s += 2.2) {
          const y = sill(s) + 0.7;
          if (y + 1 < roof - 0.4) wall(plain, e.f, s - 0.22, s + 0.22, y, roof - 0.4, GLAZING, 0.04);
        }
        continue;
      }
      const run = along(e.a, e.b, 1.7);
      for (let k = 1; k < run.length; k++) {
        const [s0, s1] = [((k - 1) * e.len) / (run.length - 1), (k * e.len) / (run.length - 1)];
        quad(ashlar, e.f.at(s0, low), e.f.at(s1, low), e.f.at(s1, sill(s1)), e.f.at(s0, sill(s0)), '#8e7a66');
        box(plain, e.f, s0, s0 + 0.12, sill(s0) - 0.3, roof, -0.12, 0, '#3b3d3e');
      }
      box(plain, e.f, e.len - 0.12, e.len, sill(e.len) - 0.3, roof, -0.12, 0, '#3b3d3e');
      box(plain, e.f, 0, e.len, roof - 0.18, roof, -0.12, 0, '#3b3d3e');
    }
  }

  // La puerta, en el lado de la entrada que da a la calle (el del sureste).
  const entry = bands.at(-1).part;
  const door = edgesOf(entry).filter((e) => e.len > 4).reduce((a, b) => (b.out[0] + b.out[1] > a.out[0] + a.out[1] ? b : a));
  const mid = door.len / 2;
  const y = highest(world, [door.mid]);
  box(plain, door.f, mid - 1.7, mid + 1.7, y - 1, y + 3.1, -0.3, 0.05, '#5a3b2a');
  wall(plain, door.f, mid - 1.4, mid + 1.4, y - 0.5, y + 2.8, GLAZING, 0.08);
  box(plain, door.f, mid - 0.04, mid + 0.04, y - 0.5, y + 2.8, 0.08, 0.1, '#2c2f30');

  // La muralla: bloque a bloque, siguiendo la ladera.
  const stones = (a, b, half, high, seed) => {
    const run = along(a, b, 1.35);
    for (let k = 1; k < run.length; k++) {
      const [p, q] = [run[k - 1], run[k]];
      const f = frameOf(p, q);
      const len = dist(p, q);
      const ground = world.heightAt(...mix(p, q, 0.5));
      const top = high - noise(seed, k) * high * 0.35;
      box(rubble, f, 0, len, Math.min(world.heightAt(...p), world.heightAt(...q)) - 1, ground + 0.3, -half, half, SANDSTONE[3]);
      for (let h = 0.3; h < top - 0.1; h += 0.65) box(ashlar, f, 0.04, len - 0.04, ground + h, ground + Math.min(top, h + 0.61), -half + noise(k, h) * 0.08, half - noise(h, k) * 0.08, pick(SANDSTONE, seed + k, h));
    }
  };
  stones([556.8, -449], [556.4, -475.5], 0.65, 3.2, 1);
  stones([564.4, -450], [564, -476.5], 0.55, 2.8, 2);
  for (let i = 0; i < 5; i++) {
    const z = -452 - i * 5.4;
    stones([557.4, z], [563.9, z - 0.2], 0.3, 1.3 + noise(i, 8) * 0.7, 3 + i);
  }
}

// ---- Castillo de la Concepción ----

const KEEP = ['#bda27a', '#b29670', '#c8ae85', '#a99072', '#b8a68c', '#c4a577'];
const DRESSED = '#d3bf98';
const HOLE = '#2a241e';
const CORTEN = '#8a4a36';

// Paramento de sillería con las piezas de varios tonos.
function masonry(m, e, base, top, seed) {
  const rows = Math.max(1, Math.ceil((top - base) / 0.9));
  const cols = Math.max(1, Math.ceil(e.len / 2.2));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      wall(m, e.f, (c * e.len) / cols, ((c + 1) * e.len) / cols, base + ((top - base) * r) / rows, base + ((top - base) * (r + 1)) / rows, pick(KEEP, seed * 13 + c, r));
    }
  }
}

// Arco apuntado: perfil entre s0 y s1 con arranque en `spring`.
function pointed(s, w, y0, spring) {
  const half = w / 2;
  const arc = Array.from({ length: 6 }, (_, k) => {
    const a = ((k + 1) / 6) * (Math.PI / 3);
    return [s - half + Math.cos(a) * w, spring + Math.sin(a) * w];
  });
  const mirrored = arc.slice(0, -1).reverse().map(([x, y]) => [2 * s - x, y]);
  return [[s - half, y0], [s + half, y0], [s + half, spring], ...arc, ...mirrored, [s - half, spring]];
}

// Recinto bajo almenado, la torre del homenaje de sillería con su ventana apuntada y la escalera de
// hierro, y encima el cuerpo de acero corten.
function castle(world, { ashlar, plain, rubble }, outer, keep, attic) {
  const ground = samples(outer);
  const base = lowest(world, ground) - 1;
  const deck = highest(world, ground) + 1.4;

  cap(plain, outer, deck, '#b9a584');
  for (const e of edgesOf(outer)) {
    masonry(rubble, e, base, deck + 0.9, e.i + 3);
    box(rubble, e.f, 0, e.len, deck, deck + 0.9, -0.55, -0.02, '#b09670');
    for (let s = 0.2; s + 0.7 < e.len; s += 1.5) box(rubble, e.f, s, s + 0.75, deck + 0.9, deck + 1.55, -0.55, 0, pick(KEEP, e.i, s));
    for (let s = 3; s < e.len - 2; s += 6) wall(plain, e.f, s, s + 0.3, deck - 2, deck - 0.9, HOLE, 0.03);
  }

  const top = deck + 9.5;
  const edges = edgesOf(keep);
  for (const e of edges) {
    masonry(ashlar, e, deck - 3, top, e.i + 11);
    // El zócalo hasta el terreno, que queda dentro del recinto.
    wall(ashlar, e.f, 0, e.len, lowest(world, along(e.a, e.b, 1)) - 1, deck - 3, KEEP[1]);
    box(ashlar, e.f, 0, e.len, top, top + 0.7, -0.6, 0, DRESSED);
  }
  cap(plain, keep, top, '#a8937a');

  // La fachada de la entrada, al norte.
  const front = edges.reduce((a, b) => (b.out[1] < a.out[1] ? b : a));
  const { f, len } = front;
  const mid = len * 0.52;
  const sill = deck + 3.4;
  // Puerta alta y, encima, la ventana apuntada con su arquivolta.
  wall(plain, f, mid - 0.8, mid + 0.8, sill, sill + 2.3, HOLE, 0.05);
  box(plain, f, mid - 1.1, mid + 1.1, sill + 2.3, sill + 2.65, 0, 0.14, DRESSED);
  slab(plain, f, pointed(mid, 2.5, sill + 2.9, sill + 3.7), 0.01, 0.08, DRESSED);
  slab(plain, f, pointed(mid, 1.55, sill + 3.05, sill + 3.75), 0.09, 0.12, '#33414a');
  // Escalera de hierro pegada al paño, con su descansillo y barandilla.
  const steps = 14;
  const run = 6;
  for (let i = 0; i < steps; i++) {
    const s = mid + 1 + run - (i * run) / steps;
    const y = deck + ((i + 1) * (sill - deck)) / steps;
    box(plain, f, s - run / steps, s, y - 0.12, y, 0.1, 1.5, '#4b4f52');
    if (i % 3 === 0) box(plain, f, s - 0.08, s, y, y + 1.05, 1.42, 1.5, '#2c2f31');
  }
  box(plain, f, mid - 1.1, mid + 1, sill - 0.15, sill, 0, 1.5, '#4b4f52');
  for (const s of [mid - 1.1, mid + 0.9]) box(plain, f, s, s + 0.1, deck, sill + 1.05, 1.4, 1.5, '#2c2f31');
  quad(plain, f.at(mid + 1, sill + 0.98, 1.42), f.at(mid + 1 + run, deck + 0.98, 1.42), f.at(mid + 1 + run, deck + 1.08, 1.42), f.at(mid + 1, sill + 1.08, 1.42), '#2c2f31');
  wall(plain, f, mid - 1.1, mid + 1, sill + 0.98, sill + 1.08, '#2c2f31', 1.45);
  // Saeteras y alguna ventana en los otros lados.
  for (const e of edges) {
    if (e.i === front.i) continue;
    for (let s = 3.5; s < e.len - 2.5; s += 6) {
      const y = deck + 3 + noise(e.i, s) * 3;
      wall(plain, e.f, s - 0.18, s + 0.18, y, y + 1.2, HOLE, 0.05);
      wall(plain, e.f, s - 0.34, s + 0.34, y - 0.2, y, DRESSED, 0.06);
    }
  }

  // El cuerpo de corten y la barandilla de la azotea.
  const crown = inset(attic, 0.25);
  for (const e of edgesOf(crown)) {
    for (let s = 0; s < e.len - 0.01; s += 1.2) wall(plain, e.f, s, Math.min(e.len, s + 1.2), top, top + 2.3, Math.round(s / 1.2) % 2 ? '#84452f' : CORTEN);
    box(plain, e.f, 0, e.len, top + 2.3, top + 2.45, -0.12, 0.08, '#6f3a2a');
  }
  cap(plain, crown, top + 2.3, '#6b4a3e');
  // Mástil con la bandera.
  const [cx, cz] = centroid(attic);
  lathe(plain, cx, cz, [[0.1, top + 2.3], [0.06, top + 7]], 6, '#d8d8d4');
  const flag = { at: (s, y, t = 0) => [cx + s, y, cz + t] };
  for (const [y0, y1, col] of [[5.5, 5.85, '#c8232c'], [5.85, 6.55, '#f1c232'], [6.55, 6.9, '#c8232c']]) wall(plain, flag, 0.08, 1.9, top + y0, top + y1, col);
}

export function buildAncient(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), rubble: mesher(3), glass: mesher(1) };
  const group = new THREE.Group();
  group.name = 'ancient';
  const ring = (key) => buildingOf(world, key)?.p;
  if (ring('canopy')) forum(world, m, ring('canopy'));
  if (ring('forumMuseum')) forumMuseum(world, m, ring('forumMuseum'));
  tresReyes(world, m);
  openAir(world, m);
  lines(world, m);
  park(world, m);
  if (ring('mill')) mill(world, m, ring('mill'), true);
  if (ring('hermitage')) mill(world, m, ring('hermitage'), false);
  if (ring('punic')) punic(world, m, ring('punic'));
  if (ring('castle') && ring('macho') && ring('attic')) castle(world, m, ring('castle'), ring('macho'), ring('attic'));
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide,
      transparent: key === 'glass', opacity: key === 'glass' ? 0.23 : 1, depthWrite: key !== 'glass',
    });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  return group;
}
