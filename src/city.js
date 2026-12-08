// Construye las mallas de la ciudad. Todo se agrupa en pocas geometrías.
import * as THREE from '../vendor/three.module.js';
import { pointInRing, SEA_LIMIT } from './world.js';

const WALLS = ['#d9b98c', '#e8d9bd', '#c98f6b', '#e0c27a', '#cfd3cf', '#b9735a', '#f0e6d2', '#d6a99a'];
const ROOFS = ['#a5573c', '#8f4a35', '#9c9a93', '#b4b0a6'];
const ROAD_STYLE = {
  pedestrian: ['#b9ad98', 0.14],
  footway: ['#c3b9a6', 0.10],
  path: ['#a99a7c', 0.08],
  steps: ['#8d8577', 0.12],
  cycleway: ['#9a6a58', 0.12],
};

function collector() {
  const position = [];
  const color = [];
  const uv = [];
  return {
    vertex(x, y, z, c, u = 0, v = 0) {
      position.push(x, y, z);
      color.push(c.r, c.g, c.b);
      uv.push(u, v);
    },
    mesh(material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, material);
    },
  };
}

function terrainMesh(world) {
  const { data } = world;
  const { x0, z0, step, nx, nz, h } = data.terrain;
  const position = new Float32Array(nx * nz * 3);
  const color = new Float32Array(nx * nz * 3);
  const parks = data.areas.filter((a) => a.k === 'park').map((a) => {
    const xs = a.p.map((p) => p[0]);
    const zs = a.p.map((p) => p[1]);
    return { ring: a.p, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  const c = new THREE.Color();
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iz * nx + ix;
      const x = x0 + ix * step;
      const z = z0 + iz * step;
      const y = h[i] / 10;
      position.set([x, y, z], i * 3);
      const park = parks.some((p) => x >= p.box[0] && x <= p.box[1] && z >= p.box[2] && z <= p.box[3] && pointInRing(x, z, p.ring));
      c.set(y < SEA_LIMIT ? '#1d3b45' : park ? '#6f8f4e' : y > 28 ? '#9a8e63' : '#bfae8e');
      color.set([c.r, c.g, c.b], i * 3);
    }
  }
  const index = [];
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const d = a + nx;
      const e = d + 1;
      index.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function roadMesh(world) {
  const out = collector();
  const theatre = world.data.extras?.theatre;
  for (const road of world.data.roads) {
    if (road.t) continue;
    // Los senderos del interior del Teatro Romano quedan bajo el graderío.
    if (theatre && (road.k === 'footway' || road.k === 'steps') && road.p.every(([x, z]) => pointInRing(x, z, theatre))) continue;
    const [tone, lift] = ROAD_STYLE[road.k] ?? ['#4a4c4f', 0.22];
    const c = new THREE.Color(tone);
    const half = road.w / 2;
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1];
      const [bx, bz] = road.p[i];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      // Prolonga cada tramo medio ancho para tapar las juntas en las curvas.
      const from = -half * 0.5;
      const to = len + half * 0.5;
      const parts = Math.ceil((to - from) / 2.5);
      const row = (s) => [-half, 0, half].map((o) => {
        const x = ax + ux * s - uz * o;
        const z = az + uz * s + ux * o;
        return [x, Math.max(world.heightAt(x, z), SEA_LIMIT) + lift, z];
      });
      let prev = row(from);
      for (let p = 1; p <= parts; p++) {
        const next = row(from + ((to - from) * p) / parts);
        for (let k = 0; k < 2; k++) {
          for (const v of [prev[k], prev[k + 1], next[k], next[k], prev[k + 1], next[k + 1]]) out.vertex(v[0], v[1], v[2], c);
        }
        prev = next;
      }
    }
  }
  return out.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

const GROUND_FLOOR = 3.4;
const FLOOR = 3.1;
const BAY = 3.2;

// Tira de cuatro vanos distintos, para que la fachada no repita siempre el mismo.
function stripTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 128);
  for (let bay = 0; bay < 4; bay++) {
    g.save();
    g.translate(bay * 128, 0);
    draw(g, bay);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const rect = (g, color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};

// Planta alta: hueco con recerco, carpintería y, según el vano, contraventanas o persiana.
function upperFloor(g, bay) {
  rect(g, '#e4ddd2', 0, 120, 128, 8);
  rect(g, '#f7f3ea', 34, 14, 60, 100);
  rect(g, '#d8cfc0', 30, 10, 68, 7);
  rect(g, '#43545f', 40, 22, 48, 90);
  rect(g, '#c9d0d3', 62, 22, 4, 90);
  rect(g, '#8a989f', 40, 52, 48, 3);
  if (bay === 1) {
    rect(g, '#6f8571', 20, 20, 20, 92);
    rect(g, '#6f8571', 88, 20, 20, 92);
    for (let y = 26; y < 110; y += 9) {
      rect(g, '#566a59', 20, y, 20, 2);
      rect(g, '#566a59', 88, y, 20, 2);
    }
  }
  if (bay === 2) {
    rect(g, '#b8a58a', 40, 22, 48, 38);
    for (let y = 28; y < 60; y += 7) rect(g, '#9c8a70', 40, y, 48, 2);
  }
  if (bay === 3) rect(g, '#efe9dd', 44, 26, 16, 82);
}

// Planta baja: escaparates con toldo, portal y persiana de local.
function groundFloor(g, bay) {
  rect(g, '#9d9488', 0, 112, 128, 16);
  rect(g, '#d9d2c4', 0, 0, 128, 9);
  if (bay === 0 || bay === 2) {
    rect(g, '#3a3f44', 12, 34, 104, 80);
    rect(g, '#7f9aa6', 18, 42, 44, 66);
    rect(g, '#7f9aa6', 68, 42, 42, 66);
    const awning = bay === 0 ? '#8f3b36' : '#2f5d50';
    rect(g, awning, 8, 24, 112, 22);
    for (let x = 8; x < 120; x += 16) rect(g, 'rgba(255,255,255,.35)', x, 24, 8, 22);
    rect(g, '#2b2f33', 24, 11, 80, 11);
  } else if (bay === 1) {
    rect(g, '#cfc6b4', 28, 18, 72, 96);
    rect(g, '#4a3526', 36, 28, 56, 86);
    rect(g, '#2e2118', 63, 28, 3, 86);
    rect(g, '#d8b45a', 56, 72, 4, 4);
    rect(g, '#d8b45a', 70, 72, 4, 4);
  } else {
    rect(g, '#8d9094', 16, 30, 96, 84);
    for (let y = 36; y < 112; y += 7) rect(g, '#6f7276', 16, y, 96, 2);
  }
}

// Balcón con losa y barandilla; mira hacia +z.
function balconyGeometry() {
  const parts = [new THREE.BoxGeometry(1.7, 0.12, 0.55).translate(0, 0, 0.27)];
  parts.push(new THREE.BoxGeometry(1.7, 0.06, 0.06).translate(0, 1.0, 0.52));
  // Pocos barrotes: hay miles de balcones y cada uno cuenta.
  for (let x = -0.82; x <= 0.83; x += 0.41) parts.push(new THREE.BoxGeometry(0.04, 0.95, 0.04).translate(x, 0.52, 0.52));
  const position = [];
  const normal = [];
  for (const part of parts) {
    const flat = part.toNonIndexed();
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

export function buildingSpan(world, building) {
  const ground = building.p.map(([x, z]) => Math.max(world.heightAt(x, z), SEA_LIMIT));
  const low = Math.min(...ground);
  const high = Math.max(...ground);
  const top = Math.max(ground.reduce((a, b) => a + b, 0) / ground.length + building.h, high + 2.5);
  return { low, top };
}

function buildingMeshes(world) {
  const shops = collector();
  const walls = collector();
  const roofs = collector();
  const balconies = [];
  world.data.buildings.forEach((building, n) => {
    // Las naves del Arsenal las dibuja arsenal.js, sin tiendas ni balcones.
    if (world.industrial?.has(n)) return;
    const { low, top } = buildingSpan(world, building);
    const base = low - 0.5;
    const split = Math.min(low + GROUND_FLOOR, top);
    const wall = new THREE.Color(WALLS[(n * 7 + building.p.length) % WALLS.length]);
    const trim = wall.clone().lerp(new THREE.Color('#ffffff'), 0.55);
    const roof = new THREE.Color(ROOFS[(n * 3) % ROOFS.length]);
    const central = Math.hypot(building.p[0][0], building.p[0][1]) < 550;
    for (const ring of [building.p, ...(building.holes ?? [])]) {
      const outer = ring === building.p;
      let u = n % 4 / 4;
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i];
        const [bx, bz] = ring[(i + 1) % ring.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.05) continue;
        const ux = (bx - ax) / len;
        const uz = (bz - az) / len;
        // Normal hacia fuera del edificio.
        let ox = uz;
        let oz = -ux;
        if (pointInRing((ax + bx) / 2 + ox * 0.15, (az + bz) / 2 + oz * 0.15, building.p) === outer) {
          ox = -ox;
          oz = -oz;
        }
        const next = u + len / (BAY * 4);
        const quad = (out, y0, y1, color, v0, v1) => {
          out.vertex(ax, y0, az, color, u, v0);
          out.vertex(bx, y0, bz, color, next, v0);
          out.vertex(ax, y1, az, color, u, v1);
          out.vertex(ax, y1, az, color, u, v1);
          out.vertex(bx, y0, bz, color, next, v0);
          out.vertex(bx, y1, bz, color, next, v1);
        };
        quad(shops, base, split, wall, (base - low) / GROUND_FLOOR, (split - low) / GROUND_FLOOR);
        if (top > split) quad(walls, split, top, wall, 0, (top - split) / FLOOR);
        if (outer && central && !world.photoEdges?.has(`${n}:${i}`)) {
          // Cornisa saliente bajo la azotea.
          const c = [[ax, az], [bx, bz], [ax + ox * 0.3, az + oz * 0.3], [bx + ox * 0.3, bz + oz * 0.3]];
          const strip = (p, q, y0, y1) => {
            for (const [point, y] of [[p, y0], [q, y0], [p, y1], [p, y1], [q, y0], [q, y1]]) roofs.vertex(point[0], y, point[1], trim);
          };
          strip(c[2], c[3], top - 0.35, top + 0.25);
          for (const y of [top - 0.35, top + 0.25]) {
            for (const k of [0, 1, 2, 2, 1, 3]) roofs.vertex(c[k][0], y, c[k][1], trim);
          }
          const street = world.nearestRoad((ax + bx) / 2 + ox * 4, (az + bz) / 2 + oz * 4, 1);
          if (street && street.d < 7) {
            // Un balcón centrado en cada vano alterno, a la altura de cada forjado.
            for (let along = BAY / 2; along < len - 1; along += BAY * 2) {
              for (let floor = 0; floor < 5 && split + (floor + 1) * FLOOR <= top; floor++) {
                balconies.push({ x: ax + ux * along, y: split + floor * FLOOR + 0.1, z: az + uz * along, angle: Math.atan2(ox, oz) });
              }
            }
          }
        }
        u = next;
      }
    }
    const outline = building.p.map(([x, z]) => new THREE.Vector2(x, z));
    const holes = (building.holes ?? []).map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...outline, ...holes.flat()];
    for (const face of THREE.ShapeUtils.triangulateShape(outline, holes)) {
      for (const i of face) roofs.vertex(all[i].x, top, all[i].y, roof);
    }
  });

  const iron = new THREE.InstancedMesh(balconyGeometry(), new THREE.MeshLambertMaterial({ color: '#2c3033' }), balconies.length);
  const dummy = new THREE.Object3D();
  balconies.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.y = b.angle;
    dummy.updateMatrix();
    iron.setMatrixAt(i, dummy.matrix);
  });

  const facade = (map) => new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
  return [
    shops.mesh(facade(stripTexture(groundFloor))),
    walls.mesh(facade(stripTexture(upperFloor))),
    roofs.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
    iron,
  ];
}

function label(text) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const font = '600 44px system-ui, sans-serif';
  g.font = font;
  canvas.width = Math.ceil(g.measureText(text).width) + 40;
  canvas.height = 70;
  g.font = font;
  g.fillStyle = 'rgba(12,22,32,.82)';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#ffd966';
  g.textBaseline = 'middle';
  g.fillText(text, 20, 37);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(canvas.width / 14, canvas.height / 14, 1);
  return sprite;
}

export function buildCity(world) {
  const group = new THREE.Group();
  group.add(terrainMesh(world), roadMesh(world), ...buildingMeshes(world));
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2),
    new THREE.MeshPhongMaterial({ color: '#1f6f8b', shininess: 90, transparent: true, opacity: 0.92 }),
  );
  group.add(sea);
  for (const mark of world.data.landmarks) {
    const sprite = label(mark.n);
    const ground = Math.max(world.heightAt(mark.x, mark.z), 0);
    sprite.position.set(mark.x, ground + 26, mark.z);
    group.add(sprite);
  }
  return group;
}
