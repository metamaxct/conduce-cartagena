// Murallas fuera del Arsenal y monumentos pequeños de la calle, desde data/detail.json.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';

// Lo que queda al oeste de esta x es el Arsenal y lo dibuja arsenal.js.
const ARSENAL_EDGE = -250;
// Estos ya tienen su modelo propio.
const MODELLED = /Cavite|Zulo|Marinero de Reemplazo|Carmen Conde|Álvarez Alonso|Peral/i;

// Tramos de muralla de unos 3 m, saltando calzadas y huellas de edificios.
export function wallPieces(world, detail) {
  const pieces = [];
  for (const { tags, p } of detail.features) {
    if (tags.barrier !== 'city_wall' || Math.max(...p.map(([x]) => x)) <= ARSENAL_EDGE) continue;
    // Puntos cada 3 m con el desnivel a ambos lados.
    const points = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.05) continue;
      const steps = Math.max(1, Math.round(length / 3));
      const n = [-(bz - az) / length, (bx - ax) / length];
      for (let k = points.length ? 1 : 0; k <= steps; k++) {
        const at = [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps];
        const sides = [-4, 4].map((s) => world.heightAt(at[0] + n[0] * s, at[1] + n[1] * s));
        const base = Math.max(SEA_LIMIT, Math.min(...sides)) - 0.5;
        points.push({ at, base, top: Math.min(Math.max(...sides, base + 3) + 1, base + 13) });
      }
    }
    // La coronación se suaviza para que no suba y baje a escalones.
    const tops = points.map((_, i) => {
      const near = points.slice(Math.max(0, i - 5), i + 6);
      return near.reduce((s, q) => s + q.top, 0) / near.length;
    });
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i].at, points[i + 1].at];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const blocked = [a, mid, b].some(([x, z]) => [-1.3, 0, 1.3].some((s) => world.onRoad(x + n[0] * s, z + n[1] * s)));
      if (blocked || world.buildingAt(mid[0], mid[1])) continue;
      const base = Math.min(points[i].base, points[i + 1].base);
      pieces.push({ a, b, mid, n, base, tops: [tops[i], tops[i + 1]] });
    }
  }
  return pieces;
}

function collector() {
  const position = [];
  const color = [];
  const c = new THREE.Color();
  return {
    quad(a, b, d, e, tone) {
      c.set(tone);
      for (const p of [a, b, d, a, d, e]) {
        position.push(...p);
        color.push(c.r, c.g, c.b);
      }
    },
    // Mezcla cualquier geometría de Three ya colocada, con un solo color.
    add(geometry, tone) {
      c.set(tone);
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const array = flat.attributes.position.array;
      for (let i = 0; i < array.length; i += 3) {
        position.push(array[i], array[i + 1], array[i + 2]);
        color.push(c.r, c.g, c.b);
      }
    },
    mesh() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    },
  };
}

const STONES = ['#b49b74', '#a98f69', '#bda580', '#a38a66'];

function drawWalls(world, out, pieces) {
  for (const [i, { a, b, mid, n, base, tops: [ta, tb] }] of pieces.entries()) {
    // Cara en talud: más gruesa abajo que arriba.
    const at = (p, side, half, y) => [p[0] + n[0] * side * half, y, p[1] + n[1] * side * half];
    const courses = Math.max(1, Math.round((Math.max(ta, tb) - base) / 1.1));
    for (let row = 0; row < courses; row++) {
      const [f0, f1] = [row / courses, (row + 1) / courses];
      const h0 = 1.2 - 0.5 * f0;
      const h1 = 1.2 - 0.5 * f1;
      const y = (top, f) => base + (top - base) * f;
      const tone = STONES[(i * 3 + row * 5) % STONES.length];
      for (const side of [-1, 1]) out.quad(at(a, side, h0, y(ta, f0)), at(b, side, h0, y(tb, f0)), at(b, side, h1, y(tb, f1)), at(a, side, h1, y(ta, f1)), tone);
    }
    // Albardilla y tapas de los extremos.
    for (const side of [-1, 1]) out.quad(at(a, side, 0.9, ta), at(b, side, 0.9, tb), at(b, side, 0.9, tb + 0.3), at(a, side, 0.9, ta + 0.3), '#cdbb98');
    out.quad(at(a, -1, 0.9, ta + 0.3), at(b, -1, 0.9, tb + 0.3), at(b, 1, 0.9, tb + 0.3), at(a, 1, 0.9, ta + 0.3), '#d6c6a4');
    for (const [end, top] of [[a, ta], [b, tb]]) out.quad(at(end, -1, 1.2, base), at(end, 1, 1.2, base), at(end, 1, 0.7, top), at(end, -1, 0.7, top), '#9b8360');
    for (const p of [a, mid, b]) if (!world.onRoad(p[0], p[1])) world.addObstacle(p[0], p[1], 1.2);
  }
}

// Qué dibujar para cada elemento puntual, o null si no se dibuja.
export function monumentKind({ tags }) {
  const name = tags.name ?? '';
  if (MODELLED.test(name) || tags.artwork_type === 'mural' || tags.artwork_type === 'mosaic') return null;
  if (/Ballena/i.test(name)) return 'tail';
  if (/Ancla/i.test(name)) return 'anchor';
  if (/Rostral/i.test(name)) return 'column';
  if (/Castillete/i.test(name)) return 'headframe';
  if (tags.historic === 'aircraft') return 'jet';
  if (tags.historic === 'cannon') return 'cannon';
  if (tags.historic === 'wayside_cross') return 'cross';
  if (tags.man_made === 'lighthouse') return 'lantern';
  if (tags.artwork_type === 'statue') return 'statue';
  if (tags.historic === 'memorial' && name) return 'bust';
  return null;
}

export function monumentSites(world, detail) {
  const sites = [];
  for (const feature of detail.features) {
    if (feature.p.length !== 1) continue;
    const kind = monumentKind(feature);
    const [x, z] = feature.p[0];
    if (!kind || world.onRoad(x, z) || world.buildingAt(x, z)) continue;
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 3)) continue;
    sites.push({ kind, x, z, name: feature.tags.name ?? '' });
  }
  return sites;
}

const BRONZE = '#35483e';
const STONE = '#d9d2c0';
const IRON = '#23272a';

const SHAPES = {
  statue(put) {
    put(new THREE.BoxGeometry(1.3, 1.5, 1.3), STONE, 0, 0.75, 0);
    put(new THREE.BoxGeometry(1.5, 0.2, 1.5), STONE, 0, 1.6, 0);
    for (const s of [-0.18, 0.18]) put(new THREE.CylinderGeometry(0.13, 0.11, 0.9, 7), BRONZE, s, 2.15, 0);
    put(new THREE.CylinderGeometry(0.34, 0.26, 0.8, 8), BRONZE, 0, 3, 0);
    for (const s of [-0.4, 0.4]) put(new THREE.CylinderGeometry(0.09, 0.08, 0.75, 6).rotateZ(s * 0.5), BRONZE, s, 2.95, 0);
    put(new THREE.SphereGeometry(0.21, 10, 8), BRONZE, 0, 3.62, 0);
    return 1;
  },
  bust(put) {
    put(new THREE.BoxGeometry(0.8, 1.5, 0.8), STONE, 0, 0.75, 0);
    put(new THREE.BoxGeometry(0.95, 0.14, 0.95), STONE, 0, 1.57, 0);
    put(new THREE.SphereGeometry(0.34, 10, 6).scale(1.15, 0.8, 0.8), BRONZE, 0, 1.85, 0);
    put(new THREE.SphereGeometry(0.2, 10, 8), BRONZE, 0, 2.25, 0);
    return 0.6;
  },
  cannon(put) {
    put(new THREE.CylinderGeometry(0.17, 0.27, 2.6, 10).rotateX(Math.PI / 2 - 0.06), IRON, 0, 0.8, 0.2);
    put(new THREE.BoxGeometry(0.7, 0.35, 1.5), '#5a3b27', 0, 0.45, -0.3);
    for (const s of [-0.45, 0.45]) put(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10).rotateZ(Math.PI / 2), '#4a2f1f', s, 0.35, -0.3);
    return 1.2;
  },
  anchor(put) {
    put(new THREE.BoxGeometry(1.8, 0.5, 1.8), STONE, 0, 0.25, 0);
    put(new THREE.BoxGeometry(0.25, 3.2, 0.25), IRON, 0, 2.1, 0);
    put(new THREE.BoxGeometry(1.6, 0.18, 0.18), IRON, 0, 3.1, 0);
    put(new THREE.TorusGeometry(0.3, 0.08, 6, 14), IRON, 0, 3.95, 0);
    put(new THREE.TorusGeometry(1, 0.15, 6, 16, Math.PI).rotateZ(Math.PI), IRON, 0, 1.6, 0);
    return 1.2;
  },
  // La Cola de Ballena del puerto: pedúnculo y las dos aletas.
  tail(put) {
    put(new THREE.CylinderGeometry(0.45, 1.1, 3.6, 9), '#2f3a44', 0, 1.8, 0);
    for (const s of [-1, 1]) {
      put(new THREE.SphereGeometry(1, 12, 8).scale(2, 0.55, 0.28).rotateZ(s * 0.42), '#2f3a44', s * 1.6, 4.1, 0);
    }
    return 1.4;
  },
  column(put) {
    put(new THREE.BoxGeometry(2.4, 1, 2.4), STONE, 0, 0.5, 0);
    put(new THREE.CylinderGeometry(0.4, 0.55, 9, 12), STONE, 0, 5.5, 0);
    for (const [y, turn] of [[3.5, 0], [5.5, Math.PI / 2], [7.5, 0]]) {
      put(new THREE.ConeGeometry(0.3, 2.4, 6).rotateZ(-Math.PI / 2).translate(1.2, 0, 0).rotateY(turn), BRONZE, 0, y, 0);
      put(new THREE.ConeGeometry(0.3, 2.4, 6).rotateZ(Math.PI / 2).translate(-1.2, 0, 0).rotateY(turn), BRONZE, 0, y, 0);
    }
    put(new THREE.BoxGeometry(1.3, 0.35, 1.3), STONE, 0, 10.2, 0);
    put(new THREE.SphereGeometry(0.45, 10, 8), BRONZE, 0, 10.8, 0);
    return 1.5;
  },
  // Avión C-101 de la Patrulla Águila sobre un mástil.
  jet(put) {
    put(new THREE.CylinderGeometry(0.2, 0.45, 5, 8).rotateX(0.2), '#8f969c', 0, 2.5, 0);
    const tilt = (g) => g.rotateX(-0.28);
    put(tilt(new THREE.SphereGeometry(1, 14, 10).scale(0.75, 0.7, 5.2)), '#e8e8e8', 0, 5.4, 0.5);
    put(tilt(new THREE.BoxGeometry(9.6, 0.14, 1.4)), '#c8232c', 0, 5.35, 0.2);
    put(tilt(new THREE.BoxGeometry(3.6, 0.1, 0.8).translate(0, 0, -4.3)), '#c8232c', 0, 5.5, 0.5);
    put(tilt(new THREE.BoxGeometry(0.12, 1.8, 1.1).translate(0, 0.9, -4.3)), '#c8232c', 0, 5.4, 0.5);
    put(tilt(new THREE.SphereGeometry(1, 10, 8).scale(0.5, 0.45, 1.2).translate(0, 0.55, 1.8)), '#2b3844', 0, 5.4, 0.5);
    return 1;
  },
  // Castillete minero: cuatro patas inclinadas, travesaños y la rueda arriba.
  headframe(put) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) put(new THREE.BoxGeometry(0.22, 12.2, 0.22).rotateZ(sx * 0.13).rotateX(-sz * 0.13), '#7a4632', sx * 1.4, 6, sz * 1.4);
    }
    for (const y of [3, 6, 9]) {
      const half = 2.2 - y * 0.13;
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(half * 2, 0.14, 0.14), '#7a4632', 0, y, s * half);
        put(new THREE.BoxGeometry(0.14, 0.14, half * 2), '#7a4632', s * half, y, 0);
      }
    }
    put(new THREE.BoxGeometry(1.8, 0.25, 1.8), '#7a4632', 0, 12, 0);
    put(new THREE.TorusGeometry(0.9, 0.09, 6, 20).rotateY(Math.PI / 2), IRON, 0, 13, 0);
    return 2.4;
  },
  cross(put) {
    for (const [w, y] of [[2.4, 0.2], [1.7, 0.6], [1, 1]]) put(new THREE.BoxGeometry(w, 0.4, w), STONE, 0, y, 0);
    put(new THREE.CylinderGeometry(0.17, 0.22, 3, 8), STONE, 0, 2.7, 0);
    put(new THREE.BoxGeometry(0.22, 1.1, 0.18), STONE, 0, 4.7, 0);
    put(new THREE.BoxGeometry(0.8, 0.2, 0.18), STONE, 0, 4.85, 0);
    return 1.2;
  },
  lantern(put) {
    put(new THREE.CylinderGeometry(1, 1.3, 5, 8), STONE, 0, 2.5, 0);
    put(new THREE.CylinderGeometry(1.25, 1.25, 0.25, 8), '#b49b74', 0, 5.1, 0);
    put(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 8), '#9fc3cf', 0, 5.8, 0);
    put(new THREE.ConeGeometry(0.95, 0.9, 8), IRON, 0, 6.85, 0);
    return 1.4;
  },
};

export function buildDetails(world, detail) {
  const group = new THREE.Group();
  if (!detail) return group;
  const out = collector();
  drawWalls(world, out, wallPieces(world, detail));
  for (const { kind, x, z } of monumentSites(world, detail)) {
    const y = Math.max(world.heightAt(x, z), SEA_LIMIT);
    const turn = world.nearestRoad(x, z, 3)?.angle ?? 0;
    const put = (geometry, tone, dx, dy, dz) => out.add(geometry.translate(dx, dy, dz).rotateY(turn).translate(x, y, z), tone);
    world.addObstacle(x, z, SHAPES[kind](put));
  }
  group.add(out.mesh());
  return group;
}
