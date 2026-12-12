import { findRoute, roadLevel } from './navigation.js';
import { driveOffset, travelLanes } from './markings.js';
import { carBlocked } from './world.js';
import { VEHICLES } from './vehicles.js';

export const AUTO_TOUR_IDS = ['cavite', 'museonaval', 'palacio', 'castillo', 'arqua', 'teatro'];
// Paradas panorámicas en el frente portuario. Son accesibles al tuk-tuk y
// evitan dar una vuelta larga para alcanzar el casco peatonal o el castillo.
const HARBOR_VIEWS = {
  palacio: [-30, 240], castillo: [176, 233], arqua: [246, 234], teatro: [82, 225],
};
const STOP_SECONDS = 28;
const CRUISE = 15.3;
const ACCELERATION = 3.8;
const BRAKING = 4.8;
const HALF = VEHICLES.tuktuk.half;
const TURN_SPEED = 4;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const range = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

function closestOn(graph, edge, x, z) {
  const { X, Z } = graph;
  const dx = X[edge.b] - X[edge.a], dz = Z[edge.b] - Z[edge.a];
  const t = clamp(((x - X[edge.a]) * dx + (z - Z[edge.a]) * dz) / edge.len ** 2, 0, 1);
  const px = X[edge.a] + t * dx, pz = Z[edge.a] + t * dz;
  return { edge, t, x: px, z: pz, d: Math.hypot(px - x, pz - z) };
}

function findApproaches(graph, x, z, maxDistance, reachable) {
  return graph.edges.filter(edge => !edge.road.y && !edge.link && (!reachable || reachable(edge)))
    .map(edge => closestOn(graph, edge, x, z))
    .filter(hit => hit.d <= maxDistance)
    .sort((a, b) => a.d - b.d)
    .slice(0, 10);
}

function asSegments(route, offsetScale) {
  return route.roads.map((road, i) => {
    const [x, z] = route.points[i], [nx, nz] = route.points[i + 1];
    const len = Math.hypot(nx - x, nz - z);
    const dx = (nx - x) / len, dz = (nz - z) / len;
    const heading = Math.atan2(dx, dz);
    const offset = (road.o ? driveOffset(road) : travelLanes(road, route.directions[i])[0]) * offsetScale;
    const speed = clamp(route.speeds[i] * 1.22, 6, CRUISE);
    return {
      road, heading, speed, len,
      at(s) { return { x: x + dx * s - dz * offset, z: z + dz * s + dx * offset, heading, road, speed }; },
    };
  });
}

// Cubic turn between the approach and exit lanes. The tangents let the camera
// follow the vehicle through a corner instead of snapping at an OSM vertex.
function appendCurve(path, a, b, length, speed) {
  const amount = Math.max(2, Math.ceil(length / 0.26));
  const arm = Math.min(length * 0.42, 4);
  const p = [a.x, a.x + Math.sin(a.heading) * arm, b.x - Math.sin(b.heading) * arm, b.x];
  const q = [a.z, a.z + Math.cos(a.heading) * arm, b.z - Math.cos(b.heading) * arm, b.z];
  for (let i = 1; i <= amount; i++) {
    const t = i / amount, u = 1 - t;
    const value = (v) => u ** 3 * v[0] + 3 * u ** 2 * t * v[1] + 3 * u * t ** 2 * v[2] + t ** 3 * v[3];
    const derivative = (v) => u * u * (v[1] - v[0]) + 2 * u * t * (v[2] - v[1]) + t * t * (v[3] - v[2]);
    path.push({
      x: value(p), z: value(q), road: t < 0.5 ? a.road ?? b.road : b.road,
      heading: Math.atan2(derivative(p), derivative(q)), speed,
    });
  }
}

function makePath(car, route, offsetScale) {
  const segments = asSegments(route, offsetScale);
  if (!segments.length) return null;
  const path = [{ x: car.x, z: car.z, heading: car.heading, road: segments[0].road, speed: TURN_SPEED }];
  for (const [i, edge] of segments.entries()) {
    const before = segments[i - 1], after = segments[i + 1];
    const turn = after ? Math.abs(angleDiff(edge.heading, after.heading)) : 0;
    const junction = (angularChange) => clamp(angularChange * 2.8, 0, 5);
    const enter = before ? Math.min(edge.len * 0.44, junction(Math.abs(angleDiff(before.heading, edge.heading))))
      : Math.min(edge.len * 0.75, 4.3);
    const exit = edge.len - Math.min(edge.len * 0.44, junction(turn));
    const a = edge.at(Math.min(enter, exit));
    const start = path.at(-1), gap = range(start, a);
    if (gap > 0.03) {
      const curveSpeed = i ? mix(Math.min(edge.speed, before.speed), TURN_SPEED,
        clamp(Math.abs(angleDiff(start.heading, a.heading)) / 1.5, 0, 1)) : TURN_SPEED;
      appendCurve(path, start, a, gap, curveSpeed);
    }
    const distance = exit - Math.min(enter, exit);
    const steps = Math.ceil(distance / 0.55);
    for (let j = 1; j <= steps; j++) path.push(edge.at(mix(Math.min(enter, exit), exit, j / steps)));
  }
  return path.length > 1 ? path : null;
}

function checkPath(world, path) {
  if (!path) return null;
  let traveled = 0;
  let tunnel = null;
  let level;
  for (const [i, p] of path.entries()) {
    const previous = path[i - 1] ?? p;
    const step = range(previous, p);
    traveled += step;
    p.distance = traveled;
    if (i === 0) continue;
    tunnel = world.tunnelAt(tunnel, previous.x, previous.z, p.x, p.z);
    level = roadLevel(world, p.road, p.x, p.z);
    if (carBlocked(world, p.x, p.z, p.heading, HALF, tunnel, level)) return p;
    // A very small radius can appear when a map fragment doubles back.
    // Brake into those kinks as well as turns at full intersections.
    if (step > 0.04) p.speed = Math.min(p.speed,
      Math.sqrt(3.2 * step / Math.max(0.005, Math.abs(angleDiff(previous.heading, p.heading)))));
  }
  path.at(-1).speed = 0;
  for (let i = path.length - 2; i >= 0; i--) {
    const a = path[i], b = path[i + 1];
    a.speed = Math.min(a.speed, Math.sqrt(b.speed ** 2 + 2 * BRAKING * (b.distance - a.distance)));
  }
  return false;
}

export function createAutoTour(world, nav, sights) {
  const graph = nav.graph;
  const catalog = Array.isArray(sights) ? sights : [];
  const preferred = AUTO_TOUR_IDS.flatMap(id => {
    const stop = catalog.find(sight => sight.id === id);
    if (!stop) return [];
    const view = HARBOR_VIEWS[id];
    return [view ? { ...stop, x: view[0], z: view[1] } : stop];
  });
  const stops = preferred.length ? preferred : catalog;
  const goalHits = new Map();
  let active = false;
  let index = 0;
  let path = null;
  let offset = 0;
  let step = 0;
  let remaining = 0;
  let current = null;
  let skipPending = false;
  let resumeIndex = 0;
  let carRef = null;

  function goals(stop) {
    if (!goalHits.has(stop)) {
      goalHits.set(stop, findApproaches(graph, stop.x, stop.z, 42).map(hit => {
        // Stop a few metres short of a junction when the approach has room.
        const margin = Math.min(0.36, 3 / hit.edge.len);
        const t = clamp(hit.t, margin, 1 - margin);
        return { ...hit, t, x: mix(graph.X[hit.edge.a], graph.X[hit.edge.b], t),
          z: mix(graph.Z[hit.edge.a], graph.Z[hit.edge.b], t) };
      }));
    }
    return goalHits.get(stop);
  }

  function routeTo(car, stop) {
    const starts = findApproaches(graph, car.x, car.z, 12, edge =>
      !car.tunnel && (!edge.road.span || Math.abs(roadLevel(world, edge.road, car.x, car.z) - (car.level ?? 0)) <= 2));
    const targets = goals(stop);
    if (!starts.length || !targets.length) return null;
    const options = [];
    for (const from of starts.slice(0, 4)) {
      const facing = Math.abs(angleDiff(car.heading, Math.atan2(graph.X[from.edge.b] - graph.X[from.edge.a],
        graph.Z[from.edge.b] - graph.Z[from.edge.a])));
      const penalty = from.edge.oneway ? facing : Math.min(facing, Math.PI - facing);
      for (const goal of targets.slice(0, 5)) {
        const route = findRoute(graph, from, goal, { heading: car.heading });
        if (route?.distance > 4) {
          options.push({ from, goal, route, score: route.cost + from.d * 3 + goal.d * 3 + penalty * 9 });
        }
      }
    }
    options.sort((a, b) => a.score - b.score);
    for (const option of options) {
      for (const scale of [1, 0.68, 0.36]) {
        const next = makePath(car, option.route, scale);
        if (next && checkPath(world, next) === false) return next;
      }
    }
    return null;
  }

  function brake(car) {
    car.speed = car.vx = car.vz = car.turning = 0;
  }

  function select(car, first) {
    remaining = 0;
    current = path = null;
    for (let k = 0; k < stops.length; k++) {
      const j = (first + k) % stops.length;
      const next = routeTo(car, stops[j]);
      if (next) {
        index = resumeIndex = j;
        path = next;
        step = offset = 0;
        return true;
      }
    }
    return false;
  }

  function start(car) {
    if (active) return true;
    if (!car || car.air || car.spec?.water || car.spec?.walking || !stops.length) return false;
    carRef = car;
    skipPending = false;
    brake(car);
    active = select(car, resumeIndex);
    return active;
  }

  function stop() {
    if (carRef && active) brake(carRef);
    if (current) resumeIndex = (index + 1) % stops.length;
    carRef = null;
    active = skipPending = false;
    path = current = null;
    remaining = 0;
  }

  function nextStop(car) {
    if (!select(car, (index + 1) % stops.length)) stop();
  }

  function update(car, dt) {
    if (!active || !(dt >= 0)) return false;
    if (skipPending) {
      skipPending = false;
      nextStop(car);
      if (!active) return false;
    }
    if (!path) {
      brake(car);
      remaining = Math.max(0, remaining - dt);
      if (remaining === 0) nextStop(car);
      return active;
    }
    const last = path.at(-1);
    const length = last.distance;
    const requestedSpeed = Math.max(0.7, path[Math.min(step + 1, path.length - 1)].speed);
    const speed = clamp(requestedSpeed, car.speed - BRAKING * dt, car.speed + ACCELERATION * dt);
    offset = Math.min(length, offset + speed * dt);
    while (step < path.length - 2 && offset >= path[step + 1].distance) step++;
    const a = path[step], b = path[step + 1];
    const t = clamp((offset - a.distance) / Math.max(0.0001, b.distance - a.distance), 0, 1);
    const x = mix(a.x, b.x, t), z = mix(a.z, b.z, t);
    const heading = a.heading + angleDiff(a.heading, b.heading) * t;
    const tunnel = world.tunnelAt(car.tunnel, car.x, car.z, x, z);
    const level = roadLevel(world, t > 0.5 ? b.road : a.road, x, z);
    if (carBlocked(world, x, z, heading, car.spec?.half ?? HALF, tunnel, level)) {
      brake(car);
      nextStop(car);
      return active;
    }
    car.turning = dt > 0 ? angleDiff(car.heading, heading) / dt : 0;
    Object.assign(car, { x, z, heading, tunnel, level, speed, vx: Math.sin(heading) * speed,
      vz: Math.cos(heading) * speed, hit: null });
    if (offset >= length) {
      path = null;
      brake(car);
      remaining = STOP_SECONDS;
      current = stops[index];
    }
    return active;
  }

  return {
    start, stop, update, skip() { if (active) skipPending = true; },
    restartCommentary() { if (current) remaining = STOP_SECONDS; },
    get active() { return active; },
    get current() { return current; },
    get target() { return active ? stops[index] : null; },
    get remaining() { return remaining; },
    get index() { return index; },
    get stops() { return stops; },
  };
}
