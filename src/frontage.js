// Sitúa cada alzado en el tramo del edificio que aparece en su fotografía de referencia.
import { pointInRing, SEA_LIMIT } from './world.js';

const normalize = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const plain = (s) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/^(calle|plaza|paseo|avenida)( de la| de los| del| de)? /, '');

// Agrupa lados consecutivos casi alineados en un mismo frente.
export function frontages(ring) {
  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { i, a, b, length, angle: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }).filter((e) => e.length > 0.05);
  const bends = (p, q) => Math.abs(normalize(q.angle - p.angle)) > 0.22;
  // Empieza en una esquina para no partir un frente por el principio del anillo.
  const first = edges.findIndex((e, k) => bends(edges[(k + edges.length - 1) % edges.length], e));
  const ordered = [...edges.slice(Math.max(0, first)), ...edges.slice(0, Math.max(0, first))];
  const out = [];
  for (const edge of ordered) {
    const group = out.at(-1);
    if (group && !bends(group.edges[0], edge)) group.edges.push(edge);
    else out.push({ edges: [edge] });
  }
  for (const group of out) {
    group.length = group.edges.reduce((s, e) => s + e.length, 0);
    const a = group.edges[0].a;
    const b = group.edges.at(-1).b;
    const chord = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let ox = (b[1] - a[1]) / chord;
    let oz = -(b[0] - a[0]) / chord;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (pointInRing(mid[0] + ox * 0.3, mid[1] + oz * 0.3, ring)) {
      ox = -ox;
      oz = -oz;
    }
    Object.assign(group, { mid, out: [ox, oz] });
  }
  return out;
}

function joined(ring, indices) {
  const single = frontages(ring).flatMap((g) => g.edges);
  const edges = indices.map((i) => single.find((e) => e.i === i));
  const a = edges[0].a;
  const b = edges.at(-1).b;
  const chord = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let out = [(b[1] - a[1]) / chord, -(b[0] - a[0]) / chord];
  if (pointInRing(mid[0] + out[0] * 3, mid[1] + out[1] * 3, ring)) out = [-out[0], -out[1]];
  return { edges, length: edges.reduce((s, e) => s + e.length, 0), mid, out, score: 0 };
}

// Recorta un frente a un tramo de `width` metros centrado en la fracción `at` de su longitud:
// en manzanas largas la foto es de un solo edificio y no debe estirarse ni centrarse sin más.
function clipped(front, at, width) {
  if (!(width > 0) || width >= front.length - 0.2) return front;
  const s0 = Math.max(0, Math.min(front.length - width, at * front.length - width / 2));
  const s1 = s0 + width;
  const edges = [];
  let along = 0;
  for (const e of front.edges) {
    const from = Math.max(along, s0);
    const to = Math.min(along + e.length, s1);
    if (to - from > 0.05) {
      const point = (s) => [e.a[0] + (e.b[0] - e.a[0]) * ((s - along) / e.length), e.a[1] + (e.b[1] - e.a[1]) * ((s - along) / e.length)];
      edges.push({ ...e, a: point(from), b: point(to), length: to - from });
    }
    along += e.length;
  }
  if (!edges.length) return front;
  const a = edges[0].a;
  const b = edges.at(-1).b;
  return { ...front, edges, length: edges.reduce((s, e) => s + e.length, 0), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
}

// Alto que ocupa la foto (el mismo cálculo que buildingSpan en city.js, que arrastra los desniveles del solar):
// el recorte por `at` debe medir lo que la foto cubrirá de verdad. `photoHeight` (m) la limita a la parte baja.
function photoSpan(world, building, facade) {
  if (facade.photoHeight > 0) return facade.photoHeight;
  const ground = building.p.map(([x, z]) => Math.max(world.heightAt(x, z), SEA_LIMIT));
  const low = Math.min(...ground);
  const high = Math.max(...ground);
  const top = building.cave ? low + building.h : Math.max(ground.reduce((s, g) => s + g, 0) / ground.length + building.h, high + 2.5);
  return top - low;
}

// El mejor frente: que dé a la calle citada, que dé a alguna calle y que sus
// proporciones se parezcan a las de la foto.
export function chooseFrontage(world, building, height, facade) {
  // La foto puede señalar sus lados: hace falta en las esquinas curvas, que son varios tramos cortos.
  // `at` (0-1) la coloca a lo largo de ese frente, con el ancho que le toca por sus proporciones.
  // Si los lados citados ya no existen en el mapa, se elige el frente como si no se hubieran citado.
  if (facade.edges) {
    let front = null;
    try {
      front = joined(building.p, facade.edges);
    } catch {
      front = null;
    }
    if (front) return facade.at == null ? front : clipped(front, facade.at, photoSpan(world, building, facade) * facade.widthOverHeight);
  }
  let best = null;
  for (const front of frontages(building.p)) {
    if (front.length < 4) continue;
    const probe = [front.mid[0] + front.out[0] * 6, front.mid[1] + front.out[1] * 6];
    const road = world.nearestRoad(probe[0], probe[1], 2);
    const faces = road && road.d < 14;
    const named = facade.street && faces && plain(road.road.n) === plain(facade.street);
    const covered = world.buildingAt(front.mid[0] + front.out[0] * 2, front.mid[1] + front.out[1] * 2);
    const ratio = front.length / height / facade.widthOverHeight;
    const score = (named ? 6 : 0) + (faces ? 3 : 0) - (covered ? 8 : 0) - Math.abs(Math.log(ratio)) * 2 + Math.min(front.length, 40) / 40;
    if (!best || score > best.score) best = { ...front, score };
  }
  // También sin `edges`: `at` recorta el frente elegido al ancho de la foto.
  return best && facade.at != null ? clipped(best, facade.at, photoSpan(world, building, facade) * facade.widthOverHeight) : best;
}

// Reserva los lados modelados para evitar balcones o cornisas genéricos encima.
// Ajusta también la altura a las plantas que se ven en la referencia.
export function planFacades(world, facades, measured = {}) {
  const plan = [];
  const edges = new Set();
  for (const facade of facades) {
    const building = world.data.buildings[facade.building];
    if (!building || building.gone) continue;
    // La foto enseña cuántas plantas hay como mínimo; en palacios e iglesias son más altas.
    if (facade.floors > 0) {
      const monumental = /Consistorial|Palacio|Casino|Iglesia|Basílica|Catedral/i.test(facade.subject ?? '');
      const seen = facade.floors * (monumental ? 4.4 : 3.2) + 0.8;
      building.h = measured[facade.building] ? Math.max(building.h, seen) : seen;
    }
    const front = chooseFrontage(world, building, building.h, facade);
    if (!front) continue;
    for (const e of front.edges) edges.add(`${facade.building}:${e.i}`);
    plan.push({ facade, building, front });
  }
  world.photoEdges = edges;
  return plan;
}
