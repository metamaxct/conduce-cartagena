import * as THREE from '../vendor/three.module.js';
import { CAMPOS, ZORRILLA } from './campos-plan.js';
import { SAN_GINES } from './duque-plan.js';
import { MEXICO_APRON } from './america-plan.js';
import { RISUENO } from './plazas-plan.js';
import { CAPITANIA_WALK, CUARTEL_PINK, CUARTEL_SQUARE, REY_SQUARE, REY_WAVE } from './rey-plan.js';
import { fan, mesher, noise, quad, shade } from './landmarks-kit.js';
import { portStoneTexture } from './port-plaza.js';
import { ALAMEDA_MEDIAN, ALFONSO_XIII_PLANTING, RIPOLL_MEDIAN, isTrafficStreet } from './street-plan.js';
import { byTile } from './tiles.js';
import { pointInRing, segmentDistance } from './world.js';

const finishes = {
  marble: { plain: '#aba9a4', border: '#c9c4b8', line: '#716c66' },
  tiles: { plain: '#b8b3a8', border: '#ccc6b9', line: '#948a7e' },
  granite: { plain: '#999da0', border: '#aeb0ac', line: '#7e8383' },
  setts: { plain: '#858a89', border: '#acaaa0', line: '#6f7573' },
  duque: { plain: '#777d80', border: '#a5a6a2', line: '#999998' },
  palas: { plain: '#888a87', border: '#aaa69b', line: '#9b988e' },
  baronesa: { plain: '#ababa5', border: '#c4bcb0', line: '#928e86' },
  soledad: { plain: '#c1c0b5', border: '#c4c0b3', line: '#b2afa3' },
  serreta: { plain: '#898988', border: '#b2aaa0', line: '#aaa093' },
  sanMiguel: { plain: '#777e83', border: '#93989a', line: '#b89a84' },
  avenue: { plain: '#beb7a8', border: '#c4b9a2', line: '#928878' },
  america: { plain: '#c9bcad', border: '#ddd1be', line: '#b7a89c' },
  real: { plain: '#c0b9ab', border: '#b9a694', line: '#a08c76' },
  rey: { plain: '#a5a8aa', border: '#b9b5ad', line: '#8b9094' },
  cuartelRey: { plain: '#89929b', border: '#acaaab', line: '#837f7b' },
  median: { plain: '#c4baa8', border: '#cebe9f', line: '#a98e75' },
  terrizo: { plain: '#ad8067', border: '#d3c4a4', line: '#cbb896' },
};

// La entrada de la cuesta se ensancha entre las dos fachadas antes de entrar en la plaza.
const BARONESA_LANDING = [[29.9, 57.3], [28.0, 54.4], [29.5, 51.1], [34.3, 50.8], [35, 53.1], [37, 53.3]];

function inTraffic(world, plan, x, z) {
  const hit = world.nearestRoad(x, z, 0);
  return hit && isTrafficStreet(hit.road) && hit.d < plan.halfLane(hit.road) - 0.24;
}

function strip(m, world, plan, run, near, far, raised = false, finish = run.finish, planted = false) {
  const { a, ux, uz, len, historic, platform, startSection, endSection } = run;
  const joinsSanGines = run.road && ['Calle del Duque', 'Calle San Francisco'].includes(run.road.n) &&
    (pointInRing(...a, SAN_GINES) || pointInRing(...run.b, SAN_GINES));
  const joinsCampos = run.road && ['Calle Palas', 'Calle San Francisco'].includes(run.road.n) &&
    (pointInRing(...a, CAMPOS) || pointInRing(...run.b, CAMPOS));
  const forecourt = joinsSanGines ? SAN_GINES : joinsCampos ? CAMPOS : run.road?.n === 'Plaza del Rey' ? REY_SQUARE
    : run.road?.n === 'Plaza Cuartel del Rey' ? CUARTEL_SQUARE : null;
  const tones = finishes[finish];
  const n = Math.ceil(len / (planted || platform ? 1.65 : 3));
  const top = platform || planted ? 0.31 : raised ? 0.235 : 0.174;
  const bands = finish === 'sanMiguel'
    ? [[near, near + 1.15, tones.border], [near + 1.15, -1.03, tones.plain], [-1.03, -0.75, tones.line],
      [-0.75, 0.75, tones.plain], [0.75, 1.03, tones.line], [1.03, far - 1.15, tones.plain], [far - 1.15, far, tones.border]]
    : historic
    ? [[near, near + 0.62, tones.border], [near + 0.62, near + 0.75, tones.line],
      [near + 0.75, far - 0.75, tones.plain], [far - 0.75, far - 0.62, tones.line],
      [far - 0.62, far, tones.border]]
    : finish === 'terrizo'
      ? [[near, near + 0.119, tones.border], [near + 0.119, far - 0.119, tones.plain], [far - 0.119, far, tones.border]]
      : [[near, near + Math.sign(far - near) * 0.18, tones.line],
        [near + Math.sign(far - near) * 0.18, far, tones.plain]];
  const point = (s, o) => {
    const ratio = s / len;
    const [nx, nz] = platform ? [
      startSection[0] * (1 - ratio) + endSection[0] * ratio,
      startSection[1] * (1 - ratio) + endSection[1] * ratio,
    ] : [-uz, ux];
    return [a[0] + ux * s + nx * o, a[1] + uz * s + nz * o];
  };
  const at = (s, o, lift = top) => {
    const [x, z] = point(s, o);
    if (!run.soften) return [x, world.groundAt(x, z) + lift, z];
    const terrain = world.heightAt(x, z);
    const profile = world.decks.own(run.road, x, z) ?? terrain;
    const blend = 1 - THREE.MathUtils.smoothstep(Math.abs(o), run.half - 0.26, run.half + 2.15);
    const surface = Math.max(terrain, THREE.MathUtils.lerp(terrain, profile, blend));
    return [x, surface + lift, z];
  };
  for (let i = 0; i < n; i++) {
    const s = i * len / n, end = (i + 1) * len / n;
    for (const [left, right, color] of bands) {
      const [x, z] = point((s + end) / 2, (left + right) / 2);
      if ((!platform && world.buildingAt(x, z)) || (!historic && inTraffic(world, plan, x, z))) continue;
      const tone = shade(color, 0.96 + 0.075 * noise(x, z));
      const low = Math.min(left, right), high = Math.max(left, right);
      const across = platform || planted ? Math.ceil((high - low) / 1.3) : 1;
      for (let j = 0; j < across; j++) {
        const inner = low + (high - low) * j / across;
        const outer = low + (high - low) * (j + 1) / across;
        const corners = [at(s, inner), at(s, outer), at(end, outer), at(end, inner)];
        if (forecourt && corners.every(([x, , z]) => pointInRing(x, z, forecourt))) continue;
        quad(m, ...corners, tone);
      }
      if (raised && left === near) {
        quad(m, at(s, near, 0.09), at(end, near, 0.09), at(end, near), at(s, near), tones.border);
      }
    }
  }
}

function plantedWalk(m, world, plan, [a, b], width, finish) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  strip(m, world, plan, { a, ux, uz, len, historic: false }, -width, width, false, finish, true);
}

function pavedSquare(m, world, ring, color, lift = 0.177) {
  const points = ring.map(([x, z]) => [x, world.groundAt(x, z) + lift, z]);
  const shape = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, [])) {
    fan(m, [points[a], points[b], points[c]], color);
  }
}

function clipAt(poly, axis, line, sign) {
  const clipped = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    const da = (a[axis] - line) * sign, db = (b[axis] - line) * sign;
    if (da * db < 0) {
      const t = da / (da - db);
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (db >= 0) clipped.push(b);
  }
  return clipped;
}

export function pavedForecourt(m, world, ring, center, radius, color, isApproach = isTrafficStreet, lift = 0.34, holes = []) {
  const shape = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const cutouts = holes.map((hole) => hole.map(([x,z]) => new THREE.Vector2(x,z)));
  const vertices = ring.concat(...holes);
  const approaches = world.data.roads.filter((road) => road.e && !road.span && !road.t &&
    isApproach(road) && road.p.some(([x, z]) => Math.hypot(x - center[0], z - center[1]) < radius))
    .map((road) => ({ road, segments: road.p.slice(1).map((b, i) => [road.p[i], b]) }));
  const heights = new Map();
  const vertex = ([x, z]) => {
    const key = `${Math.round(x * 1e5)}/${Math.round(z * 1e5)}`;
    if (heights.has(key)) return [x, heights.get(key), z];
    const terrain = world.heightAt(x, z);
    let height = terrain;
    for (const { road, segments } of approaches) {
      const distance = Math.min(...segments.map(([a, b]) => segmentDistance(x, z, a, b).d));
      const half = road.w / 2;
      if (distance >= half + 3.2) continue;
      // Continúa el perfil de la calzada hasta las losas laterales con una transición suave.
      const blend = 1 - THREE.MathUtils.smoothstep(distance, half - 0.25, half + 3.2);
      height = Math.max(height, THREE.MathUtils.lerp(terrain, world.decks.own(road, x, z), blend));
    }
    heights.set(key, height + lift);
    return [x, height + lift, z];
  };
  // Recorta cada triángulo contra la misma cuadrícula para compartir muestras en las juntas.
  const cell = 1.75;
  const toneAt = typeof color === 'function' ? color : () => color;
  for (const face of THREE.ShapeUtils.triangulateShape(shape, cutouts)) {
    const poly = face.map((i) => vertices[i]);
    const xs = poly.map(([x]) => x), zs = poly.map(([, z]) => z);
    for (let i = Math.floor(Math.min(...xs) / cell); i < Math.ceil(Math.max(...xs) / cell); i++) {
      const column = clipAt(clipAt(poly, 0, i * cell, 1), 0, (i + 1) * cell, -1);
      for (let j = Math.floor(Math.min(...zs) / cell); j < Math.ceil(Math.max(...zs) / cell); j++) {
        const patch = clipAt(clipAt(column, 1, j * cell, 1), 1, (j + 1) * cell, -1);
        if (patch.length >= 3) fan(m, patch.map(vertex), toneAt(i, j));
      }
    }
  }
}

function reyRibbon() {
  const curve = new THREE.CatmullRomCurve3(REY_WAVE.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const edges = [[], []];
  for (let i = 0; i <= 63; i++) {
    const t = i / 63;
    const p = curve.getPointAt(t), dir = curve.getTangentAt(t);
    const half = 1.18 + 0.42 * Math.sin(t * Math.PI * 3) ** 2;
    edges[0].push([p.x - dir.z * half, p.z + dir.x * half]);
    edges[1].push([p.x + dir.z * half, p.z - dir.x * half]);
  }
  return [...edges[0], ...edges[1].reverse()];
}

function stoneSteps(m, world, from, to, halfWidth, count) {
  const grade = ([x, z]) => world.heightAt(x, z);
  const [[x0, z0], [x1, z1]] = grade(from) <= grade(to) ? [from, to] : [to, from];
  const length = Math.hypot(x1 - x0, z1 - z0);
  const nx = (z0 - z1) * halfWidth / length, nz = (x1 - x0) * halfWidth / length;
  const row = (n) => {
    const x = x0 + (x1 - x0) * n / count, z = z0 + (z1 - z0) * n / count;
    return [[x + nx, z + nz], [x - nx, z - nz]];
  };
  const point = ([x, z], y) => [x, y, z];
  let prev = row(0), last = Math.max(...prev.map(grade)) + 0.34;
  for (let i = 1; i <= count; i++) {
    const next = row(i);
    const y = Math.max(last + 0.14, ...next.map((p) => grade(p) + 0.16));
    const [a, b] = prev.map((p) => point(p, y)), [c, d] = next.map((p) => point(p, y));
    quad(m, a, b, d, c, '#aea99b');
    quad(m, point(prev[0], last), point(prev[1], last), b, a, '#938e82');
    quad(m, a, c, point(next[0], grade(next[0])), point(prev[0], grade(prev[0])), '#a7a190');
    quad(m, b, d, point(next[1], grade(next[1])), point(prev[1], grade(prev[1])), '#a7a190');
    prev = next;
    last = y;
  }
}

export function buildStreetPaving(world, plan) {
  const group = new THREE.Group();
  group.name = 'Pavimento de las arterias de Cartagena';
  const tiles = byTile(() => new Map());
  const at = (x, z, axis) => {
    const tile = tiles.at(x, z);
    if (!tile.has(axis)) tile.set(axis, mesher(2.8));
    return tile.get(axis);
  };
  for (const run of plan.runs) {
    if (['Plaza San Ginés', 'Calle Campos'].includes(run.road.n) ||
      (run.road.n === 'Calle San Francisco' && run.road.k === 'pedestrian')) continue;
    const [x, z] = run.a;
    const m = at(x, z, run.axis);
    // Las plazas que OSM describe por su perímetro se rellenan también en el interior.
    const ring = run.road.p;
    const square = run.historic && ring.length > 4 &&
      Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 0.2;
    if (square && run.a === ring[0]) {
      if (run.road.n === 'Plaza Serreta') {
        pavedForecourt(m, world, ring.slice(0, -1), [120, -383], 30, finishes.serreta.border);
      } else if (run.road.n === 'Plaza Condesa de Peralta') {
        const plaza = [...ring.slice(0, 2), ...BARONESA_LANDING, ...ring.slice(5, -1)];
        pavedForecourt(m, world, plaza, [36, 60], 24, finishes.baronesa.plain,
          (road) => ['Cuesta de la Baronesa', 'Calle del Osario', 'Plaza Condesa de Peralta'].includes(road.n));
      } else {
        pavedSquare(m, world, ring.slice(0, -1), finishes[run.finish].plain, run.platform ? 0.30 : 0.177);
      }
    }
    if (square && run.platform) continue;
    if (run.historic) strip(m, world, plan, run, -run.width, run.width);
    else {
      if (run.side !== -1) strip(m, world, plan, run, run.half + 0.22, run.half + run.width, true);
      if (run.side !== 1) strip(m, world, plan, run, -run.half - 0.22, -run.half - run.width, true);
    }
  }
  pavedForecourt(at(174, -145, 'casco'), world, SAN_GINES, [174, -148], 30, finishes.granite.plain);
  const risueno = at(229,-255,'casco');
  const joinsRisueño = (road) => road.n==='Plaza de Risueño' && road.k==='living_street';
  pavedForecourt(risueno,world,RISUENO,[229,-255],44,'#c3b9ab',joinsRisueño,0.27);
  pavedForecourt(risueno,world,[[203.65,-264.25],[206.8,-265.3],[235.7,-229.6],[232.4,-227.35],[226.2,-234.9]],
    [229,-255],44,'#b4aa9d',joinsRisueño,0.26);
  pavedForecourt(risueno,world,[[206.7,-264.1],[210.9,-267.8],[239.5,-232.9],[235.5,-229.3]],
    [229,-255],44,'#92938b',joinsRisueño,0.29);
  pavedForecourt(at(34, -146, 'casco'), world, CAMPOS, [34, -146], 47, '#aaa9a1');
  pavedForecourt(at(101, -151, 'casco'), world, ZORRILLA, [101, -151], 20, finishes.granite.border);
  pavedForecourt(at(876, -548, 'este'), world, MEXICO_APRON, [876, -548], 48, finishes.america.plain);
  const rey = at(-256, -46, 'real'), reyCentre = [-253, -51];
  pavedForecourt(rey, world, REY_SQUARE, reyCentre, 72, finishes.rey.plain);
  pavedForecourt(rey, world, reyRibbon(), reyCentre, 72, '#868e93', isTrafficStreet, 0.356);
  pavedForecourt(at(-309, -117, 'real'), world, CAPITANIA_WALK, [-313, -106], 65, '#b7b3ac', isTrafficStreet, 0.27);
  const cuartel = at(-309, -164, 'real'), cuartelCentre = [-308, -163];
  pavedForecourt(cuartel, world, CUARTEL_SQUARE, cuartelCentre, 37, (i, j) => {
    const n = noise(i, j);
    return shade(n < 0.14 ? '#a69584' : finishes.cuartelRey.plain, 0.79 + 0.35 * n);
  });
  pavedForecourt(cuartel, world, CUARTEL_PINK, cuartelCentre, 37, '#c6a594', isTrafficStreet, 0.351);
  stoneSteps(at(194, -134, 'casco'), world, [193.55, -133.95], [198.0, -129.8], 1.18, 11);
  for (const road of world.data.roads) {
    if (road.k !== 'steps' || road.n !== 'Calle Portería de las Monjas') continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1], b = road.p[i];
      const rise = Math.abs(world.heightAt(...a) - world.heightAt(...b));
      stoneSteps(at(...a, 'casco'), world, a, b, road.w / 2, Math.max(3, Math.round(rise / 0.16)));
    }
  }
  for (const [a, b] of ALAMEDA_MEDIAN) plantedWalk(at(...a, 'alameda'), world, plan, [a, b], 2.2, 'median');
  for (const [a, b] of ALFONSO_XIII_PLANTING) plantedWalk(at(...a, 'xiii'), world, plan, [a, b], 1.15, 'terrizo');
  for (const [a, b] of RIPOLL_MEDIAN) plantedWalk(at(...a, 'este'), world, plan, [a, b], 0.75, 'median');

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: portStoneTexture(), side: THREE.DoubleSide });
  for (const tile of tiles.values()) {
    for (const [name, m] of tile) {
      if (m.triangles() === 0) continue;
      const mesh = new THREE.Mesh(m.geometry(), material);
      mesh.name = name;
      group.add(mesh);
    }
  }
  return group;
}
