// El polideportivo y el parque de Tentegorra («de los Canales») y lo que rodea a la senda de bici del Roldán:
// pabellón con cubierta, pistas con sus líneas, gradas, piscinas, aparcamientos, pinos, mesas de merienda, fuentes,
// el depósito (cubierto de hierba), el portillo de la senda con sus postes y el mirador de la cima.
//  - sportsBuildings(world, sports): índices de edificio que city.js no debe levantar (el pabellón y el depósito).
//  - solidSports(world, sports): los postes del portillo, que frenan al coche (la bici pasa por el hueco).
//  - buildSports(world, sports): el grupo gráfico, en mallas fusionadas por cuadro del mapa e instancias de árboles.
// sports es data/sports.json (scripts/sports.mjs). El pabellón, las pistas y las piscinas son de OpenStreetMap; los
// detalles (líneas, redes, gradas, aparcamientos, el mirador) son inventados a partir de esas formas.
import * as THREE from '../vendor/three.module.js';
import { pointInRing } from './world.js';
import { byTile } from './tiles.js';

export const SPORTS = {
  postGap: 4.4, // m entre los dos postes del portillo, de eje a eje (mucho más que lo que mide una bici)
  stakeEvery: 18, // m entre postes a los lados de la senda
  maxTrees: 1100,
};

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const centre = (ring) => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const boxOf = (ring) => {
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
};
const inside = (box, x, z) => x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3];

// Rectángulo orientado que mejor cubre un anillo: el eje largo va por su arista más larga.
export function orient(ring) {
  let best = [1, 0];
  let longest = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len > longest) [longest, best] = [len, [(q[0] - p[0]) / len, (q[1] - p[1]) / len]];
  });
  const u = best;
  const v = [-u[1], u[0]];
  const [cx, cz] = centre(ring);
  let [a, b] = [0, 0];
  for (const p of ring) {
    a = Math.max(a, Math.abs((p[0] - cx) * u[0] + (p[1] - cz) * u[1]));
    b = Math.max(b, Math.abs((p[0] - cx) * v[0] + (p[1] - cz) * v[1]));
  }
  if (b > a) return { c: [cx, cz], u: v, v: [-v[1], v[0]], a: b, b: a, angle: Math.atan2(v[0], v[1]) };
  return { c: [cx, cz], u, v, a, b, angle: Math.atan2(u[0], u[1]) };
}

// ---------- geometría suelta, con colores por vértice ----------

const soup = () => ({ pos: [], col: [] });
const colorOf = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));
function tri(s, a, b, c, color) {
  const k = colorOf(color);
  for (const p of [a, b, c]) {
    s.pos.push(p[0], p[1], p[2]);
    s.col.push(k.r, k.g, k.b);
  }
}
const quad = (s, a, b, c, d, color) => {
  tri(s, a, b, c, color);
  tri(s, a, c, d, color);
};
// Caja de centro (x, y, z) y tamaño (w, h, d), girada angle alrededor de y (angle = atan2(x, z) del eje largo).
function box(s, [x, y, z], [w, h, d], angle, color) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const at = (i, j, k) => {
    const lx = (i * w) / 2;
    const lz = (k * d) / 2;
    return [x + lx * cos + lz * sin, y + (j * h) / 2, z - lx * sin + lz * cos];
  };
  const corner = (i, j, k) => at(i, j, k);
  const faces = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
  for (const f of faces) quad(s, corner(...f[0]), corner(...f[1]), corner(...f[2]), corner(...f[3]), color);
}
// Tronco de poste: caja vertical que arranca en y0.
const post = (s, x, y0, z, w, h, color) => box(s, [x, y0 + h / 2, z], [w, h, w], 0, color);

// Losa de un anillo cualquiera: la cara de arriba a `top` y los lados hasta `bottom`.
function slab(s, ring, top, bottom, color, side = color) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const [i, j, k] of faces) tri(s, [ring[i][0], top, ring[i][1]], [ring[j][0], top, ring[j][1]], [ring[k][0], top, ring[k][1]], color);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    quad(s, [p[0], bottom, p[1]], [q[0], bottom, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], side);
  });
}
const shrink = (ring, k) => {
  const [cx, cz] = centre(ring);
  return ring.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
};
const meshOf = (s, material) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return new THREE.Mesh(geometry, material);
};

// ---------- qué se ve y qué es sólido ----------

const indexOfId = (world, id) => world.data.buildings.findIndex((b) => b.id === id);

export function sportsBuildings(world, sports) {
  const out = new Set();
  for (const id of [sports?.hall?.id, sports?.reservoir?.id]) {
    const i = id ? indexOfId(world, id) : -1;
    if (i >= 0) out.add(i);
  }
  return out;
}

// El portillo: a 8 m del principio de la senda, dos postes a cada lado de ella (la bici pasa por el medio).
export function gatePosts(world) {
  const senda = world.data.roads.find((r) => r.bike);
  if (!senda) return null;
  let walked = 0;
  for (let i = 1; i < senda.p.length; i++) {
    const [a, b] = [senda.p[i - 1], senda.p[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (walked + len >= 8) {
      const t = (8 - walked) / len;
      const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const half = SPORTS.postGap / 2;
      return { c, u, posts: [[c[0] - u[1] * half, c[1] + u[0] * half], [c[0] + u[1] * half, c[1] - u[0] * half]], gap: SPORTS.postGap - 0.4 };
    }
    walked += len;
  }
  return null;
}

export function solidSports(world) {
  const gate = gatePosts(world);
  if (gate) for (const [x, z] of gate.posts) world.addObstacle(x, z, 0.2);
}

// ---------- construcción ----------

const FLOOR = { tennis: '#3f78a8', basketball: '#b8574a', padel: '#2f6fb0', pitch: '#7aa05a' };

function pine() {
  const parts = [];
  const add = (geometry, color) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const k = new THREE.Color(color);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [k.r, k.g, k.b]).flat(), 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  add(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 6).translate(0, 1.1, 0), '#6b4a30');
  add(new THREE.ConeGeometry(1.7, 3.2, 8).translate(0, 3.2, 0), '#3f6a3c');
  add(new THREE.ConeGeometry(1.3, 2.8, 8).translate(0, 4.9, 0), '#477744');
  add(new THREE.ConeGeometry(0.85, 2.3, 8).translate(0, 6.4, 0), '#4f8350');
  const position = [];
  const color = [];
  for (const g of parts) {
    position.push(...g.attributes.position.array);
    color.push(...g.attributes.color.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Dónde van los pinos: dentro de los bosques y de los parques, a rejilla con ruido, y a los lados de la senda.
export function treeSpots(world, sports) {
  const random = rng(7);
  const senda = world.data.roads.find((r) => r.bike);
  const blockers = [...sports.pitches, ...sports.pools, ...sports.parking, ...sports.playgrounds].map((q) => ({ ring: q.p, box: boxOf(q.p).map((v, i) => v + (i % 2 ? 4 : -4)) }));
  const hall = sports.hall && { ring: sports.hall.p, box: boxOf(sports.hall.p).map((v, i) => v + (i % 2 ? 6 : -6)) };
  const reservoir = sports.reservoir && { ring: sports.reservoir.p, box: boxOf(sports.reservoir.p) };
  // Senderos y carriles de la zona (los pinos no los pisan): solo los que tocan el parque o la senda.
  const near = [-4700, -3600, -800, 300];
  const lanes = [];
  for (const road of world.data.roads) {
    if (!['footway', 'path', 'cycleway', 'steps'].includes(road.k)) continue;
    if (!road.bike && !road.p.some(([x, z]) => inside(near, x, z))) continue;
    for (let j = 1; j < road.p.length; j++) lanes.push({ a: road.p[j - 1], b: road.p[j], reach: road.w / 2 + 1.6 });
  }
  const free = (x, z) => {
    if (world.heightAt(x, z) < 3 || world.buildingAt(x, z) || world.onRoad(x, z) || world.onBikeway(x, z)) return false;
    for (const { a, b, reach } of lanes) {
      if (x < Math.min(a[0], b[0]) - reach || x > Math.max(a[0], b[0]) + reach || z < Math.min(a[1], b[1]) - reach || z > Math.max(a[1], b[1]) + reach) continue;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < reach) return false;
    }
    for (const b of [...blockers, hall, reservoir]) if (b && inside(b.box, x, z) && pointInRing(x, z, b.ring)) return false;
    return true;
  };
  const spots = [];
  const fill = (ring, spacing, keep) => {
    const box = boxOf(ring);
    for (let z = box[2]; z < box[3]; z += spacing) {
      for (let x = box[0]; x < box[1]; x += spacing) {
        const [px, pz] = [x + (random() - 0.5) * spacing * 0.9, z + (random() - 0.5) * spacing * 0.9];
        if (random() < keep && pointInRing(px, pz, ring) && free(px, pz)) spots.push({ x: px, z: pz, scale: 0.8 + random() * 0.7 });
      }
    }
  };
  for (const f of sports.forests) fill(f.p, 6, 0.8);
  for (const p of sports.parks) fill(p.p, p.k === 'garden' ? 6 : 9, p.k === 'garden' ? 0.7 : 0.45);
  // A los lados de la senda, de vez en cuando, hasta la cima: pinos sueltos.
  if (senda) {
    let carry = 0;
    for (let i = 1; i < senda.p.length; i++) {
      const [a, b] = [senda.p[i - 1], senda.p[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      carry += len;
      if (carry < 22) continue;
      carry = 0;
      const side = random() < 0.5 ? -1 : 1;
      const off = 4 + random() * 8;
      const [x, z] = [a[0] + ((b[1] - a[1]) / len) * off * side, a[1] - ((b[0] - a[0]) / len) * off * side];
      if (free(x, z) && world.heightAt(x, z) < 380) spots.push({ x, z, scale: 0.7 + random() * 0.6 });
    }
  }
  return spots.slice(0, SPORTS.maxTrees);
}

export function buildSports(world, sports) {
  const group = new THREE.Group();
  group.name = 'deportes';
  if (!sports) return group;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const tiles = byTile(soup);
  const ground = (x, z) => world.heightAt(x, z);
  // Altura de una explanada: la más alta de las muestras; los lados bajan hasta la más baja.
  const levelOf = (ring, step = 6) => {
    const box = boxOf(ring);
    let [lo, hi] = [Infinity, -Infinity];
    const sample = (x, z) => {
      const y = ground(x, z);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    };
    for (const [x, z] of ring) sample(x, z);
    for (let z = box[2]; z <= box[3]; z += step) for (let x = box[0]; x <= box[1]; x += step) if (pointInRing(x, z, ring)) sample(x, z);
    return { lo, hi };
  };
  const at = (ring) => tiles.at(...centre(ring));

  // Pistas: losa del color del suelo, líneas blancas, red o canastas según el deporte.
  const courts = [];
  for (const { s: sport, p: ring } of sports.pitches) {
    const out = at(ring);
    const { lo, hi } = levelOf(ring, 3);
    const top = hi + 0.1;
    slab(out, ring, top, lo - 0.6, FLOOR[sport] ?? FLOOR.pitch, '#8a8f93');
    const o = orient(ring);
    courts.push({ ...o, top, sport });
    const at2 = (du, dv) => [o.c[0] + o.u[0] * du + o.v[0] * dv, o.c[1] + o.u[1] * du + o.v[1] * dv];
    // Una raya de 10 cm: a lo largo de la pista (alongU) o de través.
    const strip = (du, dv, alongU, length) => {
      const [x, z] = at2(du, dv);
      box(out, [x, top + 0.02, z], alongU ? [0.1, 0.04, length] : [length, 0.04, 0.1], o.angle, '#f4f4ee');
    };
    if (sport !== 'pitch') {
      const [ia, ib] = [o.a - 0.5, o.b - 0.5];
      strip(0, ib, true, ia * 2);
      strip(0, -ib, true, ia * 2);
      strip(ia, 0, false, ib * 2);
      strip(-ia, 0, false, ib * 2);
      strip(0, 0, false, ib * 2);
    }
    if (sport === 'tennis' || sport === 'padel') {
      const [x, z] = at2(0, 0);
      box(out, [x, top + 0.45, z], [o.b * 2, 0.9, 0.05], o.angle, '#2f3b34');
    } else if (sport === 'basketball') {
      for (const sign of [-1, 1]) {
        const [x, z] = at2(sign * (o.a - 0.7), 0);
        post(out, x, top, z, 0.14, 3.1, '#555d63');
        const [bx, bz] = at2(sign * (o.a - 1.2), 0);
        box(out, [bx, top + 3.1, bz], [1.8, 1.05, 0.05], o.angle, '#e8e8e8');
        box(out, [bx, top + 2.95, bz], [0.6, 0.06, 0.6], 0, '#e0662a');
      }
    }
  }

  // Piscinas: borde claro y agua.
  for (const { p: ring } of sports.pools) {
    const out = at(ring);
    const { lo, hi } = levelOf(ring, 3);
    slab(out, ring, hi + 0.3, lo - 0.6, '#d9d4c7');
    slab(out, shrink(ring, 0.9), hi + 0.22, hi + 0.2, '#3aa6d6');
  }

  // Aparcamientos: asfalto y plazas rayadas.
  for (const { p: ring } of sports.parking) {
    const out = at(ring);
    const { lo, hi } = levelOf(ring, 4);
    const top = hi + 0.08;
    slab(out, ring, top, lo - 0.5, '#55575a', '#6b6d70');
    const o = orient(ring);
    for (let du = -o.a + 2.6; du < o.a - 1; du += 2.6) {
      for (const dv of [-o.b * 0.55, o.b * 0.55]) {
        const [x, z] = [o.c[0] + o.u[0] * du + o.v[0] * dv, o.c[1] + o.u[1] * du + o.v[1] * dv];
        if (pointInRing(x, z, ring)) box(out, [x, top + 0.02, z], [0.1, 0.04, 4.6], o.angle, '#f1f1e8');
      }
    }
  }

  // Zona de juegos.
  for (const { p: ring } of sports.playgrounds) {
    const out = at(ring);
    const { lo, hi } = levelOf(ring, 3);
    const top = hi + 0.1;
    slab(out, ring, top, lo - 0.4, '#d8c58f', '#a99a7c');
    const [cx, cz] = centre(ring);
    for (const [dx, dz, color] of [[-2.5, 0, '#d8483c'], [2.5, 1, '#2f78c0'], [0, -2.5, '#e8b92a']]) {
      post(out, cx + dx, top, cz + dz, 0.2, 2.2, color);
      box(out, [cx + dx, top + 2.2, cz + dz], [2.2, 0.12, 0.12], 0, color);
    }
  }

  // Pabellón del polideportivo: nave de paredes claras y cubierta de medio punto, con una banda de ventanas y la entrada.
  let hallTop = null;
  if (sports.hall) {
    const o = orient(sports.hall.p);
    const out = at(sports.hall.p);
    const { lo, hi } = levelOf(sports.hall.p, 4);
    const base = hi;
    const wall = 6.6;
    const length = o.a * 2;
    const width = o.b * 2;
    const bottom = lo - 0.3;
    box(out, [o.c[0], (bottom + base + wall) / 2, o.c[1]], [width, base + wall - bottom, length], o.angle, '#e8e5dc');
    box(out, [o.c[0], base + 0.5, o.c[1]], [width + 0.3, 1, length + 0.3], o.angle, '#2f5f8f');
    // Cubierta: seis tramos de un arco achatado (3 m de flecha).
    const parts = 6;
    const arch = (t) => [t * o.b, wall + Math.sqrt(1 - t * t) * 3];
    const along = (du, dv, y) => [o.c[0] + o.u[0] * du + o.v[0] * dv, base + y, o.c[1] + o.u[1] * du + o.v[1] * dv];
    for (let i = -parts; i < parts; i++) {
      const [d0, y0] = arch(i / parts);
      const [d1, y1] = arch((i + 1) / parts);
      quad(out, along(-o.a - 0.2, d0, y0), along(o.a + 0.2, d0, y0), along(o.a + 0.2, d1, y1), along(-o.a - 0.2, d1, y1), '#8fa0ad');
    }
    for (const sign of [-1, 1]) {
      // Frontones de las cabeceras, con la entrada en la sur.
      for (let i = -parts; i < parts; i++) {
        const [d0, y0] = arch(i / parts);
        const [d1, y1] = arch((i + 1) / parts);
        quad(out, along(sign * o.a, d0, wall), along(sign * o.a, d1, wall), along(sign * o.a, d1, y1), along(sign * o.a, d0, y0), '#e8e5dc');
      }
      // Banda de ventanas a lo largo de cada lado.
      const [x, z] = [o.c[0] + o.v[0] * sign * (o.b + 0.06), o.c[1] + o.v[1] * sign * (o.b + 0.06)];
      box(out, [x, base + 4.9, z], [0.1, 1.3, length - 4], o.angle, '#3a5568');
    }
    // La entrada: marquesina y puerta en el centro del lado largo más cercano al camino (el menos alto).
    const [dx, dz] = [o.c[0] + o.v[0] * (o.b + 1.2), o.c[1] + o.v[1] * (o.b + 1.2)];
    box(out, [dx, base + 3.4, dz], [2.6, 0.3, 7], o.angle, '#2f5f8f');
    box(out, [o.c[0] + o.v[0] * (o.b + 0.08), base + 1.6, o.c[1] + o.v[1] * (o.b + 0.08)], [0.1, 3.2, 4], o.angle, '#2a3942');
    hallTop = base + wall + 3;
  }

  // Gradas: tres filas junto a la pista exterior más grande, por el lado contrario al pabellón.
  const biggest = courts.filter((c) => c.sport !== 'pitch').sort((a, b) => b.a * b.b - a.a * a.b)[0];
  if (biggest) {
    const out = tiles.at(...biggest.c);
    const away = sports.hall ? Math.sign((biggest.c[0] - centre(sports.hall.p)[0]) * biggest.v[0] + (biggest.c[1] - centre(sports.hall.p)[1]) * biggest.v[1]) || 1 : 1;
    for (let row = 0; row < 4; row++) {
      const d = (biggest.b + 1.6 + row * 0.9) * away;
      box(out, [biggest.c[0] + biggest.v[0] * d, biggest.top + 0.25 + row * 0.35, biggest.c[1] + biggest.v[1] * d], [0.9, 0.5 + row * 0.7, biggest.a * 1.6], biggest.angle, row % 2 ? '#7d8d9a' : '#8e9ca7');
    }
  }

  // Depósito de los Canales de Tentegorra: cubierto de hierba, con el borde de hormigón y respiraderos.
  if (sports.reservoir) {
    const ring = sports.reservoir.p;
    const out = at(ring);
    const { lo, hi } = levelOf(ring, 20);
    const top = (lo + hi) / 2 + 2.2;
    slab(out, ring, top, lo - 1.5, '#7b9a55', '#b9b5aa');
    slab(out, shrink(ring, 0.985), top + 0.25, top + 0.2, '#6f8f4b', '#6f8f4b');
    const o = orient(ring);
    for (const [fu, fv] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [0, 0]]) {
      const [x, z] = [o.c[0] + o.u[0] * o.a * fu + o.v[0] * o.b * fv, o.c[1] + o.u[1] * o.a * fu + o.v[1] * o.b * fv];
      if (pointInRing(x, z, ring)) box(out, [x, top + 0.9, z], [2.4, 1.6, 2.4], o.angle, '#b9b5aa');
    }
  }

  // Mesas de merienda, fuentes y aseos.
  for (const [x, z] of sports.picnic) {
    const out = tiles.at(x, z);
    const y = ground(x, z);
    const a = (Math.abs(x * 7.3) % 3) - 1.5;
    box(out, [x, y + 0.78, z], [0.8, 0.07, 1.9], a, '#8c6a45');
    for (const side of [-1, 1]) box(out, [x + Math.cos(a) * side * 0.75, y + 0.45, z - Math.sin(a) * side * 0.75], [0.3, 0.07, 1.9], a, '#8c6a45');
    post(out, x, y, z, 0.12, 0.78, '#6b4f33');
  }
  for (const [x, z] of [...sports.taps, ...sports.fountains]) {
    const out = tiles.at(x, z);
    const y = ground(x, z);
    post(out, x, y, z, 0.3, 1.0, '#8a9296');
    box(out, [x, y + 1.02, z], [0.5, 0.06, 0.5], 0, '#6f7a80');
  }
  for (const [x, z] of sports.toilets) {
    const out = tiles.at(x, z);
    const y = ground(x, z);
    box(out, [x, y + 1.3, z], [4.5, 2.7, 3.2], 0, '#cfc7b5');
    box(out, [x, y + 2.8, z], [4.9, 0.25, 3.6], 0, '#8a6a52');
  }

  // Lo que rodea a la senda: postes a los lados, el portillo y el mirador de la cima.
  const senda = world.data.roads.find((r) => r.bike);
  let summit = null;
  if (senda) {
    let carry = SPORTS.stakeEvery;
    for (let i = 1; i < senda.p.length; i++) {
      const p = senda.p[i - 1];
      const q = senda.p[i];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      carry += len;
      if (carry < SPORTS.stakeEvery) continue;
      carry = 0;
      const out = tiles.at(p[0], p[1]);
      for (const side of [-1, 1]) {
        const [x, z] = [p[0] + ((q[1] - p[1]) / len) * (senda.w / 2 + 0.35) * side, p[1] - ((q[0] - p[0]) / len) * (senda.w / 2 + 0.35) * side];
        post(out, x, ground(x, z) - 0.05, z, 0.12, 0.55, '#8a6a45');
      }
    }
    const gate = gatePosts(world);
    if (gate) {
      const out = tiles.at(...gate.c);
      for (const [x, z] of gate.posts) {
        post(out, x, ground(x, z) - 0.05, z, 0.3, 1.1, '#d9d9d2');
        box(out, [x, ground(x, z) + 0.9, z], [0.32, 0.18, 0.32], 0, '#d8483c');
      }
      // Cartel del portillo: dos patas y un panel, a un lado.
      const [sx, sz] = [gate.c[0] - gate.u[1] * 4.4 + gate.u[0] * 1.5, gate.c[1] + gate.u[0] * 4.4 + gate.u[1] * 1.5];
      post(out, sx, ground(sx, sz) - 0.05, sz, 0.14, 2.2, '#6b4f33');
      box(out, [sx, ground(sx, sz) + 1.9, sz], [0.08, 0.9, 1.5], Math.atan2(gate.u[0], gate.u[1]), '#2f6a4a');
    }
    // El mirador de la cima: explanada de piedra, barandilla, vértice geodésico y asta.
    const end = senda.p.at(-1);
    const y = ground(end[0], end[1]);
    const out = tiles.at(...end);
    const ringAround = (r, n = 18) => Array.from({ length: n }, (_, i) => [end[0] + Math.cos((i / n) * Math.PI * 2) * r, end[1] + Math.sin((i / n) * Math.PI * 2) * r]);
    const platform = levelOf(ringAround(5, 12), 2);
    const top = Math.max(y, platform.hi) + 0.2;
    slab(out, ringAround(5.5), top, platform.lo - 0.8, '#a39a88', '#8c8473');
    const rail = ringAround(5.2, 16);
    rail.forEach(([x, z], i) => {
      // La barandilla deja una entrada de la senda (el hueco de dos postes).
      if (Math.hypot(x - senda.p.at(-2)[0], z - senda.p.at(-2)[1]) < 3.2) return;
      post(out, x, top, z, 0.12, 1.1, '#6b4f33');
      const [nx, nz] = rail[(i + 1) % 16];
      box(out, [(x + nx) / 2, top + 1.0, (z + nz) / 2], [0.08, 0.08, Math.hypot(nx - x, nz - z)], Math.atan2(nx - x, nz - z), '#8c6a45');
    });
    box(out, [end[0] + 1.2, top + 0.6, end[1] - 1.2], [0.5, 1.2, 0.5], 0, '#efeee8');
    box(out, [end[0] + 1.2, top + 1.3, end[1] - 1.2], [0.7, 0.15, 0.7], 0, '#efeee8');
    post(out, end[0] - 1.8, top, end[1] + 1.6, 0.1, 5.2, '#b9bcc0');
    box(out, [end[0] - 1.2, top + 4.7, end[1] + 1.6], [1.2, 0.7, 0.04], 0, '#e0662a');
    summit = { x: end[0], z: end[1], top };
  }

  for (const part of tiles.values()) if (part.pos.length) group.add(meshOf(part, material));

  // Pinos: una malla instanciada por cuadro.
  const spots = treeSpots(world, sports);
  const trees = byTile(() => []);
  for (const spot of spots) trees.at(spot.x, spot.z).push(spot);
  const geometry = pine();
  const treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const tint = new THREE.Color();
  for (const list of trees.values()) {
    const mesh = new THREE.InstancedMesh(geometry, treeMaterial, list.length);
    list.forEach((spot, i) => {
      turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spot.x * 3.7 + spot.z * 1.3);
      matrix.compose(new THREE.Vector3(spot.x, ground(spot.x, spot.z) - 0.1, spot.z), turn, new THREE.Vector3(spot.scale, spot.scale, spot.scale));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setHSL(0.3, 0.08 + (i % 5) * 0.02, 0.8 + (i % 7) * 0.04));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  group.userData = { courts: courts.length, pools: sports.pools.length, trees: spots.length, hallTop, summit };
  return group;
}
