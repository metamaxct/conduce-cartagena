// El pie del ascensor panorámico: el pabellón de entrada del Museo-Refugio con su terraza en el techo,
// la escalera que sube a ella y el muro de hormigón de la ladera, como salen en las fotos de Wikimedia
// Commons (Entrance to the museum, Gisbert Street, Ascensor panoramico, View southeast from Ascensor
// panorámico y 20211116 Cartagena -039). Los edificios que flanquean la torre (el amarillo del este y el
// rosa del norte) ya están en el mapa. El sitio sale del mapa: el rincón llano junto a la torre, a unos
// 6 m sobre el mar. Dimensiones y colores inventados; solo el sitio y las alturas siguen al terreno.
import * as THREE from '../vendor/three.module.js';
import { mesher, frame, box, quad } from './landmarks-kit.js';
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
  return { f, at, hs, hd, street, roof, base: low - 0.5, center: C, along: ALONG, out: OUT };
}

// Los obstáculos van sobre el perímetro del pabellón y del muro, donde no pase una calle.
export function solidLiftArea(world) {
  const { at, hs, hd } = liftAreaPlan(world);
  const put = (p) => {
    const near = world.nearestRoad(p[0], p[1], 1);
    if (!near || near.d >= near.road.w / 2 + 1) world.addObstacle(p[0], p[1], 0.9);
  };
  for (let s = -hs; s <= hs; s += 1.2) for (const t of [-hd + 0.4, hd - 0.4]) put(at(s, t));
  for (let t = -hd; t <= hd; t += 1.2) for (const s of [-hs + 0.4, hs - 0.4]) put(at(s, t));
  // El muro de la ladera.
  for (let s = WALL_FROM; s <= WALL_TO; s += 1.5) put(at(s, WALL_BACK));
}

const WALL = '#8f7355';
const GLASS = '#2f3a40';
const PAVING = '#d9962f';
const CONCRETE = '#b8b09f';
const DARK = '#6f5b46';
const DOOR = '#3b3631';

export function buildLiftArea(world) {
  const group = new THREE.Group();
  group.name = 'lift-area';
  const plan = liftAreaPlan(world);
  const { f, hs, hd, roof, base, street } = plan;
  const m = mesher(1);

  // Cuerpo del pabellón: muro ocre, cornisa de hormigón y banda acristalada en la cara de la calle.
  box(m, f, -hs, hs, base, roof - 0.15, -hd, hd, WALL);
  box(m, f, -hs - 0.1, hs + 0.1, roof - 0.15, roof, -hd - 0.1, hd + 0.1, CONCRETE);
  quad(m, f.at(-hs + 0.8, street + 1.0, hd + 0.04), f.at(hs - 2.6, street + 1.0, hd + 0.04), f.at(hs - 2.6, roof - 0.9, hd + 0.04), f.at(-hs + 0.8, roof - 0.9, hd + 0.04), GLASS);
  // Puerta de entrada al museo, a la derecha de la banda de cristal.
  quad(m, f.at(hs - 2.2, street, hd + 0.05), f.at(hs - 0.9, street, hd + 0.05), f.at(hs - 0.9, street + 2.3, hd + 0.05), f.at(hs - 2.2, street + 2.3, hd + 0.05), DOOR);
  box(m, f, hs - 2.4, hs - 0.7, street + 2.3, street + 2.5, hd, hd + 0.5, CONCRETE);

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
