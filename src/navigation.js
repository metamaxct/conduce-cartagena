// Navegación: puntos de interés, ruta por la red de calzadas (A*), cinta de chevrones pintada sobre la
// carretera, columna de luz en el destino, panel con la distancia y el tiempo, y el mapa a pantalla completa
// (navmap.js). La red, la ruta y los puntos no necesitan navegador: el panel y el mapa solo se crean si
// hay documento, y la geometría 3D no toca el renderizador.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT, tunnelFrame, tunnelFloor, TUNNEL_HEIGHT, isBikeway, isDrivable } from './world.js';
import { tourRoad, SIGHTS } from './tours.js';
import { createNavMap } from './navmap.js';
import { laneLayout, travelLanes } from './markings.js';
import { BUS_ROUTES } from './transport-data.js';

// ---------- utilidades ----------

export const normalize = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function fmtDistance(m) {
  if (m < 100) return `${Math.max(0, Math.round(m / 5) * 5)} m`;
  if (m < 950) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export function fmtTime(seconds) {
  if (seconds < 45) return 'menos de 1 min';
  const min = Math.max(1, Math.round(seconds / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

// ---------- red de calzadas ----------

// [peso del coste por metro, velocidad típica en m/s]. Las vías grandes «cuestan» menos, así que se prefieren;
// las peatonales y pistas solo valen si no hay otra cosa.
const CLASS = {
  motorway: [0.72, 25], trunk: [0.78, 20], primary: [0.85, 13.9], primary_link: [0.9, 11], secondary: [0.92, 12],
  secondary_link: [0.95, 10], tertiary: [1, 11], tertiary_link: [1, 9], unclassified: [1.05, 9], residential: [1.1, 8.3],
  living_street: [1.6, 5.5], pedestrian: [3, 3.5], track: [3, 4],
};
const classOf = (road) => CLASS[road.k] ?? [1.2, 8];
// El menor peso: la heurística (distancia en línea recta por esto) nunca sobrestima.
export const MIN_WEIGHT = Math.min(...Object.values(CLASS).map(([w]) => w));

const CELL = 30;
const SNAP_END = 1.5; // m: un extremo suelto más cerca que esto de otra calle se une a ella
const LEVEL_TOL = 1.5; // m: diferencia de altura máxima entre calles que se unen
const cellKey = (ix, iz) => ix * 100000 + iz;
const keyOf = (p) => `${p[0]},${p[1]}`;

function project(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  return { t, x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}

// La boca del túnel que dibuja esta calzada (world.tunnels guarda su primer punto).
const tunnelOf = (world, road) => (road.y ? world.tunnels.find((t) => t.a === road.p[0]) : undefined);

// Altura de la calzada en un punto: su perfil si lo tiene, la del túnel o el terreno.
export function roadLevel(world, road, x, z) {
  const tunnel = tunnelOf(world, road);
  if (tunnel) return tunnelFloor(tunnel, Math.max(0, Math.min(tunnel.length, tunnelFrame(tunnel, x, z).s)));
  return world.decks.own(road, x, z) ?? world.heightAt(x, z);
}

// Como city.js pinta la calzada: la que se prolonga por la boca de un túnel no trepa por el monte.
function pavement(world, x, z) {
  const y = world.heightAt(x, z);
  for (const tunnel of world.tunnels) {
    const { s, side } = tunnelFrame(tunnel, x, z);
    if (s <= 0 || s >= tunnel.length || Math.abs(side) > tunnel.half + 1) continue;
    const floor = tunnelFloor(tunnel, s);
    if (y > floor && y < floor + TUNNEL_HEIGHT) return floor;
  }
  return Math.max(y, SEA_LIMIT);
}

// La superficie que se ve de una calzada concreta (no la del puente o la calle que pase por encima o por debajo).
export function surfaceY(world, road, x, z) {
  const tunnel = tunnelOf(world, road);
  if (tunnel) return tunnelFloor(tunnel, Math.max(0, Math.min(tunnel.length, tunnelFrame(tunnel, x, z).s)));
  const y = pavement(world, x, z);
  const own = world.decks.own(road, x, z);
  const deck = world.decks.at(x, z, own);
  return deck && (own !== undefined || y > deck.y - 1.5) ? Math.max(y, deck.y) : y;
}

// Un nudo por vértice, unidos los extremos sueltos que casi tocan otra calle y partidos los tramos que se cruzan
// a la misma altura sin compartir vértice. Los túneles, los puentes y lo que pasa por encima de ellos nunca se
// unen a lo que cruzan. Respeta los sentidos únicos (road.o === 1, en el orden de road.p) y solo deja la red
// desde la que se puede ir a cualquier otro sitio y volver (la que contiene la salida).
const roadForBike = (road) => !['no', 'private'].includes(road.cycleAccess)
  && !['motorway', 'motorway_link'].includes(road.k)
  && (tourRoad(road) || isBikeway(road) || (!road.t && (road.k === 'cycleway' ||
    (['pedestrian', 'path', 'footway'].includes(road.k) && ['yes', 'designated', 'permissive'].includes(road.cycleAccess)))));
const WALK_PATHS = new Set(['footway', 'pedestrian', 'path', 'steps']);
const roadForWalk = (road) => !road.t && !['no', 'private'].includes(road.footAccess ?? road.access)
  && !/^(motorway|trunk)(?:_link)?$/.test(road.k)
  && (WALK_PATHS.has(road.k) || isBikeway(road) || isDrivable(road));
const navigationMode = (car) => car?.spec?.water || car?.spec?.fly || car?.air ? null
  : car?.spec?.walking ? 'walk' : car?.spec?.bike ? 'bike' : 'motor';

export function createNavGraph(world, { mode = 'motor' } = {}) {
  const roads = world.data.roads.filter(mode === 'walk' ? roadForWalk : mode === 'bike' ? roadForBike : tourRoad);
  const ids = new Map();
  const X = [];
  const Z = [];
  const node = (x, z) => {
    const key = `${x},${z}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = X.length;
      ids.set(key, id);
      X.push(x);
      Z.push(z);
    }
    return id;
  };

  const segs = [];
  const degree = new Map();
  for (const road of roads) {
    road.p.forEach((p, i) => degree.set(keyOf(p), (degree.get(keyOf(p)) ?? 0) + (i === 0 || i === road.p.length - 1 ? 1 : 2)));
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      if (a[0] !== b[0] || a[1] !== b[1]) segs.push({ road, a, b, cuts: [] });
    }
  }
  const grid = new Map();
  segs.forEach((s, id) => {
    const pad = 2;
    for (let ix = Math.floor((Math.min(s.a[0], s.b[0]) - pad) / CELL); ix <= Math.floor((Math.max(s.a[0], s.b[0]) + pad) / CELL); ix++) {
      for (let iz = Math.floor((Math.min(s.a[1], s.b[1]) - pad) / CELL); iz <= Math.floor((Math.max(s.a[1], s.b[1]) + pad) / CELL); iz++) {
        const k = cellKey(ix, iz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(id);
      }
    }
  });
  const level = (road) => !road.y && !road.span && !road.b;
  const cut = (s, t, x, z) => s.cuts.push({ t, x, z });

  // Cruces entre tramos de calles distintas sin vértice en común.
  const seen = new Set();
  for (const list of grid.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [p, q] = [list[i], list[j]];
        const pair = p * 1e6 + q;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const A = segs[p];
        const B = segs[q];
        if (A.road === B.road || !level(A.road) || !level(B.road)) continue;
        const r = [A.b[0] - A.a[0], A.b[1] - A.a[1]];
        const s = [B.b[0] - B.a[0], B.b[1] - B.a[1]];
        const den = r[0] * s[1] - r[1] * s[0];
        if (Math.abs(den) < 1e-9) continue;
        const t = ((B.a[0] - A.a[0]) * s[1] - (B.a[1] - A.a[1]) * s[0]) / den;
        const u = ((B.a[0] - A.a[0]) * r[1] - (B.a[1] - A.a[1]) * r[0]) / den;
        if (t <= 0.001 || t >= 0.999 || u <= 0.001 || u >= 0.999) continue;
        const x = Math.round((A.a[0] + r[0] * t) * 100) / 100;
        const z = Math.round((A.a[1] + r[1] * t) * 100) / 100;
        if (Math.abs(roadLevel(world, A.road, x, z) - roadLevel(world, B.road, x, z)) > LEVEL_TOL) continue;
        cut(A, t, x, z);
        cut(B, u, x, z);
      }
    }
  }

  // Extremos sueltos pegados a otra calle (menos de SNAP_END metros y a la misma altura).
  const links = [];
  for (const road of roads) {
    if (!level(road)) continue;
    for (const atStart of [true, false]) {
      const e = atStart ? road.p[0] : road.p.at(-1);
      if (degree.get(keyOf(e)) !== 1) continue;
      let best = null;
      for (const id of grid.get(cellKey(Math.floor(e[0] / CELL), Math.floor(e[1] / CELL))) ?? []) {
        const s = segs[id];
        if (s.road === road || !level(s.road)) continue;
        const hit = project(e[0], e[1], s.a, s.b);
        if (hit.d <= SNAP_END && (!best || hit.d < best.hit.d)) best = { s, hit };
      }
      if (!best) continue;
      const { s, hit } = best;
      if (Math.abs(roadLevel(world, road, e[0], e[1]) - roadLevel(world, s.road, hit.x, hit.z)) > LEVEL_TOL) continue;
      let to;
      if (hit.t < 0.001) to = node(...s.a);
      else if (hit.t > 0.999) to = node(...s.b);
      else {
        const x = Math.round(hit.x * 100) / 100;
        const z = Math.round(hit.z * 100) / 100;
        cut(s, hit.t, x, z);
        to = node(x, z);
      }
      const from = node(...e);
      if (from !== to) links.push({ road, atStart, from, to });
    }
  }

  const edges = [];
  const addEdge = (a, b, road) => {
    if (a === b) return;
    const len = Math.hypot(X[b] - X[a], Z[b] - Z[a]);
    const [weight, speed] = classOf(road);
    const walking = mode === 'walk';
    const footway = WALK_PATHS.has(road.k);
    edges.push({ id: edges.length, a, b, len, road, oneway: !walking && Boolean(road.o),
      cost: len * (walking ? (footway ? 1 : 1.65) : weight),
      speed: walking ? 1.4 : mode === 'bike' ? Math.min(speed, 25 / 3.6) : speed, link: false });
    return edges.at(-1);
  };
  for (const s of segs) {
    const chain = [node(...s.a), ...s.cuts.sort((p, q) => p.t - q.t).map((c) => node(c.x, c.z)), node(...s.b)];
    for (let i = 1; i < chain.length; i++) addEdge(chain[i - 1], chain[i], s.road);
  }
  for (const { road, atStart, from, to } of links) {
    // El conector sigue el sentido de la calle suelta: sale de ella por su final o entra por su principio.
    const edge = atStart ? addEdge(to, from, road) : addEdge(from, to, road);
    if (edge) edge.link = true;
  }

  const n = X.length;
  const out = Array.from({ length: n }, () => []);
  const back = Array.from({ length: n }, () => []);
  edges.forEach((edge, id) => {
    out[edge.a].push({ to: edge.b, id });
    back[edge.b].push({ to: edge.a, id });
    if (!edge.oneway) {
      out[edge.b].push({ to: edge.a, id });
      back[edge.a].push({ to: edge.b, id });
    }
  });
  const { start } = world.data;
  let seed = -1;
  let near = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(X[i] - start.x, Z[i] - start.z);
    if (d < near && out[i].length && back[i].length) [near, seed] = [d, i];
  }
  const reach = (list) => {
    const mark = new Uint8Array(n);
    mark[seed] = 1;
    const stack = [seed];
    while (stack.length) {
      for (const { to } of list[stack.pop()]) {
        if (!mark[to]) {
          mark[to] = 1;
          stack.push(to);
        }
      }
    }
    return mark;
  };
  const forward = reach(out);
  const reverse = reach(back);
  const alive = new Uint8Array(n);
  for (let i = 0; i < n; i++) alive[i] = forward[i] && reverse[i] ? 1 : 0;
  const kept = edges.filter((e) => alive[e.a] && alive[e.b]);

  const edgeGrid = new Map();
  for (const edge of kept) {
    const [ax, az, bx, bz] = [X[edge.a], Z[edge.a], X[edge.b], Z[edge.b]];
    for (let ix = Math.floor(Math.min(ax, bx) / CELL); ix <= Math.floor(Math.max(ax, bx) / CELL); ix++) {
      for (let iz = Math.floor(Math.min(az, bz) / CELL); iz <= Math.floor(Math.max(az, bz) / CELL); iz++) {
        const k = cellKey(ix, iz);
        if (!edgeGrid.has(k)) edgeGrid.set(k, []);
        edgeGrid.get(k).push(edge);
      }
    }
  }

  // El punto de la red más cercano a (x, z). `tunnel` (true/false) y `level` (la altura de quien pregunta) separan
  // el túnel de la calle de encima y el puente de lo que pasa por debajo; sin acierto se admite cualquier calle.
  function nearest(x, z, { tunnel, level: at, within = Infinity } = {}) {
    const find = (accepts) => {
      const cx = Math.floor(x / CELL);
      const cz = Math.floor(z / CELL);
      let best = null;
      const checked = new Set();
      for (let r = 0; r <= 40; r++) {
        for (let ix = cx - r; ix <= cx + r; ix++) {
          for (let iz = cz - r; iz <= cz + r; iz++) {
            if (Math.max(Math.abs(ix - cx), Math.abs(iz - cz)) !== r) continue;
            for (const edge of edgeGrid.get(cellKey(ix, iz)) ?? []) {
              if (checked.has(edge)) continue;
              checked.add(edge);
              const hit = project(x, z, [X[edge.a], Z[edge.a]], [X[edge.b], Z[edge.b]]);
              if ((!best || hit.d < best.d) && accepts(edge, hit)) best = { ...hit, edge };
            }
          }
        }
        if (best && best.d <= r * CELL) break;
      }
      return best;
    };
    const strict = (edge, hit) => {
      if (tunnel !== undefined && Boolean(edge.road.y) !== tunnel) return false;
      return at === undefined || Math.abs(roadLevel(world, edge.road, hit.x, hit.z) - at) <= 4;
    };
    const best = (tunnel === undefined && at === undefined ? null : find(strict)) ?? find(() => true);
    return best && best.d <= within ? best : null;
  }

  return { X, Z, edges: kept, all: edges, out, alive, nearest, nodeCount: n, world };
}

// ---------- A* ----------

class Heap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(priority, value) {
    const items = this.items;
    let i = items.length;
    items.push([priority, value]);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (items[up][0] <= priority) break;
      items[i] = items[up];
      i = up;
    }
    items[i] = [priority, value];
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      let i = 0;
      for (;;) {
        let k = i * 2 + 1;
        if (k >= items.length) break;
        if (k + 1 < items.length && items[k + 1][0] < items[k][0]) k++;
        if (items[k][0] >= last[0]) break;
        items[i] = items[k];
        i = k;
      }
      items[i] = last;
    }
    return top;
  }
}

const UTURN = 25; // m de coste por dar la vuelta donde se está

// Ruta de menor coste entre dos puntos de la red (los que devuelve graph.nearest). `heading` es el rumbo de quien
// sale: salir en contra de él cuesta un cambio de sentido. Devuelve null si no hay camino.
export function findRoute(graph, from, to, { heading } = {}) {
  const { X, Z, out } = graph;
  const n = X.length;
  const cost = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const via = new Int32Array(n).fill(-1);
  // `out` guarda el número de cada arista dentro de graph.all.
  const all = graph.all;
  const allowed = (edge) => graph.alive[edge.a] && graph.alive[edge.b];
  const heap = new Heap();
  const offer = (node, c, p, e) => {
    if (c >= cost[node]) return;
    cost[node] = c;
    prev[node] = p;
    via[node] = e;
    heap.push(c + Math.hypot(X[node] - to.x, Z[node] - to.z) * MIN_WEIGHT, node);
  };

  const S = from;
  const G = to;
  const se = S.edge;
  const ge = G.edge;
  const ahead = heading === undefined ? 0 : Math.sin(heading) * (X[se.b] - X[se.a]) + Math.cos(heading) * (Z[se.b] - Z[se.a]);
  const against = (towardB) => (heading === undefined ? 0 : (towardB ? ahead < 0 : ahead > 0) ? UTURN : 0);
  offer(se.b, (1 - S.t) * se.cost + against(true), -1, se.id);
  if (!se.oneway) offer(se.a, S.t * se.cost + against(false), -1, se.id);

  // Cómo se llega al punto final desde cada extremo de su tramo.
  const goalCost = new Map([[ge.a, G.t * ge.cost]]);
  if (!ge.oneway) goalCost.set(ge.b, (1 - G.t) * ge.cost);
  let best = Infinity;
  let end = -2;
  if (se === ge) {
    if (G.t >= S.t - 1e-9) [best, end] = [(G.t - S.t) * se.cost + against(true), -1];
    else if (!se.oneway) [best, end] = [(S.t - G.t) * se.cost + against(false), -1];
  }

  while (heap.size) {
    const [f, v] = heap.pop();
    if (f >= best) break;
    const c = cost[v];
    if (f > c + Math.hypot(X[v] - to.x, Z[v] - to.z) * MIN_WEIGHT + 1e-6) continue;
    if (goalCost.has(v) && c + goalCost.get(v) < best) [best, end] = [c + goalCost.get(v), v];
    for (const link of out[v]) {
      const edge = all[link.id];
      if (allowed(edge)) offer(link.to, c + edge.cost, v, link.id);
    }
  }
  if (end === -2) return null;

  // Puntos de la ruta y la calzada de cada tramo (null para el hueco entre el coche y la red).
  const nodes = [];
  for (let v = end; v >= 0; v = prev[v]) nodes.unshift(v);
  const points = [[S.x, S.z]];
  const roads = [];
  const directions = [];
  const speeds = [];
  const push = (x, z, edge) => {
    const last = points.at(-1);
    if (Math.hypot(x - last[0], z - last[1]) < 0.05) return;
    points.push([x, z]);
    roads.push(edge.road);
    directions.push((x - last[0]) * (X[edge.b] - X[edge.a]) + (z - last[1]) * (Z[edge.b] - Z[edge.a]) >= 0 ? 1 : -1);
    speeds.push(edge.speed);
  };
  if (end === -1) {
    push(G.x, G.z, se);
  } else {
    push(X[nodes[0]], Z[nodes[0]], se);
    for (let i = 1; i < nodes.length; i++) push(X[nodes[i]], Z[nodes[i]], all[via[nodes[i]]]);
    push(G.x, G.z, ge);
  }
  return makeRoute(points, roads, directions, speeds, best, G);
}

function makeRoute(points, roads, directions, speeds, cost, goal) {
  const cum = new Float64Array(points.length);
  let seconds = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    cum[i] = cum[i - 1] + len;
    seconds += len / speeds[i - 1];
  }
  return { points, roads, directions, speeds, cum, distance: cum.at(-1), seconds, cost, goal: { x: goal.x, z: goal.z, d: goal.d, road: goal.edge.road } };
}

// Punto de la ruta a s metros de su principio.
export function pointAt(route, s) {
  const { cum, points } = route;
  const value = Math.max(0, Math.min(route.distance, s));
  let lo = 0;
  let hi = points.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= value) lo = mid;
    else hi = mid - 1;
  }
  const len = cum[lo + 1] - cum[lo] || 1;
  const t = (value - cum[lo]) / len;
  const [a, b] = [points[lo], points[lo + 1]];
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, seg: lo, tx: (b[0] - a[0]) / len, tz: (b[1] - a[1]) / len };
}

// Dónde está (x, z) sobre la ruta: metros recorridos y separación. Busca desde el tramo `from` y hasta `span` metros
// por delante (sin límite si no se da), para no saltar a otro trozo que pase cerca.
export function locate(route, x, z, from = 0, span = Infinity) {
  const { points, cum } = route;
  let best = null;
  for (let i = Math.max(0, from); i < points.length - 1; i++) {
    if (cum[i] - cum[Math.max(0, from)] > span) break;
    const hit = project(x, z, points[i], points[i + 1]);
    if (!best || hit.d < best.d) best = { d: hit.d, seg: i, s: cum[i] + hit.t * (cum[i + 1] - cum[i]) };
  }
  return best;
}

// Segundos que faltan desde s metros, a la velocidad de cada calle sin pasar de `top` m/s.
export function timeLeft(route, s, top = Infinity) {
  let total = 0;
  const cap = Math.max(1, top * 0.85);
  for (let i = 0; i < route.points.length - 1; i++) {
    const a = Math.max(s, route.cum[i]);
    const b = route.cum[i + 1];
    if (b > a) total += (b - a) / Math.min(route.speeds[i], cap);
  }
  return total;
}

// ---------- puntos de interés ----------

import { FORT_STOPS, EXTRA_GUIDE_STOPS, GUIDE_APPROACHES } from './guide-text.js';
export const CATS = {
  audio: { name: 'Audioguía', color: '#62e8c7', glyph: '♫', rank: 1 },
  museo: { name: 'Museos', color: '#b07cff', glyph: 'M', rank: 3 },
  iglesia: { name: 'Iglesias', color: '#f2c230', glyph: 'I', rank: 3 },
  castillo: { name: 'Castillos y fuertes', color: '#e8743b', glyph: 'C', rank: 3 },
  faro: { name: 'Faros', color: '#ff5d73', glyph: 'F', rank: 3 },
  ruinas: { name: 'Ruinas romanas', color: '#d9a066', glyph: 'R', rank: 2 },
  estatua: { name: 'Estatuas y monumentos', color: '#5bc2a5', glyph: 'E', rank: 1 },
  edificio: { name: 'Edificios', color: '#6fa8ff', glyph: 'B', rank: 2 },
  deporte: { name: 'Deporte', color: '#7ed957', glyph: 'D', rank: 2 },
  parque: { name: 'Parques y monte', color: '#4fbf6b', glyph: 'V', rank: 2 },
  plaza: { name: 'Plazas', color: '#c9cfd6', glyph: 'P', rank: 0 },
  lugar: { name: 'Otros lugares', color: '#ffffff', glyph: '·', rank: 1 },
  bus: { name: 'Paradas de autobús', color: '#72c7f7', glyph: 'B', rank: 0 },
  calle: { name: 'Calles', color: '#c9cfd6', glyph: '·', rank: 0 },
};

const SIGHT_CATS = { teatro: 'ruinas', palacio: 'edificio', cavite: 'estatua', museonaval: 'museo', peral: 'estatua', arqua: 'museo', castillo: 'castillo', anfiteatro: 'ruinas', caridad: 'iglesia', aguirre: 'edificio', granhotel: 'edificio', punica: 'ruinas', ciega: 'ruinas' };

const GENERIC = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'en', 'san', 'santa', 'plaza', 'palacio', 'museo', 'iglesia', 'parroquia', 'castillo', 'fuerte', 'fortaleza', 'bateria', 'casa', 'calle', 'centro', 'real', 'torre', 'antiguo', 'antigua', 'cartagena', 'romano', 'romana']);
const words = (name) => normalize(name).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w));

function catOfName(name, tags = {}) {
  if (tags.tourism === 'museum' || /^Museo/i.test(name)) return 'museo';
  if (tags.man_made === 'lighthouse' || /^Faro/i.test(name)) return 'faro';
  if (tags.building === 'church' || tags.building === 'cathedral' || tags.historic === 'cathedral' || /Iglesia|Parroquia|Bas[ií]lica|Catedral|Ermita/i.test(name)) return 'iglesia';
  if (tags.historic === 'castle' || tags.historic === 'fort' || tags.military === 'bunker' || /Castillo|Fuerte|Fortaleza|Bater[ií]a|Baluarte|Torre de/i.test(name)) return 'castillo';
  if (/Estadio|Pabell[oó]n|Plaza de Toros/i.test(name)) return 'deporte';
  if (tags.historic === 'archaeological_site' || tags.historic === 'ruins' || /Anfiteatro|Teatro Romano|Muralla P[uú]nica|Foro|Decumano|Columnata/i.test(name)) return 'ruinas';
  if (tags.tourism === 'artwork' || ['memorial', 'monument', 'aircraft', 'wayside_cross', 'vehicle', 'ship'].includes(tags.historic)) return 'estatua';
  if (/Palacio|Casa |Mercado|Auditorio|Teatro|Gran Hotel|Puerta|Cuartel|Ascensor|Consistorial|Arsenal/i.test(name) || tags.tourism === 'attraction') return 'edificio';
  return null;
}

// Los destinos que se pueden elegir. Cada uno: { id, name, cat, x, z, fact?, rank }. Las fuentes van por orden de
// prioridad y se descarta lo que ya está (mismo nombre cerca, o mismo sitio con alguna palabra en común).
export function buildPois(world, detail, guideStops = []) {
  const pois = [];
  const add = (item) => {
    const poi = { rank: CATS[item.cat].rank, ...item };
    const names = new Set(words(poi.name));
    const dup = pois.some((q) => {
      const d = Math.hypot(q.x - poi.x, q.z - poi.z);
      if (d < 12) return true;
      if (normalize(q.name) === normalize(poi.name) && d < 250) return true;
      return d < 120 && words(q.name).some((w) => names.has(w));
    });
    if (!dup) pois.push(poi);
  };
  const buildings = world.data.buildings;
  const centre = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);

  for (const sight of SIGHTS) {
    let at = sight.at;
    if (sight.mark) {
      const mark = world.data.landmarks.find((m) => m.n === sight.mark);
      at = mark && [mark.x, mark.z];
    } else if (sight.building) {
      const ring = buildings.find((b) => b.id === sight.building)?.p;
      at = ring && centre(ring);
    }
    if (at) add({ id: `sight:${sight.id}`, name: sight.name, cat: sight.cat ?? SIGHT_CATS[sight.id] ?? 'lugar', x: at[0], z: at[1], fact: sight.fact, source: sight.source });
  }
  for (const m of world.data.landmarks) {
    const cat = /Faro/i.test(m.n) ? 'faro' : /Estadio|Polideportivo/i.test(m.n) ? 'deporte' : /^Parque de|Roldán/i.test(m.n) ? 'parque' : /Fuerte|Castillo/i.test(m.n) ? 'castillo' : /Escudo|Héroes/i.test(m.n) ? 'estatua' : /Teatro/i.test(m.n) ? 'ruinas' : /Cala|^Acceso /i.test(m.n) ? 'lugar' : 'edificio';
    add({ id: `mark:${m.n}`, name: m.n, cat: /^Decumano/.test(m.n) ? 'ruinas' : cat, x: m.x, z: m.z });
  }
  // El portillo de la senda de bici al Roldán: a él se llega en coche; de ahí se sube en bici (tecla 5).
  const senda = world.data.roads.find((r) => r.bike);
  if (senda) add({ id: 'senda:roldan', name: 'Senda del Roldán (portillo)', cat: 'parque', x: senda.p[0][0], z: senda.p[0][1], fact: 'Aquí acaba la pista para coches. La senda sube en bici, con pendientes de hasta el 10 %, hasta el mirador de la Batería de Roldán.' });
  for (const f of detail?.features ?? []) {
    const name = f.tags?.name;
    if (!name || f.tags.barrier || f.tags.man_made === 'crane' || /^(Linterna|Kopf|Eier)$/.test(name)) continue;
    const cat = catOfName(name, f.tags);
    if (!cat) continue;
    const at = f.p.length > 1 ? centre(f.p) : f.p[0];
    add({ id: f.id, name, cat, x: at[0], z: at[1] });
  }
  for (const b of buildings) {
    if (!b.n || b.gone) continue;
    const cat = catOfName(b.n);
    if (cat && cat !== 'edificio') add({ id: b.id, name: b.n, cat, x: centre(b.p)[0], z: centre(b.p)[1] });
    else if (cat && /Palacio|Mercado|Auditorio|Casa Zapata|Consistorial|Puerta/i.test(b.n)) add({ id: b.id, name: b.n, cat, x: centre(b.p)[0], z: centre(b.p)[1] });
  }
  // Plazas: el punto de la calle con ese nombre más cercano al centro de sus vértices.
  const squares = new Map();
  for (const road of world.data.roads) if (/^Plaza /.test(road.n ?? '')) squares.set(road.n, [...(squares.get(road.n) ?? []), ...road.p]);
  for (const [name, list] of squares) {
    const mean = [0, 1].map((k) => list.reduce((sum, p) => sum + p[k], 0) / list.length);
    const p = list.reduce((a, b) => (Math.hypot(b[0] - mean[0], b[1] - mean[1]) < Math.hypot(a[0] - mean[0], a[1] - mean[1]) ? b : a));
    add({ id: `plaza:${name}`, name, cat: 'plaza', x: p[0], z: p[1] });
  }
  const stops = new Map();
  for (const route of BUS_ROUTES) for (const stop of route.stops) stops.set(stop.id, { ...stop, line: route.line });
  for (const { id, name, p: [x, z], line } of stops.values()) {
    if (!world.data.limits?.some(([west, east, north, south]) => x >= west && x <= east && z >= north && z <= south)) continue;
    pois.push({ id: `bus:${id}`, name: `${name} (autobús ${line})`, cat: 'bus', x, z, rank: CATS.bus.rank,
      source: `https://www.openstreetmap.org/node/${id}` });
  }
  for (const p of guideStops.length ? [...guideStops, ...FORT_STOPS, ...EXTRA_GUIDE_STOPS] : []) {
    const {x,z} = GUIDE_APPROACHES[p.id] ?? p;
    pois.push({ id:'audio:'+p.id, name:'Audioguía · '+p.name, x,z, cat:'audio',rank:CATS.audio.rank });
  }
  return pois;
}

// Calles con nombre, para buscarlas: el punto medio de su tramo más largo.
export function buildStreets(world) {
  const byName = new Map();
  for (const road of world.data.roads) {
    if (!road.n || !tourRoad(road) || /^Plaza /.test(road.n)) continue;
    const len = road.p.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - road.p[i][0], p[1] - road.p[i][1]), 0);
    if (!byName.has(road.n) || byName.get(road.n).len < len) byName.set(road.n, { road, len });
  }
  return [...byName].map(([name, { road }]) => {
    const p = road.p[Math.floor(road.p.length / 2)];
    return { id: `calle:${name}`, name, cat: 'calle', x: p[0], z: p[1], rank: 0 };
  });
}

// ---------- cinta de chevrones ----------

// `lift` va sobre lo que city.js levanta la calzada (0,22 el asfalto; menos las sendas y calles peatonales).
const PAVING = { pedestrian: 0.14, footway: 0.1, path: 0.08, steps: 0.12, cycleway: 0.12 };
const RIBBON = { spacing: 7, length: 3.4, half: 1.7, thick: 0.65, lift: 0.18, ahead: 600, behind: 12, colour: '#12e0ff' };

// Todos los chevrones de la ruta, en orden, con su posición en metros desde el principio: la geometría se calcula una
// vez por ruta y en cada fotograma solo se elige el trozo que se dibuja (setDrawRange).
export function buildChevrons(world, route) {
  const marks = [];
  const positions = [];
  for (let s = 3; s < route.distance - 1; s += RIBBON.spacing) {
    const here = pointAt(route, s);
    const road = route.roads[here.seg];
    if (!road) continue;
    const before = pointAt(route, s - 1.5);
    const after = pointAt(route, s + 1.5);
    let tx = after.x - before.x;
    let tz = after.z - before.z;
    const norm = Math.hypot(tx, tz) || 1;
    tx /= norm;
    tz /= norm;
    const nx = -tz;
    const nz = tx;
    const footPath = isBikeway(road) || ['cycleway', 'path', 'footway', 'pedestrian', 'steps'].includes(road.k);
    const walking = route.mode === 'walk';
    const offset = footPath ? 0 : walking ? road.w / 2 + 0.65 : travelLanes(road, route.directions?.[here.seg])[0];
    const wide = Math.max(0.25, Math.min(walking ? 0.45 : 1.05, (footPath ? road.w : laneLayout(road).width) * 0.35));
    const { length: L, thick: T } = RIBBON;
    const spots = [
      [-L / 2, wide], [L / 2, 0], [-L / 2, -wide], // exterior: izquierda, punta, derecha
      [-L / 2 - T, wide], [L / 2 - T * 1.35, 0], [-L / 2 - T, -wide], // interior
    ];
    for (const [along, side] of spots) {
      const x = here.x + tx * along - here.tz * offset + nx * side;
      const z = here.z + tz * along + here.tx * offset + nz * side;
      positions.push(x, surfaceY(world, road, x, z) + (PAVING[road.k] ?? 0.22) + RIBBON.lift, z);
    }
    marks.push(s);
  }
  const index = new Uint32Array(marks.length * 12);
  marks.forEach((_, k) => index.set([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4].map((v) => v + k * 6), k * 12));
  return { marks, positions: new Float32Array(positions), index };
}

// Primer chevrón desde `from` metros y cuántos entran hasta `to`.
export function chevronRange(marks, from, to) {
  const first = (value) => {
    let lo = 0;
    let hi = marks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (marks[mid] < value) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const a = first(from);
  return { first: a, count: Math.max(0, first(to) - a) };
}

function beacon(colour) {
  const group = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const core = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false });
  const solid = new THREE.MeshBasicMaterial({ color: colour, fog: false });
  const tall = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 260, 20, 1, true), glow);
  tall.position.y = 130;
  const thin = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 260, 10, 1, true), core);
  thin.position.y = 130;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.22, 8, 40).rotateX(Math.PI / 2), solid);
  ring.position.y = 0.3;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.2), solid);
  group.add(tall, thin, ring, gem);
  group.visible = false;
  for (const mesh of group.children) mesh.frustumCulled = false;
  return { group, gem };
}

// ---------- controlador ----------

const OFF_ROUTE = 25; // m
const ARRIVED = 25; // m
const REPLAN_EVERY = 1; // s

// options: doc (null en las pruebas: sin panel, tecla ni mapa), detail (data/detail.json).
export function createNavigation(world, { detail, doc = globalThis.document, guideStops = [] } = {}) {
  const graph = createNavGraph(world);
  let bikeGraph;
  let walkGraph;
  const graphFor = (mode) => mode === 'walk' ? (walkGraph ??= createNavGraph(world, { mode }))
    : mode === 'bike' ? (bikeGraph ??= createNavGraph(world, { mode })) : graph;
  const pois = buildPois(world, detail, guideStops);
  const streets = buildStreets(world);

  const group = new THREE.Group();
  group.name = 'navegacion';
  const ribbonMaterial = new THREE.MeshBasicMaterial({
    color: RIBBON.colour, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const ribbon = new THREE.Mesh(new THREE.BufferGeometry(), ribbonMaterial);
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 6;
  ribbon.visible = false;
  const mark = beacon(RIBBON.colour);
  group.add(ribbon, mark.group);

  let dest = null;
  let route = null;
  let chevrons = null;
  let seg = 0;
  let along = 0;
  let top = 12;
  let notice = null;
  let clock = 0;
  let nextPlan = 0;
  let lastCar = null;
  let drawn = [-1, -1];
  let hud = null;
  let screen = null;

  const snapCar = (net, car) => net.nearest(car.x, car.z, { tunnel: Boolean(car.tunnel), level: car.level });
  const heading = (car) => (Math.abs(car.speed ?? 0) > 1 ? car.heading : undefined);

  // Una ruta sin cambiar nada: para ver el recorrido en el mapa antes de aceptar.
  function preview(target, car = lastCar) {
    const mode = navigationMode(car);
    if (!car || !mode) return null;
    const net = graphFor(mode);
    const goal = net.nearest(target.x, target.z);
    const start = snapCar(net, car);
    const result = goal && start ? findRoute(net, start, goal, { heading: heading(car) }) : null;
    if (result) result.mode = mode;
    return result;
  }

  function setRoute(next, car) {
    route = next;
    chevrons = null;
    seg = 0;
    along = 0;
    drawn = [-1, -1];
    if (!route) {
      ribbon.visible = false;
      return;
    }
    // Si el coche no está en la calzada, el primer tramo lo une con ella y no se pinta.
    const gap = Math.hypot(route.points[0][0] - car.x, route.points[0][1] - car.z);
    if (gap > 3) {
      route.points.unshift([car.x, car.z]);
      route.roads.unshift(null);
      route.directions.unshift(0);
      route.speeds.unshift(3);
      route.cum = Float64Array.from([0, ...route.cum.map((v) => v + gap)]);
      route.distance += gap;
    }
    chevrons = buildChevrons(world, route);
    ribbon.geometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(chevrons.positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(chevrons.index, 1));
    ribbon.geometry = geometry;
    ribbon.visible = true;
    showAhead();
  }

  // Solo se dibujan los chevrones de los próximos metros (y unos pocos de los últimos).
  function showAhead() {
    const { first, count } = chevronRange(chevrons.marks, along - RIBBON.behind, along + RIBBON.ahead);
    if (first !== drawn[0] || count !== drawn[1]) {
      drawn = [first, count];
      ribbon.geometry.setDrawRange(first * 12, count * 12);
    }
  }

  function placeBeacon() {
    mark.group.visible = Boolean(dest);
    if (!dest) return;
    const at = route?.goal ?? dest;
    // La columna va en el sitio elegido si la calzada acaba cerca; si no, en el final de la calzada.
    const spot = route && Math.hypot(dest.x - at.x, dest.z - at.z) > 80 ? at : dest;
    mark.group.position.set(spot.x, Math.max(world.groundAt(spot.x, spot.z), SEA_LIMIT) + 0.25, spot.z);
  }

  function go(target, car = lastCar) {
    if (!car) return false;
    const found = preview(target, car);
    if (!found) {
      notice = { text: `No hay itinerario hasta ${target.name} con el modo actual.`, left: 5 };
      refresh();
      return false;
    }
    dest = { ...target };
    setRoute(found, car);
    notice = null;
    nextPlan = clock + REPLAN_EVERY;
    placeBeacon();
    refresh();
    return true;
  }

  function cancel(text) {
    if (!dest && text) return;
    dest = null;
    setRoute(null);
    placeBeacon();
    notice = text ? { text, left: 6 } : null;
    refresh();
  }

  function replan(car) {
    nextPlan = clock + REPLAN_EVERY;
    const found = preview(dest, car);
    if (!found) {
      cancel('Se ha perdido la ruta: no hay camino desde aquí.');
      return;
    }
    setRoute(found, car);
    placeBeacon();
  }

  // ---- panel ----
  function describe(car) {
    if (notice) return { title: notice.text, info: '', cancel: false };
    if (!dest || !route) return null;
    const left = Math.max(0, route.distance - along);
    return { title: dest.name, info: `${fmtDistance(left)} · ${fmtTime(timeLeft(route, along, top))}`, cancel: true, car };
  }

  let lastView = '';
  function refresh() {
    if (!hud) return;
    const view = describe(lastCar);
    const text = view ? `${view.title}|${view.info}|${view.cancel}` : '';
    if (text === lastView) return;
    lastView = text;
    hud.root.hidden = !view;
    if (!view) return;
    hud.name.textContent = view.title;
    hud.info.textContent = view.info;
    hud.cancel.hidden = !view.cancel;
  }

  // ---- fotograma ----
  function update(dt, car, vehicleTop) {
    clock += dt;
    lastCar = car;
    if (vehicleTop) top = vehicleTop;
    if (notice && (notice.left -= dt) <= 0) {
      notice = null;
      refresh();
    }
    if (!dest || !route) return;
    if (route.mode !== navigationMode(car)) {
      replan(car);
      refresh();
      return;
    }
    let here = locate(route, car.x, car.z, Math.max(0, seg - 3), along - route.cum[Math.max(0, seg - 3)] + 150);
    if (!here || here.d > OFF_ROUTE) here = locate(route, car.x, car.z);
    if (!here || here.d > OFF_ROUTE) {
      // Fuera de la ruta: se calcula otra desde donde está, como mucho una vez por segundo.
      if (clock >= nextPlan) replan(car);
      refresh();
      return;
    }
    seg = here.seg;
    along = here.s;
    if (route.distance - along < ARRIVED && Math.hypot(car.x - route.goal.x, car.z - route.goal.z) < ARRIVED + 10) {
      const name = dest.name;
      cancel(`Has llegado: ${name}.`);
      return;
    }
    if (chevrons) showAhead();
    ribbonMaterial.opacity = 0.8 + Math.sin(clock * 5) * 0.15;
    mark.gem.position.y = 14 + Math.sin(clock * 2.5) * 1.2;
    mark.gem.rotation.y = clock * 1.4;
    refresh();
  }

  // Ruta y destino en el minimapa (norte arriba, coche en el centro).
  function drawMinimap(g, car, scale) {
    if (!dest || !route) return;
    const { width, height } = g.canvas;
    const px = (x) => width / 2 + (x - car.x) * scale;
    const pz = (z) => height / 2 + (z - car.z) * scale;
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const draw = (colour, lineWidth) => {
      g.strokeStyle = colour;
      g.lineWidth = lineWidth;
      g.beginPath();
      g.moveTo(px(car.x), pz(car.z));
      for (let i = seg + 1; i < route.points.length; i++) g.lineTo(px(route.points[i][0]), pz(route.points[i][1]));
      g.stroke();
    };
    draw('#0c1620', 6);
    draw(RIBBON.colour, 3.5);
    const dx = (route.goal.x - car.x) * scale;
    const dz = (route.goal.z - car.z) * scale;
    const k = Math.min(1, (width / 2 - 11) / (Math.hypot(dx, dz) || 1));
    g.fillStyle = RIBBON.colour;
    g.strokeStyle = '#0c1620';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(width / 2 + dx * k, height / 2 + dz * k, 6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  const api = {
    group, graph, pois, streets, cats: CATS, update, drawMinimap, preview, go, cancel, fmtDistance, fmtTime,
    // Punto de la red para un clic cualquiera sobre el mapa, con el nombre de su calle.
    snap(x, z, within = Infinity) {
      const hit = graphFor(navigationMode(lastCar)).nearest(x, z, { within });
      return hit && { x: hit.x, z: hit.z, d: hit.d, name: hit.edge.road.n ?? null, road: hit.edge.road };
    },
    toggleMap() { return screen ? screen.toggle() : false; },
    get open() { return Boolean(screen?.isOpen); },
    get screen() { return screen; },
    get active() { return Boolean(dest && route); },
    get destination() { return dest; },
    get route() { return route; },
    get remaining() { return route ? Math.max(0, route.distance - along) : null; },
    get along() { return along; },
    get chevrons() { return chevrons; },
    get ribbon() { return ribbon; },
    get beacon() { return mark.group; },
    get car() { return lastCar; },
    get message() { return describe(lastCar); },
  };

  if (doc?.getElementById('map-screen')) {
    hud = { root: doc.getElementById('nav'), name: doc.getElementById('nav-name'), info: doc.getElementById('nav-info'), cancel: doc.getElementById('nav-cancel') };
    if (hud.root) {
      hud.cancel.addEventListener('click', () => { cancel(); hud.cancel.blur(); });
    } else hud = null;
    screen = createNavMap(doc, api);
    doc.getElementById('map-open')?.addEventListener('click', () => screen.toggle());
    doc.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target?.closest?.('input, textarea, select, [contenteditable], dialog')) return;
      if (event.code === 'KeyN') screen.toggle();
      else if (event.code === 'KeyX' && dest) cancel('Ruta cancelada.');
    });
  }
  return api;
}
