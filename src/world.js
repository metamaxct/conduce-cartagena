// Lógica del mundo sin dependencias gráficas: relieve, colisiones y coche.
// Ejes: x hacia el este, z hacia el sur, y hacia arriba, en metros.

export const SEA_LIMIT = 0.3;
const CELL = 20;
const NOT_DRIVABLE = new Set(['steps', 'footway', 'path', 'cycleway', 'corridor', 'proposed', 'construction', 'platform', 'elevator']);

export const isDrivable = (road) => !road.t && !NOT_DRIVABLE.has(road.k);

export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0;
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  return { d: Math.hypot(x - px, z - pz), x: px, z: pz, angle: Math.atan2(dx, dz) };
}

const key = (ix, iz) => ix * 100000 + iz;

function addToGrid(grid, minX, minZ, maxX, maxZ, item) {
  for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++) {
    for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
      const k = key(ix, iz);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(item);
    }
  }
}

const cellOf = (grid, x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

// Plantas del Catastro, con un mínimo para naves únicas (iglesias, mercados, teatros)
// que cuentan como una o dos plantas pero son mucho más altas.
export function applyHeights(buildings, measured = {}) {
  for (const [index, [height]] of Object.entries(measured)) {
    if (buildings[index]) buildings[index].h = height;
  }
  for (const b of buildings) {
    if (/Iglesia|Basílica|Catedral/i.test(b.n ?? '')) b.h = Math.max(b.h, 13);
    else if (/Mercado|Auditorio|Teatro Circo|Palacio/i.test(b.n ?? '')) b.h = Math.max(b.h, 10);
  }
}

export function createWorld(data) {
  const { x0, z0, step, nx, nz, h } = data.terrain;

  // Interpola sobre los mismos dos triángulos por celda que dibuja la malla del terreno.
  function heightAt(x, z) {
    const gx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step));
    const gz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const a = h[iz * nx + ix];
    const b = h[iz * nx + ix + 1];
    const c = h[(iz + 1) * nx + ix];
    const d = h[(iz + 1) * nx + ix + 1];
    const v = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
    return v / 10;
  }

  const buildingGrid = new Map();
  for (const building of data.buildings) {
    const xs = building.p.map((p) => p[0]);
    const zs = building.p.map((p) => p[1]);
    addToGrid(buildingGrid, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), building);
  }

  const roadGrid = new Map();
  for (const road of data.roads) {
    if (!isDrivable(road)) continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1];
      const b = road.p[i];
      const pad = road.w / 2 + 1;
      addToGrid(roadGrid, Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, { road, a, b });
    }
  }

  const buildingAt = (x, z) => cellOf(buildingGrid, x, z).find((b) => pointInRing(x, z, b.p) && !(b.holes ?? []).some((hole) => pointInRing(x, z, hole)));

  function onRoad(x, z) {
    return cellOf(roadGrid, x, z).some((s) => segmentDistance(x, z, s.a, s.b).d <= s.road.w / 2);
  }

  // Troncos, farolas y monumentos: círculos que frenan el coche.
  const obstacleGrid = new Map();
  function addObstacle(x, z, r) {
    addToGrid(obstacleGrid, x - r, z - r, x + r, z + r, { x, z, r });
  }
  const obstacleAt = (x, z) => cellOf(obstacleGrid, x, z).some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r);

  // Devuelve qué impide estar en el punto, o null. La calzada manda sobre las huellas
  // de edificios para no cerrar pasajes ni calles estrechas mal ajustadas en el mapa.
  function blockedAt(x, z) {
    const { minX, maxX, minZ, maxZ } = data.bounds;
    if (x < minX + 4 || x > maxX - 4 || z < minZ + 4 || z > maxZ - 4) return 'limite';
    if (heightAt(x, z) < SEA_LIMIT) return 'mar';
    if (buildingAt(x, z) && !onRoad(x, z)) return 'edificio';
    if (obstacleAt(x, z) && !onRoad(x, z)) return 'objeto';
    return null;
  }

  function nearestRoad(x, z, rings = 4) {
    let best = null;
    const seen = new Set();
    for (let r = 0; r <= rings; r++) {
      for (let ix = -r; ix <= r; ix++) {
        for (let iz = -r; iz <= r; iz++) {
          for (const s of cellOf(roadGrid, x + ix * CELL, z + iz * CELL)) {
            if (seen.has(s)) continue;
            seen.add(s);
            const hit = segmentDistance(x, z, s.a, s.b);
            if (!best || hit.d < best.d) best = { ...hit, road: s.road };
          }
        }
      }
      if (best && best.d < r * CELL) break;
    }
    return best;
  }

  return { data, heightAt, buildingAt, onRoad, blockedAt, nearestRoad, addObstacle };
}

// El coche de serie. Los demás vehículos (vehicles.js) cambian estas cifras.
// Velocidades en m/s, medio ancho y medio largo en m, cámara [detrás, encima].
export const CAR = { top: 33, reverse: 9, accel: 11, back: 6, brake: 22, turn: 1.9, grip: 9, half: [0.9, 2.1], camera: [9, 4.2], lean: 0 };

export function carBlocked(world, x, z, heading, [w, l] = CAR.half) {
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  const points = [[w - 0.05, l - 0.1], [0.05 - w, l - 0.1], [w - 0.05, 0.1 - l], [0.05 - w, 0.1 - l], [0, l], [0, -l], [w, 0], [-w, 0]];
  for (const [side, front] of points) {
    const reason = world.blockedAt(x + front * s + side * c, z + front * c - side * s);
    if (reason) return reason;
  }
  return null;
}

export function createCar(start, spec = CAR) {
  return { x: start.x, z: start.z, heading: start.heading, vx: 0, vz: 0, speed: 0, hit: null, spec, turning: 0 };
}

// input: { throttle: -1..1, steer: -1..1 (positivo a la izquierda), handbrake }
export function stepCar(world, car, input, dt) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  let forward = car.vx * fx + car.vz * fz;
  let side = car.vx * fz - car.vz * fx;

  const braking = input.throttle !== 0 && Math.sign(input.throttle) !== Math.sign(forward) && Math.abs(forward) > 0.5;
  const spec = car.spec ?? CAR;
  const power = braking ? spec.brake : input.throttle > 0 ? spec.accel : spec.back;
  forward += input.throttle * power * dt;
  forward -= forward * (input.handbrake ? 0.9 : 0.18) * dt;
  if (!input.throttle) forward -= Math.sign(forward) * Math.min(Math.abs(forward), 1.5 * dt);
  // La pendiente frena cuesta arriba y empuja cuesta abajo.
  const slope = (world.heightAt(car.x + fx * 2, car.z + fz * 2) - world.heightAt(car.x - fx * 2, car.z - fz * 2)) / 4;
  if (input.throttle || Math.abs(forward) > 0.5) forward -= Math.max(-0.3, Math.min(0.3, slope)) * 6 * dt;
  forward = Math.max(-spec.reverse, Math.min(spec.top, forward));
  side *= Math.exp(-(input.handbrake ? 1.6 : spec.grip) * dt);

  const grip = Math.min(1, Math.abs(forward) / 6);
  const turn = input.steer * grip * Math.sign(forward) * spec.turn * (input.handbrake ? 1.37 : 1) / (1 + Math.abs(forward) / 45);
  const heading = car.heading + turn * dt;
  car.turning = turn;

  // La velocidad se conserva en los ejes del coche anterior; al girar, parte pasa a lateral.
  car.vx = fx * forward + fz * side;
  car.vz = fz * forward - fx * side;

  car.hit = null;
  const nx = car.x + car.vx * dt;
  const nz = car.z + car.vz * dt;
  const blocked = (x, z, angle) => carBlocked(world, x, z, angle, spec.half);
  const reason = blocked(nx, nz, heading);
  if (!reason) {
    car.x = nx;
    car.z = nz;
    car.heading = heading;
  } else {
    car.hit = reason;
    // Intenta deslizar a lo largo del obstáculo antes de parar en seco.
    if (!blocked(nx, car.z, car.heading)) {
      car.x = nx;
      car.vz = 0;
      car.vx *= 0.9;
    } else if (!blocked(car.x, nz, car.heading)) {
      car.z = nz;
      car.vx = 0;
      car.vz *= 0.9;
    } else {
      car.vx *= -0.2;
      car.vz *= -0.2;
    }
    if (!blocked(car.x, car.z, heading)) car.heading = heading;
  }
  car.speed = car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);
  return car;
}

// Coloca el coche en la calzada más cercana que admita su tamaño.
export function resetCar(world, car) {
  const near = world.nearestRoad(car.x, car.z, 12);
  if (!near) return car;
  for (const angle of [near.angle, near.angle + Math.PI]) {
    if (!carBlocked(world, near.x, near.z, angle, car.spec?.half)) {
      return Object.assign(car, { x: near.x, z: near.z, heading: angle, vx: 0, vz: 0, speed: 0 });
    }
  }
  return Object.assign(car, createCar(world.data.start, car.spec));
}
