// Marcas viales (blancas, al estilo de España) y señales verticales sobre las calzadas.
//  - planMarkings(world, marks) calcula todo sin gráficos: cuadriláteros de pintura con su altura y las señales.
//  - buildMarkings(world, marks) lo convierte en mallas fusionadas por celdas (con LOD por distancia) y un
//    único InstancedMesh de señales.
//  - laneLayout / driveOffset: la disposición de carriles que comparten la pintura y el tráfico (traffic.js).
// marks es data/marks.json (scripts/marks.mjs): límites de velocidad, calles sin marcas, rotondas y pasos de
// peatones de OpenStreetMap. Sin él, todo se decide con la anchura y la clase de cada calle.
import * as THREE from '../vendor/three.module.js';
import { isDrivable, SEA_LIMIT, tunnelFrame, tunnelFloor } from './world.js';
import { buildSigns, speedType, SIGN_TRIANGLES } from './signs.js';

// Lo que city.js levanta la calzada pintada; la pintura va un poco más arriba, más un polygonOffset.
export const ROAD_LIFT = 0.22;
export const PAINT_LIFT = 0.035;
export const CELL = 500;
const NEAR = 800; // a qué distancia de la cámara se dibuja la pintura de una celda
const FULL_RADIUS = 1100; // de ORIGIN: todas las calles; más lejos, solo las principales
const SIGN_RADIUS = 800;

const SIZES = { centre: 0.12, edge: 0.14, lane: 0.12, stop: 0.4, bar: 0.5, arrow: 1 };

const baseKind = (k) => k.replace(/_link$/, '');
const RANK = { motorway: 7, trunk: 6, primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 1, service: 1 };
const rankOf = (road) => RANK[baseKind(road.k)] ?? 0;
const MARKED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential']);
const EDGED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
// Calles que se cruzan con las otras sin llevar marcas propias (para cortar las líneas en los cruces).
const joins = (road) => isDrivable(road) && road.k !== 'pedestrian' && road.k !== 'track' && road.w >= 2.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- carriles (los usa también el tráfico) ----------

const layouts = new WeakMap();
const knownLanes = (value) => Number.isInteger(value) && value > 0;

function twoWayCounts(road) {
  const lanes = knownLanes(road.lanes) ? road.lanes : 0;
  const shared = knownLanes(road.lanesBothWays) ? road.lanesBothWays : 0;
  const directional = lanes - shared;
  const forward = knownLanes(road.lanesForward) ? road.lanesForward : 0;
  const backward = knownLanes(road.lanesBackward) ? road.lanesBackward : 0;
  const halves = !forward && !backward && directional % 2 === 0;
  const a = forward || (halves ? directional / 2 : directional - backward);
  const b = backward || (halves ? directional / 2 : directional - forward);
  if (a > 0 && b > 0 && (lanes === 0 || a + b === directional) && (forward || backward || halves)) return [a, b, shared];
  return null;
}

function surveyedTwoWay(edge, asphalt, [forward, backward, shared]) {
  const n = forward + backward + shared;
  const width = edge * 2 / n;
  const at = (i) => -edge + i * width;
  const separators = shared ? [at(backward), at(backward + shared)] : [at(backward)];
  const dividers = Array.from({ length: n - 1 }, (_, i) => i + 1)
    .filter((i) => i < backward || i > backward + shared).map(at);
  return {
    n, oneWay: false, edge, width, centres: [], dividers, separators,
    forward: Array.from({ length: forward }, (_, i) => at(n - i - 0.5)),
    backward: Array.from({ length: backward }, (_, i) => -at(i + 0.5)),
    centre: asphalt >= 5.5, double: !shared && forward > 1 && backward > 1,
    drive: at(n - 0.5),
  };
}

// Carriles de una calle, con desplazamientos del eje positivos hacia la derecha del sentido de p.
// Las etiquetas del mapa tienen prioridad. Sin un reparto conocido por sentido, se estima por la anchura.
export function laneLayout(road) {
  let layout = layouts.get(road);
  if (layout) return layout;
  const w = road.w;
  const edge = w / 2 - 0.2;
  if (road.o) {
    const tagged = knownLanes(road.lanes) ? road.lanes : road.lanesForward;
    const n = knownLanes(tagged) ? tagged : w < 7 ? 1 : Math.round(w / 3.3);
    const width = (w - 0.4) / n;
    const centres = n === 1 ? [knownLanes(tagged) ? 0 : w / 8] : Array.from({ length: n }, (_, i) => -edge + width * (i + 0.5));
    const dividers = Array.from({ length: n - 1 }, (_, i) => -edge + width * (i + 1));
    layout = { n, oneWay: true, edge, width, centres, dividers, centre: false, double: false, drive: centres[Math.floor(n / 2)] };
  } else {
    const surveyed = twoWayCounts(road);
    if (surveyed) layout = surveyedTwoWay(edge, w, surveyed);
    else if (road.lanes === 1 || w < 5.5) {
      const width = road.lanes === 1 ? w - 0.4 : w / 2;
      layout = { n: 1, oneWay: false, edge, width, centres: [], dividers: [], centre: false, double: false, drive: Math.max(1, w / 4) };
    } else {
      const n = w >= 11 ? 4 : 2;
      const width = (w - 0.4) / n;
      const dividers = n === 4 ? [-width, width] : [];
      layout = { n, oneWay: false, edge, width, centres: [], dividers, separators: [0], centre: true, double: n === 4, drive: n === 2 ? Math.max(1, w / 4) : edge - width / 2 };
    }
  }
  layouts.set(road, layout);
  return layout;
}

// A qué distancia del eje, a la derecha, circula un coche por su carril.
export const driveOffset = (road) => laneLayout(road).drive;

// Ordenados desde el carril de la derecha hacia el interior, en el sentido de marcha.
export function travelLanes(road, dir = 1) {
  const layout = laneLayout(road);
  if (layout.oneWay) return [...layout.centres].reverse();
  if (layout.forward) return dir > 0 ? layout.forward : layout.backward;
  return layout.n === 4 ? [layout.drive, layout.drive - layout.width] : [layout.drive];
}

// ---------- datos de OpenStreetMap (marks.json) ----------

const segKey = (a, b) => {
  const p = `${a[0]},${a[1]}`;
  const q = `${b[0]},${b[1]}`;
  return p < q ? `${p}|${q}` : `${q}|${p}`;
};

// Empareja las calles del juego con las de OSM por dos vértices seguidos (en cualquier orden) y su tipo.
export function matchMarks(roads, marks) {
  const index = new Map();
  for (const way of marks?.ways ?? []) {
    for (let i = 2; i < way.p.length; i += 2) index.set(segKey([way.p[i - 2], way.p[i - 1]], [way.p[i], way.p[i + 1]]), way);
  }
  const matches = new Map();
  if (!index.size) return matches;
  for (const road of roads) {
    if (road.t) continue;
    for (let i = 1; i < road.p.length && i <= 4; i++) {
      const way = index.get(segKey(road.p[i - 1], road.p[i]));
      if (way && way.k === road.k) {
        matches.set(road, way);
        break;
      }
    }
  }
  return matches;
}

// ---------- trayectos de las calles ----------

function makePath(world, road, extra = {}) {
  const pts = road.p;
  const n = pts.length;
  const cum = new Float64Array(n);
  const dirs = [];
  for (let i = 1; i < n; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dz = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dz) || 1e-6;
    cum[i] = cum[i - 1] + len;
    dirs.push([dx / len, dz / len]);
  }
  // Normal a la derecha en cada vértice, a inglete: la línea desplazada sigue siendo continua.
  const normals = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) {
    const [ax, az] = dirs[Math.max(0, i - 1)];
    const [bx, bz] = dirs[Math.min(n - 2, i)];
    const k = 1 / Math.max(0.7, 1 + ax * bx + az * bz);
    normals[i * 2] = -(az + bz) * k;
    normals[i * 2 + 1] = (ax + bx) * k;
  }
  const path = { road, pts, cum, dirs, normals, len: cum[n - 1], shift: 0, width: road.w, rank: rankOf(road), gaps: [], approaches: [], zebras: [], profile: null, tunnel: null, ...extra };
  path.profile = profileOf(road, cum, path.len);
  return path;
}

// La altura del perfil de la calzada a lo largo de su eje (road.e), con los mismos puntos que world.decks.
function profileOf(road, cum, total) {
  if (road.e) {
    const s = [];
    const y = [];
    let k = 0;
    for (let i = 1; i < cum.length; i++) {
      const length = cum[i] - cum[i - 1];
      const parts = Math.max(1, Math.ceil(length / 4));
      for (let part = 0; part < parts; part++, k++) {
        s.push(cum[i - 1] + (length * part) / parts);
        y.push(road.e[k] ?? road.e.at(-1));
      }
    }
    s.push(total);
    y.push(road.e[k] ?? road.e.at(-1));
    return (at) => {
      if (at <= 0) return y[0];
      if (at >= total) return y.at(-1);
      let lo = 0;
      let hi = s.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (s[mid] <= at) lo = mid;
        else hi = mid;
      }
      return y[lo] + ((y[hi] - y[lo]) * (at - s[lo])) / (s[hi] - s[lo] || 1);
    };
  }
  if (road.span) return (at) => road.span[0] + ((road.span[1] - road.span[0]) * clamp(at / (total || 1), 0, 1));
  return null;
}

function locate({ cum, pts }, s) {
  let lo = 0;
  let hi = pts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

// Punto a s metros del inicio, off metros a la derecha del sentido de p.
function pos(path, s, off, out = {}) {
  const { pts, cum, normals } = path;
  const d = clamp(s, 0, path.len);
  const i = locate(path, d);
  const length = cum[i + 1] - cum[i] || 1;
  const t = (d - cum[i]) / length;
  const a = pts[i];
  const b = pts[i + 1];
  const o = off + path.shift;
  out.x = a[0] + (b[0] - a[0]) * t + (normals[i * 2] + (normals[i * 2 + 2] - normals[i * 2]) * t) * o;
  out.z = a[1] + (b[1] - a[1]) * t + (normals[i * 2 + 1] + (normals[i * 2 + 3] - normals[i * 2 + 1]) * t) * o;
  return out;
}

const tangent = (path, s) => path.dirs[locate(path, clamp(s, 0, path.len))];

// ---------- altura de la superficie ----------

// Misma cuenta que city.js: la que pinta el asfalto (sin el realce de 0,22 m).
function makeSurface(world) {
  const pavement = (x, z) => {
    const y = world.heightAt(x, z);
    for (const tunnel of world.tunnels) {
      const { s, side } = tunnelFrame(tunnel, x, z);
      if (s <= 0 || s >= tunnel.length || Math.abs(side) > tunnel.half + 1) continue;
      const floor = tunnelFloor(tunnel, s);
      if (y > floor && y < floor + 5.2) return floor;
    }
    return Math.max(y, SEA_LIMIT);
  };
  return (path, x, z, s) => {
    if (path.tunnel) return tunnelFloor(path.tunnel, clamp(s, 0, path.tunnel.length));
    const own = path.profile ? path.profile(s) : undefined;
    const y = pavement(x, z);
    const deck = world.decks.at(x, z, own);
    return deck && (own !== undefined || y > deck.y - 1.5) ? Math.max(y, deck.y) : y;
  };
}

// ---------- salida: pintura por celdas ----------

function makeEmitter(record) {
  const cells = new Map();
  const stats = { tris: 0 };
  const byKind = {};
  const cellFor = (x, z) => {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = { key, cx: (Math.floor(x / CELL) + 0.5) * CELL, cz: (Math.floor(z / CELL) + 0.5) * CELL, pos: [] };
      cells.set(key, cell);
    }
    return cell;
  };
  const lift = ROAD_LIFT + PAINT_LIFT;
  // Un cuadrilátero a b c d (cada vértice [x, y, z] con la y de la superficie).
  const quad = (a, b, c, d, kind, path) => {
    record?.push({ kind, path, v: [a, b, c, d] });
    const cell = cellFor((a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
    for (const v of [a, b, c, a, c, d]) cell.pos.push(v[0] - cell.cx, v[1] + lift, v[2] - cell.cz);
    stats.tris += 2;
    byKind[kind] = (byKind[kind] ?? 0) + 2;
  };
  const tri = (a, b, c, kind, path) => {
    record?.push({ kind, path, v: [a, b, c] });
    const cell = cellFor((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3);
    for (const v of [a, b, c]) cell.pos.push(v[0] - cell.cx, v[1] + lift, v[2] - cell.cz);
    stats.tris += 1;
    byKind[kind] = (byKind[kind] ?? 0) + 1;
  };
  return { cells, stats, byKind, quad, tri };
}

// Simplifica una polilínea 3D (Douglas-Peucker): en llano una línea larga se queda en un solo cuadrilátero.
function thin(samples, eps) {
  const last = samples.length - 1;
  const keep = new Uint8Array(samples.length);
  keep[0] = keep[last] = 1;
  const stack = [[0, last]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const A = samples[a];
    const B = samples[b];
    const ux = B[1] - A[1];
    const uy = B[2] - A[2];
    const uz = B[3] - A[3];
    const len2 = ux * ux + uy * uy + uz * uz || 1;
    let worst = -1;
    let far = eps;
    for (let i = a + 1; i < b; i++) {
      const p = samples[i];
      const t = clamp(((p[1] - A[1]) * ux + (p[2] - A[2]) * uy + (p[3] - A[3]) * uz) / len2, 0, 1);
      const d = Math.hypot(p[1] - A[1] - ux * t, p[2] - A[2] - uy * t, p[3] - A[3] - uz * t);
      if (d > far) {
        far = d;
        worst = i;
      }
    }
    if (worst < 0) continue;
    keep[worst] = 1;
    stack.push([a, worst], [worst, b]);
  }
  return samples.filter((_, i) => keep[i]);
}

// ---------- el plan ----------

const hash = (a, b) => Math.abs(Math.imul(Math.round(a * 10) | 0, 73856093) ^ Math.imul(Math.round(b * 10) | 0, 19349663)) >>> 0;

export function planMarkings(world, marks, options = {}) {
  // El centro es ORIGIN (0, 0), no un tamaño de mapa: con más calles solo cuentan las de dentro de los radios; las demás
  // llevan marcas si son principales (major) y ninguna señal. Ni el radio ni el centro dependen de los límites del mapa.
  const { radius = FULL_RADIUS, signRadius = SIGN_RADIUS, centre = [0, 0] } = options;
  const roads = world.data.roads;
  const attrs = matchMarks(roads, marks);
  const surface = makeSurface(world);
  const record = options.record ? [] : null;
  const emitter = makeEmitter(record);
  const plan = { record, cells: emitter.cells, stats: emitter.stats, byKind: emitter.byKind, signs: [], info: new Map(), zebras: [], stops: [], arrows: [], paths: [], tunnels: [] };
  const distance = (x, z) => Math.hypot(x - centre[0], z - centre[1]);
  const infoOf = (path) => {
    let info = plan.info.get(path.road);
    if (!info) plan.info.set(path.road, (info = { path, centre: 0, solid: 0, edge: 0, lane: 0, arrows: 0, zebras: 0, stops: 0 }));
    return info;
  };

  // ----- 1. qué calles -----
  const major = (road) => rankOf(road) >= 4;
  const include = (road) => road.p.some(([x, z]) => distance(x, z) < radius) || major(road);
  const paths = [];
  const joiners = [];
  for (const road of roads) {
    if (!joins(road) || road.p.length < 2) continue;
    if (!include(road) && !road.p.some(([x, z]) => distance(x, z) < radius + 150)) continue;
    const attr = attrs.get(road);
    const ring = Boolean(road.r || attr?.r) || (road.o && road.p.length > 3 && road.p[0][0] === road.p.at(-1)[0] && road.p[0][1] === road.p.at(-1)[1]);
    const path = makePath(world, road, { attr, ring });
    if (ring) path.rank = 9;
    path.marked = MARKED.has(baseKind(road.k)) && include(road);
    path.speed = attr?.s ?? defaultSpeed(road);
    if (path.marked) paths.push(path);
    joiners.push(path);
  }
  plan.paths = paths;

  // ----- 2. cruces -----
  const nodes = new Map();
  const nodeOf = (p) => {
    const key = `${p[0]},${p[1]}`;
    let node = nodes.get(key);
    if (!node) nodes.set(key, (node = { key, x: p[0], z: p[1], inc: [] }));
    return node;
  };
  for (const path of joiners) {
    const last = path.pts.length - 1;
    for (let i = 0; i <= last; i++) {
      const node = nodeOf(path.pts[i]);
      const away = (j) => {
        const k = j > i ? i : i - 1;
        const d = path.dirs[k];
        return j > i ? d : [-d[0], -d[1]];
      };
      if (i === 0) node.inc.push({ path, i, kind: 'start', dir: away(1), s: 0 });
      else if (i === last) node.inc.push({ path, i, kind: 'end', dir: away(i - 1), s: path.len });
      else node.inc.push({ path, i, kind: 'pass', dir: away(i + 1), back: away(i - 1), s: path.cum[i] });
    }
  }
  const junctions = [];
  for (const node of nodes.values()) {
    const degree = node.inc.reduce((sum, e) => sum + (e.kind === 'pass' ? 2 : 1), 0);
    node.degree = degree;
    if (degree < 3) continue;
    const top = Math.max(...node.inc.map((e) => e.path.rank));
    const tops = node.inc.filter((e) => e.path.rank === top);
    const straight = tops.length === 2 && tops.every((e) => e.kind !== 'pass') && (top === 9 || tops[0].dir[0] * tops[1].dir[0] + tops[0].dir[1] * tops[1].dir[1] < -0.5);
    const lower = node.inc.length > tops.length;
    node.dominant = lower && ((tops.length === 1 && tops[0].kind === 'pass') || straight) ? tops : null;
    node.top = top;
    node.others = node.inc.filter((e) => !node.dominant?.includes(e));
    junctions.push(node);
  }
  const halfOf = (e) => e.path.road.w / 2;
  // Sentido de marcha (el de p) de una calle en el cruce.
  const forwardOf = (e) => (e.kind === 'end' ? [-e.dir[0], -e.dir[1]] : e.dir);
  const sinBetween = (a, b) => Math.abs(a[0] * b[1] - a[1] * b[0]);

  // ----- 3. pasos de peatones de OSM -----
  const grid = new Map();
  const cellKey = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  for (const path of paths) {
    if (path.rank < 1 || path.road.w < 3.4) continue;
    for (let i = 1; i < path.pts.length; i++) {
      const [ax, az] = path.pts[i - 1];
      const [bx, bz] = path.pts[i];
      for (let x = Math.floor((Math.min(ax, bx) - 1) / 20); x <= Math.floor((Math.max(ax, bx) + 1) / 20); x++) {
        for (let z = Math.floor((Math.min(az, bz) - 1) / 20); z <= Math.floor((Math.max(az, bz) + 1) / 20); z++) {
          const key = `${x},${z}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push([path, i]);
        }
      }
    }
  }
  const zebraSpots = new Map(); // celdas de 8 m con un paso, para no repetir
  const spotKey = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const hasZebraNear = (x, z, r) => {
    for (let dx = -Math.ceil(r / 8); dx <= Math.ceil(r / 8); dx++) {
      for (let dz = -Math.ceil(r / 8); dz <= Math.ceil(r / 8); dz++) {
        for (const p of zebraSpots.get(`${Math.floor(x / 8) + dx},${Math.floor(z / 8) + dz}`) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < r) return true;
      }
    }
    return false;
  };
  const addZebra = (path, s, depth, source) => {
    const [x, z] = [pos(path, s, 0).x, pos(path, s, 0).z];
    if (path.zebras.some((zb) => Math.abs(zb.s - s) < depth + 1)) return null;
    const zebra = { path, s, depth, source, x, z, signals: false };
    path.zebras.push(zebra);
    plan.zebras.push(zebra);
    const key = spotKey(x, z);
    if (!zebraSpots.has(key)) zebraSpots.set(key, []);
    zebraSpots.get(key).push([x, z]);
    return zebra;
  };
  const depthOf = (path) => (path.road.w >= 9 ? 3.6 : 3);
  for (const crossing of marks?.crossings ?? []) {
    const c = crossing.p;
    const seen = new Set();
    for (let j = 2; j < c.length; j += 2) {
      const [ax, az, bx, bz] = [c[j - 2], c[j - 1], c[j], c[j + 1]];
      for (let gx = Math.floor((Math.min(ax, bx) - 1) / 20); gx <= Math.floor((Math.max(ax, bx) + 1) / 20); gx++) {
        for (let gz = Math.floor((Math.min(az, bz) - 1) / 20); gz <= Math.floor((Math.max(az, bz) + 1) / 20); gz++) {
          for (const [path, i] of grid.get(`${gx},${gz}`) ?? []) {
            const [px, pz] = path.pts[i - 1];
            const [qx, qz] = path.pts[i];
            const r = [bx - ax, bz - az];
            const q = [qx - px, qz - pz];
            const den = r[0] * q[1] - r[1] * q[0];
            if (Math.abs(den) < 1e-9) continue;
            const t = ((px - ax) * q[1] - (pz - az) * q[0]) / den;
            const u = ((px - ax) * r[1] - (pz - az) * r[0]) / den;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const s = path.cum[i - 1] + u * (path.cum[i] - path.cum[i - 1]);
            const depth = depthOf(path);
            if (s < depth / 2 + 0.3 || s > path.len - depth / 2 - 0.3) continue;
            const id = `${path.road.p[0]}|${Math.round(s / 3)}`;
            if (seen.has(id)) continue;
            seen.add(id);
            const zebra = addZebra(path, s, depth, 'osm');
            if (zebra && crossing.t === 's') zebra.signals = true;
          }
        }
      }
    }
  }

  // Pasos y señales de stop/ceda cartografiados como nodos (marks.nodes: [x, z, código]; ver scripts/marks.mjs).
  const stopNodes = new Map();
  for (const [x, z, code] of marks?.nodes ?? []) {
    if (code === 'S' || code === 'G') stopNodes.set(`${x},${z}`, code === 'S' ? 'stop' : 'ceda');
    if (code !== 'z' && code !== 's') continue;
    let best = null;
    for (const [path, i] of grid.get(cellKey(x, z)) ?? []) {
      const [ax, az] = path.pts[i - 1];
      const [bx, bz] = path.pts[i];
      const dx = bx - ax;
      const dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < 3 && (!best || d < best.d)) best = { d, path, s: path.cum[i - 1] + t * (path.cum[i] - path.cum[i - 1]) };
    }
    const depth = best && depthOf(best.path);
    if (best && best.s > depth / 2 + 0.3 && best.s < best.path.len - depth / 2 - 0.3) {
      const zebra = addZebra(best.path, best.s, depth, 'osm');
      if (zebra && code === 's') zebra.signals = true;
    }
  }

  // ----- 4. cortes de líneas, líneas de detención y pasos heurísticos -----
  const gap = (path, a, b, mask = 7) => path.gaps.push({ a: Math.max(0, a), b: Math.min(path.len, b), mask });
  for (const node of junctions) {
    if (node.dominant) {
      const dom = node.dominant[0];
      const domHalf = halfOf(dom);
      // La principal sigue por el cruce, con un hueco en su línea de borde donde se abre cada calle.
      for (const e of node.dominant) {
        const T = forwardOf(e);
        for (const o of node.others) {
          const sin = Math.max(0.35, sinBetween(T, o.dir));
          const g = Math.min(12, halfOf(o) / sin + 0.4);
          const nr = [-T[1], T[0]];
          const side = o.dir[0] * nr[0] + o.dir[1] * nr[1];
          const mask = o.kind === 'pass' ? 6 : side > 0 ? 4 : 2;
          gap(e.path, e.s - g, e.s + g, mask);
        }
      }
      for (const e of node.others) {
        const T = forwardOf(dom);
        const cut = Math.min(14, domHalf / Math.max(0.4, sinBetween(T, e.dir)) + 0.7);
        e.cut = cut;
        if (e.kind === 'pass') gap(e.path, e.s - cut, e.s + cut);
        else if (e.kind === 'start') gap(e.path, 0, cut);
        else gap(e.path, e.path.len - cut, e.path.len);
        if (!e.path.marked) continue;
        // Solo se detiene quien entra al cruce: por el final de p, por el principio o, si lo atraviesa, por los dos lados.
        const oneWay = Boolean(e.path.road.o);
        if (e.kind === 'end' || e.kind === 'pass') approach(node, dom, e, cut, 1);
        if (e.kind === 'start' || (e.kind === 'pass' && !oneWay)) approach(node, dom, e, cut, -1);
      }
      mainCrossing(node, dom);
    } else {
      for (const e of node.inc) {
        const other = Math.max(...node.inc.filter((o) => o !== e).map(halfOf));
        const cut = Math.min(14, other + 0.7);
        if (e.kind === 'pass') gap(e.path, e.s - cut, e.s + cut);
        else if (e.kind === 'start') gap(e.path, 0, cut);
        else gap(e.path, e.path.len - cut, e.path.len);
        // Cruce de dos calles importantes (con semáforos, normalmente): paso en cada brazo.
        if (node.top >= 4 && node.top < 9 && e.path.marked && e.path.rank >= 3) {
          if (e.kind === 'end' || e.kind === 'pass') armZebra(node, e, cut, 1);
          if (e.kind === 'start' || e.kind === 'pass') armZebra(node, e, cut, -1);
        }
      }
    }
  }

  function armZebra(node, e, cut, toward) {
    const { path } = e;
    const room = toward > 0 ? e.s : path.len - e.s;
    const depth = depthOf(path);
    if (!(distance(node.x, node.z) < signRadius * 1.15) || path.road.w < 5.5 || room < cut + depth + 6 || path.road.b) return;
    if ((hash(node.x, node.z) >> (toward > 0 ? 2 : 7)) % 100 >= 80) return;
    const s = e.s - toward * (cut + 0.4 + depth / 2);
    const at = pos(path, s, 0);
    if (!hasZebraNear(at.x, at.z, 7)) addZebra(path, s, depth, 'heuristic');
  }

  // Una calle que desemboca en otra de más categoría (o en una rotonda): ceda o stop, y a veces cebra.
  // toward: 1 si quien entra al cruce va en el sentido de p (llega por s menores), -1 si va al revés.
  function approach(node, dom, e, cut, toward) {
    const { path } = e;
    const sn = e.s; // dónde está el cruce a lo largo de esta calle
    const near = distance(node.x, node.z) < signRadius * 1.15;
    const ring = dom.path.ring;
    const domRank = dom.path.rank;
    const h = hash(node.x, node.z);
    const since = (zebra) => (zebra.s - sn) * -toward;
    const room = toward > 0 ? sn : path.len - sn;
    let zebra = path.zebras.find((zb) => since(zb) > cut - 1 && since(zb) < cut + 12) ?? null;
    if (!zebra && near && domRank >= 3 && path.rank >= 2 && path.road.w >= 5.5 && room >= cut + 11 && h % 100 < 80 && !hasZebraNear(node.x, node.z, 9)) {
      const depth = depthOf(path);
      zebra = addZebra(path, sn - toward * (cut + 0.4 + depth / 2), depth, 'heuristic');
    }
    if (!near || path.rank < 2 || domRank < 3) return;
    const farEdge = zebra ? since(zebra) + zebra.depth / 2 : cut - 0.1;
    const stopD = farEdge + (zebra ? 1.1 : 0.6);
    if (room < stopD + 2.5) return;
    const type = stopNodes.get(node.key) ?? (ring || domRank < 5 || path.road.w < 5.5 || baseKind(path.road.k) !== path.road.k || (h >> 3) % 3 ? 'ceda' : 'stop');
    const item = { path, toward, node, stopD, type, zebra, s: sn - toward * stopD };
    path.approaches.push(item);
    plan.stops.push(item);
    if (toward > 0) gap(path, item.s - 0.25, sn);
    else gap(path, sn, item.s + 0.25);
  }

  // En los cruces con una calle principal, a veces también un paso sobre ella, junto a la bocacalle.
  function mainCrossing(node, dom) {
    const { path } = dom;
    if (distance(node.x, node.z) > signRadius * 1.15 || path.rank < 4 || path.ring || path.road.b) return;
    const side = node.others.filter((o) => o.path.rank >= 2 && o.path.rank < path.rank && o.path.road.w >= 5.5);
    const h = hash(node.x, node.z) >> 5;
    if (!side.length || h % 100 >= 55) return;
    const depth = depthOf(path);
    const o = side[0];
    const T = forwardOf(dom);
    const g = Math.min(12, halfOf(o) / Math.max(0.35, sinBetween(T, o.dir)) + 0.9) + depth / 2;
    const dir = h % 2 ? 1 : -1;
    const s = dom.s + dir * g;
    if (s < depth / 2 + 1 || s > path.len - depth / 2 - 1 || hasZebraNear(pos(path, s, 0).x, pos(path, s, 0).z, 7)) return;
    addZebra(path, s, depth, 'heuristic');
  }

  // ----- 5. pintura de cada calle -----
  const lines = []; // para las pruebas y las estadísticas
  function ribbon(path, s0, s1, off, width, kind) {
    if (s1 - s0 < 0.15) return;
    const ss = new Set([s0, s1]);
    for (let i = 1; i < path.cum.length - 1; i++) if (path.cum[i] > s0 && path.cum[i] < s1) ss.add(path.cum[i]);
    for (let s = Math.ceil((s0 + 0.01) / 2) * 2; s < s1; s += 2) ss.add(s);
    const centreLine = [...ss].sort((a, b) => a - b).map((s) => {
      const p = pos(path, s, off);
      return [s, p.x, surface(path, p.x, p.z, s), p.z];
    });
    const kept = thin(centreLine, 0.025);
    let previous = null;
    for (const [s] of kept) {
      const l = pos(path, s, off - width / 2);
      const r = pos(path, s, off + width / 2);
      const row = [[l.x, surface(path, l.x, l.z, s), l.z], [r.x, surface(path, r.x, r.z, s), r.z]];
      if (previous) emitter.quad(previous[0], previous[1], row[1], row[0], kind, path);
      previous = row;
    }
    lines.push({ kind, road: path.road, s0, s1, off });
  }

  const subtract = (path, a, b, bit) => {
    let parts = [[a, b]];
    for (const g of path.gaps) {
      if (!(g.mask & bit)) continue;
      parts = parts.flatMap(([x, y]) => (g.b <= x || g.a >= y ? [[x, y]] : [[x, g.a], [g.b, y]].filter(([p, q]) => q - p > 0.05)));
    }
    return parts;
  };

  // Tramos donde no se puede adelantar: curvas cerradas y cambios de rasante.
  function solidZones(path) {
    const zones = [];
    let from = null;
    const heading = (s) => {
      const d = tangent(path, s);
      return Math.atan2(d[0], d[1]);
    };
    for (let s = 0; s <= path.len + 1; s += 3) {
      const a = clamp(s - 12, 0, path.len);
      const b = clamp(s + 12, 0, path.len);
      let turn = Math.abs(heading(b) - heading(a));
      if (turn > Math.PI) turn = Math.PI * 2 - turn;
      let crest = 0;
      if (path.profile && b - a > 12) crest = path.profile(s) - (path.profile(a) + path.profile(b)) / 2;
      const solid = turn > 0.5 || crest > 0.5;
      if (solid && from === null) from = s;
      if (!solid && from !== null) {
        zones.push([from - 3, s + 3]);
        from = null;
      }
    }
    if (from !== null) zones.push([from - 3, path.len]);
    // Se unen los que quedan a menos de 12 m y se descartan los muy cortos.
    const merged = [];
    for (const z of zones) {
      if (merged.length && z[0] - merged.at(-1)[1] < 12) merged.at(-1)[1] = z[1];
      else merged.push([...z]);
    }
    return merged.filter(([a, b]) => b - a >= 8);
  }

  function dashed(path, a, b, off, width, kind, dash, space, solid = []) {
    for (const [x, y] of solid) {
      const lo = Math.max(a, x);
      const hi = Math.min(b, y);
      if (hi - lo > 0.3) {
        ribbon(path, lo, hi, off, width, kind);
        infoOf(path).solid++;
      }
    }
    const free = (s) => !solid.some(([x, y]) => s + dash > x - 1 && s < y + 1);
    for (let s = a + 1; s + dash <= b - 0.5; s += dash + space) {
      if (!free(s)) continue;
      ribbon(path, s, s + dash, off, width, kind);
      const info = infoOf(path);
      if (kind === 'centre') info.centre++;
      else info.lane++;
    }
  }

  const arrow = (path, s, off, kind = 'arrow') => {
    const half = 1.3;
    if (s - half < 0 || s + half > path.len) return;
    if (path.gaps.some((g) => (g.mask & 1) && g.b > s - half && g.a < s + half)) return;
    if (path.zebras.some((zb) => Math.abs(zb.s - s) < zb.depth / 2 + half + 0.3)) return;
    // Cabeza al frente (en el sentido de p): vértices en coordenadas (s, lateral).
    const pt = (ds, lateral) => {
      const p = pos(path, s + ds, off + lateral);
      return [p.x, surface(path, p.x, p.z, s + ds), p.z];
    };
    const w = 0.1;
    const neck = 0.3;
    emitter.quad(pt(-half, -w), pt(-half, w), pt(neck, w), pt(neck, -w), kind, path);
    emitter.quad(pt(neck, -0.38), pt(neck, 0.38), pt(half * 0.55, 0.38), pt(half * 0.55, -0.38), kind, path);
    const tip = pt(half, 0);
    emitter.tri(pt(half * 0.55, -0.38), pt(half * 0.55, 0.38), tip, kind, path);
    const tail = pt(-half, 0);
    const p = pos(path, s, off);
    plan.arrows.push({ path, road: path.road, s, off, x: p.x, z: p.z, tip, tail, ring: path.ring });
    infoOf(path).arrows++;
  };

  for (const path of paths) {
    const { road } = path;
    const layout = laneLayout(road);
    const kind = baseKind(road.k);
    const bare = Boolean(path.attr?.m) || path.ring;
    if (!bare && path.len > 2) {
      const dash = path.speed > 60 ? [3.5, 9] : [2, 5.5];
      const w = road.w;
      if (EDGED.has(kind) && w >= 5) {
        for (const side of [-1, 1]) {
          for (const [a, b] of subtract(path, 0.5, path.len - 0.5, side < 0 ? 2 : 4)) {
            ribbon(path, a, b, side * layout.edge, SIZES.edge, 'edge');
            infoOf(path).edge++;
          }
        }
      }
      if (layout.centre) {
        const solid = solidZones(path);
        const parts = subtract(path, 0.5, path.len - 0.5, 1);
        for (const [a, b] of parts) {
          if (layout.double) {
            // Cuatro carriles: separación de sentidos continua y doble.
            for (const side of [-0.15, 0.15]) ribbon(path, a, b, layout.separators[0] + side, SIZES.centre, 'centre');
            infoOf(path).centre++;
          } else {
            for (const off of layout.separators) dashed(path, a, b, off, SIZES.centre, 'centre', ...dash, solid);
          }
          for (const off of layout.dividers) dashed(path, a, b, off, SIZES.lane, 'lane', ...dash);
        }
      } else if (layout.oneWay) {
        for (const off of layout.dividers) for (const [a, b] of subtract(path, 0.5, path.len - 0.5, 1)) dashed(path, a, b, off, SIZES.lane, 'lane', ...dash);
      }
    }
    if (path.ring && layout.oneWay && !path.attr?.m && (knownLanes(road.lanes) || knownLanes(road.lanesForward))) {
      for (const off of layout.dividers) {
        for (const [a, b] of subtract(path, 0.3, path.len - 0.3, 1)) dashed(path, a, b, off, SIZES.lane, 'lane', 1.15, 2.8);
      }
    }
    // Flechas de sentido.
    if (road.o && path.len >= 12 && !road.b) {
      const every = path.ring ? 22 : path.rank >= 5 ? 110 : 60;
      const lanes = path.ring ? [layout.drive] : layout.centres;
      for (const [a, b] of subtract(path, 0, path.len, 1)) {
        if (b - a < 8) continue;
        let placed = false;
        for (let s = a + 5; s + 1.4 <= b - 1; s += every) {
          for (const off of lanes) arrow(path, s, off);
          placed = true;
        }
        if (!placed && b - a >= 6) for (const off of lanes) arrow(path, (a + b) / 2, off);
      }
    }
    // Pasos de peatones y líneas de detención.
    for (const zebra of path.zebras) drawZebra(path, zebra);
    for (const item of path.approaches) drawStop(path, item);
  }

  function drawZebra(path, zebra) {
    const half = path.width / 2 - 0.35;
    const [s0, s1] = [zebra.s - zebra.depth / 2, zebra.s + zebra.depth / 2];
    const bars = Math.max(3, Math.round((2 * half) / 0.9));
    const pitch = (2 * half) / bars;
    for (let k = 0; k < bars; k++) {
      const o = -half + pitch * (k + 0.5);
      const corner = (s, off) => {
        const p = pos(path, s, off);
        return [p.x, surface(path, p.x, p.z, s), p.z];
      };
      const w = pitch * 0.5;
      emitter.quad(corner(s0, o - w / 2), corner(s0, o + w / 2), corner(s1, o + w / 2), corner(s1, o - w / 2), 'zebra', path);
    }
    infoOf(path).zebras++;
  }

  function drawStop(path, item) {
    const edge = path.width / 2 - 0.2;
    // Solo el carril de quien entra: a la derecha de su sentido de marcha.
    const [a, b] = path.road.o ? [-edge, edge] : item.toward > 0 ? [0.15, edge] : [-edge, -0.15];
    const corner = (s, off) => {
      const p = pos(path, s, off);
      return [p.x, surface(path, p.x, p.z, s), p.z];
    };
    const s = item.s;
    if (item.type === 'stop') {
      emitter.quad(corner(s - 0.2, a), corner(s - 0.2, b), corner(s + 0.2, b), corner(s + 0.2, a), 'stop', path);
    } else {
      // Ceda: línea discontinua de trazos de 0,45 m.
      for (let o = a; o + 0.4 <= b + 0.01; o += 0.9) {
        const hi = Math.min(b, o + 0.45);
        emitter.quad(corner(s - 0.2, o), corner(s - 0.2, hi), corner(s + 0.2, hi), corner(s + 0.2, o), 'stop', path);
      }
    }
    infoOf(path).stops++;
  }

  // ----- 6. túneles -----
  for (const tunnel of world.tunnels) {
    const road = roads.find((r) => r.y && r.p[0][0] === tunnel.a[0] && r.p[0][1] === tunnel.a[1]);
    if (!road || road.k === 'footway') continue;
    const end = [tunnel.a[0] + tunnel.u[0] * tunnel.length, tunnel.a[1] + tunnel.u[1] * tunnel.length];
    // La acera de Gisbert ocupa el lado derecho: la calzada pintable acaba 0,9 m antes.
    const usable = tunnel.half * 2 - tunnel.kerb;
    const pseudo = { p: [tunnel.a, end], w: usable, k: road.k, n: road.n, o: road.o };
    const path = makePath(world, pseudo, { tunnel, shift: -tunnel.kerb / 2, width: usable });
    path.rank = rankOf(road);
    plan.tunnels.push(path);
    infoOf(path);
    const layout = laneLayout(pseudo);
    const margin = 0.6;
    if (EDGED.has(baseKind(road.k))) {
      for (const side of [-1, 1]) {
        ribbon(path, margin, path.len - margin, side * layout.edge, SIZES.edge, 'edge');
        infoOf(path).edge++;
      }
    }
    if (layout.centre) dashed(path, margin, path.len - margin, 0, SIZES.centre, 'centre', 2, 5.5);
  }

  // ----- 7. señales -----
  placeSigns();

  function placeSigns() {
    const signs = plan.signs;
    const taken = new Map();
    const tkey = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    const crowded = (x, z, r) => {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (const p of taken.get(`${Math.floor(x / 4) + dx},${Math.floor(z / 4) + dz}`) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < r) return true;
        }
      }
      return false;
    };
    const inTunnel = (x, z) => world.tunnels.some((t) => {
      const { s, side } = tunnelFrame(t, x, z);
      return s > -4 && s < t.length + 4 && Math.abs(side) < t.half + 3;
    });
    // lateral: +1 a la derecha del sentido de p, -1 a la izquierda. face: hacia dónde mira la placa (+1 con p, -1 contra p).
    function put(type, path, s, lateral, face, options = {}) {
      if (s < 0.5 || s > path.len - 0.5) return false;
      const d = tangent(path, s);
      const p = pos(path, s, lateral * (path.width / 2 + (options.gap ?? 0.55)));
      const { x, z } = p;
      if (world.buildingAt(x, z) || world.onRoad(x, z) || inTunnel(x, z)) return false;
      if (crowded(x, z, options.spacing ?? 1.6)) return false;
      const axis = pos(path, s, 0);
      const road = surface(path, axis.x, axis.z, s) + ROAD_LIFT;
      const ground = world.heightAt(x, z);
      if (ground < SEA_LIMIT + 0.2 || ground < road - 0.9 || ground > road + 1.3) return false;
      const y = Math.max(road - 0.1, ground - 0.1);
      const angle = Math.atan2(d[0] * face, d[1] * face);
      signs.push({ type, x, y, z, angle, scale: options.scale ?? 1, road: path.road });
      const key = tkey(x, z);
      if (!taken.has(key)) taken.set(key, []);
      taken.get(key).push([x, z]);
      return true;
    }

    // Stop y ceda en la línea de detención, a la derecha de quien llega.
    for (const item of plan.stops) {
      if (distance(item.node.x, item.node.z) > signRadius * 1.15) continue;
      const { toward } = item;
      put(item.type, item.path, item.s + toward * 0.3, toward, -toward, { spacing: 2.5 });
    }
    // Pasos de peatones: uno por sentido, a la derecha de quien se acerca.
    for (const zebra of plan.zebras) {
      if (distance(zebra.x, zebra.z) > signRadius) continue;
      const { path } = zebra;
      if (path.rank < 2 || path.road.w < 4) continue;
      put('peatones', path, zebra.s - zebra.depth / 2 - 0.3, 1, -1);
      if (!path.road.o) put('peatones', path, zebra.s + zebra.depth / 2 + 0.3, -1, 1);
    }
    // Sentidos únicos: obligatoria a la entrada y dirección prohibida a la salida.
    const onRing = (node) => node.inc.some((e) => e.path.ring);
    for (const path of paths) {
      const { road } = path;
      if (!road.o || path.ring || path.rank < 2 || path.rank > 4 || baseKind(road.k) !== road.k || path.len < 14) continue;
      if (distance(path.pts[0][0], path.pts[0][1]) > signRadius * 0.9) continue;
      const first = nodes.get(`${path.pts[0][0]},${path.pts[0][1]}`);
      const last = nodes.get(`${path.pts.at(-1)[0]},${path.pts.at(-1)[1]}`);
      if (first?.degree >= 3 && !onRing(first)) {
        const cut = path.gaps.filter((g) => g.a === 0).reduce((m, g) => Math.max(m, g.b), 0);
        put(hash(first.x, first.z) % 2 ? 'obligatoria' : 'sentidoUnico', path, cut + 1.5, 1, -1);
      }
      if (last?.degree >= 3 && !onRing(last)) {
        const cut = path.gaps.filter((g) => g.b === path.len).reduce((m, g) => Math.max(m, path.len - g.a), 0);
        // Para quien entre en sentido contrario: a su derecha, que es la izquierda de p, mirando al cruce.
        put('prohibida', path, path.len - cut - 1.5, -1, 1);
      }
    }
    // Límites de velocidad al empezar la calle, con una separación mínima.
    const speedAt = [];
    const speedNear = (x, z) => speedAt.some((p) => Math.hypot(p[0] - x, p[1] - z) < 70);
    const candidates = paths.filter((p) => p.len >= 40 && (p.rank >= 3 || p.attr?.s || p.road.w < 5.5) && !p.ring && distance(p.pts[0][0], p.pts[0][1]) < signRadius);
    candidates.sort((a, b) => b.rank - a.rank || distance(a.pts[0][0], a.pts[0][1]) - distance(b.pts[0][0], b.pts[0][1]));
    for (const path of candidates) {
      const ends = path.road.o ? ['start'] : ['start', 'end'];
      for (const end of ends) {
        const node = nodes.get(end === 'start' ? `${path.pts[0][0]},${path.pts[0][1]}` : `${path.pts.at(-1)[0]},${path.pts.at(-1)[1]}`);
        if (!node || node.degree < 2 || speedNear(node.x, node.z)) continue;
        // Si la calle sigue a la misma velocidad, no hace falta repetirla.
        const same = node.inc.some((e) => e.path !== path && e.path.speed === path.speed && baseKind(e.path.road.k) === baseKind(path.road.k) && node.degree === 2);
        if (same) continue;
        const forward = end === 'start' ? 1 : -1;
        const s = end === 'start' ? Math.min(12, path.len * 0.3) : path.len - Math.min(12, path.len * 0.3);
        if (put(speedType(path.speed), path, s, forward, -forward, { scale: path.rank >= 6 ? 1.3 : 1, spacing: 3 })) speedAt.push([node.x, node.z]);
      }
    }
    // Zona peatonal: en la calle que llega a una peatonal.
    let zones = 0;
    for (const road of roads) {
      if (road.k !== 'pedestrian' || zones >= 30) continue;
      for (const end of [road.p[0], road.p.at(-1)]) {
        const node = nodes.get(`${end[0]},${end[1]}`);
        if (!node || distance(node.x, node.z) > signRadius) continue;
        for (const e of node.inc) {
          const path = e.path;
          if (!path.marked || e.kind === 'pass' || (path.road.o && e.kind === 'start') || path.len < 14) continue;
          const toward = e.kind === 'end' ? 1 : -1;
          const s = e.kind === 'end' ? path.len - 5 : 5;
          if (put('zona', path, s, toward, -toward, { spacing: 30 })) zones++;
        }
      }
    }
  }

  plan.lines = lines;
  plan.nodes = nodes;
  plan.triangles = emitter.stats.tris + plan.signs.length * SIGN_TRIANGLES;
  return plan;
}

function defaultSpeed(road) {
  const kind = baseKind(road.k);
  if (kind === 'motorway') return 100;
  if (kind === 'trunk') return 80;
  if (kind === 'living_street') return 20;
  return road.w < 5.5 ? 30 : 50;
}

// ---------- mallas ----------

export function buildMarkings(world, marks, options = {}) {
  const plan = planMarkings(world, marks, options);
  const group = new THREE.Group();
  group.name = 'marcas viales';
  const material = new THREE.MeshLambertMaterial({
    color: '#dcdad0', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  for (const cell of plan.cells.values()) {
    const geometry = new THREE.BufferGeometry();
    const count = cell.pos.length / 3;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(cell.pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `pintura ${cell.key}`;
    // La pintura solo se ve de cerca: lejos, la celda entera se oculta.
    const lod = new THREE.LOD();
    lod.position.set(cell.cx, 0, cell.cz);
    lod.addLevel(mesh, 0);
    lod.addLevel(new THREE.Object3D(), NEAR);
    group.add(lod);
  }
  if (plan.signs.length) {
    group.add(buildSigns(plan.signs));
    // Los postes se ven: frenan a quien se salga de la calzada contra ellos.
    for (const s of plan.signs) world.addObstacle(s.x, s.z, 0.25);
  }
  group.userData.plan = plan;
  return group;
}
