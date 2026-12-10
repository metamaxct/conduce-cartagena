// Reparte árboles, palmeras y farolas. Solo calcula posiciones, sin gráficos.
import { pointInRing, isDrivable, SEA_LIMIT, tunnelFrame } from './world.js';
import { PERAL } from './peral.js';
import { inSanFrancisco } from './san-francisco-plan.js';

// Secuencia pseudoaleatoria fija: la ciudad es igual en cada carga.
function sequence(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

// Libre si ni el punto ni su entorno a `margin` metros caen en una calzada.
function clearOfRoads(world, x, z, margin) {
  return [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(([dx, dz]) => !world.onRoad(x + dx, z + dz));
}

const isFree = (world, x, z) => world.heightAt(x, z) > SEA_LIMIT + 0.2 && !world.buildingAt(x, z) && !world.decks.at(x, z)?.bridge;

// Árboles cartografiados uno a uno en OpenStreetMap.
export function mappedTrees(world) {
  const random = sequence(5);
  return (world.data.extras?.trees ?? [])
    .filter(([x, z]) => isFree(world, x, z) && !world.onRoad(x, z))
    .map(([x, z, palm]) => ({ x, z, scale: 0.75 + random() * 0.45, palm: palm === 1 }));
}

const near = (list, x, z, d) => list.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < d * d);
const inTheatre = (world, x, z) => Boolean(world.data.extras?.theatre) && pointInRing(x, z, world.data.extras.theatre);

export function parkTrees(world, mapped = []) {
  const random = sequence(11);
  const out = [];
  for (const area of world.data.areas) {
    if (area.k !== 'park') continue;
    const xs = area.p.map((p) => p[0]);
    const zs = area.p.map((p) => p[1]);
    for (let x = Math.min(...xs) + 3; x < Math.max(...xs); x += 9) {
      for (let z = Math.min(...zs) + 3; z < Math.max(...zs); z += 9) {
        const px = x + (random() - 0.5) * 5;
        const pz = z + (random() - 0.5) * 5;
        // La isleta de la rotonda del submarino lleva su propio jardín (src/peral.js): ahí no hay árboles.
        if (Math.hypot(px - PERAL.x, pz - PERAL.z) < PERAL.rim) continue;
        if (!pointInRing(px, pz, area.p) || !isFree(world, px, pz) || !clearOfRoads(world, px, pz, 1.5) || near(mapped, px, pz, 8)) continue;
        out.push({ x: px, z: pz, scale: 0.75 + random() * 0.5, palm: random() < 0.2 });
      }
    }
  }
  return out;
}

// Puntos a un lado de las calles que cumplan el filtro, separados `every` metros.
function alongRoads(world, filter, every, offset, margin) {
  const out = [];
  const taken = new Set();
  for (const road of world.data.roads) {
    if (!isDrivable(road) || road.span || !filter(road)) continue;
    let carry = every / 2;
    let side = 1;
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1];
      const [bx, bz] = road.p[i];
      const len = Math.hypot(bx - ax, bz - az);
      for (; carry < len; carry += every) {
        const ux = (bx - ax) / len;
        const uz = (bz - az) / len;
        side = -side;
        const d = road.w / 2 + offset;
        const x = ax + ux * carry - uz * d * side;
        const z = az + uz * carry + ux * d * side;
        const cell = `${Math.round(x / 6)},${Math.round(z / 6)}`;
        // Junto a un muro de contención no hay dónde plantar nada.
        const drop = (world.decks.own(road, x, z) ?? 0) - world.heightAt(x, z);
        if (taken.has(cell) || drop > 0.8 || !isFree(world, x, z) || !clearOfRoads(world, x, z, margin)) continue;
        taken.add(cell);
        out.push({ x, z, angle: Math.atan2(ux, uz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
      carry -= len;
    }
  }
  return out;
}

// Palmeras en las avenidas del frente del puerto y farolas en las calles del centro.
export function streetPalms(world) {
  const front = /Alfonso XII|Muralla del Mar|Héroes de Cavite/i;
  return alongRoads(world, (r) => front.test(r.n ?? ''), 13, 2.2, 1.2).map((p, i) => ({ ...p, scale: 0.9 + (i % 5) * 0.06, palm: true }));
}

export function streetLamps(world, radius = 550) {
  const inCenter = (r) => r.n === 'Calle Capitanes Ripoll' || r.p.some(([x, z]) => Math.hypot(x, z) < radius);
  return alongRoads(world, inCenter, 22, 0.7, 0.4);
}

export function placeFurniture(world, { trees: surveyed = [], manages = () => false, halfLane = (road) => road.w / 2 } = {}) {
  const mapped = mappedTrees(world).filter(({ x, z }) => !manages(x, z));
  // Los alcorques pueden estar sobre un paseo peatonal cartografiado, pero no en una calzada.
  const planted = surveyed.filter(({ x, z }) => {
    if (!isFree(world, x, z)) return false;
    const hit = world.nearestRoad(x, z, 0);
    return !hit || hit.road.k === 'pedestrian' || hit.d > halfLane(hit.road) + 0.35;
  });
  mapped.push(...planted);
  const added = [...parkTrees(world, mapped), ...streetPalms(world).filter((p) => !near(mapped, p.x, p.z, 6))]
    .filter(({ x, z }) => !manages(x, z));
  // En un paso encajado no hay sitio: quedarían clavados en el muro o encima del hueco.
  const inCut = ({ x, z }) => world.tunnels.some((tunnel) => {
    if (!tunnel.open) return false;
    const { s, side } = tunnelFrame(tunnel, x, z);
    return s > -2 && s < tunnel.length + 16 && Math.abs(side) < tunnel.half + 2.5;
  });
  const onStatue = ({ x, z }) => (world.statueSpots ?? []).some((s) => Math.hypot(s.x - x, s.z - z) < 2.5);
  const outside = (item) => !inTheatre(world, item.x, item.z) && !inCut(item) && !onStatue(item);
  const trees = [...mapped, ...added].filter((item) => outside(item) && !inSanFrancisco(item.x, item.z));
  const lamps = streetLamps(world).filter(outside);
  for (const t of trees) world.addObstacle(t.x, t.z, 0.45);
  for (const l of lamps) world.addObstacle(l.x, l.z, 0.25);
  return { trees, lamps };
}
