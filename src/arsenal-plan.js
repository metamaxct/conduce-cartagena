// Arsenal Militar: qué va en cada sitio, sin gráficos. Registra los obstáculos.
import { pointInRing, SEA_LIMIT } from './world.js';

// Recinto sacado del mapa: Muralla de Carlos III (w1408293859, w1130160666) al noroeste,
// muros w374918511 y w276625632 al norte y al este, Puerta del Arsenal, muro w397785294,
// costa sur de la dársena y el astillero de Navantia hasta el borde del mapa por el oeste.
export const AREA = [
  // Al oeste, la muralla (w369922235): la carretera de la Algameca queda fuera.
  [-1160, 360], [-1181.6, 348.4], [-1148.1, 294.2], [-1095.2, 208.7], [-1054.6, 138.2], [-1062.1, 132.3], [-1058, 116.8],
  [-1047.3, 107.4], [-1039.5, 111.2], [-1017.4, 73.8], [-947.2, -54.5], [-930.2, -88.5], [-918.1, -112.8], [-924.6, -118], [-919.8, -133.5], [-909, -142.4],
  [-899.2, -136.2], [-757.9, -332.9], [-724, -460.1], [-719.2, -463], [-657.7, -477.8], [-649.6, -475.5], [-614.2, -448.8],
  [-374.6, -266.7], [-337.8, -119.1], [-324.1, -63.8], [-320.1, -47], [-313.7, -21.4], [-302.4, 24.2], [-298.2, 41.2],
  [-285, 94.5], [-279.1, 118.5], [-294.5, 287.8], [-335.2, 295.3], [-428.9, 286.7], [-760, 430], [-1160, 430],
];
export const GATE = 120;
export const PERIMETER_WALLS = ['w276625632', 'w397785294', 'w374918511', 'w1452410738', 'w274537913'];
export const CITY_WALLS = ['w1130160666', 'w1408293859', 'w369922235'];
const CIVIC = /Museo|Pañol|Portada|Puerta|Iglesia|Parroquia|Casa /i;

export const WALL = { thick: 0.9, high: 6 };
export const CITY_WALL = { inner: 1.2, outer: 3.4, top: 1.2, high: 8.5, cordon: 6 };

export const inArsenal = (x, z) => pointInRing(x, z, AREA);

// Secuencia pseudoaleatoria fija, como en furniture.js.
function sequence(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

export function areaOf(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return s / 2;
}

export function centroid(ring) {
  const a = areaOf(ring);
  if (Math.abs(a) < 1e-6) return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  let x = 0;
  let z = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    x += (ring[j][0] + ring[i][0]) * f;
    z += (ring[j][1] + ring[i][1]) * f;
  }
  return [x / (6 * a), z / (6 * a)];
}

// Rectángulo mínimo que envuelve la planta, alineado con alguno de sus lados.
export function orientedBox(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.5) continue;
    const u = [(bx - ax) / len, (bz - az) / len];
    const v = [-u[1], u[0]];
    const us = ring.map(([x, z]) => x * u[0] + z * u[1]);
    const vs = ring.map(([x, z]) => x * v[0] + z * v[1]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, u, v, u0, u1, v0, v1 };
  }
  let { u, v, u0, u1, v0, v1 } = best;
  // El eje u queda siempre a lo largo del lado mayor.
  if (v1 - v0 > u1 - u0) [u, v, u0, u1, v0, v1] = [v, [-v[0], -v[1]], v0, v1, -u1, -u0];
  const cu = (u0 + u1) / 2;
  const cv = (v0 + v1) / 2;
  return { u, v, length: u1 - u0, width: v1 - v0, area: best.area, centre: [u[0] * cu + v[0] * cv, u[1] * cu + v[1] * cv] };
}

// Piezas de la puerta: edificios cuyo centro cae dentro de la planta de la Puerta del Arsenal.
export function gateParts(world) {
  const gate = world.data.buildings[GATE]?.p;
  if (!gate) return [];
  return world.data.buildings.flatMap((b, i) => (i !== GATE && pointInRing(...centroid(b.p), gate) ? [i] : []));
}

const photoBuildings = (world) => new Set([...(world.photoEdges ?? [])].map((key) => Number(key.split(':')[0])));

export function arsenalBuildings(world) {
  const photo = photoBuildings(world);
  const gate = world.data.buildings[GATE]?.p;
  const out = new Set();
  world.data.buildings.forEach((b, i) => {
    const [cx, cz] = centroid(b.p);
    if (photo.has(i) || i === GATE) return;
    // Las piezas metidas en la puerta (cuerpo y torre del reloj) las dibuja arsenal.js como puerta.
    if ((gate && pointInRing(cx, cz, gate)) || (inArsenal(cx, cz) && !CIVIC.test(b.n ?? ''))) out.add(i);
  });
  return out;
}

const hash = (n) => ((n * 2654435761) >>> 0) / 4294967296;

// Aspecto de cada nave: fila de la textura de fachada, colores, alero y tipo de cubierta.
export function shedStyle(building, n) {
  const ring = building.p;
  const box = orientedBox(ring);
  const area = Math.abs(areaOf(ring));
  const fill = area / box.area;
  const [cx, cz] = centroid(ring);
  const r = hash(n + 1);
  const regular = fill > 0.82 && !(building.holes?.length);
  const navantia = cx < -790 && cz > -60;
  const barracks = /Alojamiento|Galera/i.test(building.n ?? '') || (box.width < 22 && box.length / box.width > 1.4 && area < 1200 && r < 0.35);
  let style;
  if (barracks) {
    style = { row: 3, bay: 4, roof: '#9a5038', eave: Math.max(9.5, Math.min(building.h, 13)), kind: 'gable' };
  } else if (navantia || /Submarin/i.test(building.n ?? '') || (area > 9000 && r < 0.5)) {
    // Naves modernas de chapa clara, como la de la Base de Submarinos y las de Navantia.
    style = { row: 2, bay: 5, roof: '#8e989e', eave: Math.min(18, 8 + Math.sqrt(area) / 12), kind: box.width > 45 ? 'saw' : 'gable' };
  } else if (box.length / box.width > 3.5 || (area < 2500 && r < 0.45)) {
    // Almacenes dieciochescos alargados: arcos de piedra y teja.
    style = { row: 0, bay: 5, roof: r < 0.6 ? '#9a5038' : '#a8614a', eave: Math.min(12, 6.5 + box.width / 5), kind: 'gable' };
  } else {
    style = { row: 1, bay: 6, roof: r < 0.5 ? '#7f878c' : '#8b5a44', eave: Math.min(15, 6 + Math.sqrt(area) / 9), kind: box.width > 40 ? 'saw' : 'gable' };
  }
  if (!regular) style.kind = 'flat';
  style.rise = style.kind === 'saw' ? 3.2 : Math.min(box.width * (style.row === 2 ? 0.14 : 0.26), 8);
  return { ...style, box };
}

// Rasgos de detail.json por id.
const features = (detail, ids) => ids.map((id) => detail?.features?.find((f) => f.id === id)).filter(Boolean);

// Zonas delante de las fotos de fachada, donde no se puede poner nada.
export function photoZones(world) {
  const zones = [];
  for (const key of world.photoEdges ?? []) {
    const [n, i] = key.split(':').map(Number);
    const ring = world.data.buildings[n]?.p;
    if (!ring) continue;
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) continue;
    const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    let out = [u[1], -u[0]];
    if (pointInRing((a[0] + b[0]) / 2 + out[0] * 0.3, (a[1] + b[1]) / 2 + out[1] * 0.3, ring)) out = [-out[0], -out[1]];
    zones.push({ a, u, out, len });
  }
  return zones;
}

export const inPhotoZone = (zones, x, z, depth = 4) => zones.some(({ a, u, out, len }) => {
  const s = (x - a[0]) * u[0] + (z - a[1]) * u[1];
  const d = (x - a[0]) * out[0] + (z - a[1]) * out[1];
  return s > -1 && s < len + 1 && d > -0.5 && d < depth;
});

const inBounds = (world, x, z) => {
  const { minX, maxX, minZ, maxZ } = world.data.bounds;
  return x > minX + 5 && x < maxX - 5 && z > minZ + 5 && z < maxZ - 5;
};

// Recorre la línea cada metro y la corta donde pisa calzada (en el eje o a `clear` de él),
// donde sale del mapa o donde taparía una foto. Devuelve tramos con sus esquinas.
export function wallRuns(world, line, clear, zones = []) {
  const runs = [];
  let run = null;
  const close = () => {
    if (run && run.length > 1 && Math.hypot(run.at(-1).x - run[0].x, run.at(-1).z - run[0].z) > 2) runs.push(run);
    run = null;
  };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    const steps = Math.max(1, Math.ceil(len));
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const z = az + ((bz - az) * k) / steps;
      const ok = inBounds(world, x, z) && [0, clear, -clear].every((o) => !world.onRoad(x + uz * o, z - ux * o)) && !inPhotoZone(zones, x, z, 3);
      if (!ok) {
        close();
        continue;
      }
      run ??= [];
      run.push({ x, z, corner: k === 0 || k === steps });
    }
  }
  close();
  // Solo hacen falta las esquinas y los extremos para dibujar.
  return runs.map((r) => r.filter((p, i) => p.corner || i === 0 || i === r.length - 1));
}

// Lado de fuera de un tramo: el que se aleja del recinto.
function outward(ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const n = [(bz - az) / len, -(bx - ax) / len];
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;
  return inArsenal(mx + n[0] * 3, mz + n[1] * 3) && !inArsenal(mx - n[0] * 3, mz - n[1] * 3) ? [-n[0], -n[1]] : n;
}

// Garitas en las esquinas que giran mucho y cada 140 m en los tramos largos.
function sentryPoints(runs, every = 140) {
  const out = [];
  for (const run of runs) {
    let since = every / 2;
    for (let i = 0; i < run.length; i++) {
      const p = run[i];
      const prev = run[i - 1];
      const next = run[i + 1];
      if (prev) since += Math.hypot(p.x - prev.x, p.z - prev.z);
      let turn = 0;
      if (prev && next) {
        const a = Math.atan2(p.x - prev.x, p.z - prev.z);
        const b = Math.atan2(next.x - p.x, next.z - p.z);
        turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
      }
      const end = !prev || !next;
      if (turn > 0.42 || (end && since > 30) || since > every) {
        const q = next ?? prev;
        const [ox, oz] = next ? outward(p.x, p.z, q.x, q.z) : outward(q.x, q.z, p.x, p.z);
        out.push({ x: p.x, z: p.z, out: [ox, oz] });
        since = 0;
      }
    }
  }
  return out;
}

const sampleLine = (a, b, step) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(len / step));
  return Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
};

// Bordes de muelle: tramos de costa y pantalanes dentro del recinto, con el lado del agua.
function quayEdges(world) {
  const edges = [];
  for (const line of world.data.lines ?? []) {
    if (line.k !== 'coastline' && line.k !== 'pier') continue;
    for (let i = 1; i < line.p.length; i++) {
      const a = line.p[i - 1];
      const b = line.p[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 3 || !inArsenal((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const n = [u[1], -u[0]];
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[1] + b[1]) / 2;
      const wet = (s) => world.heightAt(mx + n[0] * s, mz + n[1] * s) < SEA_LIMIT;
      if (line.k === 'pier') {
        edges.push({ a, b, u, out: n, len, pier: true });
      } else if (wet(4) !== wet(-4)) {
        const out = wet(4) ? n : [-n[0], -n[1]];
        // La cara del muelle, recta, va hasta donde el relieve ya queda bajo el agua.
        let reach = 0;
        for (let t = 0; t <= 1; t += 2 / len) {
          let d = 0;
          while (d < 5 && world.heightAt(a[0] + (b[0] - a[0]) * t + out[0] * d, a[1] + (b[1] - a[1]) * t + out[1] * d) > 0) d += 0.5;
          reach = Math.max(reach, d);
        }
        edges.push({ a, b, u, out, len, reach });
      }
    }
  }
  return edges;
}

const clearOfRoads = (world, x, z, margin) => [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(([dx, dz]) => !world.onRoad(x + dx, z + dz));
const dry = (world, x, z) => world.heightAt(x, z) >= SEA_LIMIT + 0.15;

// Buques: casco local con proa hacia +z. Puntos que deben caer en el agua.
export function hullPoints(ship) {
  const s = Math.sin(ship.angle);
  const c = Math.cos(ship.angle);
  const at = (side, along) => [ship.x + side * c + along * s, ship.z - side * s + along * c];
  const h = ship.length / 2;
  const w = ship.beam / 2;
  return [at(0, h), at(0, -h), at(w, h / 2), at(-w, h / 2), at(w, -h / 2), at(-w, -h / 2), at(w, 0), at(-w, 0)];
}
const afloat = (world, ship) => hullPoints(ship).every(([x, z]) => world.heightAt(x, z) < SEA_LIMIT);

const SHIPS = [
  // Submarinos en las dos dársenas estrechas junto a la Base de Submarinos.
  { kind: 'sub', label: 'S-81', length: 81, beam: 7.3, inlet: [[-780.5, -52.9], [-799.7, -129.1]] },
  { kind: 'sub', label: 'S-74', length: 67.6, beam: 6.8, inlet: [[-738.5, -63.9], [-758.5, -139.4]] },
  // Patrullero de altura y cazaminas a lo largo de los muelles.
  { kind: 'patrol', label: 'P-44', length: 94, beam: 14.2, quay: [[-723.9, -67.9], [-541.7, -116]], at: 0.5 },
  { kind: 'mine', label: 'M-31', length: 54, beam: 10.7, quay: [[-387.3, -120.6], [-517.9, -88.5]], at: 0.62 },
  { kind: 'mine', label: 'M-33', length: 54, beam: 10.7, quay: [[-516, -131.4], [-396.7, -161.3]], at: 0.3 },
  { kind: 'mine', label: 'M-35', length: 54, beam: 10.7, quay: [[-541.2, -89.7], [-474.2, 176.9]], at: 0.35 },
  { kind: 'salvage', label: 'A-20', length: 52, beam: 11, quay: [[-541.2, -89.7], [-474.2, 176.9]], at: 0.72 },
];

function placeShip(world, spec) {
  if (spec.inlet) {
    const [[mx, mz], [hx, hz]] = spec.inlet;
    const len = Math.hypot(mx - hx, mz - hz);
    const ux = (mx - hx) / len;
    const uz = (mz - hz) / len;
    // Proa hacia la salida; la popa queda a pocos metros del fondo de la dársena.
    for (let gap = 5; gap < 30; gap += 1) {
      const ship = { ...spec, x: hx + ux * (gap + spec.length / 2), z: hz + uz * (gap + spec.length / 2), angle: Math.atan2(ux, uz) };
      if (afloat(world, ship)) return ship;
    }
    return null;
  }
  const [[ax, az], [bx, bz]] = spec.quay;
  const len = Math.hypot(bx - ax, bz - az);
  const u = [(bx - ax) / len, (bz - az) / len];
  let n = [u[1], -u[0]];
  if (world.heightAt((ax + bx) / 2 + n[0] * 20, (az + bz) / 2 + n[1] * 20) >= SEA_LIMIT) n = [-n[0], -n[1]];
  for (const shift of [0, 6, -6, 12, -12, 20, -20]) {
    for (let off = spec.beam / 2 + 2; off < spec.beam / 2 + 9; off += 1) {
      const s = len * spec.at + shift;
      const ship = { ...spec, x: ax + u[0] * s + n[0] * off, z: az + u[1] * s + n[1] * off, angle: Math.atan2(u[0], u[1]) };
      if (afloat(world, ship)) return ship;
    }
  }
  return null;
}

// Grúa pórtico: patas a ambos lados de la vía, en tierra y fuera de calzadas y edificios.
function placePortal(world, edge, t, taken) {
  const { a, u, out, len } = edge;
  // El muelle suele tener solo una franja de 5 m entre el borde y la calzada: vía estrecha.
  for (const [near, far] of [[1.4, 5.4], [1.8, 8]]) {
    for (const shift of [0, 5, -5, 10, -10, 16, -16, 24, -24]) {
      const s = len * t + shift;
      if (s < 6 || s > len - 6) continue;
      const legs = [];
      for (const along of [-3.5, 3.5]) {
        for (const inland of [near, far]) legs.push([a[0] + u[0] * (s + along) - out[0] * inland, a[1] + u[1] * (s + along) - out[1] * inland]);
      }
      const ok = legs.every(([x, z]) => dry(world, x, z) && !world.buildingAt(x, z) && clearOfRoads(world, x, z, 0.9)) && !taken.some((p) => Math.hypot(p.x - legs[0][0], p.z - legs[0][1]) < 25);
      if (ok) {
        const x = a[0] + u[0] * s - out[0] * (near + far) / 2;
        const z = a[1] + u[1] * s - out[1] * (near + far) / 2;
        return { x, z, legs, gauge: far - near, angle: Math.atan2(out[0], out[1]) };
      }
    }
  }
  return null;
}

// Primer hueco libre de radio r en espiral alrededor del punto dado.
function freeSpot(world, x0, z0, r, reach = 60) {
  for (let d = 0; d <= reach; d += 3) {
    const tries = Math.max(1, Math.round(d / 2));
    for (let k = 0; k < tries; k++) {
      const a = (k / tries) * Math.PI * 2;
      const x = x0 + Math.cos(a) * d;
      const z = z0 + Math.sin(a) * d;
      const ring = [[0, 0], ...Array.from({ length: 8 }, (_, j) => [Math.cos(j * 0.785) * r, Math.sin(j * 0.785) * r])];
      if (ring.every(([dx, dz]) => inArsenal(x + dx, z + dz) && dry(world, x + dx, z + dz) && !world.buildingAt(x + dx, z + dz) && !world.onRoad(x + dx, z + dz))) return { x, z };
    }
  }
  return null;
}

// La Puerta del Arsenal: frente exterior, columnas, frontón, banderas y garitas.
function planGate(world, zones) {
  const b = world.data.buildings[GATE];
  if (!b) return null;
  // Frente este (hacia la calle Real) entre las esquinas del muro; el oeste, si la foto está al este.
  const faces = [
    { from: [-320.1, -47], to: [-313.7, -21.4], sign: 1 },
    { from: [-324, -46], to: [-317.5, -20.5], sign: -1 },
  ];
  for (const face of faces) {
    const len = Math.hypot(face.to[0] - face.from[0], face.to[1] - face.from[1]);
    const u = [(face.to[0] - face.from[0]) / len, (face.to[1] - face.from[1]) / len];
    const out = [u[1] * face.sign, -u[0] * face.sign];
    const at = (s, d) => [face.from[0] + u[0] * s + out[0] * d, face.from[1] + u[1] * s + out[1] * d];
    const blocked = (s, d, r) => {
      const [x, z] = at(s, d);
      return !clearOfRoads(world, x, z, r) || inPhotoZone(zones, x, z, 5) || world.buildingAt(x, z);
    };
    // Si la cara elegida lleva foto, se pasa a la otra.
    if ([0.25, 0.5, 0.75].some((f) => inPhotoZone(zones, ...at(len * f, 1.5), 5))) continue;
    // Arcos donde los pasos (túneles en el mapa) cruzan la fachada.
    const arches = world.data.roads.filter((r) => r.t).flatMap((r) => r.p).map(([x, z]) => {
      const dx = x - face.from[0];
      const dz = z - face.from[1];
      return { s: dx * u[0] + dz * u[1], d: Math.abs(dx * out[0] + dz * out[1]) };
    }).filter((p) => p.d < 0.8 && p.s > 4 && p.s < len - 4).map((p) => p.s).sort((a, b) => a - b)
      .filter((s, i, list) => i === 0 || s - list[i - 1] > 2);
    const centre = arches.length ? (arches[0] + arches.at(-1)) / 2 : len / 2;
    // Anclas a los lados, como en las fotos; bandera dentro del recinto.
    const anchors = [-4.5, len + 4.5].filter((s) => !blocked(s, 3, 1.4)).map((s) => at(s, 3));
    const inside = [-12, -16, -20].map((d) => at(centre, d)).find(([x, z]) => clearOfRoads(world, x, z, 0.8) && !world.buildingAt(x, z));
    // Garitas de guardia a ambos lados del paso, ya dentro.
    const ends = arches.length ? [arches[0] - 3.8, arches.at(-1) + 3.8] : [centre - 8, centre + 8];
    const booths = ends.map((s) => [-6.5, -8.5, -10.5].map((d) => [s, d]).find(([s2, d]) => !blocked(s2, d, 1.1))).filter(Boolean).map(([s, d]) => at(s, d));
    return { from: face.from, u, out, len, booths, anchors, flag: inside, arches: arches.length >= 2 ? arches : [centre - 4.4, centre, centre + 4.4] };
  }
  return null;
}

// Contenedores, cajas, anclas, boyas y bobinas de cable por los muelles y patios.
function planClutter(world, quays, zones, taken) {
  const random = sequence(23);
  const items = [];
  const kinds = ['container', 'container', 'container', 'crates', 'buoy', 'drum', 'anchor'];
  const size = { container: [6.1, 2.44], crates: [2.4, 2], buoy: [1.8, 1.8], drum: [2, 2], anchor: [3, 1.6] };
  for (let attempt = 0; attempt < 3000 && items.length < 70; attempt++) {
    // Casi todo junto a los muelles, el resto repartido por el recinto.
    let x;
    let z;
    let angle;
    if (random() < 0.75 && quays.length) {
      const q = quays[Math.floor(random() * quays.length)];
      if (q.pier) continue;
      const s = random() * q.len;
      const inland = 5 + random() * 18;
      x = q.a[0] + q.u[0] * s - q.out[0] * inland;
      z = q.a[1] + q.u[1] * s - q.out[1] * inland;
      angle = Math.atan2(q.u[0], q.u[1]) + (random() < 0.2 ? Math.PI / 2 : 0);
    } else {
      x = -960 + random() * 680;
      z = -470 + random() * 900;
      angle = random() * Math.PI;
    }
    const kind = kinds[Math.floor(random() * kinds.length)];
    const [l, w] = size[kind];
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const corners = [[0, 0], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [(i * w) / 2 + 0.8 * i, (j * l) / 2 + 0.8 * j])].map(([side, along]) => [x + side * c + along * s, z - side * s + along * c]);
    const ok = corners.every(([px, pz]) => inArsenal(px, pz) && dry(world, px, pz) && !world.onRoad(px, pz) && world.blockedAt(px, pz) === null && !inPhotoZone(zones, px, pz, 5))
      && clearOfRoads(world, x, z, Math.max(l, w) / 2 + 1)
      && ![...items, ...taken].some((o) => Math.hypot(o.x - x, o.z - z) < 9);
    if (!ok) continue;
    items.push({ kind, x, z, angle, length: l, width: w, stack: kind === 'container' && random() < 0.4 ? 2 : 1, tone: Math.floor(random() * 6) });
  }
  return items;
}

// Todo el plan del Arsenal. Registra los obstáculos en el mundo: llamar una sola vez.
export function planArsenal(world, detail) {
  const zones = photoZones(world);
  const walls = features(detail, PERIMETER_WALLS).flatMap((f) => wallRuns(world, f.p, WALL.thick / 2 + 0.3, zones));
  // La muralla ocupa 1,2 m hacia dentro y 3,4 m de talud hacia fuera: se despeja más.
  const cityWalls = features(detail, CITY_WALLS).flatMap((f) => wallRuns(world, f.p, CITY_WALL.outer + 0.3, zones)).map((run) => {
    // Cada punto guarda hacia dónde cae el talud en el tramo que empieza en él.
    run.forEach((p, i) => {
      const [a, b] = i < run.length - 1 ? [p, run[i + 1]] : [run[i - 1], p];
      p.out = outward(a.x, a.z, b.x, b.z);
    });
    return run;
  });
  const add = (x, z, r) => world.addObstacle(x, z, r);
  for (const run of walls) {
    for (let i = 1; i < run.length; i++) for (const [x, z] of sampleLine([run[i - 1].x, run[i - 1].z], [run[i].x, run[i].z], 1)) add(x, z, 0.75);
  }
  for (const run of cityWalls) {
    for (let i = 1; i < run.length; i++) {
      const [ox, oz] = run[i - 1].out;
      for (const [x, z] of sampleLine([run[i - 1].x, run[i - 1].z], [run[i].x, run[i].z], 1)) {
        add(x + ox * 0.5, z + oz * 0.5, 1.9);
      }
    }
  }
  const sentries = sentryPoints(walls);
  const citySentries = sentryPoints(cityWalls, 400);

  const quays = quayEdges(world);
  const bollards = [];
  for (const q of quays) {
    for (let s = 4; s < q.len - 2; s += 14) {
      // Sobre el pantalán a ambos lados; en el muelle, a un metro de la arista.
      for (const off of q.pier ? [2.2, -2.2] : [q.reach - 1]) {
        const x = q.a[0] + q.u[0] * s + q.out[0] * off;
        const z = q.a[1] + q.u[1] * s + q.out[1] * off;
        const y = q.pier ? 1.3 : Math.max(world.heightAt(x - q.out[0] * (4 + off), z - q.out[1] * (4 + off)), SEA_LIMIT + 0.3) + 0.1;
        if (!clearOfRoads(world, x, z, 0.8) || world.buildingAt(x, z) || inPhotoZone(zones, x, z, 4)) continue;
        bollards.push({ x, z, y });
        if (!q.pier) add(x, z, 0.45);
      }
    }
  }

  const ships = SHIPS.map((spec) => placeShip(world, spec)).filter(Boolean);

  const cranes = [];
  const named = (a, b) => quays.find((q) => !q.pier && Math.hypot(q.a[0] - a[0], q.a[1] - a[1]) < 2 && Math.hypot(q.b[0] - b[0], q.b[1] - b[1]) < 2);
  const north = named([-723.9, -67.9], [-541.7, -116]);
  const east = named([-541.2, -89.7], [-474.2, 176.9]);
  for (const [edge, t] of [[north, 0.12], [north, 0.85], [east, 0.12], [east, 0.55], [east, 0.9]]) {
    const crane = edge && placePortal(world, edge, t, cranes);
    if (crane) cranes.push(crane);
  }
  for (const crane of cranes) for (const [x, z] of crane.legs) add(x, z, 0.7);
  // Grúas grandes: junto a los diques de los submarinos y en el astillero.
  const big = [[-735, -160], [-840, 120]].map(([x, z]) => freeSpot(world, x, z, 7)).filter(Boolean).map((spot) => {
    // La pluma mira al agua más cercana.
    let angle = 0;
    for (let d = 20; d <= 60 && !angle; d += 10) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        if (world.heightAt(spot.x + Math.sin(a) * d, spot.z + Math.cos(a) * d) < SEA_LIMIT) {
          angle = a || 1e-6;
          break;
        }
      }
    }
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const legs = [[-4.3, -4.3], [4.3, -4.3], [-4.3, 4.3], [4.3, 4.3]].map(([lx, lz]) => [spot.x + lx * c + lz * s, spot.z - lx * s + lz * c]);
    return { ...spot, angle, legs, gauge: 8.6, scale: 1.35 };
  });
  for (const b of big) for (const [x, z] of b.legs) add(x, z, 0.9);

  const gate = planGate(world, zones);
  if (gate) {
    for (const [x, z] of gate.booths) add(x, z, 0.9);
    for (const [x, z] of gate.anchors) add(x, z, 1.2);
    if (gate.flag) add(...gate.flag, 0.3);
  }

  const clutter = planClutter(world, quays, zones, [...cranes, ...big]);
  for (const item of clutter) add(item.x, item.z, Math.max(item.length, item.width) / 2 + 0.2);

  return { walls, cityWalls, sentries, citySentries, quays, bollards, ships, cranes, big, gate, clutter };
}
