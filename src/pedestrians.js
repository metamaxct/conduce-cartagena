// Peatones: figuras sencillas que andan por aceras, calles peatonales y sendas cerca del jugador.
// Nunca pisan edificios ni mar, se apartan del coche y jamás quedan debajo de él. No tocan el coche:
// el jugador no choca con ellos. La lógica no necesita navegador.
import * as THREE from '../vendor/three.module.js';
import { pointInRing, SEA_LIMIT } from './world.js';
import { buildGraph, lanePoint, pickNear, mergeParts, instances, HIDDEN } from './traffic.js';

// Cuánto se levanta del terreno lo que pinta city.js en cada senda.
const FOOT = { footway: 0.1, pedestrian: 0.14, path: 0.08 };
const PAVEMENT = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const SHIRTS = ['#c8463c', '#2f6f9f', '#e0b13a', '#3d8b5f', '#eeeae0', '#7a4f9a', '#d97a2b', '#445064', '#d46a86', '#5aa6a6'];
const SKIN = ['#f2cfac', '#d9a77c', '#b57c58', '#8e593c', '#603d2e'];
const CLOTH = ['#364153', '#756657', '#292d34', '#6b796e', '#51586a', '#8f6e54'];
const HIP = 0.85;

// En el mapa hay sendas peatonales trazadas encima de una calle: por esas no se anda.
function markOverAsphalt(graph, roads) {
  const CELL = 20;
  const cells = new Map();
  const asphalt = roads.filter((r) => !r.t && (PAVEMENT.has(r.k) || r.k === 'service'));
  for (const road of asphalt) {
    for (let i = 1; i < road.p.length; i++) {
      const [a, b] = [road.p[i - 1], road.p[i]];
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5) || 1;
      for (let k = 0; k <= steps; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / steps;
        const z = a[1] + ((b[1] - a[1]) * k) / steps;
        const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push([x, z, road.w / 2]);
      }
    }
  }
  const covered = (x, z) => {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cz - 1; j <= cz + 1; j++) {
        if (cells.get(`${i},${j}`)?.some(([px, pz, half]) => Math.hypot(px - x, pz - z) < half - 0.3)) return true;
      }
    }
    return false;
  };
  for (const edge of graph.edges) {
    if (!Object.hasOwn(FOOT, edge.road.k)) continue;
    let on = 0;
    let total = 0;
    for (let i = 1; i < edge.pts.length; i++) {
      const [a, b] = [edge.pts[i - 1], edge.pts[i]];
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3) || 1;
      for (let k = 0; k < steps; k++) {
        const x = a[0] + ((b[0] - a[0]) * (k + 0.5)) / steps;
        const z = a[1] + ((b[1] - a[1]) * (k + 0.5)) / steps;
        total++;
        if (covered(x, z)) on++;
      }
    }
    // Un cruce corto deja solo una parte sobre el asfalto; una senda superpuesta, casi toda.
    edge.overAsphalt = on > total * 0.6 && edge.len > 14;
  }
}

// options: random, max, near/far (anillo donde aparecen), drop (a qué distancia se reciclan),
// spawn: false para colocarlos a mano (pruebas).
export function createPedestrians(world, options = {}) {
  const { random = Math.random, max = 78, near = 45, far = 170, drop = 200, spawn = true } = options;
  const theatre = world.data.extras?.theatre;
  const walkable = (road) => {
    if (road.t) return false;
    // Los senderos del interior del Teatro Romano quedan bajo el graderío.
    if (Object.hasOwn(FOOT, road.k)) return !(theatre && road.p.every(([x, z]) => pointInRing(x, z, theatre)));
    // Junto a un puente de coches la «acera» calculada quedaría en el aire.
    return PAVEMENT.has(road.k) && !road.span;
  };
  const graph = buildGraph(world.data.roads, walkable);
  markOverAsphalt(graph, world.data.roads);
  const { minX, maxX, minZ, maxZ } = world.data.bounds;

  const free = (x, z) => x > minX + 2 && x < maxX - 2 && z > minZ + 2 && z < maxZ - 2
    && world.heightAt(x, z) >= SEA_LIMIT && !world.buildingAt(x, z);

  const walkers = Array.from({ length: max }, (_, id) => ({
    id, active: false, x: 0, z: 0, y: 0, level: 0, lift: 0, heading: 0, speed: 0, phase: 0, swing: 0,
    edge: null, dir: 1, s: 0, side: 1, jitter: 0, wait: 0, flips: 0, dodging: false,
  }));

  const group = new THREE.Group();
  group.name = 'peatones';
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const torso = instances(mergeParts([
    [box(0.38, 0.6, 0.22, 0, 1.15, 0), '#ffffff'],
    [box(0.09, 0.56, 0.11, -0.25, 1.15, 0), '#ffffff'],
    [box(0.09, 0.56, 0.11, 0.25, 1.15, 0), '#ffffff'],
  ]), max);
  const head = instances(mergeParts([
    [box(0.22, 0.23, 0.22, 0, 1.59, 0), '#ffffff'],
    [box(0.24, 0.08, 0.24, 0, 1.73, -0.01), '#5a4833'],
  ]), max);
  const legs = instances(mergeParts([[box(0.13, HIP, 0.15, 0, -HIP / 2, 0), '#ffffff']]), max * 2);
  group.add(torso, head, legs);

  const offsetOf = (w, edge) => (Object.hasOwn(FOOT, edge.road.k)
    ? w.jitter * Math.max(0, edge.road.w / 2 - 0.5)
    : w.side * (edge.road.w / 2 + 1));

  const target = { x: 0, z: 0 };
  const aim = (w) => lanePoint(w.edge, w.dir, w.s, offsetOf(w, w.edge), target);

  // Pone un peatón en un tramo, a s metros en su sentido; null si ahí no se puede estar.
  function place(edge, dir, s, side = 1, w = walkers.find((o) => !o.active)) {
    if (!w || edge.overAsphalt) return null;
    Object.assign(w, { edge, dir, s, side, jitter: random() * 2 - 1 });
    aim(w);
    if (!free(target.x, target.z)) return null;
    const foot = Object.hasOwn(FOOT, edge.road.k);
    const own = world.decks.own(edge.road, target.x, target.z) ?? world.heightAt(target.x, target.z);
    const level = world.groundAt(target.x, target.z, null, own);
    // La acera calculada no vale donde la calle va en talud o sobre un muro.
    if (!foot && Math.abs(level - own) > 1.2) return null;
    Object.assign(w, {
      active: true, x: target.x, z: target.z, level, y: level, lift: foot ? FOOT[edge.road.k] : 0.05,
      speed: 0.9 + random() * 0.8, phase: random() * 6, swing: 0, wait: 0, flips: 0, dodging: false,
      heightScale: 0.8 + (w.id * 83 % 101) / 305, widthScale: 0.82 + (w.id * 61 % 101) / 255,
      heading: Math.atan2(dir * (edge.pts[1][0] - edge.pts[0][0]), dir * (edge.pts[1][1] - edge.pts[0][1])),
    });
    torso.setColorAt(w.id, new THREE.Color(SHIRTS[Math.floor(random() * SHIRTS.length)]));
    head.setColorAt(w.id, new THREE.Color(SKIN[w.id % SKIN.length]));
    const trousers = new THREE.Color(CLOTH[(w.id * 11) % CLOTH.length]);
    legs.setColorAt(w.id * 2, trousers);
    legs.setColorAt(w.id * 2 + 1, trousers);
    for (const mesh of [torso, head, legs]) mesh.instanceColor.needsUpdate = true;
    return w;
  }

  function hide(w) {
    torso.setMatrixAt(w.id, HIDDEN);
    head.setMatrixAt(w.id, HIDDEN);
    legs.setMatrixAt(w.id * 2, HIDDEN);
    legs.setMatrixAt(w.id * 2 + 1, HIDDEN);
    for (const mesh of [torso, head, legs]) mesh.instanceMatrix.needsUpdate = true;
  }

  function remove(w) {
    w.active = false;
    hide(w);
  }

  function turnBack(w) {
    w.dir = -w.dir;
    w.s = w.edge.len - w.s;
    w.side = -w.side;
    w.jitter = -w.jitter;
    w.wait = 0;
    w.flips += 1;
  }

  function advance(w) {
    const end = w.dir > 0 ? w.edge.b : w.edge.a;
    const exits = graph.exits[end];
    // Cualquier salida menos volver sobre sus pasos.
    let n = exits.length;
    let k = Math.floor(random() * n);
    while (n && (exits[k].edge.overAsphalt || (exits[k].edge === w.edge && exits[k].dir === -w.dir))) {
      k = (k + 1) % exits.length;
      n--;
    }
    if (exits.length < 2 || !n) return turnBack(w);
    w.s = 0;
    w.edge = exits[k].edge;
    w.dir = exits[k].dir;
    w.lift = FOOT[w.edge.road.k] ?? 0.05;
  }

  // ---------- coches ----------

  const me = { x: 0, z: 0, fx: 0, fz: 1, hw: 0.9, hl: 2.1, y: 0, ux: 0, uz: 1, v: 0 };

  function readPlayer(car) {
    me.x = car.x;
    me.z = car.z;
    me.fx = Math.sin(car.heading);
    me.fz = Math.cos(car.heading);
    me.hw = car.spec?.half[0] ?? 0.9;
    me.hl = car.spec?.half[1] ?? 2.1;
    me.y = car.level ?? world.heightAt(car.x, car.z);
    me.v = Math.hypot(car.vx, car.vz);
    me.ux = me.v > 0.7 ? car.vx / me.v : me.fx;
    me.uz = me.v > 0.7 ? car.vz / me.v : me.fz;
  }

  // ¿Cae (x, z) dentro de la caja del vehículo agrandada en pad metros?
  const within = (v, x, z, pad) => {
    const dx = x - v.x;
    const dz = z - v.z;
    return Math.abs(dx * v.fx + dz * v.fz) < v.hl + pad && Math.abs(dx * v.fz - dz * v.fx) < v.hw + pad;
  };

  function inTheWay(w, x, z, vehicles) {
    // Solo estorba el paso que acerca: quien ya está al lado puede alejarse.
    const closer = (v) => within(v, x, z, 0.6) && (x - v.x) ** 2 + (z - v.z) ** 2 < (w.x - v.x) ** 2 + (w.z - v.z) ** 2;
    if (Math.abs(me.y - w.y) < 2.5 && closer(me)) return true;
    if (vehicles) {
      for (const v of vehicles) {
        if (v.active && Math.abs(v.x - x) < 5 && Math.abs(v.z - z) < 5 && Math.abs(v.y - w.y) < 2.5 && closer(v)) return true;
      }
    }
    return false;
  }

  // Quitarse de lado de una trayectoria que va por (ux, uz); lat es cuánto se está ya apartado.
  function aside(w, ux, uz, lat, run) {
    const sign = lat >= 0 ? 1 : -1;
    for (let k = 0; k < 2; k++) {
      // Cambiar de lado solo si aún está casi en el centro.
      if (k && Math.abs(lat) > 0.5) return;
      const way = k ? -sign : sign;
      const x = w.x + uz * way * run;
      const z = w.z - ux * way * run;
      if (!free(x, z)) continue;
      w.heading = Math.atan2(uz * way, -ux * way);
      w.x = x;
      w.z = z;
      w.swing += run * 3;
      return;
    }
  }

  // El jugador viene hacia él, o un coche está parado esperándole: apartarse.
  function dodge(w, dt, vehicles) {
    if (me.v > 0.7 && Math.abs(w.y - me.y) <= 2.5) {
      const dx = w.x - me.x;
      const dz = w.z - me.z;
      const along = dx * me.ux + dz * me.uz;
      const lat = dx * me.uz - dz * me.ux;
      if (along >= -me.hl && along <= me.hl + 2 + me.v * 1.5 && Math.abs(lat) <= me.hw + 1.2) {
        aside(w, me.ux, me.uz, lat, Math.min(5.5, 2.5 + me.v * 0.3) * dt);
        return true;
      }
    }
    if (vehicles) {
      for (const v of vehicles) {
        if (!v.active || (v.blocker !== w && v.yieldTo !== w)) continue;
        aside(w, v.fx, v.fz, (w.x - v.x) * v.fz - (w.z - v.z) * v.fx, 1.8 * dt);
        return true;
      }
    }
    return false;
  }

  // Saltos visibles (más de medio metro, o desaparecer) del último recurso: jugador o tráfico.
  const ejected = { player: 0, traffic: 0 };

  // Último recurso: nadie queda dentro de un coche. Salta al borde libre más cercano, o desaparece.
  function eject(w, v) {
    if (!within(v, w.x, w.z, 0.3)) return;
    const dx = w.x - v.x;
    const dz = w.z - v.z;
    const along = dx * v.fx + dz * v.fz;
    const lat = dx * v.fz - dz * v.fx;
    const W = v.hw + 0.35;
    const L = v.hl + 0.35;
    let best = Infinity;
    let bx = 0;
    let bz = 0;
    for (let k = 0; k < 4; k++) {
      const a = k < 2 ? along : k === 2 ? L : -L;
      const s = k === 0 ? W : k === 1 ? -W : lat;
      const x = v.x + v.fx * a + v.fz * s;
      const z = v.z + v.fz * a - v.fx * s;
      const d = Math.hypot(x - w.x, z - w.z);
      if (d < best && free(x, z)) {
        best = d;
        bx = x;
        bz = z;
      }
    }
    if (best > 0.5) ejected[v === me ? 'player' : 'traffic']++;
    if (best === Infinity) {
      remove(w);
      return;
    }
    w.x = bx;
    w.z = bz;
  }

  function walk(w, dt, vehicles) {
    w.flips = Math.max(0, w.flips - dt * 0.4);
    const oldX = w.x;
    const oldZ = w.z;
    w.dodging = dodge(w, dt, vehicles);
    if (!w.dodging) {
      aim(w);
      let dx = target.x - w.x;
      let dz = target.z - w.z;
      let d = Math.hypot(dx, dz);
      if (d < 0.7) {
        w.s += w.speed * dt;
        if (w.s >= w.edge.len) advance(w);
        aim(w);
        dx = target.x - w.x;
        dz = target.z - w.z;
        d = Math.hypot(dx, dz);
      }
      if (d > 1e-3) {
        const step = Math.min(d, w.speed * 1.25 * dt);
        const x = w.x + (dx / d) * step;
        const z = w.z + (dz / d) * step;
        if (!free(x, z)) {
          if (w.flips < 4) turnBack(w);
        } else if (inTheWay(w, x + (dx / d) * 0.4, z + (dz / d) * 0.4, vehicles)) {
          w.wait += dt;
          if (w.wait > 2.5) turnBack(w);
        } else {
          w.x = x;
          w.z = z;
          w.wait = 0;
          w.heading = Math.atan2(dx, dz);
          w.swing += step * 4.2;
        }
      }
    }
    if (Math.abs(me.y - w.y) < 2.5) eject(w, me);
    if (w.active && vehicles) {
      for (const v of vehicles) {
        if (w.active && v.active && Math.abs(v.x - w.x) < 4 && Math.abs(v.z - w.z) < 4 && Math.abs(v.y - w.y) < 2.5) eject(w, v);
      }
    }
    return Math.hypot(w.x - oldX, w.z - oldZ);
  }

  // ---------- bucle ----------

  const spot = { edge: null, s: 0 };

  function trySpawn(car, w, first) {
    const from = first ? 8 : near;
    if (!pickNear(graph, random, car.x, car.z, from, far, spot)) return false;
    // Pesa más los paseos y calles peatonales que una acera corriente.
    const centre = Math.hypot(car.x, car.z) < 1100;
    if (centre && !Object.hasOwn(FOOT, spot.edge.road.k) && random() < 0.48) return false;
    const dir = random() < 0.5 ? 1 : -1;
    if (!place(spot.edge, dir, dir > 0 ? spot.s : spot.edge.len - spot.s, random() < 0.5 ? 1 : -1, w)) return false;
    const dx = w.x - car.x;
    const dz = w.z - car.z;
    const d = Math.hypot(dx, dz);
    const ahead = !first && d < 90 && dx * Math.sin(car.heading) + dz * Math.cos(car.heading) > d * 0.55;
    // Una acera no aparece en mitad de otra calzada.
    if (d < from || d > far || ahead || (!Object.hasOwn(FOOT, w.edge.road.k) && world.onRoad(w.x, w.z))) {
      w.active = false;
      return false;
    }
    if (walkers.some((other) => other !== w && other.active && Math.abs(other.x - w.x) < 0.65 && Math.abs(other.z - w.z) < 0.65)) {
      w.active = false;
      return false;
    }
    return true;
  }

  const dummy = new THREE.Object3D();
  const leg = new THREE.Matrix4();

  function draw(w, moving) {
    const a = moving ? Math.sin(w.swing) * 0.55 : 0;
    dummy.position.set(w.x, Math.max(w.y, SEA_LIMIT) + w.lift + (moving ? Math.abs(Math.cos(w.swing)) * 0.04 : 0), w.z);
    dummy.rotation.y = w.heading;
    dummy.scale.set(w.widthScale, w.heightScale, w.widthScale);
    dummy.updateMatrix();
    torso.setMatrixAt(w.id, dummy.matrix);
    head.setMatrixAt(w.id, dummy.matrix);
    for (let i = 0; i < 2; i++) {
      leg.makeRotationX(i ? -a : a).setPosition(i ? 0.1 : -0.1, HIP, 0).premultiply(dummy.matrix);
      legs.setMatrixAt(w.id * 2 + i, leg);
    }
  }

  let first = true;
  let cursor = 0;
  let density = 1;
  // vehicles (opcional): traffic.cars, para no meterse delante de ellos.
  function update(dt, car, vehicles) {
    readPlayer(car);
    if (spawn) {
      const target = Math.round(max * density);
      if (first) {
        let n = 0;
        for (let i = 0; i < max * 60 && n < target; i++) {
          const w = walkers.find((o) => !o.active);
          if (!w) break;
          if (trySpawn(car, w, true)) {
            if (within(me, w.x, w.z, 1)) w.active = false;
            else n++;
          }
        }
      } else if (walkers.filter((walker) => walker.active).length < target) {
        for (let i = 0; i < max; i++) {
          const w = walkers[(cursor + i) % max];
          if (w.active) continue;
          for (let k = 0; k < 4; k++) if (trySpawn(car, w, false)) break;
          cursor = (w.id + 1) % max;
          break;
        }
      }
    }
    first = false;
    for (const w of walkers) {
      if (!w.active) continue;
      const away = Math.hypot(w.x - car.x, w.z - car.z);
      if (away > drop || (w.flips >= 3.5 && away > 30)) {
        remove(w);
        continue;
      }
      const moved = walk(w, dt, vehicles);
      if (!w.active) continue;
      if (moved > 1e-4) {
        w.level = w.y = world.groundAt(w.x, w.z, null, w.level);
        if (!Object.hasOwn(FOOT, w.edge.road.k)) w.lift = world.onRoad(w.x, w.z) ? 0.22 : 0.05;
      }
      draw(w, moved > 1e-4);
    }
    for (const mesh of [torso, head, legs]) mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group, update, walkers, graph, free, place, remove, ejected,
    setDensity(fraction) { density = Math.max(0, Math.min(1, fraction)); },
  };
}
