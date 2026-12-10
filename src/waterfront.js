import * as THREE from '../vendor/three.module.js';
import { fan, mesher, noise, quad, shade } from './landmarks-kit.js';
import { pointInRing, SEA_LIMIT } from './world.js';
import { portPlazaPaved, portStoneTexture } from './port-plaza.js';
import { OBSERVED_WATERFRONT_TREES, WATERFRONT_SURFACES, WATERFRONT_TREE_LIMITS } from './waterfront-plan.js';

function bounded(ring) {
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  return { ring, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

const contains = ({ ring, x0, x1, z0, z1 }, x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && pointInRing(x, z, ring);
const surfaces = WATERFRONT_SURFACES.map((surface) => ({ ...surface, ...bounded(surface.ring) }));
const managedTrees = WATERFRONT_TREE_LIMITS.map(bounded);
const surfaceAt = (x, z) => surfaces.find((surface) => contains(surface, x, z));
export const managesWaterfrontTrees = (x, z) => managedTrees.some((area) => contains(area, x, z));

export function prepareWaterfront({ terrain, lines }) {
  const { x0, z0, step, nx, nz, h } = terrain;
  for (const { p, k } of lines) {
    if (k !== 'coastline') continue;
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [bx, bz] = p[i];
      if (Math.max(ax, bx) < -232 || Math.min(ax, bx) > 701 ||
          Math.max(az, bz) < 280 || Math.min(az, bz) > 500) continue;
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.1) continue;
      const ux = (bx - ax) / length, uz = (bz - az) / length;
      const xStart = Math.max(0, Math.ceil((Math.min(ax, bx) - step - x0) / step));
      const xEnd = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + step - x0) / step));
      const zStart = Math.max(0, Math.ceil((Math.min(az, bz) - step - z0) / step));
      const zEnd = Math.min(nz - 1, Math.floor((Math.max(az, bz) + step - z0) / step));
      for (let iz = zStart; iz <= zEnd; iz++) {
        const z = z0 + iz * step;
        for (let ix = xStart; ix <= xEnd; ix++) {
          const x = x0 + ix * step;
          const along = (x - ax) * ux + (z - az) * uz;
          const offshore = (z - az) * ux - (x - ax) * uz;
          if (along < 0 || along > length || offshore < 0.05 || offshore > step) continue;
          // La costa de OSM deja la tierra a la izquierda. Solo se corta el agua junto a
          // los cantiles que tienen el nuevo pavimento en el lado de tierra.
          const landX = ax + along * ux + 1.5 * uz, landZ = az + along * uz - 1.5 * ux;
          if (surfaceAt(landX, landZ) && !surfaceAt(x, z) && !portPlazaPaved(x, z)) {
            h[iz * nx + ix] = Math.min(h[iz * nx + ix], -25);
          }
        }
      }
    }
  }
}

// Las losas terminan en la línea del muelle. Bajo esas piezas se corrige la rampa
// submarina de la rejilla, para que el borde peatonal se pueda recorrer hasta el cantil.
export function waterfrontGround(x, z, ground) {
  if (ground >= 0.92 || x < -232 || x > 701 || z < 89 || z > 495) return ground;
  return surfaceAt(x, z) ? 0.92 : ground;
}

const sameTree = (trees, x, z) => trees.some((tree) => (tree.x - x) ** 2 + (tree.z - z) ** 2 < 2.5 ** 2);

function mappedKind(x, z, palm) {
  if (palm) return 'fan';
  if ((x >= -7 && x < 203 && z > 286) || (x >= 203 && x < 244 && z > 294) ||
      (x >= 249 && x <= 461 && z >= 277 && z <= 291) || (x >= 483 && z > 263 && z <= 286)) return 'date';
  if (x >= 244 && x <= 290 && z >= 236 && z < 277) return 'laurel';
  if (x >= 265 && x <= 450 && z >= 224 && z < 236) return 'fan';
  return 'broad';
}

function tree(x, z, kind) {
  const size = { date: 1.03, fan: 1.18, laurel: x > 244 && x < 289 && z > 236 ? 0.82 : 1.04, broad: 0.87 }[kind];
  return { x, z, kind, palm: kind === 'date' || kind === 'fan', scale: size * (0.89 + 0.24 * noise(x, z)) };
}

export function waterfrontTrees(world) {
  const trees = Object.entries(OBSERVED_WATERFRONT_TREES).flatMap(([kind, points]) => points.map(([x, z]) => tree(x, z, kind)));
  for (const [x, z, palm] of world.data.extras?.trees ?? []) {
    if (managesWaterfrontTrees(x, z) && !sameTree(trees, x, z)) trees.push(tree(x, z, mappedKind(x, z, palm)));
  }
  return { trees, manages: managesWaterfrontTrees };
}

function makeTexture(finish) {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const board = Math.floor(z / 8);
      const line = finish === 'wood'
        ? z % 8 === 0 || (x + board * 11) % 64 === 0
        : finish === 'granite' && (z % 16 === 0 || (x + Math.floor(z / 16) % 2 * 8) % 16 === 0);
      const grain = finish === 'wood' ? 8 * noise(x / 8, z) + 10 * noise(board, 4) : 14 * noise(x, z);
      const value = Math.round((line ? 197 : 237) + grain);
      const i = (z * size + x) * 4;
      pixels.set([value, value, value, 255], i);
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

const finishes = {
  stone: { color: '#c9c1b1', scale: 2.8 },
  granite: { color: '#a29f95', scale: 3.2 },
  dock: { color: '#ada59a', scale: 3.4 },
  wood: { color: '#a28c74', scale: 2.0 },
};

function clipAxis(ring, axis, edge, sign) {
  const out = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const da = (a[axis] - edge) * sign;
    const db = (b[axis] - edge) * sign;
    if (da >= 0) out.push(a);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      out.push([THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t)]);
    }
  });
  return out;
}

function floorMesh(world, { ring, finish }, holes, material) {
  const { color, scale } = finishes[finish];
  const m = mesher(scale);
  const vectors = (points) => points.map(([x, z]) => new THREE.Vector2(x, z));
  const points = [ring, ...holes.map((hole) => hole.ring)].flat();
  const top = (x, z) => [x, Math.max(world.heightAt(x, z), 0.92) + 0.165, z];
  const step = 5;
  // Cortar por teselas pequeñas conserva la pendiente y los recortes de los parterres.
  for (const face of THREE.ShapeUtils.triangulateShape(vectors(ring), holes.map((hole) => vectors(hole.ring)))) {
    const triangle = face.map((i) => points[i]);
    const [a, b, c] = triangle;
    if ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0) triangle.reverse();
    const { x0, x1, z0, z1 } = bounded(triangle);
    for (let x = Math.floor(x0 / step) * step; x < x1; x += step) {
      const column = clipAxis(clipAxis(triangle, 0, x, 1), 0, x + step, -1);
      for (let z = Math.floor(z0 / step) * step; z < z1 && column.length; z += step) {
        const tile = clipAxis(clipAxis(column, 1, z, 1), 1, z + step, -1);
        if (tile.length < 3) continue;
        fan(m, tile.map(([px, pz]) => top(px, pz)), shade(color, 0.95 + 0.085 * noise(x, z)));
      }
    }
  }
  // Donde la losa llega al agua, una cara vertical cierra el cantil.
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const length = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(length / 3);
    const dx = (bx - ax) / n, dz = (bz - az) / n;
    const nx = (bz - az) / length, nz = (ax - bx) / length;
    for (let j = 0; j < n; j++) {
      const x = ax + dx * j, z = az + dz * j;
      const cx = x + dx / 2, cz = z + dz / 2;
      if (world.heightAt(cx + nx, cz + nz) > SEA_LIMIT && world.heightAt(cx - nx, cz - nz) > SEA_LIMIT) continue;
      quad(m, [x, -0.5, z], [x + dx, -0.5, z + dz], top(x + dx, z + dz), top(x, z), '#8e8170');
    }
  });
  return new THREE.Mesh(m.geometry(), material);
}

export function buildWaterfront(world) {
  const group = new THREE.Group();
  group.name = 'Pavimento del frente marítimo';
  const materials = Object.fromEntries(Object.keys(finishes).map((finish) => [finish, new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, map: finish === 'stone' ? portStoneTexture() : makeTexture(finish),
  })]));
  const gardenHoles = [];
  for (const surface of surfaces) {
    const holes = surface.gardenCutouts ? world.data.areas.filter((area) => (area.k === 'park' || area.k === 'water') &&
      area.p.every(([x, z]) => contains(surface, x, z))).map((area) => bounded(area.p)) : [];
    gardenHoles.push(...holes);
    const mesh = floorMesh(world, surface, holes, materials[surface.finish]);
    mesh.name = surface.name;
    group.add(mesh);
  }
  group.userData.replacesRoad = (road, x, z) => {
    const footway = ['footway', 'pedestrian', 'path'].includes(road.k);
    if (footway && portPlazaPaved(x, z)) return true;
    if (['living_street', 'service', 'unclassified'].includes(road.k)) {
      return surfaces.some((surface) => surface.shared && contains(surface, x, z));
    }
    return footway && Boolean(surfaceAt(x, z)) && !gardenHoles.some((hole) => contains(hole, x, z));
  };
  return group;
}
