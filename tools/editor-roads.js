import { laneLayout } from '../src/markings.js';
import { editorRoadKey, isEditableRoad } from '../src/map-edits.js';
import { segmentDistance } from '../src/world.js';

const endpoint = (p) => p.join(',');
const vector = (road) => [road.p.at(-1)[0] - road.p[0][0], road.p.at(-1)[1] - road.p[0][1]];
const pointAt = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function indexEditorRoads(roads) {
  const segments = new Map(), groups = new Map();
  for (const road of roads) {
    if (!isEditableRoad(road)) continue;
    const id = editorRoadKey(road);
    let anchor = { x: road.p[0][0], z: road.p[0][1], length: 0 };
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (length > anchor.length) {
        const [x, z] = pointAt(a, b, 0.5);
        anchor = { x, z, length };
      }
    }
    const item = { type: 'street', id, name: road.n || 'Tramo sin nombre', road, ...anchor };
    segments.set(id, item);
    if (!road.n) continue;
    if (!groups.has(road.n)) groups.set(road.n, []);
    groups.get(road.n).push(item);
  }
  const streets = [...groups.values()].map((items) => {
    const longest = items.reduce((best, item) => item.length > best.length ? item : best);
    return { ...longest, id: 's-' + longest.id, segments: items };
  });
  const byName = new Map(streets.map((street) => [street.name, street]));
  return { segments, streets, byName };
}

export function nearestEditorRoad(index, x, z, tolerance) {
  let nearest;
  let distance = tolerance;
  for (const item of index.segments.values()) {
    const { p } = item.road;
    for (let i = 1; i < p.length; i++) {
      const { d } = segmentDistance(x, z, p[i - 1], p[i]);
      if (d < distance) {
        nearest = item;
        distance = d;
      }
    }
  }
  return nearest;
}

export function streetDirections(street, reference = street.segments[0]) {
  const endpoints = new Map();
  const sign = new Map();
  const connect = (item) => {
    const { p } = item.road;
    for (const [point, end] of [[p[0], -1], [p.at(-1), 1]]) {
      const key = endpoint(point);
      if (!endpoints.has(key)) endpoints.set(key, []);
      endpoints.get(key).push([item, end]);
    }
  };
  street.segments.forEach(connect);
  const [dx, dz] = vector(reference.road);
  for (const start of [reference, ...street.segments]) {
    if (sign.has(start)) continue;
    const [sx, sz] = vector(start.road);
    sign.set(start, dx * sx + dz * sz >= 0 ? 1 : -1);
    const queue = [start];
    for (const item of queue) {
      const { p } = item.road;
      for (const [point, end] of [[p[0], -1], [p.at(-1), 1]]) {
        const links = endpoints.get(endpoint(point));
        // En ramales o cruces de calzadas, aplica la orientación de referencia a cada brazo.
        if (links.length !== 2) continue;
        for (const [next, nextEnd] of links) {
          if (sign.has(next)) continue;
          sign.set(next, -end * nextEnd * sign.get(item));
          queue.push(next);
        }
      }
    }
  }
  return sign;
}

export function roadCounts(road, edit, sign = 1) {
  const { n, separators, edge, width } = laneLayout(road);
  const backward = road.o ? 0 : separators?.length ? Math.round((separators[0] + edge) / width) : Math.max(1, Math.floor(n / 2));
  const shared = road.o ? 0 : road.lanesBothWays ?? 0;
  const counts = edit ?? { forward: road.o ? n : Math.max(1, n - backward - shared), backward };
  return sign === 1 ? counts : { forward: counts.backward, backward: counts.forward };
}

export function roadLaneSymbols(road, edit) {
  const { forward, backward } = roadCounts(road, edit);
  const total = forward + backward;
  const w = Math.max(road.w - 0.4, 1);
  // Los desplazamientos de la izquierda corresponden a los carriles en sentido inverso.
  return Array.from({ length: total }, (_, index) => ({
    side: w * ((index + 0.5) / total - 0.5),
    direction: index >= backward ? 1 : -1,
  }));
}
