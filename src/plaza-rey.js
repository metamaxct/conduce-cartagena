import * as THREE from '../vendor/three.module.js';
import { beam, box, cap, centroid, edgesOf, frame, lathe, mesher, quad, wall } from './landmarks-kit.js';
import {
  ARAUCARIA, PLAZA_PLANTER, REY_BALUSTRADE, REY_GARDEN, REY_GARDEN_TREES, REY_KIOSKS, REY_PERGOLAS, REY_REAL_PALMS, REY_SQUARE,
} from './rey-plan.js';
import { pointInRing } from './world.js';

const STONE = '#d7cbbc';
const METAL = '#adb9bc';
const IRON = '#3a3b37';
const PANELS = { sage: '#9bab7b', rose: '#b67f68', ochre: '#d3ab54' };
const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const PAVEMENT_LIFT = 0.34;
const tints = ['#d3a469', '#929d79', '#9c8b7b'];

const ground = (world, x, z) => world.groundAt(x, z) + PAVEMENT_LIFT;

export function reyKioskBuildings(world) {
  return world.data.buildings.flatMap(({ id, gone }, i) => !gone && REY_KIOSKS.includes(id) ? [i] : []);
}

export function reyManagesTrees(x, z) {
  return pointInRing(x, z, REY_SQUARE) || pointInRing(x, z, REY_GARDEN) ||
    REY_REAL_PALMS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.1);
}

export function reyTrees() {
  return [
    ...REY_GARDEN_TREES.map(([x, z, kind, scale]) => ({ x, z, kind, scale, palm: kind === 'date' || kind === 'fan' })),
    ...REY_REAL_PALMS.map(([x, z]) => ({ x, z, kind: 'date', scale: 1.18, palm: true })),
  ];
}

function addMesh(group, m, name, material = MATERIAL) {
  const object = new THREE.Mesh(m.geometry().deleteAttribute('uv'), material);
  object.name = name;
  group.add(object);
}

function walkwayBench(m, world, x, z, turn, length, wood = '#77766b') {
  const f = frame([x, z], [Math.cos(turn), -Math.sin(turn)], [Math.sin(turn), Math.cos(turn)]);
  const y = ground(world, x, z), half = length / 2;
  for (const s of [-half + 0.28, half - 0.28]) {
    box(m, f, s - 0.17, s + 0.17, y - 0.14, y + 0.55, -0.31, 0.25, IRON);
    box(m, f, s - 0.04, s + 0.04, y + 0.52, y + 0.97, -0.33, -0.27, IRON);
  }
  for (const t of [-0.23, -0.12, -0.01, 0.10, 0.21]) {
    box(m, f, -half, half, y + 0.51, y + 0.57, t - 0.046, t + 0.046, wood);
  }
  for (const lift of [0.68, 0.80, 0.92]) box(m, f, -half, half, y + lift, y + lift + 0.081, -0.35, -0.29, wood);
  world.addObstacle(x, z, Math.min(half, 0.9));
}

function pergola(m, leaves, lamps, world, [x, z, height, turn, kind, tint]) {
  const y = ground(world, x, z);
  const stem = [x, y + height * 0.57, z];
  const wings = [[0.08, 2.45], [1.01, 3.02], [2.28, 2.47], [3.65, 2.85], [4.96, 2.26]];
  const count = 3 + kind;
  lathe(m, x, z, [[0.36, y - 0.15], [0.36, y + 0.035], [0.25, y + 0.095], [0, y + 0.095]], 9, '#878882');
  for (let i = 0; i < count; i++) {
    const [angle, size] = wings[i], a = angle + turn, b = a + 0.94 + 0.07 * (i % 3);
    const radial = (azimuth, r, h) => [x + Math.cos(azimuth) * r, y + h, z + Math.sin(azimuth) * r];
    const lift = height * (0.55 + 0.09 * (i % 4));
    const foot = radial(a + 0.4, 0.15, -0.045);
    const knee = radial(a + 0.4, 0.29, lift * 0.70);
    const start = radial(a + 0.45, 0.49, lift * 0.92);
    const side = radial(a, size * 0.59, lift + 0.14);
    const tip = radial(a + 0.16, size * (i % 2 ? 1.22 : 0.98), lift + 0.48 + 0.22 * i);
    const far = radial(b, size, lift + 0.90 + 0.21 * (kind + i % 2));
    for (const [j, [a, b]] of [[foot, knee], [knee, start], [start, side], [side, tip]].entries()) {
      beam(m, a, b, j < 2 ? 0.071 : 0.052, METAL);
    }
    beam(m, start, far, 0.047, METAL);
    beam(m, tip, far, 0.041, METAL);
    beam(m, knee, far, 0.018, '#929b9b');
    beam(m, stem, radial(a + 0.32, 0.65, height + 0.17 * i), 0.032, METAL);
    const color = i % 3 === 2 ? tints[(i + kind) % tints.length] : PANELS[tint];
    quad(leaves, start, side, tip, far, color);
    for (let j = 1; j <= 5; j++) {
      const t = j / 6;
      const lerp = (a, b) => a.map((v, k) => v + (b[k] - v) * t);
      beam(m, lerp(start, far), lerp(tip, side), 0.012, '#c6c1a8');
    }
  }
  const bulb = [x + Math.sin(turn) * 0.36, y + height * 0.58, z + Math.cos(turn) * 0.36];
  beam(m, [x, bulb[1], z], bulb, 0.025, IRON);
  lathe(lamps, bulb[0], bulb[2], [[0, bulb[1] - 0.06], [0.105, bulb[1] - 0.04],
    [0.125, bulb[1] + 0.018], [0, bulb[1] + 0.02]], 8, '#d6e8ed');
  world.addObstacle(x, z, 0.43);
}

function araucaria(m, world) {
  // La araucaria monumental del lado del Arsenal conserva los pisos regulares de ramas.
  const [x, z] = ARAUCARIA;
  const y = ground(world, x, z) + 0.16;
  lathe(m, x, z, [[0.46, y - 0.30], [0.39, y + 0.7], [0.23, y + 9.2], [0.08, y + 17], [0.015, y + 20]], 10, '#7b6751');
  for (let i = 0; i < 13; i++) {
    const height = y + 5.2 + i * 1.12;
    const radius = 4.38 - i * 0.32;
    for (let j = 0; j < 7; j++) {
      const a = i * 0.45 + j * 2 * Math.PI / 7;
      const tip = [x + Math.cos(a) * radius, height + radius * 0.11, z + Math.sin(a) * radius];
      beam(m, [x, height, z], tip, 0.036 + (12 - i) * 0.003, '#675c41');
      const left = [x + Math.cos(a - 0.32) * radius * 0.76, height + 0.15, z + Math.sin(a - 0.32) * radius * 0.76];
      const right = [x + Math.cos(a + 0.32) * radius * 0.76, height + 0.15, z + Math.sin(a + 0.32) * radius * 0.76];
      const crest = [x + Math.cos(a) * radius * 0.69, height + 0.40, z + Math.sin(a) * radius * 0.69];
      m.tri(left, tip, crest, i % 2 ? '#516343' : '#354f37');
      m.tri(crest, tip, right, '#48613f');
      m.tri(left, crest, [x, height + 0.04, z], '#566b43');
    }
  }
  world.addObstacle(x, z, 0.65);
}

function gardenBorder(m, world, run) {
  for (const [i, a] of run.slice(0, -1).entries()) {
    const b = run[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const along = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const f = frame(a, along, [-along[1], along[0]]);
    const grade = (s) => world.heightAt(a[0] + along[0] * s, a[1] + along[1] * s);
    // El jardín queda más alto que la calle. Desde la acera se ve el zócalo de
    // contención completo y, sobre él, la balaustrada de piedra.
    const side = Math.abs(along[1]) > 0.6;
    const top = (s) => grade(s) + (side ? 2.45 : 2.20);
    const parts = Math.ceil(len / 2.1);
    for (let j = 0; j < parts; j++) {
      const s = j * len / parts, end = (j + 1) * len / parts;
      for (const t of [-0.24, 0.24]) {
        quad(m, f.at(s, grade(s) - 0.23, t), f.at(end, grade(end) - 0.23, t),
          f.at(end, top(end), t), f.at(s, top(s), t), STONE);
        for (const h of [0.35, 0.77, 1.18, 1.61, 2.02]) {
          quad(m, f.at(s, grade(s) + h, t * 1.02), f.at(end, grade(end) + h, t * 1.02),
            f.at(end, grade(end) + h + 0.028, t * 1.02), f.at(s, grade(s) + h + 0.028, t * 1.02), '#aaa394');
        }
      }
      quad(m, f.at(s, top(s), -0.27), f.at(end, top(end), -0.27), f.at(end, top(end), 0.27), f.at(s, top(s), 0.27), '#e3daca');
      const mid = (s + end) / 2;
      const [x, , z] = f.at(mid, 0);
      world.addObstacle(x, z, (end - s) * 0.55);
      for (const t of [-0.145, 0.145]) {
        const [p, q, r, u] = [f.at(s, top(s) + 0.70, t), f.at(end, top(end) + 0.70, t),
          f.at(end, top(end) + 0.85, t), f.at(s, top(s) + 0.85, t)];
        quad(m, p, q, r, u, '#e1d7c6');
      }
      quad(m, f.at(s, top(s) + 0.85, -0.16), f.at(end, top(end) + 0.85, -0.16),
        f.at(end, top(end) + 0.85, 0.16), f.at(s, top(s) + 0.85, 0.16), '#eee5d4');
    }
    for (let s = 0.26; s < len - 0.10; s += 0.49) {
      const [x, , z] = f.at(s, 0);
      const y = top(s);
      lathe(m, x, z, [[0.119, y - 0.026], [0.080, y + 0.15], [0.126, y + 0.27],
        [0.071, y + 0.54], [0.111, y + 0.72]], 5, '#ded4be');
    }
    if (i !== 0 && len < 4) continue;
    const y = top(0);
    box(m, f, -0.24, 0.24, grade(0) - 0.12, y + 0.92, -0.30, 0.30, '#d6cbb7');
    box(m, f, -0.29, 0.29, y + 0.92, y + 1.06, -0.31, 0.31, '#e3d7c4');
  }
}

function raisedBed(m, world, ring, h, soil, skirt) {
  const level = Math.max(...ring.map(([x, z]) => world.heightAt(x, z))) + h;
  cap(m, ring, level - 0.035, soil);
  for (const e of edgesOf(ring)) {
    const y = Math.min(world.heightAt(...e.a), world.heightAt(...e.b));
    wall(m, e.f, 0, e.len, y - 0.2, level, skirt);
    box(m, e.f, 0, e.len, level - 0.063, level + 0.073, -0.14, 0.04, skirt);
  }
}

function capitaniaGarden(m, world) {
  // Los tramos de los jardines miran al exterior desde detrás del pretil.
  for (const run of REY_BALUSTRADE) gardenBorder(m, world, run);
  const entrance = [[-302.9, -113.6], [-298.6, -100.4]];
  const [[ax, az], [bx, bz]] = entrance;
  const length = Math.hypot(bx - ax, bz - az);
  const along = [(bx - ax) / length, (bz - az) / length];
  const gate = frame(entrance[0], along, [-along[1], along[0]]);
  const y = world.heightAt((ax + bx) / 2, (az + bz) / 2);
  const gateWidth = 6.05, from = (length - gateWidth) / 2, to = from + gateWidth;
  for (const [a, b] of [[0,from],[to,length]]) {
    box(m, gate, a,b,y-0.42,y+2.42,-0.25,0.25,STONE);
    box(m, gate, a,b,y+2.42,y+2.57,-0.31,0.31,'#dfd2bd');
  }
  for (const s of [from, to]) {
    box(m, gate,s-0.34,s+0.34,y-0.30,y+3.33,-0.36,0.36,STONE);
    box(m, gate,s-0.41,s+0.41,y+3.29,y+3.46,-0.44,0.44,'#e3d6c2');
  }
  for (const s of [from, length / 2, to]) box(m, gate, s - 0.055, s + 0.055, y - 0.2, y + 2.88, -0.061, 0.061, IRON);
  for (const h of [0.3, 0.65, 2.67]) box(m, gate, from, to, y + h, y + h + 0.058, -0.036, 0.036, IRON);
  for (let s = from + 0.19; s < to; s += 0.19) box(m, gate, s - 0.014, s + 0.014, y + 0.21, y + 2.84, -0.018, 0.018, IRON);
  for (let s = 0; s < length; s += 0.75) {
    const [x, , z] = gate.at(s, 0);
    world.addObstacle(x, z, 0.44);
  }
  const beds = [
    [[-305.9, -146.9], [-292.7, -151.3], [-285.3, -128.8], [-300.3, -124.9]],
    [[-291.0, -151.8], [-267.6, -158.6], [-261.7, -139.4], [-285.6, -132.0]],
    [[-300.4, -123.4], [-279.0, -130.4], [-275.8, -119.5], [-296.0, -113.5]],
    [[-289.1, -92.1], [-282.8, -94.1], [-279.8, -86.2], [-286.4, -84.1]],
  ];
  for (const ring of beds) raisedBed(m, world, ring, 0.21, '#777d55', '#afa486');

  const x = -302.5, z = -143.4;
  const f = frame([x, z], [0.951, -0.309], [0.309, 0.951]);
  const base = world.heightAt(x, z) + 0.25, top = base + 2.85;
  box(m, f, -0.56, 13.41, base - 0.35, base, -0.53, 2.48, '#ccbaa3');
  for (const s of [0, 3.2, 6.4, 9.6, 12.8]) for (const t of [0, 1.96]) {
    const [cx, , cz] = f.at(s, 0, t);
    box(m, f, s - 0.28, s + 0.28, base, base + 0.19, t - 0.28, t + 0.28, '#767967');
    lathe(m, cx, cz, [[0.21, base + 0.19], [0.18, base + 0.31], [0.15, base + 0.38],
      [0.13, top - 0.13], [0.21, top - 0.06], [0.21, top]], 9, '#e1dace');
  }
  for (const t of [0, 1.96]) box(m, f, -0.29, 13.09, top - 0.025, top + 0.23, t - 0.09, t + 0.09, '#ddd6c9');
  for (let s = -0.24; s <= 13.12; s += 0.48) box(m, f, s - 0.036, s + 0.036, top + 0.22, top + 0.32, -0.23, 2.19, '#dfdbce');

  const recreation = frame([-282.5, -95.6], [0.299, 0.954], [-0.954, 0.299]);
  const terrace = world.heightAt(-282.5, -95.6) + 0.17;
  box(m, recreation, -10.0, 9.4, terrace - 0.34, terrace, -12.4, 7.3, '#bbb0a0');
  for (const s of [-7.55, 7.55]) box(m, recreation, s - 0.22, s + 0.22, terrace - 0.04, terrace + 0.09, -3.50, 3.53, '#ded5bd');
  for (const t of [-3.28, 3.31]) box(m, recreation, -7.33, 7.33, terrace - 0.04, terrace + 0.09, t - 0.22, t + 0.22, '#ded5bd');
  box(m, recreation, -7.33, 7.33, terrace - 0.06, terrace + 0.022, -3.11, 3.13, '#76aeb1');
  box(m, recreation, -13.1, 13.5, terrace - 0.32, terrace + 0.032, -20.7, -10.4, '#a58073');
  for (const t of [-19.8, -11.3]) box(m, recreation, -11.8, 11.8, terrace + 0.033, terrace + 0.05, t - 0.028, t + 0.028, '#d6c6ae');
  for (const s of [-11.8, -6.0, 0, 6.0, 11.8]) box(m, recreation, s - 0.029, s + 0.029, terrace + 0.033, terrace + 0.05, -19.8, -11.3, '#d6c6ae');
}

function kiosk(m, world, building) {
  const [x, z] = centroid(building.p);
  const y = ground(world, x, z);
  building.h = 2.85;
  for (const { f, len, i } of edgesOf(building.p)) {
    wall(m, f, 0, len, y - 0.38, y + 0.27, '#999389');
    wall(m, f, 0, len, y + 0.27, y + 2.69, i === 3 ? '#52666b' : '#708385');
    for (const h of [0.26, 1.44, 2.69]) box(m, f, 0, len, y + h, y + h + 0.056, -0.04, 0.06, IRON);
    const bays = Math.ceil(len / 1.15);
    for (let j = 0; j <= bays; j++) {
      const s = len * j / bays;
      box(m, f, s - 0.037, s + 0.037, y + 0.24, y + 2.74, -0.034, 0.06, IRON);
    }
  }
  cap(m, building.p, y + 2.75, '#757771');
}

function playSpace(m, world) {
  const f = frame([-212.0, -61.7], [0.977, -0.213], [0.213, 0.977]);
  const y = ground(world, -212.0, -61.7);
  box(m, f, -2.25, 2.65, y - 0.35, y + 0.045, -2.25, 2.45, '#a48170');
  for (const s of [-1.17, 0.63]) for (const t of [-0.63, 0.63]) {
    beam(m, f.at(s, y - 0.20, t), f.at(s, y + 2.34, t), 0.068, '#795e40');
  }
  box(m, f, -1.32, 0.78, y + 1.19, y + 1.35, -0.74, 0.74, '#9d8759');
  box(m, f, -1.38, 0.80, y + 2.23, y + 2.37, -0.77, 0.77, '#675e48');
  const slope = (s, h) => [f.at(s, y + h, -0.28), f.at(s, y + h, 0.29)];
  const rows = [[0.61, 1.32], [1.02, 1.21], [1.49, 0.81], [1.96, 0.31], [2.29, 0.20]];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [slope(...rows[i - 1]), slope(...rows[i])];
    quad(m, a[0], b[0], b[1], a[1], '#8f9999');
    for (const k of [0, 1]) beam(m, a[k], b[k], 0.026, '#747f82');
  }
  world.addObstacle(-212.0, -61.7, 1.4);
}

export function buildReyCourt(world) {
  const group = new THREE.Group();
  group.name = 'Plaza del Rey y jardines de Capitanía';
  const plaza = mesher(), border = mesher(), metal = mesher(), leaves = mesher(), lamps = mesher();
  for (const site of REY_PERGOLAS) pergola(metal, leaves, lamps, world, site);
  raisedBed(plaza, world, PLAZA_PLANTER, 0.64, '#747d50', '#a9917a');
  araucaria(plaza, world);
  playSpace(plaza, world);
  for (const [x, z, angle, len] of [
    [-278.6, -52.1, 0.21, 2.05], [-266.0, -56.1, 1.35, 2.18], [-257.4, -55.6, 0.21, 2.11],
    [-250.9, -52.8, 1.26, 2.04], [-241.7, -56.4, 0.17, 2.25], [-233.4, -55.1, 0.24, 2.08],
    [-228.9, -56.7, 1.35, 2.28], [-216.0, -47.7, 0.64, 2.05],
  ]) walkwayBench(plaza, world, x, z, angle, len);
  for (const i of reyKioskBuildings(world)) kiosk(plaza, world, world.data.buildings[i]);
  capitaniaGarden(border, world);
  addMesh(group, plaza, 'Jardineras, bancos y accesos de la plaza del Rey');
  addMesh(group, border, 'Balaustrada de los Jardines de Capitanía');
  addMesh(group, metal, 'Trece pérgolas de acero');
  addMesh(group, leaves, 'Hojas de metacrilato', new THREE.MeshLambertMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, opacity: 0.87, depthWrite: true,
  }));
  const night = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, opacity: 0.0, depthWrite: false });
  addMesh(group, lamps, 'Luz integrada en las pérgolas', night);
  group.userData.setNight = (level) => { night.opacity = level; };
  return group;
}
