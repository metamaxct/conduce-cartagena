// Plaza Mayor y Escalinata Real, en el muelle de Alfonso XII.
import * as THREE from '../vendor/three.module.js';
import { box, fan, frame, lathe, mesher, noise, quad, shade, xz } from './landmarks-kit.js';
import { pointInRing } from './world.js';

const start = [-138.3, 307];
const length = Math.hypot(130.9, 6);
const along = [130.9 / length, -6 / length];
const sea = [-along[1], along[0]];
const quay = frame(start, along, sea);
const westStart = [-150.8, 253.7];
const westLength = Math.hypot(10.4, 36.1);
const west = frame(westStart, [10.4 / westLength, 36.1 / westLength], [-36.1 / westLength, 10.4 / westLength]);
const HEAD = -14;
const TOE = -2.05;
const TOP = 3.25;
const BOTTOM = 1.61;
const LANDING_START = -10.65;
const LANDING_END = -6.4;
const LANDING_Y = 2.70;
const TREADS = [
  [HEAD, TOP], [-12.88, 3.07], [-11.76, 2.89], [LANDING_START, LANDING_Y],
  [LANDING_END, 2.48], [-5.31, 2.26], [-4.22, 2.04], [-3.14, 1.82], [TOE, BOTTOM], [0, BOTTOM],
];
const LEFT = 21;
const RIGHT = 109;
const STONE = '#c9c1b1';
const GRANITE = '#aaa79d';
const ZULO = [-106.2, 271.7];
const FLAG = [-23.1, 266.4];
// Medidos en vista cenital. Los dos pedestales pisan el rellano frente a la plaza.
const OBELISKS = [[59.9, 'CARTHAGO'], [86.2, 'ROMA']];
const OBELISK_T = LANDING_START + 0.9;
const STRIPES = [13, 26, 42, 59, 78, 99, 119];

const local = (x, z) => [(x - start[0]) * along[0] + (z - start[1]) * along[1],
  (x - start[0]) * sea[0] + (z - start[1]) * sea[1]];
const upper = [westStart, [-123, 253], [-34, 245.9], [-12.6, 250],
  xz(quay.at(length, 0, HEAD)), xz(quay.at(0, 0, HEAD)), [-140.4, 289.8]];
const localUpper = upper.map(([x, z]) => local(x, z));
const lerp = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const treadCentres = TREADS.slice(0, -1).map(([t, y], i) => [(t + TREADS[i + 1][0]) / 2, y]);

function stairGrade(t) {
  const next = treadCentres.findIndex(([centre]) => centre > t);
  if (next < 0) return BOTTOM;
  if (next === 0) return TOP;
  const [a, upper] = treadCentres[next - 1];
  const [b, lower] = treadCentres[next];
  return lerp(upper, lower, (t - a) / (b - a));
}

export function portPlazaPaved(x, z) {
  if (x < -151 || x > -7 || z < 245 || z > 307) return false;
  const [s, t] = local(x, z);
  return (s >= -0.001 && s <= length + 0.001 && t >= HEAD - 0.001 && t <= 0.001) || pointInRing(x, z, upper);
}

export function preparePortPlaza({ terrain, roads }) {
  // Retira las muestras junto a las dos caras del muelle que se verían en el agua.
  const { x0, z0, step, nx, nz, h } = terrain;
  for (let iz = Math.max(0, Math.ceil((252 - z0) / step)); iz < nz && z0 + iz * step < 313; iz++) {
    const z = z0 + iz * step;
    for (let ix = Math.max(0, Math.ceil((-156 - x0) / step)); ix < nx && x0 + ix * step < -7.5; ix++) {
      const x = x0 + ix * step;
      const [s, t] = local(x, z);
      const dx = x - westStart[0], dz = z - westStart[1];
      const westAlong = dx * west.along[0] + dz * west.along[1];
      const westOut = dx * west.out[0] + dz * west.out[1];
      const southFace = s > 0 && s < length && t > -0.65 && t < 5;
      const westFace = westAlong > 4 && westAlong < westLength - 2 && westOut > -0.75 && westOut < 5;
      if (southFace || westFace) h[iz * nx + ix] = Math.min(h[iz * nx + ix], -34);
    }
  }
  // El itinerario de OSM cruzaba los pedestales. Recorre ese tramo por encima de la escalinata.
  const walk = roads.find((road) => road.k === 'pedestrian' && road.n === 'Puerto de Cartagena');
  const middle = walk?.p.findIndex(([x, z]) => Math.hypot(x + 66.9, z - 293.6) < 1);
  if (middle > 0) {
    walk.p.splice(middle, 1, ...[[102, -10.6], [93, HEAD - 0.62], [52, HEAD - 0.62], [44, -10.8]]
      .map(([s, t]) => xz(quay.at(s, 0, t))));
    delete walk.e;
  }
}

// El relieve de cinco metros redondea el cantil. El paseo inferior y los peldaños
// tienen aquí su cota propia; los vehículos y peatones usan la pendiente media de la escalera.
export function portPlazaGround(x, z, ground) {
  if (!portPlazaPaved(x, z)) return ground;
  const [s, t] = local(x, z);
  const westBank = 2.75 * smooth(z, 248, 261) * (1 - smooth(z, 281, 293));
  const southBank = TOP - 0.085;
  if (t < HEAD) return Math.max(ground, westBank, southBank * smooth(t, HEAD - 7, HEAD));
  const ramp = lerp(southBank, BOTTOM, smooth(t, HEAD, TOE));
  const steps = stairGrade(t) - 0.085;
  const blend = smooth(s, LEFT - 5, LEFT) * (1 - smooth(s, RIGHT, RIGHT + 5));
  return Math.max(ground, lerp(ramp, steps, blend));
}

function clip(ring, axis, edge, sign) {
  const result = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const d = (a[axis] - edge) * sign;
    const next = (b[axis] - edge) * sign;
    if (d >= 0) result.push(a);
    if ((d < 0) !== (next < 0)) {
      const t = d / (d - next);
      result.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
    }
  });
  return result;
}

const floorPoint = (world, x, z) => [x, world.heightAt(x, z) + 0.17, z];

function paving(m, world) {
  // Las bandas de adoquín oscuro recorren la plaza desde la calle hasta el cantil.
  const divisions = Array.from({ length: 60 }, (_, i) => -20 + 2.7 * i);
  for (const s of STRIPES) divisions.push(s - 0.41, s + 0.41);
  divisions.sort((a, b) => a - b);
  for (let i = 1; i < divisions.length; i++) {
    const s = divisions[i - 1];
    const end = divisions[i];
    const dark = STRIPES.some((line) => Math.abs((s + end) / 2 - line) < 0.41);
    const column = clip(clip(localUpper, 0, s, 1), 0, end, -1);
    for (let t = -65; t < HEAD && column.length; t += 1.7) {
      const tile = clip(clip(column, 1, t, 1), 1, Math.min(HEAD, t + 1.7), -1);
      if (tile.length < 3) continue;
      const tone = shade(dark ? '#8a857a' : STONE, 0.94 + 0.12 * noise(s, t));
      fan(m, tile.reverse().map(([px, pz]) => {
        const [x, z] = xz(quay.at(px, 0, pz));
        return floorPoint(world, x, z);
      }), tone);
    }
  }
}

export function portStoneTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) {
    const row = Math.floor(z / 16);
    for (let x = 0; x < size; x++) {
      const joint = z % 16 === 0 || (x + (row % 2) * 16) % 32 === 0;
      const block = noise(Math.floor((x + row % 2 * 16) / 32), row);
      const value = Math.round(joint ? 210 + 8 * block : 234 + 14 * block + 7 * noise(x, z));
      pixels.set([value, value, value, 255], (z * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function quayWall(m, f, edgeLength, top) {
  for (let offset = 0; offset < edgeLength; offset += 2.2) {
    const end = Math.min(edgeLength, offset + 2.2);
    const a = top(offset), b = top(end);
    const [x, , z] = f.at(offset, 0);
    quad(m, f.at(offset, -0.65), f.at(end, -0.65), f.at(end, b - 0.14), f.at(offset, a - 0.14),
      shade('#91836e', 0.87 + 0.25 * noise(x, z)));
    quad(m, f.at(offset, a - 0.14), f.at(end, b - 0.14), f.at(end, b), f.at(offset, a), '#b7ac94');
    quad(m, f.at(offset, a), f.at(end, b), f.at(end, b, -0.32), f.at(offset, a, -0.32), '#b7ac94');
  }
}

function waterfront(m, world) {
  const onFloor = (s, t) => {
    const [x, z] = xz(quay.at(s, 0, t));
    return floorPoint(world, x, z);
  };
  const landing = (s) => s >= LEFT && s <= RIGHT ? BOTTOM : onFloor(s, 0)[1];
  quayWall(m, quay, length, landing);
  quayWall(m, west, westLength, (s) => {
    const [x, z] = xz(west.at(s, 0, -0.04));
    return floorPoint(world, x, z)[1];
  });
  for (const [from, to] of [[0, LEFT], [RIGHT, length]]) {
    for (let s = from; s < to; s += 1.9) {
      const end = Math.min(s + 1.9, to);
      for (let t = HEAD; t < 0; t += 1.4) {
        const next = Math.min(0, t + 1.4);
        quad(m, onFloor(s, t), onFloor(s, next), onFloor(end, next), onFloor(end, t),
          shade(STONE, 0.95 + 0.09 * noise(s, t)));
      }
    }
  }
  for (let s = LEFT; s < RIGHT; s += 2.75) {
    const end = Math.min(s + 2.75, RIGHT);
    for (let i = 0; i < TREADS.length - 1; i++) {
      const [a, y] = TREADS[i];
      const [b] = TREADS[i + 1];
      const previous = i === 0 ? y + 0.10 : TREADS[i - 1][1];
      const color = shade(a <= LANDING_START ? STONE : GRANITE, 0.94 + 0.12 * noise(s, i));
      quad(m, quay.at(s, y, a), quay.at(s, y, b), quay.at(end, y, b), quay.at(end, y, a), color);
      quad(m, quay.at(end, y, a), quay.at(s, y, a), quay.at(s, previous, a), quay.at(end, previous, a), shade(color, 0.85));
    }
  }
}

function stairRails(m) {
  const steel = '#8a8b81';
  for (const s of [LEFT + 1.3, RIGHT - 1.3]) {
    for (const [a, b] of [[HEAD + 0.25, LANDING_START + 0.18], [LANDING_END - 0.18, TOE + 0.25]]) {
      const top = (t) => stairGrade(t) + 0.92;
      for (const t of [a, (a + b) / 2, b]) {
        const [x, , z] = quay.at(s, 0, t);
        const y = top(t);
        lathe(m, x, z, [[0.08, y - 1.11], [0.08, y - 1.05], [0.036, y - 1.03], [0.036, y]], 7, steel);
      }
      quad(m, quay.at(s - 0.028, top(a), a), quay.at(s + 0.028, top(a), a),
        quay.at(s + 0.028, top(b), b), quay.at(s - 0.028, top(b), b), steel);
      quad(m, quay.at(s + 0.028, top(a) - 0.055, a), quay.at(s + 0.028, top(b) - 0.055, b),
        quay.at(s + 0.028, top(b), b), quay.at(s + 0.028, top(a), a), steel);
    }
  }
}

function pavingInlays(m, world) {
  const at = (centre, r, angle, lift = 0.048) => {
    const [x, y, z] = floorPoint(world, centre[0] + Math.cos(angle) * r, centre[1] + Math.sin(angle) * r);
    return [x, y + lift, z];
  };
  const flagCentre = at(FLAG, 0, 0, 0.024);
  for (let i = 0; i < 80; i++) {
    const a = i * 2 * Math.PI / 80;
    const b = (i + 1) * 2 * Math.PI / 80;
    quad(m, at(ZULO, 5.35, b), at(ZULO, 6.23, b), at(ZULO, 6.23, a), at(ZULO, 5.35, a),
      shade('#807b72', 0.86 + 0.25 * noise(i, 2)));
    m.tri(flagCentre, at(FLAG, 7.12, b, 0.024), at(FLAG, 7.12, a, 0.024), STONE);
    for (const [inner, outer] of [[4.64, 4.84], [6.8, 7.12]]) {
      quad(m, at(FLAG, inner, b), at(FLAG, outer, b), at(FLAG, outer, a), at(FLAG, inner, a), '#a59b87');
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    m.tri(at(FLAG, 6.75, a), at(FLAG, 4.76, a - 0.23), at(FLAG, 4.76, a + 0.23), '#a59b87');
  }
}

function obelisk(m, world, s) {
  const [x, y, z] = quay.at(s, LANDING_Y, OBELISK_T);
  const f = frame([x, z], along, sea);
  box(m, f, -0.87, 0.87, y - 0.08, y + 0.35, -0.87, 0.87, '#c5b29b');
  box(m, f, -0.58, 0.58, y + 0.35, y + 1.42, -0.58, 0.58, '#d8c3a9');
  for (const dx of [-0.46, 0.46]) {
    for (const dz of [-0.46, 0.46]) {
      const [cx, , cz] = f.at(dx, 0, dz);
      lathe(m, cx, cz, [[0, y + 1.42], [0.095, y + 1.45], [0.095, y + 1.54],
        [0, y + 1.575]], 8, '#698579');
    }
  }
  const heights = [1.565, 2.56, 3.6, 4.63, 5.65];
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const square = (h, [a, b]) => {
    const half = lerp(0.6, 0.35, (h - heights[0]) / (5.65 - heights[0]));
    return f.at(a * half, y + h, b * half);
  };
  fan(m, corners.slice().reverse().map((corner) => square(heights[0], corner)), '#8b806e');
  for (let side = 0; side < 4; side++) {
    const a = corners[side], b = corners[(side + 1) % 4];
    for (let i = 1; i < heights.length; i++) {
      const h = heights[i - 1], top = heights[i];
      quad(m, square(h, a), square(h, b), square(top - 0.013, b), square(top - 0.013, a), '#dbc9b3');
      quad(m, square(top - 0.013, a), square(top - 0.013, b), square(top, b), square(top, a), '#afa18c');
    }
    m.tri(square(5.65, a), square(5.65, b), [x, y + 6.03, z], '#deccb6');
  }
  world.addObstacle(x, z, 1.12);
}

function obeliskInscriptions() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#547766';
  ctx.font = 'bold 34px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const m = mesher();
  OBELISKS.forEach(([s, name], i) => {
    ctx.fillText(name, 128, i * 64 + 32, 242);
    const p = (dx, dy) => quay.at(s + dx, LANDING_Y + dy, OBELISK_T + 0.585);
    const a = p(-0.49, 1.15), b = p(0.49, 1.15), c = p(0.49, 1.395), d = p(-0.49, 1.395);
    const bottom = 0.5 - i * 0.5, top = bottom + 0.5;
    m.tri(a, b, c, '#fff', [[0, bottom], [1, bottom], [1, top]]);
    m.tri(a, c, d, '#fff', [[0, bottom], [1, top], [0, top]]);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(m.geometry(), new THREE.MeshLambertMaterial({ map, alphaTest: 0.2 }));
  mesh.name = 'Inscripciones de los obeliscos';
  return mesh;
}

function flag(m, world) {
  const [x, y, z] = floorPoint(world, ...FLAG);
  lathe(m, x, z, [[0.86, y - 0.22], [0.86, y + 0.18], [0.65, y + 0.24], [0, y + 0.24]], 12, '#a49d90');
  lathe(m, x, z, [[0.25, y + 0.13], [0.24, y + 1.07], [0.16, y + 12.5], [0.094, y + 24.9],
    [0.135, y + 24.94], [0.12, y + 25], [0, y + 25]], 12, '#c2c7ca');
  world.addObstacle(x, z, 0.85);

  const geometry = new THREE.PlaneGeometry(10, 8, 20, 8).translate(5, -4, 0);
  geometry.addGroup(0, 240, 0);
  geometry.addGroup(240, 480, 1);
  geometry.addGroup(720, 240, 0);
  const material = ['#b41828', '#f4c632'].map((color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  const cloth = new THREE.Mesh(geometry, material);
  cloth.name = 'Bandera de España';
  cloth.position.set(x + 0.095, y + 24.7, z);
  cloth.rotation.y = Math.PI * 0.19;
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 1;
  const points = geometry.attributes.position;
  points.setUsage(THREE.DynamicDrawUsage);
  let time = 0;
  cloth.userData.update = (dt) => {
    time += dt;
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i);
      const v = points.getY(i);
      const wave = 0.49 * Math.sin(u * 0.91 - time * 3.1 + v * 0.22) +
        0.21 * Math.sin(u * 1.72 - time * 4.2 - v * 0.39);
      points.setZ(i, wave * smooth(u, 0, 4));
    }
    points.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  cloth.userData.update(0);
  return cloth;
}

function planter(m, world, x, z, turn, tree) {
  const facing = [Math.cos(turn), Math.sin(turn)];
  const f = frame([x, z], facing, [-facing[1], facing[0]]);
  const [, y] = floorPoint(world, x, z);
  box(m, f, -1.4, 1.4, y - 0.26, y + 0.65, -0.63, 0.55, '#534c40');
  for (let i = -6; i <= 6; i++) {
    const s = i * 0.217;
    box(m, f, s - 0.09, s + 0.09, y - 0.03, y + 0.71, -0.68, 0.60, '#906f50');
  }
  box(m, f, -1.19, 1.19, y + 0.645, y + 0.718, -0.53, 0.44, '#4e4934');
  for (let i = 0; i < 4; i++) {
    box(m, f, -1.4, 1.4, y + 0.44, y + 0.513, 0.55 + i * 0.12, 0.65 + i * 0.12, '#9d7a54');
  }
  if (tree) lathe(m, x, z, [[0.15, y + 0.68], [0.09, y + 1.52], [0.12, y + 2.7]], 7, '#887a62');
  for (let i = 0; i < 5; i++) {
    const [px, , pz] = f.at((i - 2) * 0.42, 0, Math.sin(i * 6) * 0.26);
    const yc = y + (tree ? 2.15 + 0.35 * noise(x, i) : 0.94 + 0.22 * noise(z, i));
    const r = tree ? 0.64 + 0.33 * noise(z, i) : 0.3 + 0.18 * noise(x, i);
    lathe(m, px, pz, [[0, yc - r * 0.65], [r * 0.98, yc - r * 0.25], [r * 0.81, yc + r * 0.39],
      [0, yc + r * 0.72]], 7, i % 2 ? '#6d8050' : '#7b895c', { ribs: 3, turn: i * 0.9 });
  }
  for (const offset of [-0.96, 0, 0.96]) world.addObstacle(...xz(f.at(offset, 0)), 0.72);
}

function fittings(m, world) {
  for (const [x, z, turn, tree] of [[-113.4, 265.4, 1.5, true], [-113.4, 278.3, 0.1, true],
    [-98.4, 264.2, -0.1, true], [-97.3, 277.6, 1.46, true]]) {
    planter(m, world, x, z, turn, tree);
  }
  for (let s = 7; s < length - 3; s += 8.2) {
    const [x, z] = xz(quay.at(s, 0, -0.57));
    const [, y] = floorPoint(world, x, z);
    lathe(m, x, z, [[0.23, y - 0.12], [0.23, y + 0.08], [0.12, y + 0.11], [0.14, y + 0.35],
      [0.19, y + 0.38], [0.17, y + 0.45], [0, y + 0.45]], 8, '#393d3c');
    box(m, quay, s - 0.79, s + 0.79, 0.29, 0.71, 0.01, 0.22, '#383b39');
    world.addObstacle(x, z, 0.24);
  }
}

export function buildPortPlaza(world) {
  const group = new THREE.Group();
  group.name = 'Plaza Mayor · Explanada de El Zulo';
  const floor = mesher(2.8);
  const detail = mesher();
  paving(floor, world);
  waterfront(floor, world);
  pavingInlays(floor, world);
  stairRails(detail);
  for (const [s] of OBELISKS) obelisk(detail, world, s);
  fittings(detail, world);
  const cloth = flag(detail, world);
  const pavement = new THREE.Mesh(floor.geometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, map: portStoneTexture(), side: THREE.DoubleSide,
  }));
  pavement.name = 'Pavimento de Plaza Mayor y Escalinata Real';
  const objects = new THREE.Mesh(detail.geometry().deleteAttribute('uv'), new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide,
  }));
  objects.name = 'Obeliscos de Cartago y Roma, mobiliario y mástil';
  group.add(pavement, objects, cloth);
  if (typeof document !== 'undefined') group.add(obeliskInscriptions());
  group.userData.update = cloth.userData.update;
  return group;
}
