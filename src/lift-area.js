// Pabellón de acceso al Museo-Refugio, terraza, escalera y hormigón contra el cerro.
// Referencias: Wikimedia Commons (Entrance to the museum, Gisbert Street, Ascensor panoramico)
// y las imágenes del acceso publicadas por el Ayuntamiento de Cartagena en la noticia 57279.
import * as THREE from '../vendor/three.module.js';
import { drawSign } from './elevations.js';
import { mesher, frame, box, lathe, noise, quad, shade, wall } from './landmarks-kit.js';
import { SEA_LIMIT } from './world.js';

// Centro del pabellón y su eje: along hacia el sureste (paralelo a la calle), out hacia el este.
const C = [366.5, -22];
const ALONG = [0.5, 0.866];
const OUT = [0.866, -0.5];
const LENGTH = 8;
const DEPTH = 5;
export const ROOF_ABOVE = 4.6; // m sobre la calle
const RISER = 0.18;
const TREAD = 0.28;
const STAIR_WIDTH = 1.4;
const WALL_FROM = -14; // el muro, a lo largo del eje, de ... a ...
const WALL_TO = 14;
const WALL_BACK = -4.6; // y hacia el oeste del centro
const DOOR_SIDE = 1.08;
const DOOR_HALF = 0.89;
const LANDING_BOLLARDS = [[4.8, 2.83], [6.25, 2.83]];

const ground = (world, x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);

export function liftAreaPlan(world) {
  const f = frame(C, ALONG, OUT);
  const at = (s, t) => [C[0] + ALONG[0] * s + OUT[0] * t, C[1] + ALONG[1] * s + OUT[1] * t];
  const hs = LENGTH / 2;
  const hd = DEPTH / 2;
  // Calle: el suelo bajo la cara este, que es por donde se llega.
  let street = Infinity;
  let low = Infinity;
  for (let s = -hs; s <= hs; s += 1) {
    street = Math.min(street, ground(world, ...at(s, hd + 2)));
    for (let t = -hd; t <= hd + STAIR_WIDTH + 0.2; t += 0.5) low = Math.min(low, ground(world, ...at(s, t)));
  }
  const roof = street + ROOF_ABOVE;
  return {
    f, at, hs, hd, street, roof, base: low - 0.5, center: C, along: ALONG, out: OUT,
    entrance: at(hs, DOOR_SIDE), approach: at(hs + 2, DOOR_SIDE),
  };
}

// Los obstáculos van sobre el perímetro del pabellón y del muro, donde no pase una calle.
export function solidLiftArea(world) {
  const { at, hs, hd } = liftAreaPlan(world);
  const put = (p, radius = 0.9) => {
    const near = world.nearestRoad(p[0], p[1], 1);
    if (!near || near.d >= near.road.w / 2 + 1) world.addObstacle(p[0], p[1], radius);
  };
  for (let s = -hs; s <= hs; s += 1.2) for (const t of [-hd + 0.4, hd - 0.4]) put(at(s, t));
  for (let t = -hd; t <= hd; t += 1.2) for (const s of [-hs + 0.4, hs - 0.4]) put(at(s, t));
  // El muro de la ladera.
  for (let s = WALL_FROM; s <= WALL_TO; s += 1.5) put(at(s, WALL_BACK));
  for (const [s, t] of LANDING_BOLLARDS) put(at(s, t), 0.13);
}

const WALL = '#ab9780';
const GLASS = '#2f3a40';
const PAVING = '#d9962f';
const CONCRETE = '#bdb3a3';
const DARK = '#6f5b46';
const FRAME = '#4c4a43';

function refugeEntrance(m, group, world, plan) {
  const { hs, hd, street, roof, base, at, along, out } = plan;
  const f = frame(at(hs, 0), out, along);
  const left = DOOR_SIDE - DOOR_HALF, right = DOOR_SIDE + DOOR_HALF;
  const y = street + 0.23, lintel = y + 2.63;
  const jamb = '#aa9280';
  const joint = '#938577';

  // El pequeño pórtico se abre hacia la torre. Las aletas de hormigón encuadran el vidrio en retranqueo.
  box(m, f, -hd, left, base, roof - 0.15, -0.65, 0, WALL);
  box(m, f, right, hd, base, roof - 0.15, -0.65, 0, WALL);
  box(m, f, left, right, lintel, roof - 0.15, -0.65, 0, jamb);
  box(m, f, left, right, base, y, -0.65, 0.03, '#999389');
  for (const side of [-1, 1]) {
    const edge = side < 0 ? left : right;
    const outer = edge + side * 0.24;
    quad(m, f.at(edge, y, 0), f.at(outer, y, 0.71), f.at(outer, lintel + 0.36, 0.43), f.at(edge, lintel, 0), '#b9a593');
    quad(m, f.at(outer, y, 0.71), f.at(outer + side * 0.14, y, 0.69),
      f.at(outer + side * 0.14, lintel + 0.36, 0.42), f.at(outer, lintel + 0.36, 0.43), '#c1ad9a');
  }
  quad(m, f.at(left - 0.24, lintel + 0.36, 0.43), f.at(right + 0.24, lintel + 0.36, 0.43),
    f.at(right, lintel, 0), f.at(left, lintel, 0), '#9f8b79');

  wall(m, f, left, right, y, lintel, '#333832', -0.53);
  for (const side of [-1, 1]) {
    const x = DOOR_SIDE + 0.445 * side;
    wall(m, f, x - 0.41, x + 0.41, y + 0.06, y + 2.18, side < 0 ? '#3d4d4b' : '#475552', -0.514);
    wall(m, f, x - 0.41, x + 0.41, y + 2.22, lintel - 0.05, '#5d6760', -0.512);
    box(m, f, x - 0.035, x + 0.035, y + 1.05, y + 1.08, -0.51, -0.45, '#a7aaa0');
    quad(m, f.at(x - 0.36, y + 1.39, -0.509), f.at(x + 0.32, y + 1.93, -0.509),
      f.at(x + 0.32, y + 2.02, -0.509), f.at(x - 0.36, y + 1.48, -0.509), '#68746e');
  }
  for (const s of [left, DOOR_SIDE, right]) box(m, f, s - 0.025, s + 0.025, y, lintel, -0.53, -0.485, FRAME);
  box(m, f, left, right, y + 2.17, y + 2.23, -0.53, -0.48, FRAME);
  box(m, f, left - 0.22, right + 0.22, lintel + 0.32, lintel + 0.89, 0.004, 0.45, '#554c44');
  drawSign(group, f, DOOR_SIDE, lintel + 0.73, 2.12, 'MUSEO–REFUGIO', '#f3ece1', { height: 0.24, depth: 0.46 });
  drawSign(group, f, DOOR_SIDE, lintel + 0.49, 2.12, 'DE LA GUERRA CIVIL', '#f3ece1', { height: 0.22, depth: 0.46 });

  const panel = -1.02;
  box(m, f, panel - 0.51, panel + 0.51, y + 0.76, y + 2.24, 0, 0.052, '#383e3c');
  wall(m, f, panel - 0.44, panel + 0.44, y + 1.15, y + 2.11, '#b7ae93', 0.056);
  drawSign(group, f, panel, y + 1.92, 0.80, 'ENTRADA / ENTRY', '#2e3332', { height: 0.14, depth: 0.059 });
  for (let i = 0; i < 4; i++) wall(m, f, panel - 0.32, panel + 0.32 - (i % 3) * 0.074, y + 1.66 - i * 0.102, y + 1.679 - i * 0.102, '#686158', 0.059);

  // Losas grises del acceso, adaptadas a la acera, y junta en el umbral.
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const s = -0.24 + col * 0.59, t = row * 0.54;
    const p = (a, b) => {
      const [x, , z] = f.at(a, 0, b);
      return [x, Math.max(ground(world, x, z) + 0.12, y - 0.016 - b * 0.06), z];
    };
    quad(m, p(s, t), p(s + 0.58, t), p(s + 0.58, t + 0.525), p(s, t + 0.525), shade('#858786', 0.88 + noise(row, col) * 0.15));
  }
  box(m, f, left - 0.04, right + 0.04, y - 0.024, y + 0.025, -0.52, 0.18, joint);
  for (const [s, t] of LANDING_BOLLARDS) {
    const [x, z] = at(s, t);
    const low = ground(world, x, z) + 0.09;
    lathe(m, x, z, [[0.073, low], [0.067, low + 0.72], [0.052, low + 0.77], [0, low + 0.77]], 7, '#858583');
  }
}

export function buildLiftArea(world) {
  const group = new THREE.Group();
  group.name = 'lift-area';
  const plan = liftAreaPlan(world);
  const { f, hs, hd, roof, base, street } = plan;
  const m = mesher(1);

  // Cuerpo del pabellón: muro ocre, cornisa de hormigón y banda acristalada en la cara de la calle.
  box(m, f, -hs, hs - 0.65, base, roof - 0.15, -hd, hd, WALL);
  box(m, f, -hs - 0.1, hs + 0.1, roof - 0.15, roof, -hd - 0.1, hd + 0.1, CONCRETE);
  box(m, f, -hs + 0.67, hs - 2.1, street + 1.13, roof - 0.78, hd, hd + 0.078, FRAME);
  for (let i = 0; i < 5; i++) {
    const a = -hs + 0.75 + i * 1.02;
    wall(m, f, a, a + 0.94, street + 1.19, roof - 0.84, shade(GLASS, 0.98 + noise(7, i) * 0.15), hd + 0.081);
    wall(m, f, a, a + 0.94, roof - 1.28, roof - 1.23, '#757771', hd + 0.083);
  }
  refugeEntrance(m, group, world, plan);
  group.userData.entrance = plan.entrance;
  group.userData.approach = plan.approach;

  // Terraza del techo: solado ocre, pretil y tres bancos de hormigón.
  box(m, f, -hs, hs, roof, roof + 0.04, -hd, hd, PAVING);
  const parapet = (s0, s1, t0, t1) => box(m, f, s0, s1, roof, roof + 1.05, t0, t1, CONCRETE);
  parapet(-hs - 0.1, hs + 0.1, -hd - 0.1, -hd + 0.2);
  parapet(-hs - 0.1, -hs + 0.2, -hd, hd + 0.1);
  parapet(hs - 0.2, hs + 0.1, -hd, hd + 0.1);
  // Cara este: abierta en el descansillo donde acaba la escalera.
  parapet(-hs - 0.1, -4, hd - 0.2, hd + 0.1);
  parapet(-3, hs + 0.1, hd - 0.2, hd + 0.1);
  for (const s of [-hs + 1.5, -hs + 3.8]) box(m, f, s, s + 2, roof + 0.04, roof + 0.5, -0.3, 0.6, CONCRETE);
  box(m, f, -hs + 1.2, -hs + 1.7, roof + 0.04, roof + 0.5, -hd + 0.5, hd - 0.7, DARK);

  // Escalera por fuera de la cara este, del suelo de la calle al techo; cada peldaño llega al suelo.
  const steps = Math.ceil(ROOF_ABOVE / RISER);
  const rise = ROOF_ABOVE / steps;
  const run = Math.min(TREAD, (LENGTH - 0.6) / steps);
  const t0 = hd + 0.12;
  const t1 = t0 + STAIR_WIDTH;
  const stairs = [];
  for (let k = 0; k < steps; k++) {
    // El primer peldaño, junto al extremo sureste; el último, pegado al pretil del noroeste.
    const s1 = hs - 0.3 - k * run;
    const s0 = s1 - run;
    const top = street + rise * (k + 1);
    const floor = Math.min(ground(world, ...plan.at((s0 + s1) / 2, t1)), ground(world, ...plan.at((s0 + s1) / 2, t0)), top - rise) - 0.3;
    box(m, f, s0, s1, floor, top, t0, t1, CONCRETE);
    stairs.push({ s0, s1, top, t0, t1 });
  }
  // Barandilla de la escalera, por el lado de fuera.
  const last = stairs.at(-1);
  for (let k = 0; k < steps; k += 4) {
    const st = stairs[k];
    box(m, f, st.s0, st.s0 + 0.07, st.top, st.top + 0.95, t1 - 0.07, t1, DARK);
  }
  quad(m, f.at(hs - 0.3, street + 0.95, t1), f.at(last.s0, roof + 0.95, t1), f.at(last.s0, roof + 0.9, t1), f.at(hs - 0.3, street + 0.9, t1), DARK);
  group.userData.stairs = stairs;

  // Muro de hormigón de la ladera, detrás: su coronación sigue al terreno y baja hasta el suelo.
  const { at } = plan;
  for (let s = WALL_FROM; s < WALL_TO; s += 2) {
    const [a, b] = [s, s + 2].map((v) => at(v, WALL_BACK));
    const top = (p) => ground(world, ...p) + 0.5;
    const bottom = (p) => ground(world, p[0] + OUT[0] * 2.5, p[1] + OUT[1] * 2.5) - 0.2;
    const [ta, tb, ba, bb] = [top(a), top(b), Math.min(bottom(a), top(a) - 0.6), Math.min(bottom(b), top(b) - 0.6)];
    const face = [[...a], [...b]];
    const wallQuad = (c) => quad(m, [face[0][0], ba, face[0][1]], [face[1][0], bb, face[1][1]], [face[1][0], tb, face[1][1]], [face[0][0], ta, face[0][1]], c);
    wallQuad(CONCRETE);
    // Un tablero más oscuro cada 4 m, como las juntas del encofrado.
    if (Math.round(s / 2) % 2 === 0) {
      quad(m, [a[0] + OUT[0] * 0.03, ba, a[1] + OUT[1] * 0.03], [a[0] + OUT[0] * 0.03 + ALONG[0] * 0.08, ba, a[1] + OUT[1] * 0.03 + ALONG[1] * 0.08], [a[0] + OUT[0] * 0.03 + ALONG[0] * 0.08, ta, a[1] + OUT[1] * 0.03 + ALONG[1] * 0.08], [a[0] + OUT[0] * 0.03, ta, a[1] + OUT[1] * 0.03], DARK);
    }
    // Coronación.
    quad(m, [a[0], ta, a[1]], [b[0], tb, b[1]], [b[0] - OUT[0] * 0.5, tb, b[1] - OUT[1] * 0.5], [a[0] - OUT[0] * 0.5, ta, a[1] - OUT[1] * 0.5], DARK);
  }

  group.add(Object.assign(new THREE.Mesh(m.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), { name: 'pabellón del museo y escalera' }));
  return group;
}
