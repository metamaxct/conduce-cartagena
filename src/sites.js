// Estadio Cartagonova, Fuerte de Navidad y Torre de Navidad, sobre sus huellas de OpenStreetMap.
// Formas aproximadas a partir de fotos de Wikimedia Commons; ninguna foto va en el juego.
import * as THREE from '../vendor/three.module.js';
import { pointInRing, SEA_LIMIT } from './world.js';
import { mesher, quad, frame, centroid, edgesOf, inset, wall, box, opening, cap, noise, textures } from './landmarks-kit.js';

export const SITE_IDS = { stadium: 'r1778967', tribune: 'w180837179', fort: 'w50824436', tower: 'w50824437' };

// Césped (OSM w180837178): dos esquinas del fondo norte y las dos del sur.
const PITCH = [[-966, -1129], [-1021, -1107], [-984, -1012], [-928, -1033]];
// Cubierta de la tribuna principal: borde exterior y borde sobre las gradas.
const CANOPY = { back: [[-1048.9, -1097.6], [-1009.4, -996.6]], front: [[-1029, -1105.5], [-988, -1005]] };

const indexOf = (world, id) => world.data.buildings.findIndex((b) => b.id === id);

export function siteBuildings(world) {
  return new Set(Object.values(SITE_IDS).map((id) => indexOf(world, id)).filter((i) => i >= 0));
}

// Se ven sus paredes: no se atraviesan aunque el mapa meta un camino dentro.
export function solidSites(world) {
  for (const i of siteBuildings(world)) world.data.buildings[i].solid = true;
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const at = ([x, z], y) => [x, y, z];

// Distancia desde el centro hasta el contorno en una dirección (el corte más lejano).
function rayToRing([cx, cz], [dx, dz], ring) {
  let far = 0;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const det = dx * (az - bz) - dz * (ax - bx);
    if (Math.abs(det) < 1e-9) return;
    const t = ((ax - cx) * (az - bz) - (az - cz) * (ax - bx)) / det;
    const s = (dx * (az - cz) - dz * (ax - cx)) / det;
    if (t > far && s >= 0 && s <= 1) far = t;
  });
  return far;
}

function stadium(c, building) {
  const { plain } = c.m;
  const nw = PITCH[1];
  const centre = [0, 1].map((k) => PITCH.reduce((s, p) => s + p[k], 0) / 4);
  const long = Math.hypot(PITCH[2][0] - nw[0], PITCH[2][1] - nw[1]);
  const wide = Math.hypot(PITCH[0][0] - nw[0], PITCH[0][1] - nw[1]);
  const u = [(PITCH[2][0] - nw[0]) / long, (PITCH[2][1] - nw[1]) / long]; // a lo largo, hacia el sur
  const v = [-u[1], u[0]];
  const point = (a, b) => [centre[0] + u[0] * a + v[0] * b, centre[1] + u[1] * a + v[1] * b];
  let G = SEA_LIMIT;
  for (let a = -long / 2; a <= long / 2; a += 5) for (let b = -wide / 2; b <= wide / 2; b += 5) G = Math.max(G, c.world.heightAt(...point(a, b)));
  G += 0.1;

  // Césped a franjas y sus líneas.
  const flat = (a0, a1, b0, b1, y, col) => quad(plain, at(point(a0, b0), y), at(point(a1, b0), y), at(point(a1, b1), y), at(point(a0, b1), y), col);
  const bands = 12;
  for (let i = 0; i < bands; i++) flat(-long / 2 + (long * i) / bands, -long / 2 + (long * (i + 1)) / bands, -wide / 2, wide / 2, G, i % 2 ? '#3f7d3a' : '#4a8c42');
  const line = (a0, a1, b0, b1) => flat(a0, a1, b0, b1, G + 0.05, '#eef2e8');
  const L = long / 2 - 2;
  const W = wide / 2 - 2;
  for (const a of [-L, 0, L]) line(a - 0.15, a + 0.15, -W, W);
  for (const b of [-W, W]) line(-L, L, b - 0.15, b + 0.15);
  for (const end of [-1, 1]) {
    const inner = end * (L - 16);
    line(inner - 0.15, inner + 0.15, -20, 20);
    for (const b of [-20, 20]) line(Math.min(inner, end * L), Math.max(inner, end * L), b - 0.15, b + 0.15);
    // Portería.
    const f = frame(point(end * L, -3.66), v, [u[0] * end, u[1] * end]);
    for (const [s0, s1, y0, y1] of [[-0.12, 0, 0, 2.5], [7.32, 7.44, 0, 2.5], [0, 7.32, 2.38, 2.5]]) box(plain, f, s0, s1, G + y0, G + y1, 0, 0.12, '#ffffff');
  }
  for (let k = 0; k < 36; k++) {
    const p = (r, j) => at(point(Math.cos((j / 36) * Math.PI * 2) * r, Math.sin((j / 36) * Math.PI * 2) * r), G + 0.05);
    quad(plain, p(9, k), p(9.3, k), p(9.3, k + 1), p(9, k + 1), '#eef2e8');
  }

  // Gradas: de la valla que rodea el césped hasta la pared exterior.
  const N = 112;
  const ROWS = 10;
  const RISE = 10;
  const spokes = Array.from({ length: N }, (_, i) => {
    const angle = (i / N) * Math.PI * 2;
    const d = [Math.cos(angle) * (long / 2 + 6), Math.sin(angle) * (wide / 2 + 6)];
    const dir = [u[0] * d[0] + v[0] * d[1], u[1] * d[0] + v[1] * d[1]];
    const len = Math.hypot(...dir);
    const unit = [dir[0] / len, dir[1] / len];
    // Rectángulo de esquinas redondeadas: superelipse.
    const inner = (Math.abs(Math.cos(angle)) ** 6 + Math.abs(Math.sin(angle)) ** 6) ** (-1 / 6) * len;
    const outer = Math.max(inner + 4, rayToRing(centre, unit, building.p) - 0.4);
    const out = (r) => [centre[0] + unit[0] * r, centre[1] + unit[1] * r];
    return { inner: out(inner), back: out(outer - 1), outer: out(outer) };
  });
  const rim = G + 1.3 + RISE;
  for (let i = 0; i < N; i++) {
    const p = spokes[i];
    const q = spokes[(i + 1) % N];
    // Asientos blancos y negros por sectores, con los pasillos grises.
    const seat = i % 8 === 0 ? '#a9a59c' : Math.floor(i / 8) % 2 ? '#2c2f34' : '#e8e6df';
    // Zona de banda: suelo desde el césped hasta la valla.
    const lip = (s) => mix(centre, s.inner, 0.97);
    quad(plain, at(lip(p), G - 0.05), at(lip(q), G - 0.05), at(q.inner, G - 0.05), at(p.inner, G - 0.05), '#6d7a62');
    quad(plain, at(p.inner, G - 0.5), at(q.inner, G - 0.5), at(q.inner, G + 1.3), at(p.inner, G + 1.3), '#f1efe9');
    for (let k = 0; k < ROWS; k++) {
      const y0 = G + 1.3 + (RISE * k) / ROWS;
      const y1 = G + 1.3 + (RISE * (k + 1)) / ROWS;
      const a = mix(p.inner, p.back, k / ROWS);
      const b = mix(q.inner, q.back, k / ROWS);
      const d = mix(p.inner, p.back, (k + 1) / ROWS);
      const e = mix(q.inner, q.back, (k + 1) / ROWS);
      quad(plain, at(a, y0), at(b, y0), at(e, y0), at(d, y0), '#b9b4a8');
      quad(plain, at(d, y0), at(e, y0), at(e, y1), at(d, y1), seat);
    }
    quad(plain, at(p.back, rim), at(q.back, rim), at(q.outer, rim), at(p.outer, rim), '#b9b4a8');
    // Fachada exterior de hormigón con pilares y la cornisa.
    const foot = Math.min(c.ground(...p.outer), c.ground(...q.outer)) - 0.6;
    quad(plain, at(p.outer, foot), at(q.outer, foot), at(q.outer, rim + 0.9), at(p.outer, rim + 0.9), '#cbbd9f');
    const side = Math.hypot(q.outer[0] - p.outer[0], q.outer[1] - p.outer[1]);
    const along = [(q.outer[0] - p.outer[0]) / side, (q.outer[1] - p.outer[1]) / side];
    let away = [along[1], -along[0]];
    if (away[0] * (p.outer[0] - centre[0]) + away[1] * (p.outer[1] - centre[1]) < 0) away = [-away[0], -away[1]];
    const f = frame(p.outer, along, away);
    box(plain, f, 0, side, rim + 0.3, rim + 0.9, 0, 0.3, '#8d8372');
    if (i % 2 === 0) box(plain, f, 0, 0.7, foot, rim + 0.3, 0, 0.35, '#e2d8c0');
    else wall(plain, f, 0.8, side - 0.8, G + 3.5, G + 5.2, '#3b4750', 0.08);
  }

  // Cubierta de la tribuna principal, en voladizo sobre las gradas, con sus soportes detrás.
  const [back0, back1] = CANOPY.back;
  const [front0, front1] = CANOPY.front;
  const high = rim + 5.5;
  for (const [lift, col] of [[0, '#8f959b'], [0.5, '#e9e9e4']]) quad(plain, at(back0, high + lift), at(back1, high + lift), at(front1, high - 0.8 + lift), at(front0, high - 0.8 + lift), col);
  quad(plain, at(front0, high - 1), at(front1, high - 1), at(front1, high - 0.2), at(front0, high - 0.2), '#2f3338');
  for (const [a, b] of [[back0, front0], [back1, front1]]) quad(plain, at(a, high), at(b, high - 0.8), at(b, high - 0.3), at(a, high + 0.5), '#2f3338');
  quad(plain, at(back0, high - 0.4), at(back1, high - 0.4), at(back1, high + 0.5), at(back0, high + 0.5), '#d6d6d0');
  const run = Math.hypot(back1[0] - back0[0], back1[1] - back0[1]);
  const along = [(back1[0] - back0[0]) / run, (back1[1] - back0[1]) / run];
  for (let s = 1; s < run; s += 9) {
    const base = [back0[0] + along[0] * s, back0[1] + along[1] * s];
    const f = frame(mix(base, centre, 0.04), along, [-along[1], along[0]]);
    box(plain, f, -0.25, 0.25, rim - 1, high - 0.1, -0.25, 0.25, '#9a9ea3');
  }

  // Cuatro torres de focos.
  for (const i of [12, 44, 68, 100]) {
    const [x, z] = spokes[i].back;
    const to = [centre[0] - x, centre[1] - z];
    const far = Math.hypot(...to);
    const out = [to[0] / far, to[1] / far];
    const f = frame([x, z], [-out[1], out[0]], out);
    box(plain, f, -0.35, 0.35, G, G + 33, -0.35, 0.35, '#7d848b');
    box(plain, f, -3.2, 3.2, G + 33, G + 36.2, -0.2, 0.4, '#5a6168');
    for (let col = -2.6; col <= 2.6; col += 1.3) for (let row = 33.6; row < 36; row += 1.1) box(plain, f, col - 0.45, col + 0.45, G + row - 0.35, G + row + 0.35, 0.4, 0.55, '#f6f4df');
  }

  // Dónde va el rótulo: detrás de la tribuna, mirando a la calle.
  const middle = mix(back0, back1, 0.5);
  const away = [-along[1], along[0]];
  const sign = away[0] * (middle[0] - centre[0]) + away[1] * (middle[1] - centre[1]) < 0 ? [-away[0], -away[1]] : away;
  const radius = rayToRing(centre, sign, building.p);
  return { x: centre[0] + sign[0] * (radius + 0.8), y: G + 7.6, z: centre[1] + sign[1] * (radius + 0.8), angle: Math.atan2(sign[0], sign[1]) };
}

function signboard({ x, y, z, angle }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f5f4ef';
  g.fillRect(0, 0, 1024, 192);
  g.fillStyle = '#17181a';
  g.textAlign = 'center';
  g.font = '700 44px system-ui, sans-serif';
  g.fillText('ESTADIO MUNICIPAL', 512, 58);
  g.font = '800 118px system-ui, sans-serif';
  g.fillText('CARTAGONOVA', 512, 164, 980);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(32, 6), new THREE.MeshLambertMaterial({ map: texture }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = angle;
  mesh.name = 'rótulo';
  return mesh;
}

const SANDSTONE = '#c9a979';
const TRIM = '#ddc79d';
const HOLE = '#2b241d';

// Fila de aspilleras en los lados largos de un contorno.
function loopholes(m, ring, y, every, width, height) {
  for (const e of edgesOf(ring)) {
    for (let s = every / 2 + 0.5; s < e.len - width - 0.5; s += every) opening(m, e.f, s, s + width, y, y + height, 0.08, HOLE);
  }
}

// Muros de sillería con zócalo en talud, aljibe de aspilleras y dos cuerpos más altos.
function fort(c, building) {
  const { ashlar, plain } = c.m;
  const ring = building.p;
  const heights = ring.map(([x, z]) => c.ground(x, z));
  const base = Math.min(...heights) - 1;
  const top = base + 12.5;
  const knee = base + 5.5;
  const foot = inset(ring, -1.1);
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    quad(ashlar, at(foot[i], base), at(foot[j], base), at(ring[j], knee), at(a, knee), '#b8976a');
  });
  for (const e of edgesOf(ring)) {
    wall(ashlar, e.f, 0, e.len, knee, top + 1.2, SANDSTONE);
    box(plain, e.f, 0, e.len, knee - 0.2, knee + 0.15, 0, 0.22, TRIM);
    box(plain, e.f, 0, e.len, top + 1.2, top + 1.5, -0.7, 0.15, TRIM);
  }
  cap(plain, ring, top, '#a99a80');
  loopholes(plain, ring, top - 2.4, 3, 0.55, 0.9);

  // Los dos cuerpos que asoman sobre la muralla.
  const middle = centroid(ring);
  for (const [cx, cz, size, rise] of [[-59, 1577, 12, 5], [-77, 1606, 10, 6]]) {
    const block = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
      let p = [cx + (sx * size) / 2, cz + (sz * size) / 2];
      for (let k = 0; k < 20 && !pointInRing(p[0], p[1], ring); k++) p = mix(p, middle, 0.12);
      return p;
    });
    for (const e of edgesOf(block)) {
      wall(ashlar, e.f, 0, e.len, top, top + rise, SANDSTONE);
      box(plain, e.f, 0, e.len, top + rise, top + rise + 0.35, -0.4, 0.2, TRIM);
    }
    cap(plain, block, top + rise, '#9c8d73');
    loopholes(plain, block, top + rise - 2, 2.4, 0.6, 0.8);
  }

  // Portón en el lado que mira a la bocana (el más largo de los que dan al este).
  const gate = edgesOf(ring).filter((e) => e.out[0] > 0.7).sort((a, b) => b.len - a.len)[0];
  if (gate) {
    const s = gate.len / 2;
    const ground = Math.max(base + 1, c.ground(gate.mid[0] + gate.out[0] * 2, gate.mid[1] + gate.out[1] * 2));
    box(plain, gate.f, s - 2, s + 2, ground - 0.5, ground + 4.4, 0, 1.2, TRIM);
    opening(plain, gate.f, s - 1.3, s + 1.3, ground - 0.4, ground + 3.8, 1.26, HOLE, true);
  }
}

// Ruina de mampostería con verdugadas de ladrillo y la coronación mellada.
function tower(c, building) {
  const { rubble, plain } = c.m;
  const ring = building.p;
  const heights = ring.map(([x, z]) => c.ground(x, z));
  const base = Math.min(...heights) - 1;
  const high = Math.max(...heights);
  edgesOf(ring).forEach((e, i) => {
    const pieces = Math.max(1, Math.round(e.len / 2));
    for (let k = 0; k < pieces; k++) {
      const s0 = (e.len * k) / pieces;
      const s1 = (e.len * (k + 1)) / pieces;
      // Dos paños medio caídos; el resto conserva casi toda la altura.
      const crest = high + (i % 3 === 2 ? 0.8 : 4.5) + noise(i * 3.1, k * 1.7) * 2.6;
      box(rubble, e.f, s0, s1, base, crest, -1.1, 0, '#b08a63');
      for (let y = base + 2.2; y < crest - 0.5; y += 2.4) box(plain, e.f, s0, s1, y, y + 0.28, 0, 0.1, '#96583f');
      if (k % 2 === 1 && crest > high + 3) opening(plain, e.f, s0 + 0.5, s0 + 1.1, high + 1.4, high + 2.3, 0.12, HOLE);
    }
  });
}

export function buildSites(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), rubble: mesher(3) };
  const c = { world, m, ground: (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT) };
  const group = new THREE.Group();
  group.name = 'sites';
  const building = (id) => world.data.buildings[indexOf(world, id)];
  let sign = null;
  if (building(SITE_IDS.stadium)) sign = stadium(c, building(SITE_IDS.stadium));
  if (building(SITE_IDS.fort)) fort(c, building(SITE_IDS.fort));
  if (building(SITE_IDS.tower)) tower(c, building(SITE_IDS.tower));
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  if (sign && typeof document !== 'undefined') group.add(signboard(sign));
  return group;
}
