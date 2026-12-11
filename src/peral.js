// Rotonda del submarino (Paseo de Alfonso XIII con Capitanes Ripoll): la réplica del Peral, su estanque
// de piedra con surtidores, las letras CARTAGENA y el jardín marino, tal como los muestran las fotos del
// Ayuntamiento (marzo de 2026, enero de 2022 y la colocación de 2016) y la ortofoto del PNOA.
// Medidas sacadas de las fotos con personas y coches al lado, con ±20 %; los detalles del casco (timones
// con marco, hélices doradas, torreta) vienen de las fotos del original en Commons. Todo va en tres mallas
// (sólido con color por vértice, agua y surtidores) y 6000 triángulos como mucho.
import * as THREE from '../vendor/three.module.js';

// Centro y radio de la isleta (el polígono 'park' de OSM mide 13,4 m; el bordillo llega a 14,3 m, pegado a la calzada).
export const PERAL = {
  x: 630,
  z: -776.1,
  r: 13.4,
  rim: 14.3,
  // La réplica: ~1:2 del original de 22 m (reseñas), eje norte-sur, proa al sur, torreta hacia la mitad del casco (fotos de lado de la réplica).
  hull: { length: 10.4, diameter: 1.35, axis: 2.3, tower: 0.47 },
  // Estanque rectangular de piedra con muro de ~0,85 m (medidas exteriores), algo al noroeste del centro.
  basin: { dx: -0.3, dz: -0.4, width: 9.8, length: 14.2, wall: 0.85, thick: 0.8 },
  word: 'CARTAGENA',
  // Las letras, en un arco convexo hacia el este (visto desde la rotonda se lee de sur a norte).
  letters: { height: 1.25, base: 0.2, depth: 0.24, pitch: 1.5, arc: 11.8, centre: 8.4 },
};

// Las letras son blancas de verdad: el color pasa de 1 para que la sombra de Lambert no las vuelva grises.
const WHITE = new THREE.Color(1.35, 1.35, 1.35);
const COLOR = {
  hull: '#aeb2b5', hullDark: '#9a9fa2', gold: '#d9a830', pylon: '#34393d', stone: ['#ddd2b6', '#d3c7a9', '#e2d9bf'], coping: '#e6dec6',
  water: '#79b9cf', turf: '#2145d0', tan: '#cdb28a', yellow: '#e1b422', white: '#efede6', sand: '#e8dcc0', bed: '#4f7d37',
  daisy: '#fbfbf5', base: '#1f4eb2', skirt: '#8e8a80', rocks: ['#9c9078', '#a89c84', '#8b8068', '#b0a58c'],
};

// ---------- utilidades de malla ----------

function mesher() {
  const position = [];
  const normal = [];
  const color = [];
  const c = new THREE.Color();
  const normalMatrix = new THREE.Matrix3();
  return {
    // Añade una geometría de THREE con su matriz y un color (o una función de color por triángulo).
    add(geometry, matrix, tone) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      normalMatrix.getNormalMatrix(matrix);
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        if (i % 3 === 0) c.set(typeof tone === 'function' ? tone(i / 3) : tone);
        v.fromBufferAttribute(p, i).applyMatrix4(matrix);
        position.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize();
        normal.push(v.x, v.y, v.z);
        color.push(c.r, c.g, c.b);
      }
    },
    // Cuadrilátero con las esquinas en orden, con normal hacia arriba o hacia fuera según el orden.
    quad(a, b, d, e, tone) {
      c.set(tone);
      const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const ad = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      const n = ab.cross(ad).normalize();
      for (const q of [a, b, d, a, d, e]) {
        position.push(...q);
        normal.push(n.x, n.y, n.z);
        color.push(c.r, c.g, c.b);
      }
    },
    triangles: () => position.length / 9,
    mesh(material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      return new THREE.Mesh(geometry, material);
    },
  };
}

const matrix = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

const BOX = new THREE.BoxGeometry(1, 1, 1);
const box = (m, x, y, z, sx, sy, sz, tone, ry = 0) => m.add(BOX, matrix(x, y, z, 0, ry, 0, sx, sy, sz), tone);

// Pseudoaleatorio fijo: la rotonda es igual en cada carga.
function sequence(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

// ---------- las letras: contornos sin fuentes, sans-serif de trazo grueso ----------

const arc = (cx, cz, rx, rz, from, to, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = from + ((to - from) * i) / steps;
  return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz];
});
const toShape = (points, holes = []) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  return shape;
};
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Cada glifo se define en un recuadro de ancho w y alto h; devuelve sus formas (sentido antihorario).
const STROKE = 0.19;
const GLYPHS = {
  C: (w, h) => {
    const s = STROKE;
    const outer = arc(w / 2, h / 2, w / 2, h / 2, 0.62, Math.PI * 2 - 0.62, 14);
    const inner = arc(w / 2, h / 2, w / 2 - s, h / 2 - s, Math.PI * 2 - 0.62, 0.62, 14);
    return [toShape([...outer, ...inner])];
  },
  G: (w, h) => {
    const s = STROKE;
    const outer = arc(w / 2, h / 2, w / 2, h / 2, 0.62, Math.PI * 2, 14);
    const inner = arc(w / 2, h / 2, w / 2 - s, h / 2 - s, Math.PI * 2, 0.62 + 0.25, 14);
    return [toShape([...outer, ...inner]), toShape(rect(w * 0.5, h / 2 - s / 2, w, h / 2 + s / 2))];
  },
  A: (w, h) => {
    const s = STROKE;
    const ta = 0.17;
    const half = w / 2 - ta;
    const xl = (y) => (half * y) / h + s * 1.15;
    const yb = h * 0.24;
    const yc = yb + 0.2;
    const apex = ((w / 2 - s * 1.15) * h) / half;
    return [toShape(
      [[0, 0], [s * 1.15, 0], [xl(yb), yb], [w - xl(yb), yb], [w - s * 1.15, 0], [w, 0], [w / 2 + ta, h], [w / 2 - ta, h]],
      [[[xl(yc), yc], [xl(yc) + 0.001, yc], [w / 2, apex - 0.02], [w - xl(yc), yc]]],
    )];
  },
  R: (w, h) => {
    const s = STROKE;
    const r = (h * 0.58) / 2;
    const cy = h - r;
    const bowl = [[0, cy - r], [w - r, cy - r], ...arc(w - r, cy, r, r, -Math.PI / 2, Math.PI / 2, 10), [0, h]];
    const hole = [[s, cy - r + s], [s, h - s], [w - r, h - s], ...arc(w - r, cy, r - s, r - s, Math.PI / 2, -Math.PI / 2, 10)].reverse();
    return [toShape(bowl, [hole]), toShape(rect(0, 0, s, h)), toShape([[w * 0.36, cy - r + 0.02], [w * 0.36 + s * 1.15, cy - r + 0.02], [w, 0], [w - s * 1.15, 0]])];
  },
  T: (w, h) => [toShape(rect(0, h - STROKE, w, h)), toShape(rect(w / 2 - STROKE / 2, 0, w / 2 + STROKE / 2, h - STROKE + 0.01))],
  E: (w, h) => {
    const s = STROKE;
    return [toShape([[0, 0], [w, 0], [w, s], [s, s], [s, h / 2 - s / 2], [w * 0.86, h / 2 - s / 2], [w * 0.86, h / 2 + s / 2], [s, h / 2 + s / 2], [s, h - s], [w, h - s], [w, h], [0, h]])];
  },
  N: (w, h) => {
    const s = STROKE;
    return [toShape([[0, 0], [s, 0], [s, h * 0.62], [w - s, 0], [w, 0], [w, h], [w - s, h], [w - s, h * 0.38], [s, h], [0, h]])];
  },
};
const WIDTHS = { C: 0.86, A: 0.94, R: 0.82, T: 0.82, G: 0.9, E: 0.74, N: 0.86 };

// Dónde va cada letra: a lo largo del arco, de sur (la C) a norte (la última A), mirando hacia fuera de la isleta.
export function letterSlots() {
  const { pitch, arc: radius, centre, height, base } = PERAL.letters;
  const n = PERAL.word.length;
  return Array.from(PERAL.word, (char, i) => {
    const theta = ((n - 1) / 2 - i) * (pitch / radius); // z crece hacia el sur: la C, primera, queda al sur
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    return {
      char,
      index: i,
      x: PERAL.x + centre - radius + nx * radius,
      z: PERAL.z + nz * radius,
      // Frente de la letra (hacia fuera) y su «derecha» para quien la lee.
      front: [nx, nz],
      right: [nz, -nx],
      width: WIDTHS[char],
      height: height + base,
    };
  });
}

// ---------- la rotonda ----------

// Geometría común de la réplica de la rotonda y del original expuesto.
function addHull(solid, bx, bz, y0, H) {
  const TURN = Math.PI * 2;
  const R = H.diameter / 2;
  const axisY = y0 + H.axis;
  const L = H.length;
  const zOf = (u) => bz + L / 2 - u; // u: distancia a la proa, que mira al sur
  const radiusAt = (u) => {
    const t = u / L;
    const tm = 0.42;
    if (t < tm) return R * Math.sqrt(Math.max(0, 1 - ((tm - t) / tm) ** 2.2));
    return Math.max(R * 0.13, R * Math.max(0, 1 - ((t - tm) / (1 - tm)) ** 1.7) ** 0.8);
  };
  const profile = [new THREE.Vector2(0, 0)];
  for (let i = 1; i <= 28; i++) profile.push(new THREE.Vector2(radiusAt((i / 28) * L), (i / 28) * L));
  profile.push(new THREE.Vector2(0, L));
  const hullGeometry = new THREE.LatheGeometry(profile, 22);
  solid.add(hullGeometry, matrix(bx, axisY, bz + L / 2, -Math.PI / 2, 0, 0), COLOR.hull);

  // Torreta con su ventana y el tubo del periscopio.
  const uT = H.tower * L;
  box(solid, bx, axisY + radiusAt(uT) + 0.12, zOf(uT), 0.55, 0.42, 0.95, COLOR.hull);
  box(solid, bx, axisY + radiusAt(uT) + 0.36, zOf(uT) + 0.05, 0.45, 0.07, 0.8, COLOR.hullDark);
  solid.add(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 8), matrix(bx, axisY + radiusAt(uT) + 0.6, zOf(uT) + 0.3), COLOR.hullDark);
  // Remaches: una hilera a cada lado del casco.
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) solid.add(new THREE.SphereGeometry(0.035, 4, 3), matrix(bx + s * radiusAt((0.1 + i * 0.058) * L) * 0.98, axisY + 0.25, zOf((0.1 + i * 0.058) * L)), COLOR.hullDark);

  // Timones: dos placas, una arriba y otra abajo, cada una dentro de su marco tubular.
  const uR = L - 0.7;
  const rr = radiusAt(uR);
  for (const s of [1, -1]) {
    const yMid = axisY + s * (rr + 0.38);
    const zMid = zOf(uR);
    box(solid, bx, yMid, zMid, 0.04, 0.5, 0.62, COLOR.hullDark);
    for (const [dy, dz, h, d] of [[0.31, 0, 0.07, 0.8], [-0.31, 0, 0.07, 0.8], [0, 0.4, 0.62, 0.07], [0, -0.4, 0.62, 0.07]]) box(solid, bx, yMid + dy, zMid + dz, 0.07, h, d, COLOR.hull);
  }
  // Dos ejes de hélice a los lados de la popa, con hélice dorada de tres palas.
  for (const s of [-1, 1]) {
    const shaftX = bx + s * 0.34;
    solid.add(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6), matrix(shaftX, axisY - 0.05, zOf(L - 1.35) - 0.05, Math.PI / 2, 0, 0), COLOR.hull);
    solid.add(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 6), matrix(shaftX, axisY - 0.05, zOf(L + 0.3), Math.PI / 2, 0, 0), COLOR.hull);
    for (let k = 0; k < 3; k++) {
      const a = (k * TURN) / 3 + 0.4;
      const m = matrix(shaftX, axisY - 0.05, zOf(L + 0.42), 0, 0, a).multiply(matrix(0, 0.21, 0, 0, 0.5, 0, 0.13, 0.4, 0.04));
      solid.add(BOX, m, COLOR.gold);
    }
  }
  // Apoyos: cuatro pilares oscuros sobre el fondo del estanque.
  for (const u of [0.29 * L, 0.72 * L]) {
    for (const s of [-1, 1]) {
      const top = axisY - radiusAt(u) * 0.8;
      solid.add(new THREE.CylinderGeometry(0.15, 0.24, top - (y0 + 0.13), 6), matrix(bx + s * 0.38, (top + y0 + 0.13) / 2, zOf(u)), COLOR.pylon);
    }
  }
  return { x: bx, z: bz, y: axisY, length: L, diameter: H.diameter, radiusAt };
}

export function buildPeralExhibit(x, y, z, heading) {
  const solid = mesher();
  addHull(solid, 0, 0, 0, { ...PERAL.hull, axis: 1.24 });
  const result = solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  result.name = 'Submarino Peral original · Sala Isaac Peral';
  result.scale.setScalar(22 / PERAL.hull.length);
  result.position.set(x, y, z);
  result.rotation.y = heading;
  return result;
}

export function buildPeral(world) {
  const group = new THREE.Group();
  group.name = 'peral';
  const { x: cx, z: cz } = PERAL;
  const random = sequence(2026);

  // Suelo plano de la isleta: el más alto del terreno bajo ella, y faldón que tapa las diferencias.
  let y0 = -Infinity;
  for (let r = 0; r <= PERAL.rim; r += 1.4) for (let k = 0; k < 16; k++) y0 = Math.max(y0, world.heightAt(cx + Math.cos(k) * r, cz + Math.sin(k) * r));
  y0 += 0.04;
  const at = (dx, dz) => [cx + dx, cz + dz];

  const solid = mesher();
  const water = mesher();
  const jets = mesher();

  // Disco por sectores (anillo entre r0 y r1) a la altura y.
  const ring = (m, r0, r1, a0, a1, y, tone, steps = 24) => {
    for (let i = 0; i < steps; i++) {
      const p = a0 + ((a1 - a0) * i) / steps;
      const q = a0 + ((a1 - a0) * (i + 1)) / steps;
      const pt = (r, a) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
      m.quad(pt(r0, p), pt(r1, p), pt(r1, q), pt(r0, q), typeof tone === 'function' ? tone(i) : tone);
    }
  };
  const TURN = Math.PI * 2;

  // Bordillo pintado en amarillo y blanco, banda de adoquín y césped azul.
  const RIM = [PERAL.rim - 0.6, PERAL.rim];
  const stripes = 36;
  for (let i = 0; i < stripes; i++) {
    const a = (i / stripes) * TURN;
    const b = ((i + 1) / stripes) * TURN;
    const tone = i % 3 === 2 ? COLOR.white : COLOR.yellow;
    const pt = (r, t, y) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
    solid.quad(pt(RIM[0], a, y0 + 0.14), pt(RIM[1], a, y0 + 0.14), pt(RIM[1], b, y0 + 0.14), pt(RIM[0], b, y0 + 0.14), tone);
    solid.quad(pt(RIM[1], a, y0 + 0.14), pt(RIM[1], a, y0 - 0.6), pt(RIM[1], b, y0 - 0.6), pt(RIM[1], b, y0 + 0.14), COLOR.skirt);
  }
  ring(solid, 12.6, RIM[0], 0, TURN, y0 + 0.04, COLOR.tan, 36);
  ring(solid, 0.01, 12.6, 0, TURN, y0 + 0.02, COLOR.turf, 36);
  // La parte alta del bordillo interior.
  ring(solid, 12.5, 12.6, 0, TURN, y0 + 0.07, COLOR.tan, 36);

  // Caminos de arena al este y al oeste del estanque (la ortofoto los muestra a los dos lados), de unos 4,4 m de ancho.
  const path = (x0, x1) => {
    const [a, b] = [x0, x1].map((x) => at(x, 0));
    const half = 2.2;
    solid.quad([a[0], y0 + 0.06, a[1] - half], [b[0], y0 + 0.06, b[1] - half], [b[0], y0 + 0.06, b[1] + half], [a[0], y0 + 0.06, a[1] + half], COLOR.sand);
  };
  path(PERAL.basin.dx + 4.6, 12.6);
  path(-12.6, PERAL.basin.dx - 4.6);

  // Rocas: dos hileras a los lados del camino oeste y un montón al este, delante de las letras.
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const rock = (dx, dz, size) => {
    const [x, z] = at(dx, dz);
    const tone = COLOR.rocks[Math.floor(random() * COLOR.rocks.length)];
    solid.add(rockGeometry, matrix(x, y0 + size * 0.28, z, random() * 0.4, random() * 6.28, random() * 0.4, size * (0.9 + random() * 0.4), size * 0.62, size * (0.8 + random() * 0.5)), tone);
  };
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) rock(-(6.6 + i * 1.0), side * (2.6 + random() * 0.5), 0.34 + random() * 0.3);
  }
  for (let i = 0; i < 12; i++) rock(9.6 + random() * 1.8 - (Math.abs(i - 5.5) > 4 ? 0.5 : 0), (random() - 0.5) * 6.2, 0.35 + random() * 0.4);

  // Parterres de margaritas blancas, como espuma, en medias lunas sobre el césped azul.
  const daisy = new THREE.PlaneGeometry(0.17, 0.17);
  const bed = ([a0, a1, r0, r1]) => {
    const [d0, d1] = [a0, a1].map((d) => (d * Math.PI) / 180);
    ring(solid, r0, r1, d0, d1, y0 + 0.2, COLOR.bed, 8);
    // Borde bajo del parterre.
    for (let i = 0; i < 8; i++) {
      const p = d0 + ((d1 - d0) * i) / 8;
      const q = d0 + ((d1 - d0) * (i + 1)) / 8;
      for (const r of [r0, r1]) {
        const pt = (t) => [cx + Math.cos(t) * r, 0, cz + Math.sin(t) * r];
        const [pa, pb] = [pt(p), pt(q)];
        solid.quad([pa[0], y0 + 0.2, pa[2]], [pa[0], y0 + 0.03, pa[2]], [pb[0], y0 + 0.03, pb[2]], [pb[0], y0 + 0.2, pb[2]], COLOR.bed);
      }
    }
    for (let k = 0; k < 14; k++) {
      const a = d0 + (d1 - d0) * random();
      const r = r0 + (r1 - r0) * random();
      solid.add(daisy, matrix(cx + Math.cos(a) * r, y0 + 0.23, cz + Math.sin(a) * r, -Math.PI / 2, 0, 0), COLOR.daisy);
    }
  };
  for (const part of [[48, 78, 9.4, 11.2], [-78, -48, 9.4, 11.2], [112, 152, 7.4, 9.6], [-152, -112, 7.4, 9.6]]) bed(part);

  // ---------- el estanque: muro de sillares crema en dos hiladas, agua y surtidores ----------
  const B = PERAL.basin;
  const [bx, bz] = at(B.dx, B.dz);
  const rows = [[0.03, 0.43], [0.43, 0.76]];
  const coping = 0.09;
  const along = (len, size) => Math.max(1, Math.round(len / size));
  for (const [r, [lo, hi]] of rows.entries()) {
    // Dos lados largos (norte-sur) y dos cortos (este-oeste), con sillares de ~1,15 m.
    const sidesLong = [-1, 1];
    for (const s of sidesLong) {
      const n = along(B.length, 1.15);
      for (let i = 0; i < n; i++) {
        const len = B.length / n;
        box(solid, bx + s * (B.width / 2 - B.thick / 2), y0 + (lo + hi) / 2, bz - B.length / 2 + (i + 0.5) * len, B.thick, hi - lo, len - 0.03, COLOR.stone[(i + r + (s > 0 ? 1 : 0)) % 3]);
      }
    }
    for (const s of sidesLong) {
      const inner = B.width - 2 * B.thick;
      const n = along(inner, 1.15);
      for (let i = 0; i < n; i++) {
        const len = inner / n;
        box(solid, bx - inner / 2 + (i + 0.5) * len, y0 + (lo + hi) / 2, bz + s * (B.length / 2 - B.thick / 2), len - 0.03, hi - lo, B.thick, COLOR.stone[(i + r + 2) % 3]);
      }
    }
  }
  // Albardilla continua con el canto redondeado, algo más ancha que el muro.
  box(solid, bx - B.width / 2 + B.thick / 2, y0 + rows[1][1] + coping / 2, bz, B.thick + 0.12, coping, B.length + 0.12, COLOR.coping);
  box(solid, bx + B.width / 2 - B.thick / 2, y0 + rows[1][1] + coping / 2, bz, B.thick + 0.12, coping, B.length + 0.12, COLOR.coping);
  box(solid, bx, y0 + rows[1][1] + coping / 2, bz - B.length / 2 + B.thick / 2, B.width + 0.12, coping, B.thick + 0.12, COLOR.coping);
  box(solid, bx, y0 + rows[1][1] + coping / 2, bz + B.length / 2 - B.thick / 2, B.width + 0.12, coping, B.thick + 0.12, COLOR.coping);
  // Fondo y agua.
  const innerW = B.width - 2 * B.thick;
  const innerL = B.length - 2 * B.thick;
  box(solid, bx, y0 + 0.08, bz, innerW, 0.1, innerL, '#9fb7bd');
  water.add(new THREE.PlaneGeometry(innerW, innerL), matrix(bx, y0 + 0.6, bz, -Math.PI / 2), COLOR.water);
  // Surtidores: chorros finos junto a los muros largos y los cortos.
  const jet = new THREE.ConeGeometry(0.035, 0.8, 5, 1, true);
  const jetAt = (x, z, h) => jets.add(jet, matrix(x, y0 + 0.6 + (0.8 * h) / 2, z, 0, 0, 0, 1, h, 1), '#f4fbff');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) jetAt(bx + s * (innerW / 2 - 0.3), bz - innerL / 2 + 0.5 + (i * (innerL - 1)) / 13, 0.7 + 0.5 * random());
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) jetAt(bx - innerW / 2 + 0.6 + (i * (innerW - 1.2)) / 4, bz + s * (innerL / 2 - 0.3), 0.7 + 0.5 * random());
  }

  // ---------- el submarino ----------
  const sub = addHull(solid, bx, bz, y0, PERAL.hull);

  // ---------- las letras CARTAGENA: blancas, de pie sobre una base azul ----------
  const L2 = PERAL.letters;
  const letters = new THREE.Group();
  letters.name = 'letters';
  for (const slot of letterSlots()) {
    const shapes = GLYPHS[slot.char](slot.width, L2.height);
    const geometry = new THREE.ExtrudeGeometry(shapes, { depth: L2.depth, bevelEnabled: false, curveSegments: 4 });
    const [nx, nz] = slot.front;
    const [rx, rz] = slot.right;
    // Ejes del texto: x a la derecha del lector, y arriba, z hacia el frente (hacia fuera).
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(rx, 0, rz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz));
    const place = new THREE.Matrix4().makeTranslation(slot.x, y0 + 0.04 + L2.base, slot.z).multiply(basis).multiply(new THREE.Matrix4().makeTranslation(-slot.width / 2, 0, -L2.depth / 2));
    solid.add(geometry, place, WHITE);
    solid.add(BOX, new THREE.Matrix4().makeTranslation(slot.x, y0 + 0.04 + L2.base / 2, slot.z).multiply(basis).multiply(new THREE.Matrix4().makeScale(slot.width + 0.3, L2.base, 0.6)), COLOR.base);
  }

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const solidMesh = solid.mesh(material);
  solidMesh.name = 'peral-solid';
  const waterMesh = water.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  waterMesh.name = 'peral-water';
  const jetMesh = jets.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  jetMesh.name = 'peral-jets';
  group.add(solidMesh, waterMesh, jetMesh);
  group.userData = { y0, triangles: solid.triangles() + water.triangles() + jets.triangles(), letters: letterSlots(), sub };

  // La isleta entera es un obstáculo: el bordillo la separa de la calzada y nadie sube con el coche al césped.
  world.addObstacle(cx, cz, 13.2);
  return group;
}
