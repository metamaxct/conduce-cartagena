// Tejados de los edificios según data/roofs.json (lo calcula scripts/roofs.mjs a partir de la ortofoto PNOA).
// Este módulo es geometría pura: sin DOM ni escena, para poder probarla en Node y para que el script de datos
// compruebe cada tejado antes de guardarlo.
//
// Entrada del fichero: [índice, tipo, '#rrggbb', confianza (0-100), ángulo de la cumbrera en grados (0-180), desvío (m)]
//   tipo 0 = azotea plana, 1 = a dos aguas, 2 = a cuatro aguas o pirámide, 3 = de una vertiente.
// El ángulo es la dirección de la cumbrera en el plano x/z (atan2(dz, dx)); el desvío es cuánto se aparta la cumbrera del
// centro de la huella medido a través (solo a dos aguas y una vertiente).
import * as THREE from '../vendor/three.module.js';

export const FLAT = 0;
export const GABLE = 1;
export const HIP = 2;
export const SHED = 3;
export const EAVE = 0.4; // alero que sale de la fachada, m
export const SLOPE = 0.28; // pendiente (subida por metro de recorrido)
export const MAX_RISE = 3.2; // la cumbrera nunca sube más de esto sobre la cornisa

export function ringArea(ring) {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    s += ax * bz - bx * az;
  }
  return Math.abs(s) / 2;
}

export function hull(points) {
  const p = points.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

// Extremos de un anillo en el sistema (u a lo largo del ángulo a, v a través).
export function extents(ring, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const [x, z] of ring) {
    const u = x * c + z * s;
    const v = -x * s + z * c;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  return { u0, u1, v0, v1 };
}

// Rectángulo orientado de área mínima: sus lados van según alguna arista del casco convexo.
export function minRect(ring) {
  const h = hull(ring);
  let best;
  for (let i = 0; i < h.length; i++) {
    const [ax, az] = h[i];
    const [bx, bz] = h[(i + 1) % h.length];
    const angle = Math.atan2(bz - az, bx - ax);
    const e = extents(h, angle);
    const area = (e.u1 - e.u0) * (e.v1 - e.v0);
    if (!best || area < best.area) best = { angle, ...e, area };
  }
  // Que u sea el lado largo.
  if (best.v1 - best.v0 > best.u1 - best.u0) {
    const angle = best.angle + Math.PI / 2;
    best = { angle, ...extents(h, angle), area: best.area };
  }
  best.angle = ((best.angle % Math.PI) + Math.PI) % Math.PI;
  return best;
}

// Recorta un polígono por g(p) = a*u + b*v + c >= 0 (Sutherland-Hodgman).
function clip(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const gp = a * p[0] + b * p[1] + c;
    const gq = a * q[0] + b * q[1] + c;
    if (gp >= 0) out.push(p);
    if ((gp >= 0) !== (gq >= 0)) {
      const t = gp / (gp - gq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

// El anillo desplazado hacia fuera: cada arista libre sale d metros, las compartidas no. Se orienta antes en sentido
// contrario a las agujas del reloj (en x/z).
function expand(ring, free, d) {
  const n = ring.length;
  const normals = ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % n];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    return [(bz - az) / len, -(bx - ax) / len];
  });
  return ring.map(([x, z], i) => {
    const e0 = (i + n - 1) % n; // arista que llega
    const e1 = i; // arista que sale
    const d0 = free[e0] ? d : 0;
    const d1 = free[e1] ? d : 0;
    if (!d0 && !d1) return [x, z];
    const [n0x, n0z] = normals[e0];
    const [n1x, n1z] = normals[e1];
    const dd = n0x * n1z - n0z * n1x;
    // Esquinas agudas (giro de más de 90 grados): se suman los desplazamientos, para que ninguna esquina salga más de d * raíz de 2.
    if (n0x * n1x + n0z * n1z < 0) return [x + n0x * d0 + n1x * d1, z + n0z * d0 + n1z * d1];
    // Aristas casi alineadas: el sistema está mal condicionado, basta la media.
    if (Math.abs(dd) < 0.15) return [x + (n0x * d0 + n1x * d1) / 2, z + (n0z * d0 + n1z * d1) / 2];
    const px = (d0 * n1z - d1 * n0z) / dd;
    const pz = (n0x * d1 - n1x * d0) / dd;
    return [x + px, z + pz];
  });
}

// Planos del tejado, cada uno [a, b, c] con altura = a*u + b*v + c en el sistema del tejado; la superficie es el mínimo.
export function roofPlanes(kind, e, off = 0) {
  const w = e.v1 - e.v0;
  const l = e.u1 - e.u0;
  if (kind === GABLE) {
    const vr = (e.v0 + e.v1) / 2 + off;
    const hl = vr - e.v0;
    const hr = e.v1 - vr;
    const rise = Math.min(SLOPE * Math.min(hl, hr), MAX_RISE);
    return { planes: [[0, rise / hl, -(rise / hl) * e.v0], [0, -rise / hr, (rise / hr) * e.v1]], rise, ridge: vr };
  }
  if (kind === HIP) {
    const s = Math.min(SLOPE, MAX_RISE / (Math.min(l, w) / 2));
    return {
      planes: [[s, 0, -s * e.u0], [-s, 0, s * e.u1], [0, s, -s * e.v0], [0, -s, s * e.v1]],
      rise: (s * Math.min(l, w)) / 2,
    };
  }
  if (kind === SHED) {
    const s = Math.min(SLOPE * 0.6, MAX_RISE / w);
    return { planes: [[0, s, -s * e.v0]], rise: s * w };
  }
  return { planes: [[0, 0, 0]], rise: 0 };
}

const height = (planes, u, v) => Math.min(...planes.map(([a, b, c]) => a * u + b * v + c));

// Geometría del tejado de un edificio. ring: huella [x, z]; kind y angle (rad) del tejado; off: desvío de la cumbrera;
// free[i] dice si la arista i del anillo puede llevar alero (no comparte pared con otro edificio).
// Devuelve null si no sale limpio. Alturas relativas a la cornisa. { roof, skirt, rise }, listas de coordenadas x,y,z.
export function roofGeometry(ring, kind, angle, off, free) {
  if (kind === FLAT) return null;
  const e = extents(ring, angle);
  if (e.v1 - e.v0 < 3 || e.u1 - e.u0 < 3) return null;
  const { planes, rise, ridge } = roofPlanes(kind, e, off);
  if (kind === GABLE && (ridge - e.v0 < 0.28 * (e.v1 - e.v0) || e.v1 - ridge < 0.28 * (e.v1 - e.v0))) return null;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // A sentido antihorario en x/z (área con signo positiva con la fórmula de los zapatos).
  let signed = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    signed += ax * bz - bx * az;
  }
  const flip = signed < 0;
  const base = flip ? [...ring].reverse() : ring;
  // Al invertir, la arista i (de base[i] a base[i+1]) es la arista n-2-i del original.
  const edgeFree = flip ? base.map((_, i) => free[(ring.length - 2 - i + ring.length) % ring.length]) : free;
  const outer = expand(base, edgeFree, EAVE);
  const toUV = ([x, z]) => [x * c + z * s, -x * s + z * c];
  const poly = outer.map(toUV);
  const roof = [];
  let covered = 0;
  planes.forEach((p, k) => {
    let region = poly;
    planes.forEach((q, j) => {
      // plano q - plano k >= 0: aquí manda el plano k
      if (j !== k && region.length) region = clip(region, q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    });
    if (region.length < 3) return;
    const vs = region.map(([u, v]) => new THREE.Vector2(u, v));
    const faces = THREE.ShapeUtils.triangulateShape(vs, []);
    for (const face of faces) {
      for (const i of face) {
        const [u, v] = region[i];
        roof.push(u * c - v * s, p[0] * u + p[1] * v + p[2], u * s + v * c);
      }
    }
    covered += ringArea(region);
  });
  // Debe cubrir el contorno con alero entero, sin huecos ni solapes.
  if (!roof.length || Math.abs(covered - ringArea(poly)) > 0.02 * ringArea(poly) + 0.05) return null;
  // Faldones de pared bajo el tejado (hastiales): sobre cada arista de la huella, hasta donde llega el tejado.
  const skirt = [];
  for (let i = 0; i < base.length; i++) {
    const [a, b] = [toUV(base[i]), toUV(base[(i + 1) % base.length])];
    const cuts = [0, 1];
    for (let j = 0; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const fa = (planes[j][0] - planes[k][0]) * a[0] + (planes[j][1] - planes[k][1]) * a[1] + planes[j][2] - planes[k][2];
        const fb = (planes[j][0] - planes[k][0]) * b[0] + (planes[j][1] - planes[k][1]) * b[1] + planes[j][2] - planes[k][2];
        if (fa * fb < 0) cuts.push(fa / (fa - fb));
      }
    }
    cuts.sort((p, q) => p - q);
    for (let m = 0; m + 1 < cuts.length; m++) {
      const [t0, t1] = [cuts[m], cuts[m + 1]];
      if (t1 - t0 < 1e-6) continue;
      const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
      const p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      const h0 = Math.max(0, height(planes, p0[0], p0[1]));
      const h1 = Math.max(0, height(planes, p1[0], p1[1]));
      if (h0 < 0.03 && h1 < 0.03) continue;
      const w0 = [p0[0] * c - p0[1] * s, p0[0] * s + p0[1] * c];
      const w1 = [p1[0] * c - p1[1] * s, p1[0] * s + p1[1] * c];
      skirt.push(w0[0], 0, w0[1], w1[0], 0, w1[1], w1[0], h1, w1[1], w0[0], 0, w0[1], w1[0], h1, w1[1], w0[0], h0, w0[1]);
    }
  }
  return { roof, skirt, rise, outer };
}
