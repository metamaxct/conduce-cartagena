// Lógica del mundo sin dependencias gráficas: relieve, colisiones y coche.
// Ejes: x hacia el este, z hacia el sur, y hacia arriba, en metros.

export const SEA_LIMIT = 0.3;
export const TUNNEL_HEIGHT = 5.2;
const CELL = 20;
const NOT_DRIVABLE = new Set(['steps', 'footway', 'path', 'cycleway', 'corridor', 'proposed', 'construction', 'platform', 'elevator']);

export const isDrivable = (road) => !road.t && !NOT_DRIVABLE.has(road.k);
// Vía ciclable: la senda de bici al Roldán (road.bike). No es transitable para coches ni para el tráfico, que
// usan isDrivable; solo la bici entra en ella (blockedAt la cierra a los demás).
export const isBikeway = (road) => Boolean(road.bike) && !road.t;

export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function segmentDistance(x, z, a, b) {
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

// Los túneles son rectos: boca a, dirección u, largo y altura de la calzada en cada boca.
function tunnelsOf(roads) {
  return roads.filter((r) => r.y).map((r) => {
    const a = r.p[0];
    const b = r.p.at(-1);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { n: r.n ?? 'Túnel', a, u: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], length, half: r.w / 2 + 0.3, y: r.y, deck: Boolean(r.deck), open: r.open ?? 0, kerb: r.deck ? 0.9 : 0 };
  });
}

// La superficie de las calzadas, que no depende de la malla del terreno: cada una lleva su perfil
// (road.e) y los puentes sin él van rectos de un extremo a otro (road.span).
const SPACING = 4; // el mismo paso con el que build.mjs escribe road.e

function piecesOf(road) {
  const lengths = road.p.slice(1).map((p, i) => Math.hypot(p[0] - road.p[i][0], p[1] - road.p[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const half = road.w / 2 + 0.5;
  const out = [];
  let from = 0;
  let k = 0;
  lengths.forEach((length, i) => {
    const [ax, az] = road.p[i];
    const [bx, bz] = road.p[i + 1];
    const parts = Math.max(1, Math.ceil(length / SPACING));
    for (let part = 0; part < parts; part++, k++) {
      const [p, q] = [part / parts, (part + 1) / parts];
      const y = road.e ? [road.e[k], road.e[k + 1]] : [p, q].map((t) => road.span[0] + ((road.span[1] - road.span[0]) * (from + length * t)) / total);
      out.push({ road, half, y, a: [ax + (bx - ax) * p, az + (bz - az) * p], b: [ax + (bx - ax) * q, az + (bz - az) * q] });
    }
    from += length;
  });
  return out;
}

function decksOf(roads) {
  const grid = new Map();
  const surfaced = new Map(roads.filter((r) => !r.t && (r.e || r.span)).map((r) => [r, piecesOf(r)]));
  for (const pieces of surfaced.values()) {
    for (const piece of pieces) {
      const { a, b, half } = piece;
      addToGrid(grid, Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half, piece);
    }
  }
  const project = (x, z, { a, b, y }) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), y: y[0] + (y[1] - y[0]) * t };
  };

  // La calzada que haya en (x, z), o null. Con level (la altura de quien pregunta) no se salta a una
  // que quede más de 1,5 m por encima, y entre dos a distinta altura manda la de su nivel.
  function at(x, z, level, except) {
    let hits = [];
    for (const piece of cellOf(grid, x, z)) {
      if (piece.road === except) continue;
      const { d, y } = project(x, z, piece);
      if (d <= piece.half && (level === undefined || y <= level + 1.5)) hits.push({ rank: d - piece.half, y, road: piece.road });
    }
    if (!hits.length) return null;
    if (level !== undefined) {
      const near = hits.filter((h) => h.y >= level - 1.5);
      if (near.length) hits = near;
    }
    const best = hits.reduce((a, b) => (b.rank < a.rank ? b : a));
    // En los cruces se promedian las que van a la par, para que no haya escalón al pasar de una a otra.
    let sum = 0;
    let weight = 0;
    for (const hit of hits) {
      if (Math.abs(hit.y - best.y) >= 1.5) continue;
      const w = (0.05 - hit.rank) ** 2;
      sum += hit.y * w;
      weight += w;
    }
    return { y: sum / weight, road: best.road, bridge: Boolean(best.road.span) };
  }

  // La altura del perfil de una calzada concreta junto a (x, z); undefined si no lleva.
  function own(road, x, z) {
    const pieces = surfaced.get(road);
    if (!pieces) return undefined;
    let bestD = Infinity;
    let bestY;
    // Sin objetos intermedios: se llama millones de veces al dibujar las calles.
    const test = (piece) => {
      const { a, b, y } = piece;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const ex = x - a[0] - dx * t;
      const ez = z - a[1] - dz * t;
      const d = ex * ex + ez * ez;
      if (d < bestD) {
        bestD = d;
        bestY = y[0] + (y[1] - y[0]) * t;
      }
    };
    // Las calzadas largas (rondas, autovías) tienen cientos de trozos: se miran solo los de las celdas
    // vecinas, y solo si el más cercano está a menos de una celda es seguro que es el mejor.
    if (pieces.length > 12) {
      const ix = Math.floor(x / CELL);
      const iz = Math.floor(z / CELL);
      for (let cx = -1; cx <= 1; cx++) {
        for (let cz = -1; cz <= 1; cz++) {
          const cell = grid.get(key(ix + cx, iz + cz));
          if (cell) for (const piece of cell) if (piece.road === road) test(piece);
        }
      }
      if (bestD <= CELL * CELL) return bestY;
      bestD = Infinity;
      bestY = undefined;
    }
    for (const piece of pieces) test(piece);
    return bestY;
  }

  const bridges = [...surfaced.keys()].filter((r) => r.span);
  return { at, own, bridges, surfaced };
}

// Distancia desde la boca a (s) y separación del eje (side).
export function tunnelFrame({ a, u }, x, z) {
  return { s: (x - a[0]) * u[0] + (z - a[1]) * u[1], side: (z - a[1]) * u[0] - (x - a[0]) * u[1] };
}

export const tunnelFloor = ({ y, length }, s) => y[0] + (y[1] - y[0]) * Math.max(0, Math.min(1, s / length));

export function createWorld(data, { groundOverlay } = {}) {
  const { x0, z0, step, nx, nz, h } = data.terrain;
  // Fuera del centro hay una segunda rejilla, de 10 m (data.far): manda donde no llega la fina (far.fine).
  const far = data.far;
  const fine = far?.fine;

  // Interpola sobre los mismos dos triángulos por celda que dibuja la malla del terreno.
  function sample(grid, x, z) {
    const gx = Math.max(0, Math.min(grid.nx - 1.001, (x - grid.x0) / grid.step));
    const gz = Math.max(0, Math.min(grid.nz - 1.001, (z - grid.z0) / grid.step));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const w = grid.nx;
    const a = grid.h[iz * w + ix];
    const b = grid.h[iz * w + ix + 1];
    const c = grid.h[(iz + 1) * w + ix];
    const d = grid.h[(iz + 1) * w + ix + 1];
    const v = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
    return v / 10;
  }
  const centre = data.terrain;
  function heightAt(x, z) {
    const distant = fine && !(x >= fine[0] && x <= fine[1] && z >= fine[2] && z <= fine[3]);
    const y = sample(distant ? far : centre, x, z);
    return groundOverlay ? groundOverlay(x, z, y) : y;
  }
  // Los recuadros que forman el mapa jugable (el centro y la ampliación); sin ellos, el cuadro del centro.
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const limits = data.limits ?? [[minX, maxX, minZ, maxZ]];
  const insideLimits = (x, z) => limits.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d);

  const buildingGrid = new Map();
  for (const building of data.buildings) {
    if (building.gone) continue;
    const xs = building.p.map((p) => p[0]);
    const zs = building.p.map((p) => p[1]);
    addToGrid(buildingGrid, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), building);
  }

  // Las sendas de bici, con su margen: solo la bici las pisa.
  const bikeGrid = new Map();
  for (const road of data.roads) {
    if (!isBikeway(road)) continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1];
      const b = road.p[i];
      const pad = road.w / 2 + 1.5;
      addToGrid(bikeGrid, Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, { road, a, b, pad });
    }
  }
  const onBikeway = (x, z) => cellOf(bikeGrid, x, z).some((s) => segmentDistance(x, z, s.a, s.b).d <= s.pad);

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
  function blockedAt(x, z, bike = false) {
    // A 4 m del borde del mapa (en la unión de los recuadros) se acaba el camino.
    if (!(insideLimits(x, z) && insideLimits(x - 4, z) && insideLimits(x + 4, z) && insideLimits(x, z - 4) && insideLimits(x, z + 4))) return 'limite';
    if (heightAt(x, z) < SEA_LIMIT) return 'mar';
    // Una calle que la cruza o llega a su portillo no queda cortada: el margen de la senda no cuenta sobre calzada.
    if (!bike && onBikeway(x, z) && !(onRoad(x, z) || onRoad(x + 2, z) || onRoad(x - 2, z) || onRoad(x, z + 2) || onRoad(x, z - 2))) return 'senda';
    // Salvo en los modelados a mano, cuyas paredes se ven y no se pueden atravesar.
    const building = buildingAt(x, z);
    if (building && (building.solid || !onRoad(x, z))) return 'edificio';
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

  const tunnels = tunnelsOf(data.roads);

  // En qué túnel queda quien pasa de (ox, oz) a (x, z). Solo se entra por una boca: quien cruza
  // por el monte de encima sigue arriba.
  function tunnelAt(current, ox, oz, x, z) {
    if (current) {
      const { s } = tunnelFrame(current, x, z);
      return s > 0 && s < current.length ? current : null;
    }
    for (const tunnel of tunnels) {
      const next = tunnelFrame(tunnel, x, z);
      if (next.s <= 0 || next.s >= tunnel.length || Math.abs(next.side) > tunnel.half) continue;
      const before = tunnelFrame(tunnel, ox, oz);
      const outside = before.s <= 0 || before.s >= tunnel.length;
      if (outside && Math.abs(before.side) <= tunnel.half + 0.5 && Math.abs(heightAt(ox, oz) - tunnelFloor(tunnel, before.s)) < 3) return tunnel;
    }
    return null;
  }

  const decks = decksOf(data.roads);

  // Calzada o senda a ras de suelo (la que pasa bajo un puente no admite pilas).
  const ground = data.roads.filter((r) => !r.t && !r.span);
  function onGroundRoad(x, z) {
    return ground.some((r) => r.p.some((b, i) => i && segmentDistance(x, z, r.p[i - 1], b).d <= r.w / 2 + 1));
  }

  // La altura que pisan las ruedas: dentro de un túnel manda su calzada, no el monte, y en una
  // calle su perfil. Con level (la altura de quien pregunta) se distingue ir por encima de un puente
  // de ir por el cauce, por debajo.
  function groundAt(x, z, tunnel, level) {
    if (tunnel) {
      const { s } = tunnelFrame(tunnel, x, z);
      if (s >= 0 && s <= tunnel.length) return tunnelFloor(tunnel, s);
    }
    const ground = heightAt(x, z);
    const deck = decks.at(x, z, level);
    return deck && deck.y > ground ? deck.y : ground;
  }

  return { data, decks, onGroundRoad, onBikeway, heightAt, groundAt, tunnels, tunnelAt, buildingAt, onRoad, blockedAt, nearestRoad, addObstacle, obstacleAt };
}

// El coche de serie. Los demás vehículos (vehicles.js) cambian estas cifras.
// Velocidades en m/s, medio ancho y medio largo en m, cámara [detrás, encima].
export const CAR = { top: 33, reverse: 9, accel: 11, back: 6, brake: 22, turn: 1.9, grip: 9, half: [0.9, 2.1], camera: [9, 4.2], lean: 0 };

export function carBlocked(world, x, z, heading, [w, l] = CAR.half, tunnel = null, level, bike = false) {
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  const points = [[w - 0.05, l - 0.1], [0.05 - w, l - 0.1], [w - 0.05, 0.1 - l], [0.05 - w, 0.1 - l], [0, l], [0, -l], [w, 0], [-w, 0]];
  const here = world.groundAt(x, z, tunnel, level);
  // Desde un puente o una calzada en alto no se puede salir por el lado: lo impide el pretil.
  const deck = world.decks.at(x, z, level);
  // (La senda de bici sube sobre una explanada, no sobre un puente: no tiene pretil.)
  const up = deck && !deck.road.bike && here === deck.y && here - world.heightAt(x, z) > 1;
  for (const [side, front] of points) {
    const px = x + front * s + side * c;
    const pz = z + front * c - side * s;
    // Dentro de un túnel solo estorban sus paredes.
    const inside = tunnel && tunnelFrame(tunnel, px, pz);
    if (inside && inside.s >= 0 && inside.s <= tunnel.length) {
      if (Math.abs(inside.side) > tunnel.half) return 'pared';
      if (tunnel.kerb && inside.side > tunnel.half - tunnel.kerb) return 'bordillo';
      continue;
    }
    const reason = world.blockedAt(px, pz, bike);
    if (reason) return reason;
    if (up && here - world.groundAt(px, pz, null, here) > 1.2) return 'pretil';
  }
  return null;
}

export function createCar(start, spec = CAR) {
  return { x: start.x, z: start.z, heading: start.heading, vx: 0, vz: 0, speed: 0, hit: null, spec, turning: 0, tunnel: null, level: undefined };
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
  const slope = (world.groundAt(car.x + fx * 2, car.z + fz * 2, car.tunnel, car.level) - world.groundAt(car.x - fx * 2, car.z - fz * 2, car.tunnel, car.level)) / 4;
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
  const from = [car.x, car.z];
  const tunnelTo = (x, z) => world.tunnelAt(car.tunnel, ...from, x, z);
  const blocked = (x, z, angle) => carBlocked(world, x, z, angle, spec.half, tunnelTo(x, z), car.level, spec.bike);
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
  car.tunnel = tunnelTo(car.x, car.z);
  car.level = world.groundAt(car.x, car.z, car.tunnel, car.level);
  car.speed = car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);
  return car;
}

// Coloca el coche en la calzada más cercana que admita su tamaño.
export function resetCar(world, car) {
  car.level = undefined;
  // Dentro de un túnel se recoloca en su eje, sin sacar el coche.
  if (car.tunnel) {
    const { a, u, length } = car.tunnel;
    const margin = (car.spec ?? CAR).half[1] + 0.5;
    const s = Math.max(margin, Math.min(length - margin, tunnelFrame(car.tunnel, car.x, car.z).s));
    const way = Math.sin(car.heading) * u[0] + Math.cos(car.heading) * u[1] < 0 ? -1 : 1;
    return Object.assign(car, { x: a[0] + u[0] * s, z: a[1] + u[1] * s, heading: Math.atan2(u[0] * way, u[1] * way), vx: 0, vz: 0, speed: 0 });
  }
  const near = world.nearestRoad(car.x, car.z, 12);
  if (!near) return car;
  // Si el eje de la calle roza una pared, se prueba a los lados y más adelante o atrás.
  const s = Math.sin(near.angle);
  const c = Math.cos(near.angle);
  for (const along of [0, 4, -4, 8, -8, 14, -14]) {
    for (const off of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) {
      const x = near.x + s * along + c * off;
      const z = near.z + c * along - s * off;
      for (const angle of [near.angle, near.angle + Math.PI]) {
        if (!carBlocked(world, x, z, angle, car.spec?.half, null, undefined, car.spec?.bike)) {
          return Object.assign(car, { x, z, heading: angle, vx: 0, vz: 0, speed: 0 });
        }
      }
    }
  }
  return Object.assign(car, createCar(world.data.start, car.spec));
}
