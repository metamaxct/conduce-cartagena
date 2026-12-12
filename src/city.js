// Construye las mallas de la ciudad, agrupadas por cuadros (tiles.js).
import * as THREE from '../vendor/three.module.js';
import { pointInRing, SEA_LIMIT, TUNNEL_HEIGHT, tunnelFrame, tunnelFloor } from './world.js';
import { TILE, byTile } from './tiles.js';
import { roofGeometry, FLAT } from './roofs.js';
import { shellEdge, shellRoof } from './axis-shells.js';

const WALLS = ['#d9b98c', '#e8d9bd', '#c98f6b', '#e0c27a', '#cfd3cf', '#b9735a', '#f0e6d2', '#d6a99a'];
// Color propio de algunos edificios: el de su fachada de verdad, para los lados que no llevan foto.
const TINTS = { 14: '#e6e3da', 401: '#efe7d2' };
const ROOFS = ['#a5573c', '#8f4a35', '#9c9a93', '#b4b0a6'];

// Color de tejado desde la ortofoto (data/roofs.json). La foto sale lavada bajo la luz de la escena (hemisferio 1,7 más sol 1,7):
// se le da algo más de color y se oscurece un poco, y cada edificio varía unos puntos para que no sea una mancha plana.
function roofColor(hex, n) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.7), hsl.l * 0.88 * (0.95 + ((n * 53) % 10) / 100));
}

// Qué aristas de la huella pueden llevar alero: las que no tocan otro edificio (las medianeras no vuelan sobre el vecino).
function freeEdges(world, building) {
  const ring = building.p;
  return ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) return false;
    let ox = (bz - az) / len;
    let oz = -(bx - ax) / len;
    if (pointInRing((ax + bx) / 2 + ox * 0.15, (az + bz) / 2 + oz * 0.15, ring)) {
      ox = -ox;
      oz = -oz;
    }
    for (const t of [0.15, 0.5, 0.85]) {
      for (const d of [0.2, 0.7]) {
        const other = world.buildingAt(ax + (bx - ax) * t + ox * d, az + (bz - az) * t + oz * d);
        if (other && other !== building) return false;
      }
    }
    return true;
  });
}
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
  const patches = (kind) => data.areas.filter((a) => a.k === kind).map((a) => {
    const xs = a.p.map((p) => p[0]);
    const zs = a.p.map((p) => p[1]);
    return { ring: a.p, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  const parks = patches('park');
  const beaches = patches('beach');
  const covers = (list, x, z) => list.some((p) => x >= p.box[0] && x <= p.box[1] && z >= p.box[2] && z <= p.box[3] && pointInRing(x, z, p.ring));
  const c = new THREE.Color();
  const shade = (x, z, y, ix, iz) => {
    c.set(y < SEA_LIMIT ? '#1d3b45' : covers(beaches, x, z) ? '#e6d29c' : covers(parks, x, z) ? '#6f8f4e' : y > 28 ? '#9a8e63' : '#bfae8e');
    // Motas suaves: las explanadas de un solo color parecen plástico.
    if (y >= SEA_LIMIT) c.multiplyScalar(0.94 + (((ix * 73 + iz * 151 + ((ix * iz) % 17) * 29) % 23) / 22) * 0.1);
    return c;
  };
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iz * nx + ix;
      const x = x0 + ix * step;
      const z = z0 + iz * step;
      const y = h[i] / 10;
      position.set([x, y, z], i * 3);
      shade(x, z, y, ix, iz);
      color.set([c.r, c.g, c.b], i * 3);
    }
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(position, 3));
  whole.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const all = [];
  // Fuera los triángulos que se meterían dentro de un túnel.
  // Con pocas muestras se cuelan cuñas: se recorre el triángulo cada sexto de lado.
  const WEIGHTS = [];
  for (let i = 0; i <= 6; i++) for (let j = 0; i + j <= 6; j++) WEIGHTS.push([i / 6, j / 6, (6 - i - j) / 6]);
  const near = world.tunnels.map((tunnel) => ({ tunnel, x: tunnel.a[0] + (tunnel.u[0] * tunnel.length) / 2, z: tunnel.a[1] + (tunnel.u[1] * tunnel.length) / 2, r: tunnel.length / 2 + tunnel.half + 2 * step }));
  const intrudes = (corners) => {
    const [p, q, r] = corners.map((i) => position.subarray(i * 3, i * 3 + 3));
    const close = near.filter((n) => Math.hypot(p[0] - n.x, p[2] - n.z) < n.r);
    if (!close.length) return false;
    const samples = WEIGHTS.map(([i, j, k]) => [0, 1, 2].map((c) => p[c] * i + q[c] * j + r[c] * k));
    return close.some(({ tunnel }) => samples.some(([x, y, z]) => {
      const { s, side } = tunnelFrame(tunnel, x, z);
      const floor = tunnelFloor(tunnel, s);
      return s > 0.3 && s < tunnel.length - 0.3 && Math.abs(side) < tunnel.half + 0.2 && y > floor - 0.6 && y < floor + TUNNEL_HEIGHT + 0.4;
    }));
  };
  const tiles = byTile(() => ({ index: [], box: new THREE.Box3() }));
  const corner = new THREE.Vector3();
  // Con relieve lejano (data.far), la primera fila y columna las dibuja él: la zona fina empieza en la segunda.
  const first = data.far ? 1 : 0;
  const terrainCuts = [world.terrainPatch, world.forumTerrainPatch].filter(Boolean);
  for (let iz = first; iz < nz - 1; iz++) {
    const cuts = terrainCuts.filter(p => iz >= p.iz0 && iz < p.iz1);
    for (let ix = first; ix < nx - 1; ix++) {
      if (cuts.length && cuts.some(p => ix >= p.ix0 && ix < p.ix1)) continue;
      const a = iz * nx + ix;
      const b = a + 1;
      const d = a + nx;
      const e = d + 1;
      const tile = tiles.at(x0 + ix * step, z0 + iz * step);
      for (const triangle of [[a, d, b], [b, d, e]]) {
        if (intrudes(triangle)) continue;
        tile.index.push(...triangle);
        all.push(...triangle);
      }
      for (const i of [a, b, d, e]) tile.box.expandByPoint(corner.fromArray(position, i * 3));
    }
  }
  // Las normales se calculan sobre la malla entera para que no se noten las juntas.
  whole.setIndex(all);
  whole.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshesOf = (shared, list) => list.map(({ index, box }) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'color', 'normal']) geometry.setAttribute(name, shared.getAttribute(name));
    geometry.setIndex(index);
    // Con atributos compartidos hay que dar los límites a mano, o abarcarían todo el mapa.
    geometry.boundingBox = box;
    geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return new THREE.Mesh(geometry, material);
  });
  return [...meshesOf(whole, tiles.values()), ...(data.far ? farTerrain(world, shade, meshesOf) : [])];
}

// El relieve de 10 m de fuera del centro (la ampliación): solo las celdas de los recuadros nuevos, con sus vértices
// compactados (la mayor parte de la rejilla guarda 0 porque no se usa).
function farTerrain(world, shade, meshesOf) {
  const { far, limits } = world.data;
  const { x0, z0, step, nx, nz, h, fine } = far;
  const remap = new Int32Array(nx * nz).fill(-1);
  const inside = (x, z, [a, b, c, d]) => x >= a && x <= b && z >= c && z <= d;
  const tiles = byTile(() => ({ index: [], box: new THREE.Box3() }));
  const positions = [];
  const colors = [];
  const vertex = (ix, iz) => {
    const i = iz * nx + ix;
    if (remap[i] < 0) {
      const x = x0 + ix * step;
      const z = z0 + iz * step;
      const y = h[i] / 10;
      remap[i] = positions.length / 3;
      positions.push(x, y, z);
      const c = shade(x, z, y, ix, iz);
      colors.push(c.r, c.g, c.b);
    }
    return remap[i];
  };
  const corner = new THREE.Vector3();
  const all = [];
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const d = a + nx;
      if (!h[a] || !h[a + 1] || !h[d] || !h[d + 1]) continue;
      const cx = x0 + (ix + 0.5) * step;
      const cz = z0 + (iz + 0.5) * step;
      if (inside(cx, cz, fine) || !limits.some((box) => inside(cx, cz, box))) continue;
      const [va, vb, vd, ve] = [vertex(ix, iz), vertex(ix + 1, iz), vertex(ix, iz + 1), vertex(ix + 1, iz + 1)];
      const tile = tiles.at(x0 + ix * step, z0 + iz * step);
      for (const triangle of [[va, vd, vb], [vb, vd, ve]]) {
        tile.index.push(...triangle);
        all.push(...triangle);
      }
      for (const v of [va, vb, vd, ve]) tile.box.expandByPoint(corner.fromArray(positions, v * 3));
    }
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  whole.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  whole.setIndex(all);
  whole.computeVertexNormals();
  return meshesOf(whole, tiles.values());
}

// Altura a la que se pinta la calzada: la que se prolonga por la boca de un túnel no trepa por el monte.
function pavement(world, x, z) {
  const y = world.heightAt(x, z);
  for (const tunnel of world.tunnels) {
    const { s, side } = tunnelFrame(tunnel, x, z);
    if (s <= 0 || s >= tunnel.length || Math.abs(side) > tunnel.half + 1) continue;
    const floor = tunnelFloor(tunnel, s);
    if (y > floor && y < floor + TUNNEL_HEIGHT) return floor;
  }
  return Math.max(y, SEA_LIMIT);
}

// Un trozo de calzada colgado entre la calle de arriba y la de abajo cruzaría el hueco de un túnel.
function hangsInTunnel(world, [p, q, r]) {
  return world.tunnels.some((tunnel) => {
    const { s } = tunnelFrame(tunnel, p[0], p[2]);
    if (s < -8 || s > tunnel.length + 8) return false;
    return [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]].some(([i, j, k]) => {
      const [x, y, z] = [0, 1, 2].map((n) => p[n] * i + q[n] * j + r[n] * k);
      const at = tunnelFrame(tunnel, x, z);
      const up = y - tunnelFloor(tunnel, at.s);
      return at.s > 0.3 && at.s < tunnel.length - 0.3 && Math.abs(at.side) < tunnel.half - 0.1 && up > 0.8 && up < TUNNEL_HEIGHT + 0.4;
    });
  });
}

function roadMeshes(world, replacesRoad, halfLane) {
  const tiles = byTile(collector);
  const theatre = world.data.extras?.theatre;
  for (const road of world.data.roads) {
    if (road.t) continue;
    const customized = replacesRoad && (['footway', 'pedestrian', 'path', 'living_street', 'service', 'unclassified'].includes(road.k)
      || (road.k === 'tertiary' && road.n === 'Calle del Duque') || (road.k === 'residential' && road.n === 'Calle Serreta'));
    // Los senderos del interior del Teatro Romano quedan bajo el graderío.
    if (theatre && (road.k === 'footway' || road.k === 'steps') && road.p.every(([x, z]) => pointInRing(x, z, theatre))) continue;
    // La senda de bici del Roldán es de tierra compactada, no de asfalto rojo como los carriles de la ciudad.
    const [tone, lift] = road.bike ? ['#b79a68', 0.14] : ROAD_STYLE[road.k] ?? ['#4a4c4f', 0.22];
    const c = new THREE.Color(tone);
    const half = halfLane(road);
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1];
      const [bx, bz] = road.p[i];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      const out = tiles.at(ax, az);
      // Prolonga cada tramo medio ancho para tapar las juntas en las curvas.
      const from = -half * 0.5;
      const to = len + half * 0.5;
      // La calzada va por su perfil; las sendas siguen el terreno y suben a la calle que tocan.
      const height = (s, o) => {
        const x = ax + ux * s - uz * o;
        const z = az + uz * s + ux * o;
        const y = pavement(world, x, z);
        const own = world.decks.own(road, x, z);
        const deck = world.decks.at(x, z, own);
        return deck && (own !== undefined || y > deck.y - 1.5) ? Math.max(y, deck.y) : y;
      };
      // Donde el terreno se quiebra bajo la calzada (taludes) se dibuja más fino, o asomaría.
      let broken = false;
      for (let s = from; !broken && s <= to; s += 1.25) {
        const middle = height(s, 0);
        broken = [-0.5, 0.5].some((side) => height(s, half * side) - (middle + height(s, 2 * half * side)) / 2 > 0.12);
      }
      const across = broken ? [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1] : [-1, 0, 1];
      const parts = Math.ceil((to - from) / (broken ? 1 : 2.5));
      const row = (s) => across.map((side) => [ax + ux * s - uz * half * side, height(s, half * side) + lift, az + uz * s + ux * half * side]);
      let prev = row(from);
      for (let p = 1; p <= parts; p++) {
        const next = row(from + ((to - from) * p) / parts);
        for (let k = 0; k < across.length - 1; k++) {
          for (const triangle of [[prev[k], prev[k + 1], next[k]], [next[k], prev[k + 1], next[k + 1]]]) {
            if (customized && triangle.every(([x, , z]) => replacesRoad(road, x, z))) continue;
            if (!hangsInTunnel(world, triangle)) for (const v of triangle) out.vertex(v[0], v[1], v[2], c);
          }
        }
        prev = next;
      }
    }
  }
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: 0x000000 });
  return tiles.values().map((out) => out.mesh(material));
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
  const top = building.cave ? low + building.h : Math.max(ground.reduce((a, b) => a + b, 0) / ground.length + building.h, high + 2.5);
  return { low, top };
}

// Las chimeneas vienen en el mapa como edificios: sin esto salen como un bloque de pisos altísimo.
const isChimney = (building) => /^Chimenea/.test(building.n ?? '');

function chimneys(world) {
  const brick = new THREE.MeshLambertMaterial({ color: '#9c5a41' });
  const band = new THREE.MeshLambertMaterial({ color: '#6f3d2c' });
  return world.data.buildings.filter(isChimney).flatMap((building) => {
    const { low, top } = buildingSpan(world, building);
    const x = building.p.reduce((sum, p) => sum + p[0], 0) / building.p.length;
    const z = building.p.reduce((sum, p) => sum + p[1], 0) / building.p.length;
    const radius = Math.max(...building.p.map((p) => Math.hypot(p[0] - x, p[1] - z))) * 0.9;
    const high = top - low + 0.5;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius, high, 16), brick);
    shaft.position.set(x, low - 0.5 + high / 2, z);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.62, 1.6, 16), band);
    crown.position.set(x, top - 0.8, z);
    return [shaft, crown];
  });
}

function buildingMeshes(world) {
  const tiles = byTile(() => ({ shops: collector(), walls: collector(), roofs: collector(), balconies: [] }));
  const roofTable = new Map((world.roofs?.roofs ?? []).map((e) => [e[0], e]));
  world.data.buildings.forEach((building, n) => {
    // Las naves del Arsenal las dibuja arsenal.js, sin tiendas ni balcones.
    if (world.industrial?.has(n) || building.gone || isChimney(building)) return;
    const { shops, walls, roofs, balconies } = tiles.at(...building.p[0]);
    const { low, top } = buildingSpan(world, building);
    const base = low - 0.5;
    const split = Math.min(low + GROUND_FLOOR, top);
    const shell = world.axisShells?.get(n);
    const wall = new THREE.Color(building.editorColor ?? TINTS[n] ?? WALLS[(n * 7 + building.p.length) % WALLS.length]);
    // Un poco más claro o más oscuro de uno a otro, para que no se repitan tanto.
    if (!building.editorColor && !TINTS[n]) wall.multiplyScalar(0.9 + (((n * 37) % 11) / 10) * 0.17);
    const trim = wall.clone().lerp(new THREE.Color('#ffffff'), 0.55);
    const real = roofTable.get(n);
    const roof = real ? roofColor(real[2], n) : new THREE.Color(ROOFS[(n * 3) % ROOFS.length]);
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
        const quad = (out, y0, y1, color, v0, v1, lo, hi) => {
          const x0 = ax + (bx - ax) * lo, z0 = az + (bz - az) * lo, u0 = u + (next - u) * lo;
          const x1 = ax + (bx - ax) * hi, z1 = az + (bz - az) * hi, u1 = u + (next - u) * hi;
          out.vertex(x0, y0, z0, color, u0, v0);
          out.vertex(x1, y0, z1, color, u1, v0);
          out.vertex(x0, y1, z0, color, u0, v1);
          out.vertex(x0, y1, z0, color, u0, v1);
          out.vertex(x1, y0, z1, color, u1, v0);
          out.vertex(x1, y1, z1, color, u1, v1);
        };
        const lengths = shell ? shellEdge(shell, ring[i], ring[(i + 1) % ring.length]) : [{ lo: 0, hi: 1, top }];
        for (const { lo, hi, top: height } of lengths) {
          const sill = Math.min(split, height);
          quad(shops, base, sill, wall, (base - low) / GROUND_FLOOR, (sill - low) / GROUND_FLOOR, lo, hi);
          if (height > sill) quad(walls, sill, height, wall, 0, (height - sill) / FLOOR, lo, hi);
        }
        const edgeKey = `${n}:${i}`;
        if (outer && central && !world.photoEdges?.has(edgeKey) && !world.modelledEdges?.has(edgeKey)) {
          for (const { lo, hi, top: height } of lengths) {
            if (height - base < 2.0) continue;
            const x0 = ax + ux * len * lo, z0 = az + uz * len * lo;
            const x1 = ax + ux * len * hi, z1 = az + uz * len * hi;
            // Cornisa saliente bajo la azotea de cada parcela.
            const c = [[x0, z0], [x1, z1], [x0 + ox * 0.3, z0 + oz * 0.3], [x1 + ox * 0.3, z1 + oz * 0.3]];
            const a = height - 0.35, b = height + 0.25;
            for (const [k, y] of [[2, a], [3, a], [2, b], [2, b], [3, a], [3, b]]) roofs.vertex(c[k][0], y, c[k][1], trim);
            for (const y of [a, b]) for (const k of [0, 1, 2, 2, 1, 3]) roofs.vertex(c[k][0], y, c[k][1], trim);
            const street = world.nearestRoad((x0 + x1) / 2 + ox * 4, (z0 + z1) / 2 + oz * 4, 1);
            if (street && street.d < 7) {
              // Un balcón centrado en cada vano alterno, a la altura de cada forjado.
              for (let along = BAY / 2; along < len * (hi - lo) - 1; along += BAY * 2) {
                for (let floor = 0; floor < 5 && split + (floor + 1) * FLOOR <= height; floor++) {
                  balconies.push({ x: x0 + ux * along, y: split + floor * FLOOR + 0.1, z: z0 + uz * along, angle: Math.atan2(ox, oz) });
                }
              }
            }
          }
        }
        u = next;
      }
    }
    // Tejado inclinado (dos o cuatro aguas) sobre la cornisa: la altura de la huella no cambia, la cumbrera sube encima de ella.
    // Sin patios ni cuevas; si la geometría no sale limpia, queda la azotea plana de siempre.
    const pitched = real && !shell && real[1] !== FLAT && !building.holes && !building.cave
      ? roofGeometry(building.p, real[1], (real[4] * Math.PI) / 180, real[5], freeEdges(world, building))
      : null;
    if (pitched) {
      for (let k = 0; k < pitched.roof.length; k += 3) roofs.vertex(pitched.roof[k], top + pitched.roof[k + 1], pitched.roof[k + 2], roof);
      for (let k = 0; k < pitched.skirt.length; k += 3) roofs.vertex(pitched.skirt[k], top + pitched.skirt[k + 1], pitched.skirt[k + 2], wall);
      building.roofRise = pitched.rise;
      return;
    }
    const outline = building.p.map(([x, z]) => new THREE.Vector2(x, z));
    const holes = (building.holes ?? []).map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...outline, ...holes.flat()];
    for (const face of THREE.ShapeUtils.triangulateShape(outline, holes)) {
      if (shell) shellRoof(roofs, shell, face.map((i) => [all[i].x, all[i].y]), roof, wall);
      else for (const i of face) roofs.vertex(all[i].x, top, all[i].y, roof);
    }
  });

  const rail = balconyGeometry();
  const iron = new THREE.MeshLambertMaterial({ color: '#2c3033' });
  const facade = (map) => new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
  const ground = facade(stripTexture(groundFloor));
  const upper = facade(stripTexture(upperFloor));
  upper.emissive.set('#ffbb65');
  upper.emissiveIntensity = 0;
  upper.emissiveMap = stripTexture((g, bay) => {
    rect(g, '#000', 0, 0, 128, 128);
    if (bay === 0 || bay === 2) {
      for (const x of [40, 66]) rect(g, '#fff', x, bay ? 61 : 55, 22, bay ? 51 : 57);
    }
  });
  upper.userData.windows = true;
  const flat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const dummy = new THREE.Object3D();
  return tiles.values().flatMap(({ shops, walls, roofs, balconies }) => {
    const meshes = [shops.mesh(ground), walls.mesh(upper), roofs.mesh(flat)];
    if (!balconies.length) return meshes;
    const rails = new THREE.InstancedMesh(rail, iron, balconies.length);
    balconies.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.y = b.angle;
      dummy.updateMatrix();
      rails.setMatrixAt(i, dummy.matrix);
    });
    return [...meshes, rails];
  });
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

export function buildCity(world, replacesRoad, halfLane = (road) => road.w / 2) {
  const group = new THREE.Group();
  const roads = roadMeshes(world, replacesRoad, halfLane);
  const buildings = buildingMeshes(world);
  group.userData.roads = roads[0].material;
  group.userData.windows = buildings.find(mesh => mesh.material.userData.windows).material;
  for (const mesh of buildings) mesh.castShadow = true;
  group.add(...terrainMesh(world), ...roads, ...buildings, ...chimneys(world));
  for (const mesh of group.children) mesh.receiveShadow = true;
  for (const mark of world.data.landmarks) {
    if (mark.label === false) continue;
    const sprite = label(mark.n);
    const ground = Math.max(world.heightAt(mark.x, mark.z), 0);
    sprite.position.set(mark.x, ground + 26, mark.z);
    group.add(sprite);
  }
  return group;
}
