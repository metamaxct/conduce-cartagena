import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { drawSign } from './elevations.js';
import { moulding, windowFrame } from './facade-kit.js';
import { box, cap, disc, edgesOf, lathe, mesher, wall } from './landmarks-kit.js';

const WHITE = '#dfdfd8';
const CONCRETE = '#bdbbb2';
const DARK = '#343e42';
const GLASS = ['#597680', '#79919a', '#415962', '#647f86'];

function glazing(mesh, f, a, b, low, high, depth = 0.065, pitch = 1.22) {
  const count = Math.max(1, Math.round((b - a) / pitch));
  for (let i = 0; i < count; i++) {
    const s = a + (b - a) * i / count;
    const end = a + (b - a) * (i + 1) / count;
    wall(mesh, f, s, end, low, high, GLASS[i % GLASS.length], depth);
    wall(mesh, f, s - 0.034, s + 0.035, low - 0.04, high + 0.045, DARK, depth + 0.012);
  }
  wall(mesh, f, b - 0.035, b + 0.035, low, high, DARK, depth + 0.012);
  for (const y of [low, low + (high - low) * 0.72, high]) {
    wall(mesh, f, a, b, y - 0.036, y + 0.036, DARK, depth + 0.016);
  }
}

function rosell(mesh, group, p, y, top) {
  const stone = '#bdb4a6', louver = '#81746a';
  for (const { f, len, i } of edgesOf(p)) {
    wall(mesh, f, 0, len, y - 0.38, top, '#ccc9bd');
    wall(mesh, f, 0, len, y - 0.27, y + 2.82, stone, 0.04);
    if (len < 6) continue;
    const front = i === 7;
    const levels = Math.floor((top - y - 3.2) / 2.7);
    for (let level = 0; level < levels; level++) {
      const base = y + 3.65 + level * 2.72;
      if (front) {
        wall(mesh, f, 0.4, len - 0.4, base, base + 1.06, louver, 0.078);
        for (let blade = 1; blade < 7; blade++) {
          const height = base + blade * 0.15;
          wall(mesh, f, 0.4, len - 0.4, height, height + 0.026, '#afa092', 0.084);
        }
      } else {
        const n = Math.round(len / 3.5);
        for (let j = 0; j < n; j++) {
          windowFrame(mesh, f, len * (j + 0.5) / n, base, 1.42, 0.94, WHITE, { glass: DARK });
        }
      }
    }
    if (front) {
      const center = len * 0.47;
      glazing(mesh, f, center - 3.4, center + 3.4, y + 0.5, y + 2.75);
      box(mesh, f, center - 3.75, center + 3.75, y + 2.78, y + 3.15, 0, 1.75, '#3e788f');
      drawSign(group, f, center, y + 2.98, 7.3, 'SANTA MARÍA DEL ROSELL', WHITE, { height: 0.26, depth: 1.76 });
      drawSign(group, f, len / 2, top + 0.41, len * 0.85, 'HOSPITAL UNIVERSITARIO SANTA MARÍA DEL ROSELL', '#293d52', { height: 0.8 });
      for (let step = 0; step < 3; step++) {
        box(mesh, f, center - 3.65, center + 3.65, y, y + (step + 1) * 0.15, 0, 1.62 - step * 0.48, '#bbb8ac');
      }
    }
  }
  cap(mesh, p, top, '#a8a397');
}

function maristas(mesh, group, p, y, top) {
  const fins = ['#96b65d', '#70a95b', '#4b9982', '#478b9c', '#568ba6'];
  for (const { f, len, i } of edgesOf(p)) {
    wall(mesh, f, 0, len, y - 0.38, top, WHITE);
    if (len < 3) continue;
    const main = i === 24;
    const court = [2, 4, 6, 11, 13, 16, 18, 19, 21].includes(i);
    const lower = y + 0.7;
    const middle = y + 3.85;
    const upper = y + 7.07;
    if (main || court) {
      const inset = Math.min(1.05, len * 0.12);
      for (const h of [lower, middle, upper]) glazing(mesh, f, inset, len - inset, h, h + 1.86);
      const count = Math.max(2, Math.round(len / 4.65));
      for (let j = 0; j <= count; j++) {
        const s = inset + j * (len - 2 * inset) / count;
        box(mesh, f, s - 0.13, s + 0.13, y, top - 0.1, 0.04, 0.25, CONCRETE);
      }
      const from = main ? len * 0.19 : len * 0.12;
      const to = main ? len * 0.78 : len * 0.89;
      for (let s = from, j = 0; s <= to; s += main ? 0.53 : 0.7, j++) {
        const color = fins[Math.min(fins.length - 1, Math.floor(fins.length * (s - from) / (to - from)))];
        box(mesh, f, s - 0.07, s + 0.07, middle - 0.36, upper + 0.2 + (j % 4) * 0.09, 0.19, 0.52, color);
      }
    } else {
      const n = Math.max(1, Math.round(len / 4.15));
      for (let j = 0; j < n; j++) {
        const s = len * (j + 0.5) / n;
        const w = Math.min(2.2, len * 0.62 / n);
        for (const h of [lower, middle, upper]) {
          windowFrame(mesh, f, s, h, w, 1.55, CONCRETE, { glass: '#617b82', curved: i === 22 && h === upper });
        }
      }
    }
    moulding(mesh, f, 0, len, top - 0.23, 0.24, WHITE);
    if (main) {
      const entrance = len * 0.62;
      glazing(mesh, f, entrance - 3.9, entrance + 3.9, y + 0.13, y + 2.71, 0.19);
      box(mesh, f, entrance - 4.2, entrance + 4.2, y + 2.75, y + 3.13, 0, 1.55, '#a8b2a8');
      drawSign(group, f, entrance, y + 2.95, 7.7, 'MARISTAS · LA SAGRADA FAMILIA', '#315647', { depth: 1.57 });
    }
  }
  // El anillo de OSM ya recorta los patios entre las tres alas.
  cap(mesh, p, top, '#838b8c');
}

function maristasHall(mesh, _group, p, y, top) {
  for (const { f, len, i } of edgesOf(p)) {
    wall(mesh, f, 0, len, y - 0.35, top, '#c2c1b6');
    wall(mesh, f, 0, len, y - 0.23, y + 1.5, '#a09e90', 0.04);
    if (len < 5) continue;
    wall(mesh, f, 0.3, len - 0.3, top - 1.65, top - 0.65, '#7b9093', 0.05);
    for (let s = 1.5; s < len - 0.5; s += 4.9) {
      box(mesh, f, s - 0.11, s + 0.11, y, top, 0, 0.22, WHITE);
    }
    if (i === 7) glazing(mesh, f, len * 0.32, len * 0.68, y + 0.14, y + 2.77);
  }
  cap(mesh, p, top, '#c9cbc5');
  const { f, len } = edgesOf(p)[3];
  for (let s = 2.1; s < len - 2; s += 5.2) {
    box(mesh, f, s, s + 0.36, top, top + 0.36, -39.5, -0.5, '#a3a8a4');
  }
}

function luzzy(mesh, group, p, y, top) {
  const brick = '#ac6747', plinth = '#8f8170';
  const edges = edgesOf(p);
  for (const { f, len, i } of edges) {
    const corner = i >= 4 && i <= 11;
    if (i !== 12) {
      wall(mesh, f, 0, len, y - 0.3, top, brick);
      wall(mesh, f, 0, len, y - 0.28, y + 0.42, plinth, 0.03);
      if (corner) {
        glazing(mesh, f, 0, len, y + 3.32, y + 6.05, 0.083, 0.96);
        if (len > 2.65) windowFrame(mesh, f, len * 0.5, y + 7.28, Math.min(1.4, len * 0.49), 1.67, DARK, { glass: GLASS[i % 4] });
      } else if (len > 5) {
        for (let s = 2.3; s < len - 1.2; s += 4.35) {
          if (i !== 0) windowFrame(mesh, f, s, y + 3.15, 1.38, 1.77, DARK, { glass: GLASS[1] });
          windowFrame(mesh, f, s, y + 7.16, 1.40, 1.57, DARK, { glass: GLASS[0] });
        }
      }
      continue;
    }

    // Paño curvo y pórtico de Jacinto Benavente. El acceso queda bajo el forjado.
    const portalA = 10.1, portalB = 24.7, beam = y + 6.28, recess = -2.05;
    wall(mesh, f, 0, portalA, y - 0.3, y + 3.32, brick);
    wall(mesh, f, portalB, len, y - 0.3, beam, brick);
    wall(mesh, f, 0, len, beam, top, brick);
    glazing(mesh, f, 0, portalA, y + 3.32, beam - 0.08);
    box(mesh, f, portalA, portalB, beam - 0.16, beam, recess, 0, CONCRETE);
    wall(mesh, f, portalA, portalB, y, beam, '#89513d', recess);
    glazing(mesh, f, portalA + 0.6, portalB - 0.57, y + 3.32, beam - 0.16, recess + 0.06);
    for (const s of [13, 19.8]) glazing(mesh, f, s - 1.45, s + 1.45, y + 0.51, y + 2.49, recess + 0.065);
    for (const s of [10.5, 15, 20, 24.35]) {
      const [x, , z] = f.at(s, 0, -0.42);
      lathe(mesh, x, z, [[0.17, y], [0.17, beam]], 10, CONCRETE);
    }
    for (let step = 0; step < 3; step++) {
      box(mesh, f, portalA, portalB, y - 0.04, y + (step + 1) * 0.145, recess, 0.35 - step * 0.52, '#c9b9a2');
    }
    drawSign(group, f, 5.3, y + 2.96, 9, 'CENTRO CULTURAL RAMÓN ALONSO LUZZY', '#493832', { depth: 0.1, height: 0.35 });
    disc(mesh, f, 2.33, y + 1.9, 0.58, 0.055, '#536060', 18);
    for (let s = 3.25; s < len - 1.5; s += 4.5) {
      windowFrame(mesh, f, s, y + 7.35, 1.67, 1.51, DARK, { glass: GLASS[1] });
      if (s > portalB + 1.25) glazing(mesh, f, s - 0.86, s + 0.86, y + 0.68, y + 5.68, 0.08, 0.76);
    }
    wall(mesh, f, 25.3, 26.4, y + 0.41, top, '#ded5bd', 0.06);
  }
  cap(mesh, p, top, '#918d82');
  box(mesh, edges[0].f, 4.2, 20.5, top - 0.01, top + 0.63, -13.6, -6.2, '#a2a19a');
}

const BUILDINGS = {
  w221476094: ['Hospital Santa María del Rosell', 19.1, rosell],
  r2999669: ['Colegio Maristas La Sagrada Familia', 10.45, maristas],
  w225741946: ['Pabellón de Maristas', 8, maristasHall],
  w77213369: ['Centro Cultural Ramón Alonso Luzzy', 10.45, luzzy],
};

export function ensancheBuildings(world) {
  return world.data.buildings.flatMap(({ id, gone }, i) => BUILDINGS[id] && !gone ? [i] : []);
}

export function buildEnsancheBuildings(world, indices) {
  const group = new THREE.Group();
  group.name = 'Maristas, Centro Cultural Luzzy y Hospital del Rosell';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const i of indices) {
    const building = world.data.buildings[i];
    const [name, height, draw] = BUILDINGS[building.id];
    building.n = name;
    building.h = height;
    const { low } = buildingSpan(world, building);
    const top = low + height;
    building.roofAt = () => top;
    const mesh = mesher();
    const buildingGroup = new THREE.Group();
    buildingGroup.name = name;
    draw(mesh, buildingGroup, building.p, low, top);
    buildingGroup.add(new THREE.Mesh(mesh.geometry().deleteAttribute('uv'), material));
    group.add(buildingGroup);
  }
  return group;
}
