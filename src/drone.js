// Vuelo del dron, sin dependencias gráficas: no usa calzadas ni carBlocked. Vuela entre 1,5 m sobre
// lo que tenga debajo (terreno, mar, azotea, barco o calzada en alto) y un techo sobre el suelo,
// no atraviesa barcos ni edificios (la altura de estos es la de buildingSpan más lo que midan los modelos propios,
// ver createRoofScan) ni pasa bajo una calzada en alto, y sobrevuela el mar.
// El estado del vuelo vive en car.air: { y, vy, agl, yaw, pitch, roll }. car.x, car.z, car.heading,
// car.vx, car.vz y car.speed siguen siendo los de siempre para que el tráfico, el minimapa y la
// navegación no tengan que saber que se vuela.
import { SEA_LIMIT, carBlocked, resetCar, tunnelFrame } from './world.js';
import { buildingSpan } from './city.js';

export const CLEARANCE = 1.5;
const RADIUS = 0.6;
// Troncos, farolas y muros bajos no tienen altura en los datos: estorban hasta esta altura sobre el suelo.
const OBJECT_HEIGHT = 5;
const AROUND = [[0, 0], [RADIUS, 0], [-RADIUS, 0], [0, RADIUS], [0, -RADIUS]];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Altura de la azotea de cada edificio: la de buildingSpan y, si se ha medido, la del modelo.
const roofs = new WeakMap();

export function roofTop(world, building, x, z) {
  if (building.roofAt && x !== undefined) return building.roofAt(x, z);
  let roof = roofs.get(building);
  if (!roof) {
    roof = { span: buildingSpan(world, building).top + (building.roofRise ?? 0), measured: 0 };
    roofs.set(building, roof);
  }
  return Math.max(roof.span, roof.measured);
}

// Hasta dónde llega cada edificio por arriba, mirando los vértices de las mallas dadas (torres,
// cúpulas y remates de los modelados a mano, que buildingSpan no ve). Se hace por trozos para no
// parar el juego: step(ms) trabaja ese tiempo y dice si ha terminado. roots: objetos de three.js.
export function createRoofScan(world, roots) {
  const meshes = [];
  for (const root of roots) {
    root.updateMatrixWorld?.(true);
    root.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes?.position) meshes.push(o);
    });
  }
  let m = 0;
  let v = 0;
  return {
    get meshes() { return meshes.length; },
    get done() { return m >= meshes.length; },
    step(ms = 6) {
      const end = performance.now() + ms;
      while (m < meshes.length) {
        const mesh = meshes[m];
        const position = mesh.geometry.attributes.position;
        const e = mesh.matrixWorld.elements;
        const identity = e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[12] && !e[13] && !e[14] && !e[1] && !e[2] && !e[4] && !e[6] && !e[8] && !e[9];
        for (; v < position.count; v++) {
          if ((v & 1023) === 0 && performance.now() > end) return false;
          let x = position.getX(v);
          let y = position.getY(v);
          let z = position.getZ(v);
          if (!identity) {
            const px = x;
            const py = y;
            const pz = z;
            x = e[0] * px + e[4] * py + e[8] * pz + e[12];
            y = e[1] * px + e[5] * py + e[9] * pz + e[13];
            z = e[2] * px + e[6] * py + e[10] * pz + e[14];
          }
          const building = world.buildingAt(x, z);
          if (!building || building.roofAt) continue;
          roofTop(world, building);
          const roof = roofs.get(building);
          if (y > roof.measured) roof.measured = y;
        }
        m++;
        v = 0;
      }
      return true;
    },
  };
}

function solidTop(world, x, z) {
  const building = world.buildingAt(x, z);
  return Math.max(world.heightAt(x, z), SEA_LIMIT,
    building ? roofTop(world, building, x, z) : -Infinity, world.mooredTopAt?.(x, z) ?? -Infinity);
}

// Superficie más alta bajo el dron, incluyendo las calzadas por debajo de su altura.
export function surface(world, x, z, y) {
  const deck = world.decks.at(x, z, y - CLEARANCE);
  return Math.max(solidTop(world, x, z), deck?.y ?? -Infinity);
}

// Qué impide estar en (x, z) a la altura y, o null. El mar se sobrevuela; un edificio solo estorba
// si el dron queda por debajo de su azotea.
export function airBlocked(world, x, z, y) {
  for (const [dx, dz] of AROUND) {
    const px = x + dx;
    const pz = z + dz;
    const building = world.buildingAt(px, pz);
    if (building) {
      if (y < roofTop(world, building, px, pz) + CLEARANCE - 0.3) return 'edificio';
      continue;
    }
    const mooredTop = world.mooredTopAt?.(px, pz);
    if (mooredTop !== undefined && y < mooredTop + CLEARANCE - 0.3) return 'objeto';
    const reason = world.blockedAt(px, pz);
    if (reason === 'limite') return reason;
    if (reason === 'objeto' && y - Math.max(world.heightAt(px, pz), SEA_LIMIT) < OBJECT_HEIGHT) return reason;
  }
  return null;
}

// Despega desde donde esté el coche. Dentro de un túnel sale por la boca más cercana.
export function takeOff(world, car) {
  if (car.tunnel) {
    const { a, u, length } = car.tunnel;
    const s = tunnelFrame(car.tunnel, car.x, car.z).s;
    const mouth = s < length / 2 ? -8 : length + 8;
    car.x = a[0] + u[0] * mouth;
    car.z = a[1] + u[1] * mouth;
  }
  const spec = car.spec;
  const here = car.level ?? Math.max(world.heightAt(car.x, car.z), SEA_LIMIT);
  const base = surface(world, car.x, car.z, here + 2);
  car.air = { y: base + (spec.floor ?? CLEARANCE) + 0.5, vy: 0, agl: (spec.floor ?? CLEARANCE) + 0.5, yaw: 0, pitch: 0, roll: 0 };
  car.tunnel = null;
  car.level = undefined;
  car.hit = null;
  const speed = Math.hypot(car.vx, car.vz);
  if (speed > spec.top) {
    car.vx *= spec.top / speed;
    car.vz *= spec.top / speed;
  }
  return car;
}

// Vuelve al suelo, con el tamaño del vehículo que tenga puesto: donde cabe, ahí mismo; si no
// (azotea, mar, entre paredes), en la calzada más cercana que lo admita.
export function land(world, car) {
  car.air = null;
  car.level = undefined;
  car.tunnel = null;
  car.hit = null;
  Object.assign(car, { vx: 0, vz: 0, speed: 0, turning: 0 });
  if (carBlocked(world, car.x, car.z, car.heading, car.spec?.half)) resetCar(world, car);
  return car;
}

// input: { throttle: -1..1 (adelante/atrás), steer: -1..1 (positivo a la izquierda), rise, fall: 0..1 }
export function stepDrone(world, car, input, dt) {
  const { spec, air } = car;
  const throttle = clamp(input.throttle ?? 0, -1, 1);
  const steer = clamp(input.steer ?? 0, -1, 1);
  const rise = clamp(input.rise ?? 0, 0, 1);
  const fall = clamp(input.fall ?? 0, 0, 1);

  // Giro: el dron gira sobre sí mismo, también parado.
  air.yaw += (steer * spec.turn - air.yaw) * (1 - Math.exp(-6 * dt));
  car.heading += air.yaw * dt;
  car.turning = air.yaw;

  // La velocidad horizontal se acerca a la que pide el piloto: arranque y frenada de un par de segundos.
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const want = throttle * (throttle > 0 ? spec.top : spec.reverse);
  const k = 1 - Math.exp(-(throttle ? 1.6 : 2.4) * dt);
  car.vx += (fx * want - car.vx) * k;
  car.vz += (fz * want - car.vz) * k;
  let speed = Math.hypot(car.vx, car.vz);
  if (speed > spec.top) {
    car.vx *= spec.top / speed;
    car.vz *= spec.top / speed;
    speed = spec.top;
  }

  air.vy += (rise * spec.climb - fall * spec.sink - air.vy) * (1 - Math.exp(-4 * dt));
  // El turbo puede recorrer varios metros por fotograma. Comprueba los obstáculos en pasos cortos.
  const steps = Math.max(1, Math.ceil(speed * dt / (RADIUS / 2)));
  const step = dt / steps;
  car.hit = null;
  for (let i = 0; i < steps; i++) {
    let y = air.y + air.vy * step;
    const nx = car.x + car.vx * step;
    const nz = car.z + car.vz * step;
    const hit = airBlocked(world, nx, nz, y);
    car.hit ??= hit;
    // Se desliza a lo largo de lo que estorbe, como el coche.
    if (!hit) {
      car.x = nx;
      car.z = nz;
    } else if (!airBlocked(world, nx, car.z, y)) {
      car.x = nx;
      car.vz = 0;
      car.vx *= 0.9;
    } else if (!airBlocked(world, car.x, nz, y)) {
      car.z = nz;
      car.vx = 0;
      car.vz *= 0.9;
    } else {
      car.vx *= -0.2;
      car.vz *= -0.2;
    }

    // Debajo de una calzada en alto no se sube a través de ella.
    const over = world.decks.at(car.x, car.z, y + 1.5);
    if (over && over.y > y && over.y - y < 3) {
      y = Math.min(y, over.y - 1.4);
      if (air.vy > 0) air.vy = 0;
    }
    const under = surface(world, car.x, car.z, y);
    const floor = under + (spec.floor ?? CLEARANCE);
    if (y < floor) {
      y = floor;
      if (air.vy < 0) air.vy = 0;
    }
    const ceiling = Math.max(world.heightAt(car.x, car.z), SEA_LIMIT) + spec.ceiling;
    if (y > ceiling) {
      y = Math.max(ceiling, y - 15 * step);
      if (air.vy > 0) air.vy = 0;
    }
    air.y = y;
    air.agl = y - under;
  }

  // Para el aspecto: se inclina hacia donde avanza y se ladea al girar.
  car.speed = car.vx * fx + car.vz * fz;
  const along = clamp(car.speed / spec.top, -1, 1);
  const ease = 1 - Math.exp(-5 * dt);
  air.pitch += (along * 0.35 - air.pitch) * ease;
  air.roll += (clamp(-air.yaw * Math.abs(along) * 0.45, -0.4, 0.4) - air.roll) * ease;
  return car;
}

// ¿Está (x, y, z) dentro de un edificio, de un barco o del terreno?
export function inside(world, x, y, z) {
  return y < solidTop(world, x, z) + 0.3;
}

// Dónde poner la cámara de persecución: detrás y encima del dron, sin meterse en un edificio ni
// en el terreno. Devuelve { x, y, z }.
export function droneCamera(world, car, back, up, out = { x: 0, y: 0, z: 0 }) {
  const { y } = car.air;
  const tx = car.x - Math.sin(car.heading) * back;
  const tz = car.z - Math.cos(car.heading) * back;
  const ty = y + up;
  const length = Math.hypot(back, up);
  const steps = Math.max(1, Math.ceil(length / 0.75));
  let reach = 1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = car.x + (tx - car.x) * t;
    const z = car.z + (tz - car.z) * t;
    const height = y + (ty - y) * t;
    if (height < solidTop(world, x, z) + 0.5) {
      reach = (i - 1) / steps;
      break;
    }
  }
  out.x = car.x + (tx - car.x) * reach;
  out.z = car.z + (tz - car.z) * reach;
  // Pegado a una pared, la cámara queda sobre el dron en vez de dentro del muro.
  out.y = Math.max(y + (ty - y) * reach, y + 0.9);
  return out;
}
