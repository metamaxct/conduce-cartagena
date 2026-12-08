// Arsenal Militar: naves, muro, muralla, muelles, buques, grúas y la Puerta.
// Todo va en tres mallas con colores por vértice: fachadas con textura, sólidos y rótulos.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT, pointInRing } from './world.js';
import { arsenalBuildings, planArsenal, shedStyle, gateParts, orientedBox, centroid, WALL, CITY_WALL } from './arsenal-plan.js';

export { arsenalBuildings } from './arsenal-plan.js';

const ROWS = 6;
const ROW_H = 128;
const PAD = 3;
// Colores de las fotos: amarillo albero con molduras blancas, zócalo de piedra.
const YELLOW = '#d9a64a';
const WHITE = '#f3f0e8';
const STONE = '#7d6e59';
const GLASS = '#3a4650';
// Color base de cada fila de la textura, para los piñones sin textura.
const ROW_BASE = [YELLOW, WHITE, '#e4dccb', YELLOW, WHITE, '#c4a888'];
const TINTS = ['#ffffff', '#f7f1e6', '#fff6e6', '#eeeae4', '#fbefe0'];

function builder() {
  const position = [];
  const color = [];
  const uv = [];
  const c = new THREE.Color();
  const none = [0, 0];
  const api = {
    tri(a, b, d, tone, ta = none, tb = none, td = none) {
      c.set(tone);
      for (const [p, t] of [[a, ta], [b, tb], [d, td]]) {
        position.push(p[0], p[1], p[2]);
        color.push(c.r, c.g, c.b);
        uv.push(t[0], t[1]);
      }
    },
    // Cuadrilátero con las esquinas en orden alrededor del perímetro.
    quad(a, b, d, e, tone, t) {
      api.tri(a, b, d, tone, t?.[0], t?.[1], t?.[2]);
      api.tri(a, d, e, tone, t?.[0], t?.[2], t?.[3]);
    },
    get triangles() {
      return position.length / 9;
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
  return api;
}

// Marco local: x a lo ancho, y arriba, z hacia delante según el ángulo (como en world.js).
const frame = (x, y, z, angle = 0) => {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
};
// Marco con ejes dados en planta: ex para x local, ez para z local.
const basis = (x, y, z, ex, ez) => (lx, ly, lz) => [x + ex[0] * lx + ez[0] * lz, y + ly, z + ex[1] * lx + ez[1] * lz];

function box(out, f, x, y, z, w, h, d, tone) {
  const p = (i, j, k) => f(x + (i - 0.5) * w, y + j * h, z + (k - 0.5) * d);
  const [a, b, c, e] = [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)];
  const [A, B, C, E] = [p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)];
  out.quad(A, B, C, E, tone);
  out.quad(a, b, B, A, tone);
  out.quad(b, c, C, B, tone);
  out.quad(c, e, E, C, tone);
  out.quad(e, a, A, E, tone);
}

// Tronco de cono entre dos puntos locales cualesquiera.
function tube(out, f, p, q, r0, r1, seg, tone, cap = false) {
  const axis = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
  const helper = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(axis, helper).normalize();
  const v = new THREE.Vector3().crossVectors(axis, u);
  const ring = (centre, r, k) => {
    const a = (k / seg) * Math.PI * 2 + Math.PI / seg;
    return f(centre[0] + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, centre[1] + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, centre[2] + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r);
  };
  for (let k = 0; k < seg; k++) {
    out.quad(ring(p, r0, k), ring(p, r0, k + 1), ring(q, r1, k + 1), ring(q, r1, k), tone);
    if (cap && r1 > 0) out.tri(f(...q), ring(q, r1, k), ring(q, r1, k + 1), tone);
  }
}
const beam = (out, f, p, q, t, tone) => tube(out, f, p, q, t * 0.7, t * 0.7, 4, tone);

// Sólido de revolución vertical: perfil de [radio, altura].
function lathe(out, f, x, y, z, profile, seg, tone, phase = 0) {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2 + phase;
      const b = ((k + 1) / seg) * Math.PI * 2 + phase;
      const P = (r, h, t) => f(x + Math.cos(t) * r, y + h, z + Math.sin(t) * r);
      out.quad(P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a), tone);
    }
  }
}

// ---------- texturas (solo en el navegador) ----------

const rect = (g, color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
};
function arch(g, color, x, y, w, h) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + w / 2);
  g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w, y + h);
  g.closePath();
  g.fill();
}

// Fila 0: almacén dieciochesco, amarillo con pilastras blancas y ventanas en arco.
function paintArcade(g) {
  rect(g, YELLOW, 0, 0, 512, 128);
  rect(g, WHITE, 0, 0, 512, 9);
  rect(g, '#cdc5b6', 0, 114, 512, 14);
  for (let bay = 0; bay < 4; bay++) {
    const x = bay * 128;
    rect(g, WHITE, x, 0, 11, 128);
    rect(g, WHITE, x + 117, 0, 11, 128);
    if (bay === 1) {
      arch(g, WHITE, x + 26, 40, 76, 88);
      arch(g, '#2f5a3e', x + 33, 47, 62, 81);
      rect(g, '#264a33', x + 63, 70, 2, 58);
    } else {
      arch(g, WHITE, x + 36, 24, 56, 76);
      arch(g, GLASS, x + 42, 30, 44, 66);
      rect(g, WHITE, x + 62, 30, 3, 66);
      rect(g, WHITE, x + 42, 58, 44, 3);
      rect(g, WHITE, x + 32, 98, 64, 5);
    }
  }
}

// Fila 1: taller blanco con marcos amarillos, portón metálico y ventanales.
function paintShed(g) {
  rect(g, WHITE, 0, 0, 512, 128);
  rect(g, YELLOW, 0, 0, 512, 10);
  rect(g, '#c9c0b0', 0, 116, 512, 12);
  for (let bay = 0; bay < 4; bay++) {
    const x = bay * 128;
    rect(g, YELLOW, x, 0, 10, 128);
    rect(g, YELLOW, x + 118, 0, 10, 128);
    if (bay === 0) {
      rect(g, YELLOW, x + 18, 34, 92, 94);
      rect(g, '#5d6b73', x + 25, 41, 78, 87);
      for (let y = 47; y < 128; y += 8) rect(g, '#4f5c63', x + 25, y, 78, 2);
    } else {
      rect(g, YELLOW, x + 32, 16, 64, 74);
      rect(g, GLASS, x + 37, 21, 54, 64);
      for (let k = 1; k < 4; k++) rect(g, WHITE, x + 37 + k * 13.5, 21, 2, 64);
      for (let k = 1; k < 4; k++) rect(g, WHITE, x + 37, 21 + k * 16, 54, 2);
    }
  }
}

// Fila 2: nave moderna de chapa clara con banda de ventanas alta.
function paintHangar(g) {
  rect(g, '#e4dccb', 0, 0, 512, 128);
  for (let x = 0; x < 512; x += 8) rect(g, '#d3cab7', x, 0, 2, 128);
  rect(g, '#c4bba7', 0, 0, 512, 6);
  rect(g, '#3a4652', 0, 18, 512, 15);
  for (let x = 0; x < 512; x += 16) rect(g, '#59656f', x, 18, 2, 15);
  rect(g, '#9aa3a8', 142, 56, 100, 72);
  for (let y = 60; y < 128; y += 6) rect(g, '#868f95', 142, y, 100, 2);
  rect(g, '#a9a39a', 0, 120, 512, 8);
}

// Fila 3: cuartel de tres plantas, amarillo con recercados blancos y contraventanas.
function paintBarracks(g) {
  rect(g, YELLOW, 0, 0, 512, 128);
  rect(g, WHITE, 0, 0, 512, 6);
  for (const y of [44, 86]) rect(g, WHITE, 0, y, 512, 4);
  rect(g, '#cdc5b6', 0, 118, 512, 10);
  for (let bay = 0; bay < 4; bay++) {
    const x = bay * 128;
    for (const y of [12, 54, 94]) {
      if (bay === 2 && y === 94) {
        rect(g, WHITE, x + 38, 88, 52, 40);
        rect(g, '#4a3526', x + 44, 94, 40, 34);
        continue;
      }
      rect(g, WHITE, x + 40, y, 48, 26);
      rect(g, GLASS, x + 44, y + 4, 40, 22);
      rect(g, '#4e6e4a', x + 28, y + 2, 11, 24);
      rect(g, '#4e6e4a', x + 89, y + 2, 11, 24);
    }
  }
}

// Fila 4: muro del Arsenal, paños blancos enmarcados en amarillo sobre zócalo de piedra.
function paintPerimeter(g) {
  rect(g, WHITE, 0, 0, 512, 128);
  for (let bay = 0; bay < 2; bay++) {
    const x = bay * 256;
    rect(g, '#fbfaf6', x, 0, 34, 108);
    rect(g, '#d9d3c6', x + 34, 0, 3, 108);
    g.strokeStyle = '#e1a139';
    g.lineWidth = 11;
    g.strokeRect(x + 54, 18, 186, 76);
  }
  rect(g, '#dcd6ca', 0, 0, 512, 4);
  rect(g, STONE, 0, 106, 512, 22);
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) rect(g, random() < 0.5 ? '#5f5242' : '#8a7a63', random() * 512, 106 + random() * 18, 6 + random() * 14, 3 + random() * 4);
}

// Fila 5: sillería de la muralla, hiladas con juntas al tresbolillo.
function paintAshlar(g) {
  rect(g, '#a88d70', 0, 0, 512, 128);
  let seed = 3;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const base = new THREE.Color('#c6aa8c');
  const c = new THREE.Color();
  for (let y = 0, row = 0; y < 128; y += 10, row++) {
    for (let x = row % 2 ? -14 : 0; x < 512; ) {
      const w = 22 + Math.floor(random() * 20);
      c.copy(base).offsetHSL(0, 0, (random() - 0.5) * 0.08);
      rect(g, `#${c.getHexString()}`, x + 1, y + 1, w - 1, 9);
      x += w;
    }
  }
}

function facadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = ROWS * ROW_H;
  const g = canvas.getContext('2d');
  [paintArcade, paintShed, paintHangar, paintBarracks, paintPerimeter, paintAshlar].forEach((paint, row) => {
    g.save();
    g.translate(0, row * ROW_H);
    g.beginPath();
    g.rect(0, 0, 512, ROW_H);
    g.clip();
    paint(g);
    g.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// v de la fila `row` a la altura relativa t (0 suelo, 1 alero).
const rowV = (row, t) => 1 - (row + 1) / ROWS + (PAD + Math.max(0, Math.min(1, t)) * (ROW_H - 2 * PAD)) / (ROW_H * ROWS);

// Rótulos: matrículas, bandera, letrero ARSENAL y esfera de reloj. Celdas de 128 x 64.
const CELL = { flag: 7, sign: 8, clock: 10 };
function decalTexture(labels) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const cell = (i) => [(i % 4) * 128, Math.floor(i / 4) * 64];
  g.font = 'bold 46px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Matrículas gris oscuro en los buques de superficie; blancas en la vela de los submarinos.
  labels.forEach(({ text, light }, i) => {
    const [x, y] = cell(i);
    g.lineWidth = 6;
    g.strokeStyle = light ? '#1a1c1e' : '#a9b0b6';
    g.strokeText(text, x + 64, y + 34);
    g.fillStyle = light ? '#f4f4f0' : '#3f464d';
    g.fillText(text, x + 64, y + 34);
  });
  const [fx, fy] = cell(CELL.flag);
  rect(g, '#c60b1e', fx, fy, 128, 64);
  rect(g, '#ffc400', fx, fy + 16, 128, 32);
  rect(g, '#ad1519', fx + 30, fy + 22, 14, 20);
  const [sx, sy] = cell(CELL.sign);
  rect(g, '#8f7b55', sx, sy, 256, 64);
  rect(g, '#e9dfc4', sx + 6, sy + 6, 244, 52);
  g.fillStyle = '#1f5c3a';
  g.font = 'bold 40px Georgia, serif';
  g.fillText('ARSENAL', sx + 128, sy + 34);
  const [cx, cy] = cell(CELL.clock);
  g.fillStyle = '#20252a';
  g.beginPath();
  g.arc(cx + 32, cy + 32, 31, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f7f5ee';
  g.beginPath();
  g.arc(cx + 32, cy + 32, 27, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#20252a';
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    g.lineWidth = h % 3 ? 2 : 4;
    g.beginPath();
    g.moveTo(cx + 32 + Math.cos(a) * 21, cy + 32 + Math.sin(a) * 21);
    g.lineTo(cx + 32 + Math.cos(a) * 26, cy + 32 + Math.sin(a) * 26);
    g.stroke();
  }
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx + 32, cy + 32);
  g.lineTo(cx + 32, cy + 13);
  g.moveTo(cx + 32, cy + 32);
  g.lineTo(cx + 45, cy + 37);
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
// uv de las esquinas de una celda (abajo izquierda, abajo derecha, arriba derecha, arriba izquierda).
function cellUV(i, w = 1, h = 1) {
  const u0 = ((i % 4) * 128) / 512;
  const v1 = 1 - (Math.floor(i / 4) * 64) / 256;
  const u1 = u0 + (w * 128) / 512;
  const v0 = v1 - (h * 64) / 256;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}
// Rótulo plano en un marco local: centro, ancho y alto, mirando hacia +x o -x local.
function decal(out, f, x, y, z, w, h, side, uvs) {
  // Visto desde fuera, el texto corre de +z a -z en la cara +x.
  const zs = side > 0 ? [z + w / 2, z - w / 2] : [z - w / 2, z + w / 2];
  out.quad(f(x, y - h / 2, zs[0]), f(x, y - h / 2, zs[1]), f(x, y + h / 2, zs[1]), f(x, y + h / 2, zs[0]), '#ffffff', uvs);
}

// ---------- naves ----------

function clipPoly(poly, nx, nz, c, keepBelow) {
  const out = [];
  const val = (p) => (p[0] * nx + p[1] * nz - c) * (keepBelow ? 1 : -1);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const va = val(a);
    const vb = val(b);
    if (va <= 0) out.push(a);
    if ((va < 0 && vb > 0) || (va > 0 && vb < 0)) {
      const t = va / (va - vb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out.filter((p, i) => Math.hypot(p[0] - out[(i + 1) % out.length][0], p[1] - out[(i + 1) % out.length][1]) > 0.01);
}

function fillPoly(out, poly, holes, height, tone) {
  if (poly.length < 3) return;
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  const inner = holes.map((ring) => ring.map(([x, z]) => new THREE.Vector2(x, z)));
  const all = [...contour, ...inner.flat()];
  for (const face of THREE.ShapeUtils.triangulateShape(contour, inner)) {
    const [a, b, c] = face.map((i) => [all[i].x, height(all[i].x, all[i].y), all[i].y]);
    out.tri(a, b, c, tone);
  }
}

function shed(world, building, n, facades, solid) {
  const style = shedStyle(building, n);
  const { box: obb } = style;
  const ring = building.p;
  const ground = ring.map(([x, z]) => Math.max(world.heightAt(x, z), SEA_LIMIT));
  const low = Math.min(...ground);
  const base = low - 0.6;
  const eave = low + style.eave;
  const tint = new THREE.Color(TINTS[n % TINTS.length]);
  const flat = new THREE.Color(ROW_BASE[style.row]).multiply(tint);
  const trim = style.row === 2 ? '#c9c1ae' : WHITE;
  const [ux, uz] = obb.u;
  const [vx, vz] = obb.v;
  const cu = obb.centre[0] * ux + obb.centre[1] * uz;
  const cv = obb.centre[0] * vx + obb.centre[1] * vz;
  const u0 = cu - obb.length / 2;
  // Cubierta: a dos aguas a lo largo del eje mayor, en diente de sierra o plana con pretil.
  let cuts = [];
  let roofY;
  if (style.kind === 'gable') {
    cuts = [{ n: [vx, vz], c: cv }];
    roofY = (x, z) => eave + style.rise * (1 - Math.min(1, Math.abs(x * vx + z * vz - cv) / (obb.width / 2)));
  } else if (style.kind === 'saw') {
    const teeth = Math.max(2, Math.round(obb.length / 10));
    const period = obb.length / teeth;
    cuts = Array.from({ length: teeth - 1 }, (_, k) => ({ n: [ux, uz], c: u0 + period * (k + 1) }));
    roofY = (x, z) => {
      const s = Math.max(0, Math.min(obb.length - 1e-6, x * ux + z * uz - u0));
      return eave + (style.rise * (s - Math.floor(s / period) * period)) / period;
    };
  } else {
    roofY = () => eave;
  }
  // Inserta en el contorno los puntos donde lo cruzan las líneas de cumbrera o de diente.
  const expand = (r) => {
    const out = [];
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      out.push(a);
      const hits = [];
      for (const cut of cuts) {
        const da = a[0] * cut.n[0] + a[1] * cut.n[1] - cut.c;
        const db = b[0] * cut.n[0] + b[1] * cut.n[1] - cut.c;
        if (da * db < 0) hits.push(da / (da - db));
      }
      for (const t of hits.sort((p, q) => p - q)) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, true]);
    }
    return out;
  };
  const parapet = style.kind === 'flat' ? 0.9 : 0;
  for (const r of [ring, ...(building.holes ?? [])]) {
    const outer = r === ring;
    const pts = expand(r);
    let u = (n % 4) / 4;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) continue;
      const next = u + len / (style.bay * 4);
      facades.quad([a[0], base, a[1]], [b[0], base, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], tint,
        [[u, rowV(style.row, 0)], [next, rowV(style.row, 0)], [next, rowV(style.row, 1)], [u, rowV(style.row, 1)]]);
      u = next;
      // Piñón o pretil por encima del alero, del color de la fachada.
      const e = 1e-3;
      const ya = roofY(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e) + parapet;
      const yb = roofY(b[0] - (b[0] - a[0]) * e, b[1] - (b[1] - a[1]) * e) + parapet;
      if (ya > eave + 0.02 || yb > eave + 0.02) solid.quad([a[0], eave, a[1]], [b[0], eave, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]], flat);
      // Cornisa blanca bajo el alero y remate inclinado en los piñones.
      let ox = (b[1] - a[1]) / len;
      let oz = -(b[0] - a[0]) / len;
      if (pointInRing((a[0] + b[0]) / 2 + ox * 0.2, (a[1] + b[1]) / 2 + oz * 0.2, ring) === outer) {
        ox = -ox;
        oz = -oz;
      }
      const A = [a[0] + ox * 0.15, a[1] + oz * 0.15];
      const B = [b[0] + ox * 0.15, b[1] + oz * 0.15];
      if (style.row !== 2) solid.quad([A[0], eave - 0.45, A[1]], [B[0], eave - 0.45, B[1]], [B[0], eave + 0.05, B[1]], [A[0], eave + 0.05, A[1]], trim);
      if (ya > eave + 0.3 || yb > eave + 0.3) {
        solid.quad([A[0], ya - 0.4, A[1]], [B[0], yb - 0.4, B[1]], [B[0], yb + 0.08, B[1]], [A[0], ya + 0.08, A[1]], trim);
      }
      // Óculo en el centro de cada piñón alto, como en los almacenes de la dársena.
      if (b[2] && style.kind === 'gable' && style.rise > 2.4 && style.row !== 2) {
        const f = basis(b[0] + ox * 0.18, eave + style.rise * 0.45, b[1] + oz * 0.18, [-(b[0] - a[0]) / len, -(b[1] - a[1]) / len], [ox, oz]);
        const r = Math.min(1.1, style.rise * 0.22);
        for (let k = 0; k < 10; k++) {
          const p = (rr, kk) => f(Math.cos((kk / 10) * Math.PI * 2) * rr, Math.sin((kk / 10) * Math.PI * 2) * rr, 0);
          solid.quad(p(r, k), p(r, k + 1), p(r * 0.72, k + 1), p(r * 0.72, k), trim);
          solid.tri(f(0, 0, 0.01), p(r * 0.72, k), p(r * 0.72, k + 1), GLASS);
        }
      }
    }
  }
  // Faldones: cada franja entre cortes es un plano.
  const roofTone = style.roof;
  if (style.kind === 'flat') {
    fillPoly(solid, ring, building.holes ?? [], () => eave, roofTone);
  } else {
    const bounds = [-Infinity, ...cuts.map((c) => c.c), Infinity];
    const n = cuts[0].n;
    for (let k = 1; k < bounds.length; k++) {
      let piece = ring;
      if (bounds[k - 1] > -Infinity) piece = clipPoly(piece, n[0], n[1], bounds[k - 1], false);
      if (bounds[k] < Infinity) piece = clipPoly(piece, n[0], n[1], bounds[k], true);
      // Cada franja se evalúa dentro de sí misma para no saltar al diente vecino.
      fillPoly(solid, piece, [], (x, z) => {
        const d = x * n[0] + z * n[1];
        const inside = Math.max(bounds[k - 1] + 0.001, Math.min(bounds[k] - 0.001, d));
        return roofY(x + n[0] * (inside - d), z + n[1] * (inside - d));
      }, roofTone);
      // Cristalera vertical de cada diente de sierra.
      if (style.kind === 'saw' && bounds[k] < Infinity) {
        const hits = [];
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          const da = a[0] * n[0] + a[1] * n[1] - bounds[k];
          const db = b[0] * n[0] + b[1] * n[1] - bounds[k];
          if (da * db < 0) {
            const t = da / (da - db);
            hits.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          }
        }
        if (hits.length === 2) {
          const [p, q] = hits;
          solid.quad([p[0], eave, p[1]], [q[0], eave, q[1]], [q[0], eave + style.rise, q[1]], [p[0], eave + style.rise, p[1]], '#56697a');
        }
      }
    }
  }
}

// ---------- muro y muralla ----------

function perimeter(world, plan, facades, solid) {
  const H = WALL.high;
  const t = WALL.thick / 2;
  const ground = (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
  for (const run of plan.walls) {
    let u = 0;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.05) continue;
      const nx = (b.z - a.z) / len;
      const nz = -(b.x - a.x) / len;
      const parts = Math.ceil(len / 8);
      for (let k = 0; k < parts; k++) {
        const p = [a.x + ((b.x - a.x) * k) / parts, a.z + ((b.z - a.z) * k) / parts];
        const q = [a.x + ((b.x - a.x) * (k + 1)) / parts, a.z + ((b.z - a.z) * (k + 1)) / parts];
        const gp = ground(...p);
        const gq = ground(...q);
        const next = u + len / parts / 16;
        for (const side of [1, -1]) {
          const P = [p[0] + nx * t * side, p[1] + nz * t * side];
          const Q = [q[0] + nx * t * side, q[1] + nz * t * side];
          facades.quad([P[0], gp - 0.6, P[1]], [Q[0], gq - 0.6, Q[1]], [Q[0], gq + H, Q[1]], [P[0], gp + H, P[1]], '#ffffff',
            [[u, rowV(4, 0)], [next, rowV(4, 0)], [next, rowV(4, 1)], [u, rowV(4, 1)]]);
        }
        u = next;
        // Albardilla blanca algo volada.
        const c = t + 0.14;
        const corner = (pt, s, y) => [pt[0] + nx * c * s, y, pt[1] + nz * c * s];
        solid.quad(corner(p, 1, gp + H + 0.3), corner(q, 1, gq + H + 0.3), corner(q, -1, gq + H + 0.3), corner(p, -1, gp + H + 0.3), WHITE);
        for (const s of [1, -1]) solid.quad(corner(p, s, gp + H - 0.05), corner(q, s, gq + H - 0.05), corner(q, s, gq + H + 0.3), corner(p, s, gp + H + 0.3), '#e4dfd4');
      }
      // Machón en cada quiebro para tapar la junta.
      if (i < run.length - 1) box(solid, frame(b.x, ground(b.x, b.z) - 0.6, b.z, Math.atan2(b.x - a.x, b.z - a.z)), 0, 0, 0, WALL.thick + 0.3, H + 0.9, WALL.thick + 0.3, WHITE);
    }
    // Testeros de los extremos.
    for (const [p, q] of [[run[0], run[1]], [run.at(-1), run.at(-2)]]) {
      const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      const nx = (q.z - p.z) / len;
      const nz = -(q.x - p.x) / len;
      const g = ground(p.x, p.z);
      solid.quad([p.x + nx * t, g - 0.6, p.z + nz * t], [p.x - nx * t, g - 0.6, p.z - nz * t], [p.x - nx * t, g + H, p.z - nz * t], [p.x + nx * t, g + H, p.z + nz * t], WHITE);
    }
  }
  for (const s of plan.sentries) garita(solid, s.x, ground(s.x, s.z) + H + 0.3, s.z, s.out, 0.75);
}

// Muralla de Carlos III: talud de sillería hacia fuera, cordón y parapeto.
function cityWall(world, plan, facades, solid) {
  const { inner, outer, top, high, cordon } = CITY_WALL;
  const ground = (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
  const profile = [[-inner, -1.2], [-inner, high], [top, high], [top, cordon + 0.4], [top + 0.35, cordon + 0.3], [top + 0.35, cordon], [outer, -1.2]];
  for (const run of plan.cityWalls) {
    let u = 0;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1];
      const b = run[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.05) continue;
      // Normal del tramo hacia fuera del recinto.
      const [nx, nz] = a.out;
      const parts = Math.ceil(len / 8);
      for (let k = 0; k < parts; k++) {
        const p = [a.x + ((b.x - a.x) * k) / parts, a.z + ((b.z - a.z) * k) / parts];
        const q = [a.x + ((b.x - a.x) * (k + 1)) / parts, a.z + ((b.z - a.z) * (k + 1)) / parts];
        const gp = ground(...p);
        const gq = ground(...q);
        const next = u + len / parts / 12;
        for (let j = 1; j < profile.length; j++) {
          const [o0, y0] = profile[j - 1];
          const [o1, y1] = profile[j];
          const v0 = rowV(5, (y0 + 1.2) / (high + 1.2));
          const v1 = rowV(5, (y1 + 1.2) / (high + 1.2));
          // Cordón más claro y parapeto de ladrillo rojizo, como en las fotos.
          const tone = j === 4 || j === 5 ? '#efe4d0' : j === 2 || j === 3 ? '#d99a86' : '#ffffff';
          facades.quad([p[0] + nx * o0, gp + y0, p[1] + nz * o0], [q[0] + nx * o0, gq + y0, q[1] + nz * o0], [q[0] + nx * o1, gq + y1, q[1] + nz * o1], [p[0] + nx * o1, gp + y1, p[1] + nz * o1], tone,
            [[u, v0], [next, v0], [next, v1], [u, v1]]);
        }
        u = next;
      }
    }
  }
  for (const s of plan.citySentries) garita(solid, s.x + s.out[0] * 0.9, ground(s.x, s.z) + high, s.z + s.out[1] * 0.9, s.out, 0.6);
}

// Garita de piedra: ménsula, cuerpo cuadrado con aspilleras, cornisa, cúpula y bola.
function garita(out, x, y, z, dir, lean) {
  const f = frame(x + dir[0] * lean, y, z + dir[1] * lean, Math.atan2(dir[0], dir[1]));
  const tone = '#e8e2d4';
  lathe(out, f, 0, -1.5, 0, [[0.2, 0], [1.15, 1.5]], 4, tone, Math.PI / 4);
  box(out, f, 0, 0, 0, 1.6, 2.4, 1.6, tone);
  box(out, f, 0, 2.4, 0, 1.9, 0.22, 1.9, '#f2eee4');
  lathe(out, f, 0, 2.62, 0, [[0.9, 0], [0.82, 0.45], [0.6, 0.8], [0.3, 1.0], [0, 1.05]], 8, '#cfc8b8');
  lathe(out, f, 0, 3.67, 0, [[0.05, 0], [0.16, 0.12], [0.16, 0.24], [0, 0.36]], 6, '#cfc8b8');
  // Puerta hacia el adarve y aspilleras en las otras tres caras.
  out.quad(f(-0.4, 0, -0.81), f(0.4, 0, -0.81), f(0.4, 1.9, -0.81), f(-0.4, 1.9, -0.81), '#3b3631');
  for (const [px, pz, rx, rz] of [[0, 0.81, 1, 0], [0.81, 0, 0, 1], [-0.81, 0, 0, 1]]) {
    out.quad(f(px - rx * 0.08, 0.9, pz - rz * 0.08), f(px + rx * 0.08, 0.9, pz + rz * 0.08), f(px + rx * 0.08, 1.8, pz + rz * 0.08), f(px - rx * 0.08, 1.8, pz - rz * 0.08), '#3b3631');
  }
}

// ---------- muelles ----------

function quays(world, plan, solid) {
  const land = (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT + 0.3);
  for (const q of plan.quays) {
    const parts = Math.ceil(q.len / 6);
    const [ox, oz] = q.out;
    if (q.pier) {
      // Pantalán de hormigón sobre el agua.
      for (let k = 0; k < parts; k++) {
        const p = [q.a[0] + (q.b[0] - q.a[0]) * k / parts, q.a[1] + (q.b[1] - q.a[1]) * k / parts];
        const r = [q.a[0] + (q.b[0] - q.a[0]) * (k + 1) / parts, q.a[1] + (q.b[1] - q.a[1]) * (k + 1) / parts];
        const c = (pt, s, y) => [pt[0] + ox * 2.8 * s, y, pt[1] + oz * 2.8 * s];
        solid.quad(c(p, 1, 1.3), c(r, 1, 1.3), c(r, -1, 1.3), c(p, -1, 1.3), '#b9b2a3');
        for (const s of [1, -1]) solid.quad(c(p, s, -1), c(r, s, -1), c(r, s, 1.3), c(p, s, 1.3), '#8f8a80');
      }
      continue;
    }
    for (let k = 0; k < parts; k++) {
      const p = [q.a[0] + (q.b[0] - q.a[0]) * k / parts, q.a[1] + (q.b[1] - q.a[1]) * k / parts];
      const r = [q.a[0] + (q.b[0] - q.a[0]) * (k + 1) / parts, q.a[1] + (q.b[1] - q.a[1]) * (k + 1) / parts];
      const dp = q.reach;
      const dr = q.reach;
      const yp = land(p[0] - ox * 4, p[1] - oz * 4) + 0.1;
      const yr = land(r[0] - ox * 4, r[1] - oz * 4) + 0.1;
      const at = (pt, d, y) => [pt[0] + ox * d, y, pt[1] + oz * d];
      const mid = [(p[0] + r[0]) / 2 - ox * 0.6, (p[1] + r[1]) / 2 - oz * 0.6];
      if (!world.onRoad(...mid)) {
        solid.quad(at(p, -1.2, yp), at(r, -1.2, yr), at(r, dr - 0.6, yr), at(p, dp - 0.6, yp), '#bdb6a6');
        solid.quad(at(p, dp - 0.6, yp), at(r, dr - 0.6, yr), at(r, dr - 0.6, yr + 0.3), at(p, dp - 0.6, yp + 0.3), '#d9d1c0');
        solid.quad(at(p, dp - 0.6, yp + 0.3), at(r, dr - 0.6, yr + 0.3), at(r, dr, yr + 0.3), at(p, dp, yp + 0.3), '#d9d1c0');
      }
      solid.quad(at(p, dp, -1.5), at(r, dr, -1.5), at(r, dr, yr + 0.3), at(p, dp, yp + 0.3), '#8f8a80');
      // Defensas de goma negra.
      if (k % 2 === 0) box(solid, frame(...at([(p[0] + r[0]) / 2, (p[1] + r[1]) / 2], (dp + dr) / 2 + 0.2, -0.6), Math.atan2(q.u[0], q.u[1])), 0, 0, 0, 0.4, 1.4, 1.0, '#1c1d1e');
    }
  }
  for (const b of plan.bollards) {
    lathe(solid, frame(b.x, b.y, b.z), 0, 0, 0, [[0.26, -0.1], [0.24, 0.5], [0.36, 0.58], [0.36, 0.7], [0.2, 0.76], [0, 0.76]], 8, '#2b2d2f');
  }
}

// ---------- buques ----------

// Casco con arrufo hacia proa, bovedilla en popa y franja negra en la flotación.
function hull(out, f, L, B, freeboard, tone, deck) {
  const N = 18;
  const half = (t) => (t > 0.1 ? (B / 2) * Math.sqrt(Math.max(0, 1 - ((t - 0.1) / 0.4) ** 2)) : (B / 2) * (1 - 0.14 * Math.max(0, (-t - 0.3) / 0.2)));
  const top = (t) => freeboard + (t > 0 ? 6 * t * t : 0);
  const section = (t) => {
    const w = half(t);
    const y = top(t);
    return [[w, y], [w * 0.99, 0.45], [w * 0.97, 0], [w * 0.8, -0.8], [w * 0.35, -1.4], [0, -1.5]];
  };
  const band = (y0, y1) => (Math.min(y0, y1) >= 0.45 ? tone : Math.max(y0, y1) > 0 ? '#202224' : '#6d2c27');
  for (let i = 0; i < N; i++) {
    const t0 = -0.5 + i / N;
    const t1 = -0.5 + (i + 1) / N;
    const s0 = section(t0);
    const s1 = section(t1);
    for (const side of [1, -1]) {
      for (let j = 1; j < s0.length; j++) {
        const P = (s, t, k) => f(side * s[k][0], s[k][1], t * L);
        out.quad(P(s0, t0, j - 1), P(s1, t1, j - 1), P(s1, t1, j), P(s0, t0, j), band(s0[j - 1][1], s0[j][1]));
      }
    }
    out.quad(f(s0[0][0], s0[0][1], t0 * L), f(s1[0][0], s1[0][1], t1 * L), f(-s1[0][0], s1[0][1], t1 * L), f(-s0[0][0], s0[0][1], t0 * L), deck);
  }
  const stern = section(-0.5);
  for (let j = 1; j < stern.length; j++) {
    out.quad(f(stern[j - 1][0], stern[j - 1][1], -L / 2), f(stern[j][0], stern[j][1], -L / 2), f(-stern[j][0], stern[j][1], -L / 2), f(-stern[j - 1][0], stern[j - 1][1], -L / 2), tone);
  }
  return { top, half };
}

function mast(out, f, z, y0, height, tone) {
  tube(out, f, [0, y0, z], [0, y0 + height, z], 0.35, 0.18, 6, tone);
  beam(out, f, [-2.4, y0 + height * 0.7, z], [2.4, y0 + height * 0.7, z], 0.15, tone);
  box(out, f, 0, y0 + height * 0.82, z, 2.6, 0.25, 0.4, '#2c3034');
}

// Bandera en un asta inclinada de popa.
function ensign(out, decals, f, z, y, size) {
  beam(out, f, [0, y, z], [0, y + size * 2.2, z - 0.6], 0.06, '#d8d8d2');
  const uvs = cellUV(CELL.flag);
  const p = (dz, dy) => f(0, y + size * 2.2 - size * 0.05 + dy, z - 0.6 + dz);
  decals.quad(p(0, -size * 0.66), p(-size, -size * 0.7), p(-size, -0.04), p(0, 0), '#ffffff', [uvs[1], uvs[0], uvs[3], uvs[2]]);
}

const NAVY = '#8c9399';
const DECK = '#5e6468';

function ship(out, decals, s, label) {
  const f = frame(s.x, 0, s.z, s.angle);
  const L = s.length;
  const B = s.beam;
  if (s.kind === 'sub') {
    // Casco negro de revolución, apenas asomado, con vela, timón y casquete de proa.
    const R = B / 2;
    const cy = 1.4 - R;
    const prof = [[-0.5, 0.05], [-0.46, 0.35], [-0.38, 0.75], [-0.25, 0.97], [0, 1], [0.38, 1], [0.45, 0.88], [0.49, 0.55], [0.5, 0.1]];
    for (let i = 1; i < prof.length; i++) {
      tube(out, f, [0, cy, prof[i - 1][0] * L], [0, cy, prof[i][0] * L], prof[i - 1][1] * R, prof[i][1] * R, 14, '#1c1f22');
    }
    box(out, f, 0, 1.25, -0.05 * L, 2.6, 0.3, 0.62 * L, '#25292c');
    const sz = 0.2 * L;
    box(out, f, 0, 1.4, sz, 1.7, 5.2, 9, '#1c1f22');
    tube(out, f, [0, 1.4, sz + 4.5], [0, 6.6, sz + 4.5], 0.85, 0.85, 8, '#1c1f22');
    box(out, f, 0, 4.4, sz + 2, 7, 0.25, 1.8, '#1c1f22');
    for (const [h, dz] of [[2.4, -1], [1.8, 1]]) tube(out, f, [0, 6.6, sz + dz], [0, 6.6 + h, sz + dz], 0.18, 0.14, 6, '#2b2f33');
    box(out, f, 0, 0.6, -0.44 * L, 0.4, 3.6, 4, '#1c1f22');
    const uvs = cellUV(label);
    for (const side of [1, -1]) decal(decals, f, side * 0.88, 4.6, sz - 1.5, 3.2, 1.6, side, uvs);
    return;
  }
  const fb = { patrol: 4.6, mine: 3.6, salvage: 4 }[s.kind];
  const { top } = hull(out, f, L, B, fb, s.kind === 'salvage' ? '#7f878d' : NAVY, DECK);
  const deckAt = (t) => top(t);
  const grey = '#a3aaaf';
  const dark = '#2a3035';
  if (s.kind === 'patrol') {
    // BAM: superestructura larga, puente alto, mástil de celosía cerrado, cañón a proa.
    const y = deckAt(0);
    box(out, f, 0, y, 0.02 * L, B * 0.72, 5.6, 0.36 * L, grey);
    box(out, f, 0, y + 5.6, 0.16 * L, B * 0.78, 2.9, 0.09 * L, grey);
    box(out, f, 0, y + 7.3, 0.16 * L, B * 0.79, 0.9, 0.091 * L, dark);
    box(out, f, 0, y + 5.6, -0.04 * L, 3.6, 4.2, 5, grey);
    box(out, f, 0, y + 9.6, -0.04 * L, 3.7, 0.6, 5.1, dark);
    mast(out, f, 0.08 * L, y + 8.5, 13, '#b4babe');
    lathe(out, f, 0, y + 8.5, 0.12 * L, [[0, 0], [1.1, 0.2], [1.1, 1.2], [0.6, 1.9], [0, 2.1]], 8, '#e9ebe9');
    box(out, f, 0, deckAt(0.33), 0.33 * L, 2.6, 1.4, 3.2, grey);
    tube(out, f, [0, deckAt(0.33) + 0.8, 0.33 * L + 1.4], [0, deckAt(0.33) + 1.0, 0.33 * L + 5.4], 0.14, 0.1, 6, dark);
  } else if (s.kind === 'mine') {
    // Cazaminas: superestructura central, puente, chimenea y mástil.
    const y = deckAt(0);
    box(out, f, 0, y, 0.02 * L, B * 0.78, 2.8, 0.42 * L, grey);
    box(out, f, 0, y + 2.8, 0.12 * L, B * 0.74, 2.4, 0.15 * L, grey);
    box(out, f, 0, y + 4.2, 0.12 * L, B * 0.75, 0.8, 0.151 * L, dark);
    box(out, f, 0, y + 2.8, -0.08 * L, 2.4, 3.2, 4, grey);
    box(out, f, 0, y + 5.8, -0.08 * L, 2.5, 0.4, 4.1, dark);
    mast(out, f, 0.02 * L, y + 5.2, 10, '#b4babe');
    box(out, f, 0, deckAt(0.3), 0.3 * L, 1.4, 1.2, 1.6, grey);
  } else {
    // Buque de salvamento: castillo a proa y pórtico en A a popa.
    const y = deckAt(0.15);
    box(out, f, 0, deckAt(0.05), 0.18 * L, B * 0.8, 3, 0.3 * L, '#c9cdcf');
    box(out, f, 0, deckAt(0.05) + 3, 0.22 * L, B * 0.7, 2.6, 0.16 * L, '#c9cdcf');
    box(out, f, 0, deckAt(0.05) + 4.6, 0.22 * L, B * 0.71, 0.8, 0.161 * L, dark);
    mast(out, f, 0.12 * L, y + 5.6, 9, '#b4babe');
    const ya = deckAt(-0.42);
    for (const side of [1, -1]) beam(out, f, [side * B * 0.38, ya, -0.42 * L], [side * B * 0.3, ya + 7, -0.47 * L], 0.35, '#d0a23c');
    beam(out, f, [B * 0.3, ya + 7, -0.47 * L], [-B * 0.3, ya + 7, -0.47 * L], 0.35, '#d0a23c');
  }
  const uvs = cellUV(label);
  const w = Math.min(5.5, L * 0.08);
  for (const side of [1, -1]) decal(decals, f, side * (B / 2 + 0.06), fb * 0.55, 0.11 * L, w, w * 0.42, side, uvs);
  ensign(out, decals, f, -L / 2 + 1, deckAt(-0.5), 1.1);
}

// ---------- grúas ----------

// Grúa de pluma abatible sobre pórtico, amarilla como las de Navantia.
function crane(out, c, world, scale = 1) {
  const g = Math.max(world.heightAt(c.x, c.z), SEA_LIMIT);
  const f0 = frame(c.x, g, c.z, c.angle);
  const f = (x, y, z) => f0(x * scale, y * scale, z * scale);
  const yellow = '#c9b14a';
  const half = c.gauge / 2 / scale;
  for (const lx of [-3.5, 3.5]) {
    for (const lz of [-half, half]) beam(out, f, [lx, 0, lz], [lx * 0.75, 8, lz * 0.55], 0.5, yellow);
    beam(out, f, [lx * 0.8, 5, -half * 0.8], [lx * 0.8, 5, half * 0.8], 0.3, yellow);
  }
  box(out, f, 0, 8, 0, 6.4, 1, Math.max(4, half * 1.3), yellow);
  lathe(out, f, 0, 9, 0, [[1.8, 0], [1.8, 0.6]], 10, '#6f6a55');
  box(out, f, 0, 9.6, -1.2, 4.6, 3.6, 6.4, '#d8c88a');
  box(out, f, 1.6, 10.2, 2.6, 1.6, 2, 1.8, '#d8c88a');
  box(out, f, 1.6, 11.2, 3.55, 1.5, 0.8, 0.1, GLASS);
  box(out, f, 0, 10.4, -4.8, 3.6, 2.4, 1.6, '#5a5a52');
  // Caballete en A, pluma inclinada y cabeza de pato hacia el agua.
  for (const s of [-1, 1]) beam(out, f, [s * 1.8, 13.2, -3], [0, 22, -0.5], 0.35, yellow);
  beam(out, f, [0, 13.2, 2], [0, 22, -0.5], 0.35, yellow);
  const tip = [0, 34, 15];
  for (const s of [-1, 1]) beam(out, f, [s * 1.1, 13.2, 1.5], tip, 0.45, yellow);
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    const p = (s) => [s * 1.1 * (1 - t), 13.2 + (tip[1] - 13.2) * t, 1.5 + (tip[2] - 1.5) * t];
    beam(out, f, p(-1), p(1), 0.18, yellow);
  }
  beam(out, f, [0, 22, -0.5], [0, 35, 11], 0.3, yellow);
  beam(out, f, [0, 35, 11], [0, 33.4, 22], 0.6, yellow);
  beam(out, f, tip, [0, 33.4, 22], 0.25, yellow);
  beam(out, f, [0, 33.4, 22], [0, 14, 22], 0.05, '#222222');
  box(out, f, 0, 13, 22, 0.8, 1, 0.6, '#d6a43a');
}

// ---------- puerta ----------

function gate(world, plan, set, decals, solid) {
  const gp = plan.gate;
  if (!gp) return;
  const g = Math.max(world.heightAt(gp.from[0] + gp.u[0] * gp.len / 2, gp.from[1] + gp.u[1] * gp.len / 2), SEA_LIMIT);
  const f = basis(gp.from[0], g, gp.from[1], gp.u, gp.out);
  const [a0, a1, a2] = [gp.arches[0], gp.arches[Math.floor(gp.arches.length / 2)], gp.arches.at(-1)];
  const span = gp.arches.length > 1 ? (a2 - a0) / (gp.arches.length - 1) : 4.4;
  const w = span * 0.72;
  const spring = 4.3;
  const s0 = 0.6;
  const s1 = gp.len - 0.4;
  // Paño amarillo de fondo y vanos oscuros bajo cada arco: el coche puede asomarse a ellos
  // porque las calles del mapa llegan hasta la fachada.
  // Por delante de la cornisa que city.js pone al edificio de la puerta.
  solid.quad(f(s0, -0.5, 0.4), f(s1, -0.5, 0.4), f(s1, 7, 0.4), f(s0, 7, 0.4), YELLOW);
  solid.quad(f(s0, -0.5, 0.41), f(s1, -0.5, 0.41), f(s1, 0.9, 0.41), f(s0, 0.9, 0.41), STONE);
  const arcPt = (c, r, k, y = spring) => [c + Math.cos((k / 8) * Math.PI) * r, y + Math.sin((k / 8) * Math.PI) * r];
  for (const c of gp.arches) {
    solid.quad(f(c - w / 2, -0.4, 0.44), f(c + w / 2, -0.4, 0.44), f(c + w / 2, spring, 0.44), f(c - w / 2, spring, 0.44), '#211a15');
    for (let k = 0; k < 8; k++) {
      const [x0, y0] = arcPt(c, w / 2, k);
      const [x1, y1] = arcPt(c, w / 2, k + 1);
      const [X0, Y0] = arcPt(c, w / 2 + 0.38, k);
      const [X1, Y1] = arcPt(c, w / 2 + 0.38, k + 1);
      solid.tri(f(c, spring, 0.44), f(x0, y0, 0.44), f(x1, y1, 0.44), '#211a15');
      solid.quad(f(x0, y0, 0.47), f(x1, y1, 0.47), f(X1, Y1, 0.47), f(X0, Y0, 0.47), WHITE);
    }
  }
  // Pilastras blancas con columnas adosadas entre los arcos y en los extremos.
  const piers = [a0 - span / 2, ...gp.arches.slice(1).map((c, i) => (c + gp.arches[i]) / 2), a2 + span / 2];
  for (const s of piers) {
    box(solid, f, s, -0.5, 0.45, span - w, 7.5, 0.5, WHITE);
    tube(solid, f, [s, 0.9, 0.85], [s, 6.6, 0.85], 0.3, 0.26, 10, '#fbf9f4');
    box(solid, f, s, -0.5, 0.75, 0.9, 1.4, 0.9, '#e2ddd2');
    box(solid, f, s, 6.6, 0.85, 0.8, 0.4, 0.8, '#e2ddd2');
  }
  for (const s of [s0 + 0.5, s1 - 0.5]) box(solid, f, s, -0.5, 0.4, 1, 7.5, 0.4, WHITE);
  // Entablamento, cornisa y balaustrada.
  box(solid, f, (s0 + s1) / 2, 7, 0.45, s1 - s0, 0.9, 0.9, WHITE);
  box(solid, f, (s0 + s1) / 2, 7.9, 0.5, s1 - s0 + 0.3, 0.3, 1.2, '#e8e3d8');
  for (const y of [8.2, 9.05]) box(solid, f, (s0 + s1) / 2, y, 0.45, s1 - s0, 0.18, 0.5, WHITE);
  for (let s = s0 + 0.3; s < s1 - 0.2; s += 0.45) {
    if (Math.abs(s - a1) < 3.4) continue;
    box(solid, f, s, 8.38, 0.45, 0.16, 0.67, 0.16, WHITE);
  }
  for (const s of [s0 + 0.3, ...piers, s1 - 0.3]) if (Math.abs(s - a1) > 3.6) box(solid, f, s, 8.2, 0.45, 0.5, 1.1, 0.55, WHITE);
  // Ático con el letrero ARSENAL bajo la torre del reloj.
  box(solid, f, a1, 8.2, 0.4, 6.8, 2.5, 0.9, YELLOW);
  box(solid, f, a1, 10.7, 0.4, 7.1, 0.3, 1.05, WHITE);
  const facing = gp.out[0] * gp.u[1] - gp.out[1] * gp.u[0] > 0 ? 1 : -1;
  decal(decals, (x, y, z) => f(z, y, x), 0.87, 9.45, a1, 5.2, 1.2, facing, cellUV(CELL.sign, 2, 1));

  // Cuerpo de la puerta y torre del reloj (piezas del mapa dentro de la Puerta).
  for (const n of gateParts(world).filter((i) => set.has(i))) {
    const b = world.data.buildings[n];
    const obb = orientedBox(b.p);
    const [cx, cz] = centroid(b.p);
    const low = Math.min(...b.p.map(([x, z]) => Math.max(world.heightAt(x, z), SEA_LIMIT)));
    if (obb.length < 8) tower(solid, decals, cx, low, cz, Math.min(obb.width, 5), Math.atan2(obb.u[0], obb.u[1]));
    else {
      for (let i = 0; i < b.p.length; i++) {
        const [ax, az] = b.p[i];
        const [bx, bz] = b.p[(i + 1) % b.p.length];
        solid.quad([ax, low - 0.5, az], [bx, low - 0.5, bz], [bx, low + 7, bz], [ax, low + 7, az], YELLOW);
      }
      fillPoly(solid, b.p, [], () => low + 7, '#e8e3d8');
    }
  }

  // Anclas delante del muro (los cañones del mapa los pone details.js), bandera dentro y garitas.
  for (const [x, z] of gp.anchors) anchor(solid, frame(x, Math.max(world.heightAt(x, z), SEA_LIMIT), z, Math.atan2(gp.u[0], gp.u[1])));
  if (gp.flag) {
    const [x, z] = gp.flag;
    const fy = Math.max(world.heightAt(x, z), SEA_LIMIT);
    const pole = frame(x, fy, z, Math.atan2(gp.u[0], gp.u[1]));
    tube(solid, pole, [0, 0, 0], [0, 14, 0], 0.12, 0.07, 6, '#e8e8e4');
    lathe(solid, pole, 0, 14, 0, [[0.18, 0], [0.18, 0.3], [0, 0.32]], 6, '#d4b04a');
    const uvs = cellUV(CELL.flag);
    for (let k = 0; k < 4; k++) {
      const z0 = 0.15 + k * 1.1;
      const z1 = z0 + 1.1;
      const wave = (zz) => Math.sin(zz * 1.4) * 0.25;
      const u = (zz) => uvs[0][0] + ((zz - 0.15) / 4.4) * (uvs[1][0] - uvs[0][0]);
      decals.quad(pole(wave(z0), 11.2, z0), pole(wave(z1), 11.2, z1), pole(wave(z1), 13.9, z1), pole(wave(z0), 13.9, z0), '#ffffff',
        [[u(z0), uvs[0][1]], [u(z1), uvs[0][1]], [u(z1), uvs[2][1]], [u(z0), uvs[2][1]]]);
    }
  }
  for (const [x, z] of gp.booths) {
    const bf = frame(x, Math.max(world.heightAt(x, z), SEA_LIMIT), z, Math.atan2(gp.out[0], gp.out[1]));
    box(solid, bf, 0, 0, 0, 1.5, 2.5, 1.5, WHITE);
    box(solid, bf, 0, 0, 0, 1.55, 0.5, 1.55, '#c60b1e');
    box(solid, bf, 0, 1.2, 0.76, 1, 0.8, 0.02, GLASS);
    lathe(solid, bf, 0, 2.5, 0, [[1.15, 0], [0, 0.7]], 4, '#5d6b73', Math.PI / 4);
  }
}

// Torre del reloj: fuste amarillo con esquinas blancas, balaustrada, relojes y templete.
function tower(solid, decals, x, y, z, size, angle) {
  const f = frame(x, y, z, angle);
  box(solid, f, 0, -0.5, 0, size, 12.7, size, YELLOW);
  box(solid, f, 0, 12.2, 0, size + 0.5, 0.35, size + 0.5, WHITE);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(solid, f, sx * (size / 2 + 0.05), 12.55, sz * (size / 2 + 0.05), 0.35, 0.9, 0.35, WHITE);
  const s = size * 0.72;
  box(solid, f, 0, 12.55, 0, s, 5.6, s, YELLOW);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(solid, f, sx * (s / 2 - 0.15), 12.55, sz * (s / 2 - 0.15), 0.4, 5.6, 0.4, WHITE);
  box(solid, f, 0, 18.15, 0, s + 0.6, 0.45, s + 0.6, WHITE);
  const clock = cellUV(CELL.clock, 0.5, 1);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const fk = frame(...f(0, 0, 0), angle + a);
    decal(decals, (lx, ly, lz) => fk(lz, ly, lx), s / 2 + 0.04, 16.4, 0, 1.9, 1.9, -1, clock);
  }
  // Templete de cuatro columnas con cúpula y veleta.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tube(solid, f, [sx * s * 0.32, 18.6, sz * s * 0.32], [sx * s * 0.32, 20.4, sz * s * 0.32], 0.16, 0.16, 6, WHITE);
  box(solid, f, 0, 20.4, 0, s * 0.85, 0.4, s * 0.85, WHITE);
  lathe(solid, f, 0, 20.8, 0, [[s * 0.42, 0], [s * 0.36, 0.5], [s * 0.2, 0.95], [0, 1.1]], 10, YELLOW);
  beam(solid, f, [0, 21.9, 0], [0, 23.6, 0], 0.08, '#2a2a2a');
  beam(solid, f, [0, 23.2, -0.5], [0, 23.2, 0.6], 0.06, '#2a2a2a');
}

function anchor(out, f) {
  const black = '#1e1f20';
  beam(out, f, [0, 0.4, 0], [0, 3.2, 0], 0.22, black);
  beam(out, f, [-1.1, 2.9, 0], [1.1, 2.9, 0], 0.16, black);
  for (const s of [-1, 1]) {
    beam(out, f, [0, 0.4, 0], [s * 0.9, 0.6, 0], 0.2, black);
    beam(out, f, [s * 0.9, 0.6, 0], [s * 1.3, 1.4, 0], 0.18, black);
    box(out, f, s * 1.3, 1.2, 0, 0.5, 0.5, 0.12, black);
  }
  lathe(out, f, 0, 3.2, 0, [[0.25, 0], [0.25, 0.1], [0, 0.12]], 8, black);
}

// ---------- enseres del muelle ----------

const CONTAINERS = ['#8a3b2f', '#2f5d7c', '#4f6b3a', '#9a9a92', '#b5762c', '#3f4a52'];
function clutter(world, plan, solid) {
  for (const item of plan.clutter) {
    const g = Math.max(world.heightAt(item.x, item.z), SEA_LIMIT);
    const f = frame(item.x, g, item.z, item.angle);
    if (item.kind === 'container') {
      for (let k = 0; k < item.stack; k++) {
        const tone = CONTAINERS[(item.tone + k * 2) % CONTAINERS.length];
        box(solid, f, 0, k * 2.6, 0, item.width, 2.59, item.length, tone);
        box(solid, f, 0, k * 2.6 + 0.2, item.length / 2 + 0.01, item.width - 0.3, 2.2, 0.02, new THREE.Color(tone).multiplyScalar(0.7));
      }
    } else if (item.kind === 'crates') {
      box(solid, f, -0.5, 0, 0, 1.2, 1, 1.8, '#8a6a45');
      box(solid, f, 0.6, 0, 0.2, 1.1, 1.2, 1.4, '#9b7a52');
      box(solid, f, -0.3, 1, 0, 1, 0.9, 1.2, '#7c5d3b');
    } else if (item.kind === 'buoy') {
      const tone = item.tone % 2 ? '#c8342c' : '#e0b228';
      lathe(solid, f, 0, 0, 0, [[0.5, 0], [0.9, 0.3], [0.9, 1.1], [0.5, 1.5], [0.15, 1.6], [0.15, 2.3], [0, 2.3]], 10, tone);
    } else if (item.kind === 'drum') {
      tube(solid, f, [-0.7, 1.05, 0], [0.7, 1.05, 0], 1.05, 1.05, 12, '#7d5f3e', true);
      tube(solid, f, [-0.75, 1.05, 0], [0.75, 1.05, 0], 0.6, 0.6, 10, '#2b2c2e', true);
    } else {
      anchor(solid, f);
    }
  }
}

export function buildArsenal(world, detail) {
  const plan = planArsenal(world, detail);
  const browser = typeof document !== 'undefined';
  const facades = builder();
  const solid = builder();
  const decals = builder();
  const parts = new Set(gateParts(world));
  const set = world.industrial ?? arsenalBuildings(world);
  for (const n of set) {
    if (!parts.has(n)) shed(world, world.data.buildings[n], n, facades, solid);
  }
  perimeter(world, plan, facades, solid);
  cityWall(world, plan, facades, solid);
  quays(world, plan, solid);
  const labels = plan.ships.map((s) => ({ text: s.label, light: s.kind === 'sub' }));
  plan.ships.forEach((s, i) => ship(solid, decals, s, i));
  for (const c of plan.cranes) crane(solid, c, world);
  for (const c of plan.big) crane(solid, c, world, c.scale);
  gate(world, plan, set, decals, solid);
  clutter(world, plan, solid);

  const group = new THREE.Group();
  group.name = 'arsenal';
  group.add(
    facades.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, map: browser ? facadeTexture() : null, side: THREE.DoubleSide })),
    solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
    decals.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, map: browser ? decalTexture(labels) : null, alphaTest: 0.5, side: THREE.DoubleSide })),
  );
  group.userData = { plan, triangles: facades.triangles + solid.triangles + decals.triangles };
  return group;
}
