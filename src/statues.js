// Monumentos con forma propia, identificados por su nodo de OpenStreetMap (data/detail.json).
// Formas a partir de fotos de Wikimedia Commons miradas como referencia; ninguna va en el juego.
// Medidas estimadas a ojo. Cada figura se modela con los pies en el origen, mirando a +z
// (su derecha es -x), y luego se gira y se lleva a su sitio.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';
import { monumentTurn } from './map-edits.js';

// Acumula geometrías de Three, ya colocadas, en una sola malla con color por vértice.
export function sculptor() {
  const position = [];
  const normal = [];
  const color = [];
  const c = new THREE.Color();
  const base = new THREE.Matrix4();

  function add(geometry, tone) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.applyMatrix4(base);
    const p = flat.attributes.position.array;
    const n = flat.attributes.normal.array;
    c.set(tone);
    for (let i = 0; i < p.length; i += 3) {
      position.push(p[i], p[i + 1], p[i + 2]);
      normal.push(n[i], n[i + 1], n[i + 2]);
      color.push(c.r, c.g, c.b);
    }
  }
  const box = (w, h, d, x, y, z, tone, [rx, ry, rz] = [0, 0, 0]) => add(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), tone);

  return {
    add,
    box,
    place(x, y, z, turn) {
      base.makeRotationY(turn).setPosition(x, y, z);
    },
    count: () => position.length / 3,
    // Sillar de y0 a y1.
    block: (w, d, y0, y1, tone, x = 0, z = 0) => box(w, y1 - y0, d, x, (y0 + y1) / 2, z, tone),
    // Sillar que se estrecha hacia arriba.
    taper(w0, d0, w1, d1, y0, y1, tone) {
      const geometry = new THREE.BoxGeometry(w0, y1 - y0, d0);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (w1 / w0), p.getY(i), p.getZ(i) * (d1 / d0));
      geometry.computeVertexNormals();
      add(geometry.translate(0, (y0 + y1) / 2, 0), tone);
    },
    // Barra cónica entre dos puntos.
    rod(a, b, r0, r1, tone, seg = 6) {
      const from = new THREE.Vector3(...a);
      const way = new THREE.Vector3(...b).sub(from);
      const length = way.length();
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
      const mid = from.addScaledVector(way, 0.5);
      add(new THREE.CylinderGeometry(r1, r0, length, seg).applyQuaternion(turn).translate(mid.x, mid.y, mid.z), tone);
    },
    ball(r, [x, y, z], tone, [sx, sy, sz] = [1, 1, 1], seg = 8) {
      add(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)).scale(sx, sy, sz).translate(x, y, z), tone);
    },
    // Sólido torneado: perfil [[radio, y]] de abajo arriba.
    turned(profile, tone, { x = 0, z = 0, sx = 1, sz = 1, seg = 10, turn = 0 } = {}) {
      const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateY(turn).scale(sx, 1, sz).translate(x, 0, z).toNonIndexed();
      // Caras planas: con las normales del torno las aristas vivas salen sucias.
      geometry.computeVertexNormals();
      add(geometry, tone);
    },
    // Silueta plana [[x, y]] con grosor, centrada en z.
    plate(points, depth, z, tone) {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, z - depth / 2), tone);
    },
    mesh() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    },
  };
}

// Brazo o pierna: dos tramos con la articulación redondeada.
function limb(k, a, b, c, [r0, r1, r2], tone) {
  k.rod(a, b, r0, r1, tone);
  k.rod(b, c, r1, r2, tone);
  k.ball(r1, b, tone, [1, 1, 1], 6);
}

function head(k, [x, y, z], r, skin, hair) {
  k.rod([x, y - r * 1.6, z - r * 0.15], [x, y - r * 0.5, z], r * 0.5, r * 0.46, skin);
  k.ball(r, [x, y, z], skin, [0.9, 1.1, 0.95], 10);
  k.box(r * 0.25, r * 0.4, r * 0.35, x, y - r * 0.1, z + r * 0.95, skin);
  if (hair) k.ball(r * 1.08, [x, y + r * 0.22, z - r * 0.2], hair, [0.98, 1, 0.98]);
}

// El Icue: el niño en bañador sobre sillares de granito. La pileta la pone monuments.js.
function icue(k) {
  const granite = '#b59a68';
  const skin = '#6a6449';
  const dark = '#47442f';
  k.block(1, 0.9, -0.5, 0.65, granite);
  k.block(0.72, 0.68, 0.65, 1.05, '#a98e5e');
  k.block(0.54, 0.54, 1.05, 1.35, granite);
  k.box(0.55, 0.55, 0.55, -0.7, 0.62, -0.15, '#a98e5e', [0.2, 0.5, 0.35]);
  k.box(0.5, 0.7, 0.45, 0.62, 0.6, -0.3, '#c0a572', [-0.15, -0.4, -0.3]);
  k.box(0.45, 0.4, 0.45, 0.55, 0.4, 0.45, '#a98e5e', [0.1, 0.7, 0.1]);
  const y = 1.35;
  for (const s of [-1, 1]) {
    limb(k, [s * 0.09, y + 0.72, 0], [s * 0.1, y + 0.39, s * 0.03], [s * 0.11, y + 0.04, s * 0.05], [0.085, 0.058, 0.04], skin);
    k.box(0.09, 0.06, 0.2, s * 0.11, y + 0.03, s * 0.05 + 0.05, skin);
  }
  k.turned([[0.13, y + 0.55], [0.15, y + 0.68], [0.125, y + 0.8]], dark, { sz: 0.75 });
  k.turned([[0.12, y + 0.78], [0.115, y + 0.86], [0.16, y + 1.05], [0.15, y + 1.12], [0.05, y + 1.17]], skin, { sz: 0.7 });
  head(k, [0, y + 1.32, 0.02], 0.12, skin, dark);
  // Derecha recogida bajo la barbilla; izquierda suelta con los dedos abiertos.
  limb(k, [-0.17, y + 1.09, 0], [-0.21, y + 0.84, 0.06], [-0.06, y + 1.03, 0.18], [0.055, 0.043, 0.032], skin);
  k.rod([-0.06, y + 0.98, 0.19], [-0.03, y + 1.17, 0.2], 0.014, 0.014, dark);
  limb(k, [0.17, y + 1.09, 0], [0.27, y + 0.86, 0], [0.37, y + 0.65, 0.09], [0.055, 0.043, 0.03], skin);
  for (const f of [-0.05, 0, 0.05]) k.rod([0.37, y + 0.65, 0.09], [0.41 + f, y + 0.54, 0.12], 0.015, 0.01, skin, 4);
  return 1.1;
}

// Cristóbal Colón: estatua clara que señala a lo alto sobre un pedestal con guirnalda.
function columbus(k) {
  const stone = '#ded6c2';
  const fold = '#c6bda7';
  const trim = '#cdc3ac';
  k.block(2.6, 2.6, -0.5, 0.35, trim);
  k.block(2, 2, 0.35, 0.75, stone);
  k.block(1.55, 1.55, 0.75, 1.05, trim);
  k.taper(1.35, 1.35, 1.15, 1.15, 1.05, 3, stone);
  k.block(1.5, 1.5, 3, 3.12, trim);
  k.block(1.65, 1.65, 3.12, 3.3, stone);
  k.block(1.05, 1.05, 3.3, 3.55, trim);
  k.add(new THREE.TorusGeometry(0.34, 0.065, 5, 12, Math.PI).rotateZ(Math.PI).translate(0, 2.65, 0.63), '#a89f89');
  k.box(0.7, 0.32, 0.05, 0, 1.7, 0.66, '#a89f89');
  const y = 3.55;
  for (const s of [-1, 1]) {
    limb(k, [s * 0.14, y + 1.05, 0], [s * 0.17, y + 0.55, 0.06 * s + 0.04], [s * 0.19, y + 0.08, 0.1 * s + 0.04], [0.13, 0.1, 0.075], fold);
    k.box(0.17, 0.1, 0.34, s * 0.19, y + 0.05, 0.1 * s + 0.12, fold);
  }
  k.turned([[0.37, y + 0.72], [0.25, y + 1.2], [0.24, y + 1.4], [0.31, y + 1.7], [0.27, y + 1.85], [0.1, y + 1.95]], stone, { sz: 0.7 });
  // Gabán abierto, que cae por detrás hasta las pantorrillas.
  k.plate([[-0.5, y + 0.35], [0.52, y + 0.4], [0.36, y + 1.82], [-0.36, y + 1.82]], 0.1, -0.24, fold);
  for (const s of [-1, 1]) k.plate([[s * 0.5, y + 0.37], [s * 0.2, y + 0.6], [s * 0.2, y + 1.82], [s * 0.36, y + 1.82]], 0.34, -0.06, stone);
  head(k, [0, y + 2.15, 0.03], 0.17, stone, fold);
  limb(k, [-0.31, y + 1.76, 0], [-0.66, y + 1.94, 0.1], [-0.93, y + 2.38, 0.2], [0.12, 0.09, 0.06], stone);
  k.rod([-0.93, y + 2.38, 0.2], [-1.04, y + 2.55, 0.24], 0.03, 0.02, stone);
  limb(k, [0.31, y + 1.76, 0], [0.47, y + 1.38, 0.05], [0.56, y + 1.2, 0.3], [0.12, 0.09, 0.06], stone);
  k.rod([0.45, y + 1.15, 0.33], [0.72, y + 1.27, 0.33], 0.055, 0.055, fold);
  k.ball(0.24, [0.4, y + 0.22, 0.2], fold);
  return 1.5;
}

// Busto de Carlos III sobre su pilar de granito, con peluca, casaca y banda.
function charles(k) {
  const granite = '#b6b3aa';
  const bronze = '#585344';
  const light = '#77705a';
  k.block(1.9, 1.9, -0.5, 0.14, '#d8d5cd');
  k.block(0.95, 0.85, 0.14, 1.75, granite);
  // Rótulo CARLOS III, insinuado letra a letra.
  [-0.34, -0.26, -0.18, -0.1, -0.02, 0.06, 0.2, 0.27, 0.34].forEach((x, i) => k.box(i > 5 ? 0.03 : 0.06, 0.13, 0.02, x, 1.45, 0.43, '#4c4a45'));
  k.turned([[0.3, 1.75], [0.36, 2], [0.47, 2.27], [0.4, 2.4], [0.13, 2.5]], bronze, { sz: 0.62 });
  k.box(0.12, 0.56, 0.05, 0, 2.08, 0.265, '#8b8366', [0, 0, -0.72]);
  for (const s of [-1, 1]) k.box(0.08, 0.4, 0.07, s * 0.13, 2.2, 0.28, '#403c31', [0, 0, s * 0.35]);
  k.box(0.14, 0.2, 0.08, 0, 2.36, 0.25, light);
  head(k, [0, 2.72, 0.05], 0.19, light);
  k.ball(0.21, [0, 2.82, -0.02], bronze, [1.02, 0.9, 1]);
  for (const s of [-1, 1]) {
    for (const y of [2.7, 2.6]) k.rod([s * 0.2, y, -0.1], [s * 0.2, y, 0.08], 0.062, 0.062, bronze);
  }
  k.rod([0, 2.65, -0.18], [0, 2.3, -0.3], 0.08, 0.04, bronze);
  return 0.9;
}

// Isidoro Máiquez: el actor declamando, brazo en alto y capa, sobre pedestal de mármol.
function maiquez(k) {
  const marble = '#e6e1d4';
  const trim = '#cfc9ba';
  const bronze = '#4d6d66';
  const dark = '#38534e';
  k.block(2.8, 2.3, -0.5, 0.35, trim);
  k.block(1.9, 1.4, 0.35, 1.55, marble);
  k.turned([[0.78, 0.35], [0.78, 1.55], [0, 1.55]], marble, { z: 0.5, sz: 0.55, seg: 14 });
  k.box(1.05, 0.55, 0.05, 0, 0.95, 0.95, '#9da3a2');
  k.block(2.15, 1.85, 1.55, 1.75, trim);
  k.block(1.05, 0.95, 1.75, 2.4, marble);
  k.ball(0.2, [0, 1.98, 0.5], trim, [1.9, 1, 0.5]);
  k.block(1.3, 1.15, 2.4, 2.56, trim);
  k.block(0.85, 0.75, 2.56, 2.68, dark);
  const y = 2.68;
  for (const s of [-1, 1]) {
    limb(k, [s * 0.13, y + 0.95, 0], [s * 0.18, y + 0.5, s * 0.08], [s * 0.22, y + 0.06, s * 0.13], [0.12, 0.085, 0.065], bronze);
    k.box(0.14, 0.09, 0.3, s * 0.22, y + 0.045, s * 0.13 + 0.08, dark);
  }
  k.turned([[0.3, y + 0.65], [0.22, y + 1.1], [0.2, y + 1.25], [0.29, y + 1.55], [0.24, y + 1.7], [0.09, y + 1.78]], bronze, { sz: 0.75 });
  k.plate([[-0.3, y + 0.55], [0.1, y + 0.25], [0.58, y + 0.15], [0.45, y + 0.9], [0.38, y + 1.65], [-0.3, y + 1.65]], 0.16, -0.24, dark);
  k.rod([-0.28, y + 1.62, 0.14], [0.3, y + 1.12, 0.2], 0.09, 0.12, dark);
  head(k, [-0.02, y + 1.98, 0.04], 0.15, bronze, dark);
  limb(k, [-0.29, y + 1.62, 0], [-0.58, y + 1.86, 0.1], [-0.62, y + 2.35, 0.18], [0.1, 0.075, 0.048], bronze);
  k.ball(0.065, [-0.62, y + 2.41, 0.19], bronze, [1, 1.4, 0.8], 6);
  limb(k, [0.29, y + 1.62, 0], [0.45, y + 1.22, 0.04], [0.24, y + 1.12, 0.3], [0.11, 0.09, 0.06], bronze);
  return 1.45;
}

// Procesionista: un nazareno con su vara y dos niños, sobre mármol rojo con escudo.
function procession(k) {
  const marble = '#b6746a';
  const bronze = '#3a443b';
  const light = '#566055';
  const gold = '#6d6848';
  k.turned([[0.98, -0.5], [0.98, 0.18], [0.88, 0.2]], '#8d867c', { sz: 0.72, seg: 8, turn: Math.PI / 8 });
  k.turned([[0.88, 0.18], [0.84, 1.35], [0.92, 1.37], [0.92, 1.45], [0, 1.46]], marble, { sz: 0.72, seg: 8, turn: Math.PI / 8 });
  // Escudo con corona y laurel.
  k.plate([[-0.17, 1.02], [0.17, 1.02], [0.17, 0.72], [0, 0.55], [-0.17, 0.72]], 0.06, 0.63, bronze);
  k.box(0.28, 0.1, 0.07, 0, 1.1, 0.63, bronze);
  k.add(new THREE.TorusGeometry(0.34, 0.045, 4, 14, Math.PI * 1.3).rotateZ(Math.PI * 0.85).translate(0, 0.8, 0.61), gold);
  const y = 1.46;
  const nazarene = (x, z, size, hair) => {
    const at = (dx, h, dz) => [x + dx * size, y + h * size, z + dz * size];
    k.turned([[0.36 * size, y], [0.27 * size, y + 0.55 * size], [0.19 * size, y + 1.02 * size], [0.25 * size, y + 1.38 * size], [0.2 * size, y + 1.5 * size], [0.07 * size, y + 1.58 * size]], bronze, { x, z, sz: 0.75 });
    k.box(0.4 * size, 0.07 * size, 0.32 * size, x, y + 1.02 * size, z, light);
    head(k, at(0, 1.76, 0.02), 0.15 * size, light, hair);
    k.ball(0.14 * size, at(0, 1.62, -0.1), hair, [1.1, 1.5, 0.8]);
    return at;
  };
  const adult = nazarene(0, -0.05, 1.05, '#232b24');
  k.plate([[-0.33, y + 0.15], [0.33, y + 0.15], [0.24, y + 1.55], [-0.24, y + 1.55]], 0.07, -0.34, '#2c352d');
  // Vara con cruz en la mano derecha.
  limb(k, adult(-0.24, 1.4, 0), adult(-0.42, 1.1, 0.06), adult(-0.43, 1.2, 0.3), [0.09, 0.075, 0.05], bronze);
  k.rod([-0.46, y, 0.28], [-0.46, y + 2.5, 0.28], 0.038, 0.034, gold);
  k.box(0.07, 0.36, 0.06, -0.46, y + 2.62, 0.28, gold);
  k.box(0.27, 0.07, 0.06, -0.46, y + 2.65, 0.28, gold);
  limb(k, adult(0.24, 1.4, 0), adult(0.4, 1.13, 0.05), adult(0.55, 1.02, 0.08), [0.09, 0.075, 0.05], bronze);
  for (const s of [-1, 1]) {
    const child = nazarene(s * 0.62, 0.12, 0.68, '#232b24');
    limb(k, child(s * 0.2, 1.4, 0), child(s * 0.3, 1, 0.18), child(s * 0.14, 1.15, 0.4), [0.085, 0.065, 0.045], bronze);
    const x = s * 0.72;
    k.rod([x, y, 0.4], [x, y + 1.45, 0.4], 0.02, 0.018, gold);
    // Uno lleva farol; el otro, una cruz pequeña.
    if (s > 0) {
      k.block(0.16, 0.16, y + 1.45, y + 1.66, '#8a8256', x, 0.4);
      k.add(new THREE.ConeGeometry(0.14, 0.14, 4).rotateY(Math.PI / 4).translate(x, y + 1.73, 0.4), gold);
    } else k.box(0.18, 0.04, 0.04, x, y + 1.38, 0.4, gold);
  }
  return 1.05;
}

// Soldado de reemplazo: sentado en un banco, la cara en la mano y el petate delante.
function soldier(k) {
  const wood = '#5b3a29';
  const iron = '#25282a';
  const bronze = '#4e4a3d';
  const dark = '#37342b';
  const light = '#6d6753';
  for (const z of [-0.22, -0.04, 0.14]) k.box(2.2, 0.07, 0.15, 0, 0.45, z, wood);
  for (const x of [-0.9, 0.9]) k.block(0.09, 0.48, -0.3, 0.42, iron, x, -0.04);
  for (const s of [-1, 1]) {
    limb(k, [s * 0.13, 0.6, -0.05], [s * 0.26, 0.62, 0.45], [s * 0.28, 0.08, 0.52], [0.13, 0.1, 0.075], bronze);
    k.box(0.16, 0.14, 0.32, s * 0.28, 0.07, 0.6, dark);
  }
  k.rod([0, 0.55, -0.08], [0, 1.15, 0.16], 0.22, 0.28, bronze, 8);
  k.ball(0.28, [0, 1.13, 0.15], bronze, [1.12, 0.62, 0.75]);
  k.box(0.46, 0.07, 0.36, 0, 0.72, 0, dark, [0.38, 0, 0]);
  head(k, [0.05, 1.39, 0.31], 0.145, light);
  // Gorra cuartelera de plato, con visera.
  k.rod([0.05, 1.46, 0.29], [0.05, 1.57, 0.27], 0.14, 0.165, light, 8);
  k.box(0.22, 0.025, 0.14, 0.05, 1.48, 0.46, dark, [0.25, 0, 0]);
  k.rod([0.22, 0, 0.66], [0.22, 0.8, 0.6], 0.14, 0.12, '#625b45', 9);
  k.ball(0.12, [0.22, 0.8, 0.6], '#625b45', [1, 0.6, 1]);
  limb(k, [0.27, 1.13, 0.14], [0.25, 0.91, 0.56], [0.14, 1.27, 0.43], [0.105, 0.085, 0.055], bronze);
  k.ball(0.065, [0.13, 1.31, 0.43], light, [1, 1.2, 1], 6);
  limb(k, [-0.27, 1.13, 0.14], [-0.37, 0.76, 0.24], [-0.02, 0.7, 0.55], [0.105, 0.085, 0.055], bronze);
  k.ball(0.065, [0.02, 0.69, 0.57], light, [1.2, 0.8, 1], 6);
  return 1.15;
}

// Capitán Alatriste: chambergo, capa al hombro izquierdo, botas altas y la espada.
function alatriste(k) {
  const bronze = '#323b37';
  const dark = '#222926';
  const light = '#465049';
  k.block(1.5, 1.5, -0.5, 0.5, '#dcd8cc');
  k.block(1.05, 1.05, 0.5, 0.95, '#d3cfc2');
  k.block(0.84, 0.84, 0.95, 2.05, '#707a88');
  k.box(0.62, 0.08, 0.02, 0, 1.82, 0.43, '#d9d7cf');
  const y = 2.05;
  for (const s of [-1, 1]) {
    limb(k, [s * 0.14, y + 1, 0], [s * 0.2, y + 0.54, s * 0.03], [s * 0.25, y + 0.08, s * 0.08], [0.12, 0.09, 0.075], dark);
    k.box(0.16, 0.11, 0.34, s * 0.25, y + 0.055, s * 0.08 + 0.08, dark);
    // Vuelta de la bota y calzón abombado.
    k.rod([s * 0.19, y + 0.48, s * 0.03], [s * 0.19, y + 0.66, s * 0.03], 0.09, 0.15, bronze, 8);
    k.ball(0.17, [s * 0.15, y + 0.9, 0], bronze, [1, 1.35, 1]);
  }
  k.turned([[0.27, y + 0.95], [0.2, y + 1.14], [0.28, y + 1.5], [0.31, y + 1.68], [0.24, y + 1.78], [0.09, y + 1.84]], bronze, { sz: 0.72 });
  k.turned([[0.215, y + 1.1], [0.215, y + 1.18]], light, { sz: 0.78 });
  k.box(0.08, 0.66, 0.05, -0.02, y + 1.45, 0.22, light, [0, 0, 0.62]);
  k.turned([[0.17, y + 1.78], [0.09, y + 1.86]], light);
  head(k, [0, y + 2, 0.03], 0.145, light, dark);
  k.box(0.17, 0.035, 0.05, 0, y + 1.95, 0.18, dark);
  k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.035, 14).rotateZ(-0.16).rotateX(-0.14).translate(0, y + 2.15, 0.02), dark);
  k.rod([0, y + 2.15, 0.01], [0.03, y + 2.36, -0.01], 0.18, 0.13, dark, 9);
  k.ball(0.13, [0.03, y + 2.36, -0.01], dark, [1, 0.4, 1]);
  k.rod([0.14, y + 2.24, -0.1], [0.42, y + 2.34, -0.3], 0.045, 0.01, light);
  k.plate([[0, y + 1.74], [0.4, y + 1.68], [0.6, y + 0.72], [0.3, y + 0.6], [-0.22, y + 0.78]], 0.12, -0.24, dark);
  k.plate([[0.2, y + 1.76], [0.44, y + 1.62], [0.58, y + 0.9], [0.34, y + 0.82], [0.24, y + 1.3]], 0.26, 0.02, bronze);
  limb(k, [-0.31, y + 1.66, 0], [-0.52, y + 1.3, -0.02], [-0.46, y + 1.04, 0.2], [0.12, 0.09, 0.055], bronze);
  limb(k, [0.31, y + 1.66, 0], [0.47, y + 1.28, -0.02], [0.42, y + 1.05, 0.12], [0.11, 0.09, 0.055], bronze);
  // Espada apoyada en el suelo, con su cazoleta.
  k.rod([-0.47, y + 1.13, 0.2], [-0.16, y + 0.02, 0.42], 0.044, 0.028, '#8d9a92');
  k.ball(0.07, [-0.455, y + 1.06, 0.215], light, [1, 0.8, 1], 6);
  k.rod([-0.6, y + 0.98, 0.2], [-0.31, y + 1.07, 0.23], 0.032, 0.032, '#8d9a92');
  return 1.05;
}

// Memorial a la Artillería: bloque de granito en bruto con una placa de dos escudos.
function artillery(k) {
  const granite = '#adaca7';
  const plaque = '#66715a';
  const light = '#9aa183';
  k.plate([[-0.95, -0.4], [0.92, -0.4], [1, 0.55], [0.84, 1.35], [0.9, 1.92], [0.38, 2.16], [-0.05, 2.06], [-0.7, 2.12], [-0.8, 1.5], [-1.02, 0.9]], 0.55, 0, granite);
  k.box(0.7, 0.35, 0.3, 0.6, 0.1, 0.18, '#989791', [0.2, 0.4, 0.3]);
  k.box(0.5, 0.5, 0.35, -0.7, 0.05, 0.12, '#bab9b3', [0.3, -0.3, 0.2]);
  for (const x of [-0.1, 0.14]) k.ball(0.07, [x, 1.86, 0.27], '#5d5c58', [1, 1, 0.3], 6);
  k.box(1.44, 0.94, 0.04, 0, 1.12, 0.29, light);
  k.box(1.34, 0.84, 0.04, 0, 1.12, 0.31, plaque);
  for (const x of [-0.43, 0.43]) {
    k.plate([[x - 0.14, 1.36], [x + 0.14, 1.36], [x + 0.14, 1.14], [x, 1], [x - 0.14, 1.14]], 0.04, 0.34, light);
    k.box(0.2, 0.09, 0.04, x, 1.43, 0.34, light);
  }
  for (const [w, y] of [[0.4, 1.38], [0.44, 1.25], [1.1, 0.92], [0.9, 0.82]]) k.box(w, 0.045, 0.02, 0, y, 0.34, light);
  return 1.15;
}

// Antonio Ramos Carratalá: busto de un señor calvo con traje, delante de un paño de piedra.
function ramos(k) {
  const stone = '#c6baa3';
  const white = '#ded9cc';
  const bronze = '#848f84';
  const dark = '#59655d';
  k.block(1.75, 0.32, -0.4, 2.55, stone, 0, -0.45);
  k.block(1.85, 0.4, 2.55, 2.68, '#b3a68f', 0, -0.45);
  k.block(0.98, 0.66, -0.4, 1.35, white, 0, 0.06);
  k.block(1.06, 0.74, 1.35, 1.43, white, 0, 0.06);
  k.box(0.7, 0.8, 0.05, 0, 0.72, 0.41, '#4b5a52');
  for (const [w, y] of [[0.4, 0.98], [0.14, 0.83], [0.52, 0.68], [0.4, 0.53]]) k.box(w, 0.07, 0.02, 0, y, 0.44, '#8d998c');
  k.turned([[0.34, 1.43], [0.37, 1.65], [0.4, 1.84], [0.32, 1.97], [0.12, 2.04]], bronze, { sz: 0.6, z: 0.06 });
  for (const s of [-1, 1]) k.box(0.09, 0.44, 0.05, s * 0.1, 1.74, 0.3, dark, [0, 0, -s * 0.38]);
  k.box(0.07, 0.34, 0.04, 0, 1.73, 0.31, dark);
  head(k, [0, 2.23, 0.09], 0.18, bronze);
  for (const s of [-1, 1]) k.ball(0.05, [s * 0.17, 2.22, 0.08], bronze, [0.6, 1.2, 0.9], 6);
  return 1;
}

// Enrique Cano Gavira: torero en traje de luces con el capote caído hasta el pedestal.
function bullfighter(k) {
  const stone = '#dbd2ba';
  const bronze = '#586550';
  const dark = '#3f4a3a';
  const light = '#7b8668';
  k.taper(1.55, 1.15, 1.2, 0.9, -0.4, 1.1, stone);
  k.box(0.82, 0.46, 0.05, 0, 0.6, 0.53, '#7c7f6c', [-0.1, 0, 0]);
  const y = 1.1;
  for (const s of [-1, 1]) {
    limb(k, [s * 0.11, y + 0.96, 0], [s * 0.14, y + 0.52, s * 0.02], [s * 0.15, y + 0.05, s * 0.05], [0.115, 0.07, 0.05], bronze);
    k.box(0.12, 0.07, 0.26, s * 0.15, y + 0.035, s * 0.05 + 0.07, dark);
  }
  k.turned([[0.18, y + 0.88], [0.155, y + 1.1], [0.2, y + 1.2], [0.27, y + 1.52], [0.2, y + 1.63], [0.08, y + 1.68]], bronze, { sz: 0.7 });
  k.turned([[0.17, y + 1.08], [0.17, y + 1.17]], dark, { sz: 0.78 });
  for (const s of [-1, 1]) {
    // Hombreras y bordados de la chaquetilla.
    k.ball(0.14, [s * 0.29, y + 1.58, 0], light, [1.15, 0.72, 1]);
    k.box(0.05, 0.36, 0.04, s * 0.11, y + 1.37, 0.18, light, [0, 0, s * 0.14]);
  }
  k.box(0.04, 0.34, 0.03, 0, y + 1.44, 0.18, dark);
  head(k, [0, y + 1.84, 0.02], 0.135, light, dark);
  limb(k, [-0.31, y + 1.52, 0], [-0.43, y + 1.18, 0], [-0.46, y + 0.86, 0.08], [0.09, 0.07, 0.045], bronze);
  limb(k, [0.31, y + 1.52, 0], [0.42, y + 1.18, 0.02], [0.4, y + 0.92, 0.14], [0.09, 0.07, 0.045], bronze);
  k.turned([[0.3, y], [0.17, y + 0.2], [0.1, y + 0.55], [0.05, y + 0.94]], dark, { x: 0.45, z: 0.08, sz: 0.65, seg: 7 });
  k.plate([[0.36, y + 0.9], [0.5, y + 0.9], [0.7, y], [0.22, y]], 0.07, 0.24, bronze);
  return 0.9;
}

// El Flautista de Hamelín: figura de chapas y flejes oxidados junto a su sillar con placa.
function piper(k) {
  const rust = '#92502c';
  const dark = '#6d3a22';
  const bright = '#a9643a';
  k.block(0.75, 0.55, -0.4, 1.75, '#cfba8c', -0.78);
  k.block(0.85, 0.65, 1.75, 1.87, '#d9c79c', -0.78);
  k.box(0.52, 0.8, 0.04, -0.78, 1.15, 0.29, '#6b705c');
  k.block(0.9, 0.7, -0.3, 0.2, '#d4c49e', 0.2);
  // De perfil, tocando hacia +x: una pierna firme y la otra doblada.
  limb(k, [0.02, 1.2, -0.05], [-0.02, 0.7, -0.1], [0.04, 0.22, -0.12], [0.11, 0.075, 0.1], rust);
  limb(k, [0.08, 1.2, 0.07], [0.44, 0.85, 0.12], [0.26, 0.42, 0.16], [0.11, 0.075, 0.1], dark);
  for (const [x, y, z] of [[0.12, 0.24, -0.12], [0.34, 0.4, 0.16]]) k.box(0.3, 0.07, 0.14, x, y, z, dark);
  k.rod([0.04, 1.17, 0], [0.12, 1.86, 0], 0.13, 0.17, dark, 5);
  for (const [r, y, tilt, spin, arc] of [[0.3, 1.2, 0.35, 0, 5.2], [0.26, 1.38, -0.3, 2, 4.6], [0.28, 1.57, 0.2, 4, 5], [0.24, 1.75, -0.15, 1, 4.4], [0.36, 1.05, -0.45, 3, 3.6]]) {
    k.add(new THREE.TorusGeometry(r, 0.034, 4, 12, arc).rotateX(Math.PI / 2).rotateY(spin).rotateZ(tilt).translate(0.07, y, 0), y > 1.5 ? bright : rust);
  }
  k.plate([[-0.12, 1.8], [-0.42, 1.2], [-0.2, 1.28], [-0.34, 0.8], [0.02, 1.35]], 0.06, -0.1, rust);
  head(k, [0.16, 2.08, 0], 0.14, rust);
  k.add(new THREE.ConeGeometry(0.19, 0.5, 6).rotateZ(0.5).translate(0.06, 2.38, 0), dark);
  k.box(0.35, 0.04, 0.34, 0.15, 2.19, 0, bright, [0, 0, 0.18]);
  k.rod([-0.02, 2.4, 0.08], [-0.3, 2.66, 0.1], 0.04, 0.008, bright, 4);
  for (const s of [-1, 1]) limb(k, [0.1, 1.78, s * 0.2], [0.24 + s * 0.06, 1.5, s * 0.3], [0.5 + s * 0.1, 1.9, s * 0.07], [0.07, 0.055, 0.04], bright);
  k.rod([0.26, 2.01, 0.04], [0.9, 1.88, 0.06], 0.032, 0.042, dark);
  return 1.25;
}

// Cola de Ballena: la aleta negra que asoma del agua. y = 0 es el nivel del mar.
function whale(k) {
  const skin = '#20272c';
  const half = [[0.62, -1.6], [0.42, 0.2], [0.4, 0.85], [0.95, 1.25], [2.1, 1.42], [3, 1.8], [3.35, 2.25], [3.12, 2.6], [2.55, 2.68], [1.9, 2.42], [1.35, 2.55], [0.72, 2.4], [0.22, 2.22]];
  const outline = [...half, [0, 1.98], ...half.map(([x, y]) => [-x, y]).reverse()];
  k.plate(outline, 0.3, 0, skin);
  k.rod([0, -1.6, 0], [0, 1.2, 0], 0.55, 0.33, skin, 9);
  for (const s of [-1, 1]) k.rod([0, 1.05, 0], [s * 2.5, 2, 0], 0.27, 0.09, skin);
  return 1.4;
}

// Columna Rostral: fuste claro con proas de piedra, capitel y ánforas al pie.
function rostral(k) {
  const stone = '#e2d6b8';
  const trim = '#cdbf9d';
  k.block(2.6, 2.6, -1.2, 0.8, '#b8a889');
  k.block(2.75, 2.75, 0.8, 0.92, trim);
  k.block(1.35, 1.35, 0.92, 1.15, trim);
  k.block(1.1, 1.1, 1.15, 2.25, stone);
  k.block(1.35, 1.35, 2.25, 2.45, trim);
  k.turned([[0.56, 2.45], [0.5, 2.6], [0.41, 2.7], [0.4, 4.5], [0.32, 8.2], [0.4, 8.35], [0.37, 8.45], [0.55, 8.7]], stone, { seg: 14 });
  k.block(1.15, 1.15, 8.7, 8.92, trim);
  // Proas de nave: casco que se afila, espolón y roda levantada.
  for (const [y, turn] of [[4.2, 0], [5.6, Math.PI / 2], [7, 0]]) {
    for (const side of [0, Math.PI]) {
      const place = (g) => g.rotateY(turn + side).translate(0, y, 0);
      k.add(place(new THREE.ConeGeometry(0.24, 0.72, 4).rotateX(Math.PI / 2).scale(0.75, 1.15, 1).translate(0, 0, 0.66)), '#b9a57c');
      k.add(place(new THREE.BoxGeometry(0.09, 0.36, 0.1).rotateX(0.4).translate(0, 0.27, 0.66)), '#b9a57c');
      k.add(place(new THREE.BoxGeometry(0.44, 0.07, 0.34).translate(0, 0.1, 0.45)), trim);
    }
  }
  for (const [x, z, s] of [[-0.62, 0.9, 0.85], [-0.1, 1.02, 1.15], [0.5, 0.92, 0.95]]) {
    k.turned([[0.06, 0], [0.2, 0.22], [0.23, 0.45], [0.09, 0.7], [0.07, 0.85], [0.11, 0.9]].map(([r, y]) => [r * s, 0.92 + y * s]), '#ece7da', { x, z, seg: 8 });
  }
  return 1.7;
}

// Hornacina de piedra de tres paños, sobre ménsula, con la imagen dentro.
// k ya está colocado en la esquina; z = depth es el plano de la pared.
function niche(k, depth, { cape, veil }) {
  const stone = '#a9a497';
  const trim = '#8f8a7e';
  const hex = (profile, tone) => k.turned(profile, tone, { z: depth, sz: 0.8, seg: 6 });
  const y = 3.75;
  hex([[0.04, y], [0.14, y + 0.1], [0.24, y + 0.15], [0.5, y + 0.38]], trim);
  hex([[0.56, y + 0.38], [0.56, y + 0.52], [0, y + 0.52]], stone);
  k.block(0.74, 0.07, y + 0.52, y + 1.68, '#2a2724', 0, depth + 0.02);
  // Columnillas en las aristas del frente.
  for (const a of [-90, -30, 30, 90]) {
    const x = Math.sin((a * Math.PI) / 180) * 0.47;
    const z = depth + Math.cos((a * Math.PI) / 180) * 0.376;
    k.rod([x, y + 0.5, z], [x, y + 1.7, z], 0.045, 0.045, stone);
  }
  hex([[0, y + 1.66], [0.5, y + 1.68], [0.58, y + 1.78], [0.58, y + 1.84], [0.34, y + 1.98], [0.1, y + 2.1], [0, y + 2.22]], stone);
  const z = depth + 0.2;
  k.turned([[0.2, y + 0.53], [0.14, y + 0.9], [0.15, y + 1.07], [0.05, y + 1.16]], veil ? '#6a4a35' : '#e9e2cf', { z, sz: 0.65, seg: 8 });
  k.plate([[-0.25, y + 0.62], [0.25, y + 0.62], [0.13, y + 1.14], [-0.13, y + 1.14]], 0.06, z - 0.09, cape);
  k.ball(0.09, [0, y + 1.25, z], '#d9ab8a');
  if (veil) k.ball(0.115, [0, y + 1.28, z - 0.04], veil, [1, 1.15, 0.9]);
  else k.add(new THREE.ConeGeometry(0.095, 0.24, 4).scale(1, 1, 0.55).translate(0, y + 1.43, z), '#f1e7c4');
  // Báculo.
  k.rod([0.22, y + 0.55, z + 0.05], [0.22, y + 1.38, z + 0.05], 0.016, 0.016, '#d4af45', 4);
  k.add(new THREE.TorusGeometry(0.06, 0.017, 4, 8, Math.PI * 1.4).translate(0.16, y + 1.38, z + 0.05), '#d4af45');
}

// Esquina sin edificio en el mapa: un machón como el de la foto, que sostiene la hornacina.
function pier(k) {
  k.block(1.12, 1.12, -0.6, 2.2, '#81776a');
  k.block(1.22, 1.22, 2.2, 2.32, '#968b7b');
  k.block(1, 1, 2.32, 6.3, '#b7a487');
  k.block(1.1, 1.1, 6.3, 6.45, '#9f8e74');
  k.box(0.6, 0.36, 0.04, 0, 2.9, 0.52, '#d8d4c8');
}

// r: medio ancho que se exige libre de calzada al desplazar. face: hacia dónde mira si no
// es hacia la calle más cercana (0 = sur).
const WORKS = {
  n625685029: { make: icue },
  n626073913: { make: columbus, face: 0 },
  n2797855141: { make: charles, face: 0 },
  n2797855146: { make: maiquez },
  n2778112449: { make: procession },
  n4015340014: { make: soldier },
  n14454987416: { make: alatriste },
  n12177963897: { make: artillery },
  n2797855139: { make: ramos },
  n2797855144: { make: bullfighter, r: 0.95 },
  n2797855138: { make: piper },
  n9173324713: { make: whale, sea: true },
  n14454987414: { make: rostral },
};

// Los Cuatro Santos de Cartagena: hornacinas en las esquinas del cruce, no estatuas de suelo.
const SAINTS = {
  n2784393551: { cape: '#a82f2a' }, // San Fulgencio
  n2784415863: { cape: '#2f6b46' }, // San Isidoro
  n2785414304: { cape: '#33343a', veil: '#1d1d22' }, // Santa Florentina
  n2798786447: { cape: '#b8902f' }, // San Leandro
};

export const STATUE_IDS = new Set([...Object.keys(WORKS), ...Object.keys(SAINTS)]);

// Un disco de radio r sin calzada ni edificio debajo.
function clear(world, x, z, r) {
  for (const f of [0, 0.5, 1]) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const px = x + Math.cos(a) * r * f;
      const pz = z + Math.sin(a) * r * f;
      if (world.onRoad(px, pz) || world.buildingAt(px, pz)) return false;
    }
  }
  return true;
}

// El sitio libre más cercano al punto.
function freeSpot(world, x, z, r) {
  for (let d = 0; d <= 12; d += 0.1) {
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const spot = [x + Math.cos(a) * d, z + Math.sin(a) * d];
      if (clear(world, ...spot, r)) return spot;
    }
  }
  return null;
}

// Dónde va cada obra: { id, x, z, from, turn, y } y, en las hornacinas, si necesita machón.
export function statueSites(world, detail) {
  const points = new Map((detail?.features ?? []).filter((f) => STATUE_IDS.has(f.id)).map((f) => [f.id, f.p[0]]));
  const corners = Object.keys(SAINTS).map((id) => points.get(id)).filter(Boolean);
  const crossing = [0, 1].map((k) => corners.reduce((s, p) => s + p[k], 0) / (corners.length || 1));
  const sites = [];
  for (const [id, from] of points) {
    let [x, z] = from;
    if (SAINTS[id]) {
      // De espaldas a su esquina, mirando al centro del cruce.
      const length = Math.hypot(x - crossing[0], z - crossing[1]) || 1;
      const out = [(x - crossing[0]) / length, (z - crossing[1]) / length];
      const onCorner = world.data.buildings.some((b) => b.p.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.5));
      if (!onCorner) {
        // El machón se retira por la diagonal hasta dejar libre la calzada.
        while (!clear(world, x, z, 0.87) && Math.hypot(x - from[0], z - from[1]) < 6) {
          x += out[0] * 0.1;
          z += out[1] * 0.1;
        }
        if (!clear(world, x, z, 0.87)) continue;
      }
      sites.push({ id, x, z, from, turn: Math.atan2(-out[0], -out[1]), y: world.heightAt(x, z), pier: !onCorner });
      continue;
    }
    const work = WORKS[id];
    if (work.r) {
      const spot = freeSpot(world, x, z, work.r);
      if (!spot) continue;
      [x, z] = spot;
    }
    const road = world.nearestRoad(x, z, 4);
    const turn = monumentTurn(world, id, work.face ?? (road ? Math.atan2(road.x - x, road.z - z) : 0));
    sites.push({ id, x, z, from, turn, y: work.sea ? 0 : Math.max(world.heightAt(x, z), SEA_LIMIT) });
  }
  return sites;
}

export function buildStatues(world, detail) {
  const group = Object.assign(new THREE.Group(), { name: 'statues' });
  const k = sculptor();
  const parts = [];
  for (const site of statueSites(world, detail)) {
    const { id, x, y, z, turn } = site;
    const start = k.count();
    k.place(x, y, z, turn);
    if (SAINTS[id]) {
      if (site.pier) {
        pier(k);
        world.addObstacle(x, z, 0.8);
      }
      // En el machón, sobre su cara; en un edificio, a ras de la esquina.
      niche(k, site.pier ? 0.5 : 0.05, SAINTS[id]);
    } else {
      world.addObstacle(x, z, WORKS[id].make(k));
    }
    parts.push({ ...site, start, count: k.count() - start });
  }
  // Para las pruebas: qué vértices de la malla son de cada obra.
  group.userData.parts = parts;
  // furniture.js no planta árboles ni farolas encima.
  world.statueSpots = parts;
  if (parts.length) group.add(k.mesh());
  return group;
}
