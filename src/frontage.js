// Decide en qué lado de cada edificio va su foto de fachada. Sin gráficos.
import { pointInRing } from './world.js';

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

// El mejor frente: que dé a la calle citada, que dé a alguna calle y que sus
// proporciones se parezcan a las de la foto.
export function chooseFrontage(world, building, height, facade) {
  // La foto puede señalar sus lados: hace falta en las esquinas curvas, que son varios tramos cortos.
  if (facade.edges) return joined(building.p, facade.edges);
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
  return best;
}

// Marca qué lados llevan foto, para que no les crezcan balcones ni cornisas encima,
// y ajusta la altura del edificio a las plantas que se ven en la foto.
export function planFacades(world, facades, measured = {}) {
  const plan = [];
  const edges = new Set();
  for (const facade of facades) {
    const building = world.data.buildings[facade.building];
    if (!building) continue;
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
