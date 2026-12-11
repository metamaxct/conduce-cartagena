// Manzana de Capitanes Ripoll, paseo Alfonso XIII, Pintor Portela y Carlos III.
import * as THREE from '../vendor/three.module.js';
import { pointInRing } from './world.js';
import { area, box, centroid, disc, edgesOf, frame, mesher, noise, pitched, quad, textures, wall } from './landmarks-kit.js';
import { BLOCK_PARTS } from './nostromo-plan.js';
import { RIPOLL_PARTS } from './ripoll-plan.js';
import { AMERICA_PARTS } from './america-plan.js';

const ID = 'w336676902';
const GROUND = 6.96;
const FIRST_FLOOR = GROUND + 3.65;
const FLOOR = 2.85;
const FACADES = ['#c5a587', '#be9d7e', '#c4a386', '#b39276', '#ba9b82'];
const FRAME = '#dbdad0';
const STONE = '#b7a18d';
const BLUE = '#26639b';
const GLASS = ['#556775', '#687981', '#879395', '#a8a99d'];
const STREET = frame([648.06, -737.45], [0.098, 0.995], [-0.995, 0.098]);
const RIPOLL_STYLE = {
  w336676904: { name: 'Capitanes Ripoll · tramo de Carlos III', front: [-1, 0], base: 8.65, brick: ['#bf9c78', '#b57c63', '#c4aa85'], floor: '#dac6a8', plinth: '#938a81' },
  w256169828: { name: 'Capitanes Ripoll · bloques del 2 al 8', front: [-1, 0], america: [0.40, 0.92], base: 9.65, brick: ['#d3b99a', '#c4a683', '#ccb593'], floor: '#dbcaad', plinth: '#776e66' },
  w336676909: { name: 'Capitanes Ripoll 1, 3 y 5', front: [0.8, 0.6], base: 13.45, brick: ['#e4d3bd'], floor: '#dac4aa', plinth: '#ad6c66', old: true },
  w256170983: { name: 'Viviendas frente a Bastarreche', front: [-0.4, -0.92], america: [-0.4, -0.92], base: 10.7, brick: ['#aa6851', '#b16f51', '#b98b74', '#a65349'], floor: '#decbb6', plinth: '#aa9784' },
  w256169823: { name: 'Avenida de América · bloques junto a la estación', front: [0.38, 0.92], america: [0.38, 0.92], base: 8.3, brick: ['#bb846a', '#c18e75', '#cfab8f', '#b87d66'], floor: '#ded3c1', plinth: '#766b63' },
};

export function nostromoBuildings(world) {
  const index = world.data.buildings.findIndex((b) => b.id === ID && !b.gone);
  return index < 0 ? [] : [index];
}

export function ripollBuildings(world) {
  return world.data.buildings.flatMap((b, i) => !b.gone && Object.hasOwn(RIPOLL_PARTS, b.id) ? [i] : []);
}

export function americaBuildings(world) {
  return world.data.buildings.flatMap((b, i) => !b.gone && Object.hasOwn(AMERICA_PARTS, b.id) ? [i] : []);
}

function contains(part, x, z) {
  const { ring, holes, bounds: [x0, x1, z0, z1] } = part;
  return x >= x0 && x <= x1 && z >= z0 && z <= z1 && pointInRing(x, z, ring) &&
    !holes.some((hole) => pointInRing(x, z, hole));
}

function volumes(world, plan = BLOCK_PARTS, firstFloor = FIRST_FLOOR) {
  return plan.map(([parcel, floors, ring, ...holes]) => {
    const xs = ring.map(([x]) => x);
    const zs = ring.map(([, z]) => z);
    const bounds = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const part = { parcel, floors, ring, holes, bounds, top: firstFloor + (floors - 1) * FLOOR };
    if (floors === 1) {
      // El relieve bajo los patios conserva la cota elevada de la manzana.
      const [x0, x1, z0, z1] = bounds;
      for (let x = x0; x < x1; x += 2.5) {
        for (let z = z0; z < z1; z += 2.5) {
          if (contains(part, x, z)) part.top = Math.max(part.top, world.heightAt(x, z) + 0.25);
        }
      }
    }
    return part;
  });
}

function cover(m, part, colour) {
  const rings = [part.ring, ...part.holes].map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const points = rings.flat().map(({ x, y }) => [x, part.top, y]);
  const color = colour ?? (part.floors === 1 ? '#bcb1a3' : ['#a69383', '#aaa29a', '#b4a094'][part.parcel % 3]);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) m.tri(points[a], points[b], points[c], color);
}

function awning(m, f, a, b, y, seed) {
  const striped = seed > 0.66;
  const bands = striped ? 12 : 1;
  for (let i = 0; i < bands; i++) {
    const s = a + (b - a) * i / bands;
    const t = a + (b - a) * (i + 1) / bands;
    const color = striped ? (i % 2 ? '#ede0c5' : '#b27255') : '#458371';
    quad(m, f.at(s, y - 0.84, 0.78), f.at(t, y - 0.84, 0.78), f.at(t, y, 0.13), f.at(s, y, 0.13), color);
    wall(m, f, s, t, y - 0.96, y - 0.84, color, 0.78);
  }
}

function windowBay(m, f, center, width, foot, seed, west) {
  const a = center - width / 2;
  const b = center + width / 2;
  const sill = foot + 0.88;
  const top = foot + 2.15;
  const panes = width > 2.9 ? 4 : 2;
  wall(m, f, a - 0.055, b + 0.055, sill - 0.055, top + 0.055, FRAME, 0.035);
  for (let j = 0; j < panes; j++) {
    const x = a + width * j / panes;
    const end = a + width * (j + 1) / panes - 0.045;
    wall(m, f, x, end, sill, top, GLASS[(Math.floor(seed * 71) + j) % GLASS.length], 0.047);
    if (seed < 0.43 || (j === 0 && seed < 0.67)) {
      const lower = sill + (top - sill) * (seed < 0.17 ? 0.03 : 0.52);
      wall(m, f, x, end, lower, top, '#e1ddcf', 0.055);
      wall(m, f, x, end, lower, lower + 0.025, '#bdb9ac', 0.059);
    }
  }
  quad(m, f.at(a - 0.13, sill - 0.035), f.at(b + 0.13, sill - 0.035),
    f.at(b + 0.13, sill - 0.065, 0.17), f.at(a - 0.13, sill - 0.065, 0.17), '#b3977b');
  wall(m, f, a - 0.13, b + 0.13, sill - 0.125, sill - 0.065, '#ac8d74', 0.17);
  if (west && seed > 0.54 && seed < 0.77) awning(m, f, a - 0.04, b + 0.04, top + 0.16, seed);
  if (west && (seed < 0.38 || seed > 0.91)) {
    box(m, f, b - 0.72, b - 0.08, sill - 0.21, sill + 0.25, 0.1, 0.36, '#cbc8b9');
    disc(m, f, b - 0.43, sill + 0.022, 0.15, 0.365, '#777a70', 8);
  }
}

function westStripes(m, f, len, low, high) {
  const start = f.at(0, 0)[2];
  const dz = f.along[1];
  if (Math.abs(dz) < 0.1) return;
  for (const [a, b, color] of [
    [-749.5, -748.05, '#995d55'],
    [-745.35, -743.95, '#9d6258'],
    [-741.0, -740.05, '#a8695e'],
    [-740.05, -739.32, '#d7b79e'],
    [-723.65, -722.9, '#af826a'],
  ]) {
    const s = (a - start) / dz;
    const t = (b - start) / dz;
    const left = Math.max(0, Math.min(s, t));
    const right = Math.min(len, Math.max(s, t));
    if (right > left) wall(m, f, left, right, low, high, color, 0.023);
  }
}

function walls(m, part, parts) {
  const { parcel, floors, ring, holes, top } = part;
  for (const contour of [ring, ...holes]) {
    for (const edge of edgesOf(contour)) {
      const { len, mid, out, along } = edge;
      if (len < 0.03) continue;
      const f = contour === ring ? edge.f : frame(edge.b, along.map((v) => -v), out.map((v) => -v));
      const tone = FACADES[parcel - 1];
      wall(m, f, 0, len, GROUND - 2, top, tone);
      const [x, , z] = f.at(len / 2, 0, 0.35);
      const adjoining = parts.filter((other) => other !== part && contains(other, x, z));
      const adjoiningTop = Math.max(GROUND, ...adjoining.map((other) => other.top));
      if (adjoiningTop >= top - 0.05) continue;
      wall(m, f, 0, len, Math.max(adjoiningTop, top - 0.39), top, '#a48166', 0.017);
      const west = parcel === 1 && out[0] < -0.73 && mid[0] < 650.5;
      if (west) {
        wall(m, f, 0, len, GROUND - 1, FIRST_FLOOR, STONE, 0.009);
        wall(m, f, 0, len, FIRST_FLOOR - 0.11, FIRST_FLOOR + 0.035, '#927359', 0.019);
        westStripes(m, f, len, FIRST_FLOOR + 0.035, top);
      }
      if (len < 2.5 || floors === 1) continue;
      const count = Math.max(1, Math.round(len / (west ? 4 : 4.7)));
      const bay = len / count;
      for (let floor = 1; floor < floors; floor++) {
        const foot = FIRST_FLOOR + (floor - 1) * FLOOR;
        if (foot + 0.8 < adjoiningTop) continue;
        for (let k = 0; k < count; k++) {
          const seed = noise(x + k * 13.4, z + floor * 7.3);
          const width = bay * (west ? 0.82 : 0.68);
          const center = (k + 0.5) * bay;
          windowBay(m, f, center, width, foot, seed, west);
          if (!west && count >= 2 && k % 3 === 0) {
            box(m, f, center - width * 0.58, center + width * 0.58, foot + 0.12, foot + 0.25, -0.03, 0.74, '#b3957d');
            wall(m, f, center - width * 0.58, center + width * 0.58, foot + 0.25, foot + 1.06, '#aab0a5', 0.72);
          }
        }
      }
    }
  }
}

function frontage(m, world) {
  const f = STREET;
  // Baldosa rojiza y franjas claras frente al portal, sin ocupar la calzada.
  const surface = (s, t) => {
    const [x, , z] = f.at(s, 0, t);
    return [x, world.heightAt(x, z) + 0.175, z];
  };
  for (let s = -11; s < 8; s++) {
    for (let t = 0; t < 3; t++) {
      const color = s === -4 || s === 3 || t === 2 ? '#c9b8a7' : (s + t) % 3 ? '#ad7765' : '#b6816e';
      for (let offset = 0; offset < 1; offset += 0.5) {
        const a = s + offset;
        quad(m, surface(a, t), surface(a + 0.5, t), surface(a + 0.5, t + 1), surface(a, t + 1), color);
      }
    }
  }

  // El local queda entre los grandes cristales oscuros del chaflán y el portal del número 16.
  box(m, f, -10.35, -2.35, GROUND - 0.38, GROUND + 2.72, -0.19, 0.035, '#212a30');
  for (let s = -9.25; s < -2.55; s += 1.31) {
    wall(m, f, s, s + 1.27, GROUND + 0.14, GROUND + 1.33, '#667e86', 0.043);
    wall(m, f, s + 1.27, s + 1.31, GROUND + 0.02, GROUND + 2.52, '#333e41', 0.048);
  }
  box(m, f, 2.16, 5.85, GROUND - 0.27, GROUND + 2.72, -0.24, 0.014, STONE);
  wall(m, f, 2.4, 5.58, GROUND + 0.08, GROUND + 2.45, '#222a2e', 0.027);
  for (let s = 2.47; s < 5.54; s += 0.19) wall(m, f, s, s + 0.022, GROUND + 0.08, GROUND + 2.38, '#56605b', 0.035);
  box(m, f, 2.21, 5.83, GROUND - 0.03, GROUND + 0.1, -0.1, 0.68, '#a38270');

  box(m, f, -2.29, 2.17, GROUND - 0.32, GROUND + 3.02, -0.27, 0.075, STONE);
  box(m, f, -2.22, 2.09, GROUND + 2.54, GROUND + 2.87, 0.081, 0.19, BLUE);
  box(m, f, -1.72, 0.36, GROUND + 0.32, GROUND + 2.52, 0.075, 0.106, '#356fa4');
  wall(m, f, -1.665, 0.303, GROUND + 0.39, GROUND + 2.45, '#354b59', 0.109);
  wall(m, f, -1.66, 0.30, GROUND + 0.42, GROUND + 1.81, '#8e9ba2', 0.113);
  quad(m, f.at(-1.65, GROUND + 1.67, 0.117), f.at(0.286, GROUND + 2.16, 0.117),
    f.at(0.286, GROUND + 2.36, 0.117), f.at(-1.65, GROUND + 1.9, 0.117), '#687e8b');

  box(m, f, 0.385, 1.5, GROUND + 0.13, GROUND + 2.55, 0.076, 0.139, '#215d9a');
  wall(m, f, 0.453, 1.427, GROUND + 0.26, GROUND + 2.44, '#1e303e', 0.143);
  for (let i = 0; i < 13; i++) {
    const y = GROUND + 0.28 + i * 0.15;
    for (let j = 0; j < 5; j++) {
      const s = 0.461 + j * 0.193;
      for (const direction of [-1, 1]) {
        const corner = f.at(s + 0.096, y + direction * 0.075, 0.148);
        quad(m, f.at(s, y, 0.148), corner, f.at(s + 0.193, y, 0.148),
          f.at(s + 0.096, corner[1] - direction * 0.021, 0.148), '#496078');
      }
    }
  }
  box(m, f, 1.28, 1.33, GROUND + 1.03, GROUND + 1.29, 0.15, 0.214, '#c6c7bc');
  box(m, f, 0.38, 1.53, GROUND + 0.055, GROUND + 0.17, 0.065, 0.34, '#26517a');
  box(m, f, 1.86, 2.11, GROUND + 2.77, GROUND + 3.32, 0.13, 0.56, '#ccd0d1');
  wall(m, f, 1.875, 2.105, GROUND + 2.81, GROUND + 3.28, '#253658', 0.568);
}

// Un atlas dibujado en el navegador mantiene nítido el rótulo y reúne todos los carteles en una malla.
function signMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const position = [];
  const uv = [];
  const label = (text, x, y, width, size, color, style = '700') => {
    g.fillStyle = color;
    g.font = `${style} ${size}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y, width);
  };
  const wordmark = (y, color) => {
    const letters = 'NOSTROMO';
    const rotations = [-0.16, 0.02, -0.08, 0.11, -0.11, 0.07, -0.035, 0.06];
    for (let i = 0; i < letters.length; i++) {
      g.save();
      g.translate(36 + i * 34, y + (i % 3 - 1) * 2);
      g.rotate(rotations[i]);
      label(letters[i], 0, 0, 39, 43, color, 'italic 900');
      g.restore();
    }
  };
  const face = (a, b, low, high, depth, [x, y, w, h]) => {
    const f = STREET;
    const corners = [f.at(a, GROUND + low, depth), f.at(b, GROUND + low, depth), f.at(b, GROUND + high, depth), f.at(a, GROUND + high, depth)];
    const left = x / 512;
    const right = (x + w) / 512;
    const bottom = 1 - (y + h) / 256;
    const top = 1 - y / 256;
    const coords = [[left, bottom], [right, bottom], [right, top], [left, top]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[i]);
      uv.push(...coords[i]);
    }
  };
  wordmark(25, '#ffcb52');
  face(-1.52, 1.15, 2.57, 2.84, 0.195, [0, 0, 312, 50]);
  wordmark(79, '#152f42');
  face(-1.52, 0.18, 1.34, 1.66, 0.122, [0, 53, 312, 53]);

  const panel = g.createLinearGradient(336, 140, 496, 170);
  panel.addColorStop(0, '#274d99');
  panel.addColorStop(1, '#347bc6');
  g.fillStyle = panel;
  g.fillRect(331, 4, 173, 248);
  label('Nostromo', 417, 28, 153, 27, '#ffcb52', 'italic 900');
  ['REPARACIÓN', 'Móviles y tablets', 'Ordenadores', 'Portátiles', 'Consolas',
    'Accesorios', 'Impresión 3D'].forEach((text, i) => label(text, 417, 64 + i * 22, 154, 16, '#ebf0fc'));
  face(1.57, 2.07, 0.49, 2.45, 0.091, [331, 4, 173, 248]);

  g.fillStyle = '#4284ac';
  g.fillRect(3, 119, 68, 128);
  g.fillStyle = '#e3dace';
  g.fillRect(9, 149, 56, 38);
  g.fillStyle = '#235281';
  g.fillRect(9, 193, 56, 42);
  label('DIGI', 37, 135, 57, 18, '#fff');
  label('MÓVIL', 37, 167, 49, 13, '#25435c');
  label('FIBRA', 37, 215, 49, 13, '#fff');
  face(-2.16, -1.77, 0.65, 2.42, 0.091, [3, 119, 68, 128]);
  label('@', 113, 152, 49, 68, '#ece7d9');
  face(1.886, 2.095, 2.84, 3.24, 0.575, [80, 119, 66, 72]);
  label('16', 201, 146, 70, 38, '#e5ddd0');
  face(3.83, 4.08, 2.52, 2.73, 0.031, [160, 119, 82, 55]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }));
  mesh.name = 'Rótulos de Nostromo';
  return mesh;
}

function registerRoof(world, building, parts, firstFloor) {
  building.roofAt = (x, z) => {
    let top = Math.max(firstFloor, world.heightAt(x, z));
    for (const part of parts) {
      const height = part.top + (part.ridge ?? 0);
      if (height > top && contains(part, x, z)) top = height;
    }
    return top;
  };
}

export function buildNostromo(world) {
  const group = new THREE.Group();
  group.name = 'Nostromo · Capitanes Ripoll 16';
  const [index] = nostromoBuildings(world);
  if (index === undefined) return group;

  const parts = volumes(world);
  const structure = mesher();
  for (const part of parts) {
    if (Math.abs(area(part.ring)) < 0.06) continue;
    walls(structure, part, parts);
    cover(structure, part);
  }
  frontage(structure, world);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(structure.geometry().deleteAttribute('uv'), material));
  if (typeof document !== 'undefined') group.add(signMesh());

  // El dron distingue las cubiertas altas de las terrazas del interior de la manzana.
  registerRoof(world, world.data.buildings[index], parts, FIRST_FLOOR);
  return group;
}

function ripollShop(m, f, x, width, low, high, seed, style) {
  const a = x - width / 2;
  const b = x + width / 2;
  const y = low + 0.18;
  if (style.old) {
    const half = Math.min(0.61, width * 0.29);
    wall(m, f, x - half - 0.07, x + half + 0.07, y + 0.75, high - 0.46, style.floor, 0.038);
    wall(m, f, x - half, x + half, y + 0.83, high - 0.54, '#6d7a7c', 0.044);
    for (let k = -2; k <= 2; k++) {
      const s = x + half * k * 0.36;
      wall(m, f, s - 0.012, s + 0.012, y + 0.84, high - 0.55, '#bdb4a0', 0.056);
    }
    return;
  }
  wall(m, f, a, b, y, high - 0.12, '#5e5750', 0.04);
  const glass = seed > 0.2 ? '#42575e' : '#81776b';
  wall(m, f, a + 0.075, b - 0.075, y + 0.095, high - 0.47, glass, 0.065);
  for (const s of [a + width * 0.30, a + width * 0.72]) wall(m, f, s, s + 0.035, y, high - 0.18, '#bcb7a1', 0.073);
  const marquee = ['#505c56', '#9c806e', '#687179', '#5a6950'][Math.floor(seed * 4)];
  wall(m, f, a, b, high - 0.48, high - 0.14, marquee, 0.085);
  if (seed > 0.76 && width > 2.7) awning(m, f, a, b, high - 0.30, 0.61);
}

function ripollBalcony(m, f, x, width, y, style, closed, avenue = false) {
  const a = x - width / 2;
  const b = x + width / 2;
  const reach = avenue ? 1.03 : 0.76;
  box(m, f, a, b, y + 0.09, y + 0.26, -0.02, reach, style.floor);
  if (!avenue) box(m, f, a, b, y + 0.26, y + 0.67, reach - 0.085, reach, style.floor);
  const bar = closed ? '#8b9b9e' : '#bab9a6';
  const pickets = avenue ? Math.max(3, Math.ceil(width / 0.98)) : 5;
  for (let i = 0; i < pickets; i++) {
    const s = a + (b - a) * i / (pickets - 1);
    wall(m, f, s, s + 0.035, y + (avenue ? 0.29 : 0.67), y + 1.15, bar, reach + 0.013);
  }
  wall(m, f, a, b + 0.035, y + 1.1, y + 1.15, bar, reach + 0.017);
  if (closed) {
    wall(m, f, a, b, y + 1.15, y + 2.22, '#71868b', reach - 0.06);
    for (const s of [a, x, b]) wall(m, f, s - 0.025, s + 0.025, y + 1.14, y + 2.24, FRAME, reach - 0.043);
    wall(m, f, a, b, y + 2.20, y + 2.24, FRAME, reach - 0.043);
  }
}

function ripollPart(world, m, brick, part, parts, style, firstFloor) {
  const { ring, holes, top, floors, parcel } = part;
  const tone = style.brick[(parcel - 1) % style.brick.length];
  let roof = part.floors === 1 ? '#bab3a6' : '#a1978b';
  if (style.old) {
    const axis = edgesOf(ring).sort((a, b) => b.len - a.len)[0];
    roof = '#a06d59';
    if (!holes.length && axis.len > 8 && Math.abs(area(ring)) > 95 && floors >= 4) {
      const c = centroid(ring);
      const [x, z] = axis.along;
      part.ridge = 1.3;
      pitched(m, m, ring, c, [c[0] + x, c[1] + z], top, top, top + part.ridge, roof, tone);
    }
  }
  if (!part.ridge) cover(m, part, roof);

  for (const contour of [ring, ...holes]) {
    for (const edge of edgesOf(contour)) {
      const { len, along, out } = edge;
      if (len < 0.07) continue;
      const exterior = contour === ring;
      const f = exterior ? edge.f : frame(edge.b, along.map((v) => -v), out.map((v) => -v));
      const [x, , z] = f.at(len / 2, 0, 0.37);
      const outside = Math.max(style.base, ...parts.filter((other) => other !== part && contains(other, x, z)).map((other) => other.top));
      const foot = Math.min(style.base - 1.5, world.heightAt(x, z) - 0.6);
      const facing = (direction) => out[0] * direction[0] + out[1] * direction[1] > 0.57;
      const avenue = exterior && style.america && Math.abs(z + x * 0.414 + 184) < 28.5 && facing(style.america);
      const front = exterior && (avenue || facing(style.front));
      wall(style.old ? m : brick, f, 0, len, foot, top, tone);
      if (outside >= top - 0.08) continue;
      wall(m, f, 0, len, Math.max(top - 0.22, outside), top, style.floor, 0.027);
      const bayCount = Math.max(1, Math.round(len / (style.old ? 2.75 : 4.25)));
      const bay = len / bayCount;
      if (exterior && outside < firstFloor - 0.5) {
        const base = Math.min(firstFloor - 2.08, world.heightAt(x, z) + 0.08);
        const plinthTop = style.old ? base + 0.92 : Math.min(top, firstFloor - 0.1);
        wall(m, f, 0, len, foot, plinthTop, style.plinth, 0.018);
        wall(m, f, 0, len, Math.min(top - 0.15, firstFloor - 0.15), Math.min(top, firstFloor), style.floor, 0.044);
        if (bay > 1.5 && front) {
          for (let k = 0; k < bayCount; k++) {
            const center = bay * (k + 0.5);
            ripollShop(m, f, center, bay * 0.88, base, Math.min(firstFloor, top), noise(x + k * 7.7, z), style);
          }
        }
      }
      if (len < 1.8) continue;
      for (let floor = 1; floor < floors; floor++) {
        const y = firstFloor + (floor - 1) * FLOOR;
        if (y + 0.81 < outside) continue;
        if (front) wall(m, f, 0, len, y + 0.014, y + 0.14, style.floor, 0.04);
        if (avenue && len > 8 && parcel % 3 !== 2) {
          ripollBalcony(m, f, len / 2, len - 0.16, y, style, floor % 3 === 0, true);
        }
        for (let k = 0; k < bayCount; k++) {
          const center = (k + 0.5) * bay;
          const seed = noise(x + k * 10.5, z + floor * 7.9);
          const width = bay * (style.old ? 0.46 : 0.66);
          if (style.old && front && k % 3 === 1) {
            wall(m, f, center - width * 0.70, center + width * 0.70, y + 0.14, y + FLOOR, style.plinth, 0.021);
          }
          if (front || style.old) {
            windowBay(m, f, center, width, y, seed, false);
          } else {
            wall(m, f, center - width / 2, center + width / 2, y + 0.85, y + 2.05, GLASS[k % GLASS.length], 0.042);
          }
          if (front && !style.old && bay > 2.5 && (avenue ? len <= 8 || parcel % 3 === 2 : k % 3 !== 2)) {
            ripollBalcony(m, f, center, width + 0.34, y, style, seed > 0.42, avenue);
            if (!avenue && seed > 0.81) awning(m, f, center - width / 2, center + width / 2, y + 2.43, seed);
          }
        }
      }
    }
  }
}

export function buildRipoll(world, indexes = ripollBuildings(world)) {
  const street = new THREE.Group();
  street.name = 'Capitanes Ripoll · Carlos III a Bastarreche';
  if (!indexes.length) return street;
  const plainMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const brickMaterial = new THREE.MeshLambertMaterial({ map: textures().brick ?? null, vertexColors: true, side: THREE.DoubleSide });
  for (const index of indexes) {
    const building = world.data.buildings[index];
    const style = RIPOLL_STYLE[building.id];
    const first = style.base + (style.old ? 3.2 : 3.7);
    const parts = volumes(world, RIPOLL_PARTS[building.id] ?? AMERICA_PARTS[building.id], first)
      .filter((part) => Math.abs(area(part.ring)) > 0.07);
    const plain = mesher();
    const brick = mesher(1.65);
    for (const part of parts) ripollPart(world, plain, brick, part, parts, style, first);
    const mesh = new THREE.Mesh(plain.geometry().deleteAttribute('uv'), plainMaterial);
    mesh.name = style.name;
    street.add(mesh);
    if (brick.triangles()) street.add(new THREE.Mesh(brick.geometry(), brickMaterial));
    registerRoof(world, building, parts, first);
  }
  return street;
}
