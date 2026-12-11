import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { cap, edgesOf, mesher, wall } from './landmarks-kit.js';

const STONE = '#eee8dc';
const LIGHT = '#f6f1e7';
const PLINTH = '#aaa194';
const IRON = '#343737';
const GLASS = '#46565a';
const TILE = '#96583e';

function regidor(m, ring, low, height) {
  const top = low + height;
  const lower = low + 0.92;
  const first = low + 3.42;
  const cornice = Math.min(top - 0.28, low + 6.55);
  const edges = edgesOf(ring);
  for (const { f, len } of edges) {
    wall(m, f, 0, len, low - 0.22, top, STONE);
    wall(m, f, 0, len, low - 0.21, lower, PLINTH, 0.035);
    moulding(m, f, 0, len, lower, 0.25, LIGHT);
    moulding(m, f, 0, len, first, 0.20, LIGHT);
    moulding(m, f, 0, len, cornice, 0.35, LIGHT);
    const count = Math.max(1, Math.floor(len / 3.1));
    const pitch = len / count;
    for (let i = 0; i < count; i++) {
      const s = pitch * (i + 0.5);
      const width = Math.min(1.47, pitch * 0.57);
      windowFrame(m, f, s, lower + 0.31, width, 1.64, LIGHT, { curved: true, depth: 0.06, glass: '#4a4d49' });
      balcony(m, f, s, lower + 0.19, Math.min(1.85, pitch * 0.73), 0.64, LIGHT, IRON, true);
      windowFrame(m, f, s, first + 0.24, width * 0.91, 1.57, LIGHT, { curved: true, depth: 0.07, glass: '#39484b' });
      carvedCrest(m, f, s, first + 2.03, Math.min(1.38, pitch * 0.57), LIGHT, 0.18);
      wall(m, f, s - 0.047, s + 0.047, low + 0.12, lower, LIGHT, 0.08);
    }
    if (len >= 7) {
      // Miradores cerrados sobre los balcones, visibles en las dos fachadas principales.
      gallery(m, f, len / 2, first + 0.12, Math.min(2.6, len * 0.24), 1.72, LIGHT, '#778080', 0.44);
    }
  }
  cap(m, ring, top, TILE);
}

export function paseoBuildingIndices(world) {
  const index = world.data.buildings.findIndex(({ id }) => id === 'w256157578');
  return index < 0 ? new Set() : new Set([index]);
}

export function buildPaseoBuildings(world, buildings) {
  const group = new THREE.Group();
  group.name = 'Palacete El Regidor';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const index of buildings) {
    const building = world.data.buildings[index];
    const m = mesher();
    const { low, top } = buildingSpan(world, building);
    regidor(m, building.p, low, Math.max(6.8, top - low));
    const mesh = new THREE.Mesh(m.geometry().deleteAttribute('uv'), material);
    mesh.name = 'Palacete El Regidor';
    group.add(mesh);
  }
  return group;
}
