// Edificios singulares del casco antiguo: Palacio Consistorial e iglesias, modelados a mano
// sobre su huella a partir de las fotos de raw/photos. Lo que las fotos no enseñan es aproximado.
import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { SEA_LIMIT } from './world.js';
import { frontages } from './frontage.js';
import {
  mesher, quad, frame, centroid, edgesOf, inset, wall, box, slab, arch, disc, opening, lathe, pitched, cap, noise, textures, ringDistance, xz,
} from './landmarks-kit.js';
import { pointInRing } from './world.js';

// Un punto dentro de cada huella, para no depender del orden de los edificios en el fichero.
const SITES = {
  palace: [-80, 122],
  caridad: [114, -345],
  claret: [-411, -357],
  gracia: [-55, -112],
  cathedral: [41, 99],
};
// Manzana 402: su foto de la iglesia del Carmen cae en la calle Canales, que no es su sitio.
const CARMEN_BLOCK = [-330, -450];

// La iglesia del Carmen no tiene huella en los datos: ocupa la franja libre entre la manzana 402
// y el edificio 400, con la fachada a la calle del Carmen (allí cae su punto de Wikidata, Q5850994).
const CARMEN = { origin: [-277.9, -425.6], along: [-0.7302, 0.6832], k0: 10, k1: 50.5, t0: 0.6, t1: 15.4 };

export function carmenFootprint() {
  const { origin: o, along: u, k0, k1, t0, t1 } = CARMEN;
  const p = (k, t) => [o[0] + u[0] * k + u[1] * t, o[1] + u[1] * k - u[0] * t];
  return [p(k0, t0), p(k1, t0), p(k1, t1), p(k0, t1)];
}

const siteIndex = (world, [x, z]) => world.data.buildings.indexOf(world.buildingAt(x, z));

const MARBLE = '#ece6da';
const MARBLE_LIGHT = '#f8f5ee';
const GRANITE = '#9c9e9e';
const GRANITE_DARK = '#76797b';
const GLASS = '#2f3c45';
const IRON = '#2a2d30';
const WHITE = '#f4f1ea';
const CREAM = '#ecdcbc';
const TILE = '#b0603f';
const STUCCO = '#e6d7bb';

const len2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// El frente (lados casi alineados) más cercano a un punto de referencia.
function front(ring, hint) {
  const g = frontages(ring).reduce((best, f) => (len2(f.mid, hint) < len2(best.mid, hint) ? f : best));
  const a = g.edges[0].a;
  const b = g.edges.at(-1).b;
  const len = len2(a, b);
  const along = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { a, b, len, along, out: g.out, f: frame(a, along, g.out), edges: g.edges.map((e) => e.i), mid: lerp2(a, b, 0.5) };
}

// Silueta de una fachada simétrica: half va del eje hacia fuera en fracciones [d, y] de W/2 y H.
function silhouette(half, W, H, y0) {
  const left = [...half].reverse().map(([d, y]) => [W / 2 - (d * W) / 2, y0 + y * H]);
  const right = half.slice(1).map(([d, y]) => [W / 2 + (d * W) / 2, y0 + y * H]);
  return [[0, y0 - 0.6], ...left, ...right, [W, y0 - 0.6]];
}

const BELL = [[0.95, 0], [0.97, 0.6], [0.93, 1.5], [0.83, 2.5], [0.66, 3.4], [0.45, 4.1], [0.22, 4.6], [0, 4.75]];

// Palacio Consistorial (1900-1907): planta triangular, zócalo de granito gris, plantas nobles de
// mármol claro, huecos en arco abajo, balcones, cornisa con balaustrada y cúpulas de zinc en las
// esquinas. Pórtico con columnas en la punta que mira al puerto.
function palace(c, b) {
  const { m } = c;
  const { low, top } = buildingSpan(c.world, b);
  const H = top - low;
  const base = low - 0.5;
  const plinth = low + 0.37 * H;
  const mid = plinth + 0.48 * (top - plinth);
  const h0 = plinth - low;
  const h1 = mid - plinth;
  const h2 = top - 0.6 - mid;
  const ring = b.p;
  const edges = edgesOf(ring);
  const centre = centroid(ring);
  const tip = [-54.5, 143.5];
  const portico = edges.filter((e) => len2(e.mid, tip) < 5);
  const inner = inset(ring, 2.4);
  const floorY = low + 0.45;
  const beam = plinth - 0.6;

  for (const e of edges) {
    if (e.len < 0.05) continue;
    const { f, len: L } = e;
    if (portico.includes(e)) {
      // Pórtico abierto: muro de fondo retranqueado, techo, suelo elevado y peldaño.
      const ia = inner[e.i];
      const ib = inner[(e.i + 1) % ring.length];
      quad(m.ashlar, [ia[0], base, ia[1]], [ib[0], base, ib[1]], [ib[0], beam, ib[1]], [ia[0], beam, ia[1]], GRANITE_DARK);
      quad(m.ashlar, [e.a[0], beam, e.a[1]], [e.b[0], beam, e.b[1]], [ib[0], beam, ib[1]], [ia[0], beam, ia[1]], MARBLE);
      quad(m.ashlar, [e.a[0], floorY, e.a[1]], [e.b[0], floorY, e.b[1]], [ib[0], floorY, ib[1]], [ia[0], floorY, ia[1]], MARBLE_LIGHT);
      wall(m.ashlar, f, 0, L, base, floorY, GRANITE);
      wall(m.ashlar, f, 0, L, beam, plinth, GRANITE);
      // Ventanas estrechas en los lados alternos de la punta curva.
      if (L > 0.9 && e.i % 2 === 0) {
        opening(m.plain, f, L / 2 - 0.4, L / 2 + 0.4, plinth + 0.2 * h1, plinth + 0.85 * h1, 0.04, GLASS);
        opening(m.plain, f, L / 2 - 0.4, L / 2 + 0.4, mid + 0.2 * h2, mid + 0.8 * h2, 0.04, GLASS, true);
      }
      for (const [k, p] of [[e.i, e.a], [e.i + 1, e.b]]) {
        const neighbour = edges[(k + (k === e.i ? -1 : 0) + edges.length) % edges.length];
        if (portico.includes(neighbour)) continue;
        const q = inner[k % ring.length];
        quad(m.ashlar, [p[0], base, p[1]], [q[0], base, q[1]], [q[0], beam, q[1]], [p[0], beam, p[1]], GRANITE);
      }
    } else {
      wall(m.ashlar, f, 0, L, base, plinth, GRANITE);
      if (L >= 3.2) {
        const n = Math.max(1, Math.round(L / 3.8));
        for (let k = 0; k < n; k++) {
          const s = ((k + 0.5) * L) / n;
          opening(m.plain, f, s - 0.8, s + 0.8, low + 0.13 * h0, low + 0.75 * h0, 0.04, IRON, true);
          arch(m.ashlar, f, s, low + 0.75 * h0 - 0.8, 0.8, 1.15, 0, 0.08, MARBLE, 8);
          opening(m.plain, f, s - 0.65, s + 0.65, plinth + 0.2 * h1, plinth + 0.85 * h1, 0.04, GLASS);
          box(m.ashlar, f, s - 0.85, s + 0.85, plinth + 0.85 * h1, plinth + 0.85 * h1 + 0.3, 0, 0.18, MARBLE_LIGHT);
          box(m.ashlar, f, s - 1, s + 1, plinth + 0.13 * h1, plinth + 0.13 * h1 + 0.2, 0, 0.55, MARBLE_LIGHT);
          box(m.ashlar, f, s - 1, s + 1, plinth + 0.13 * h1 + 0.2, plinth + 0.13 * h1 + 1.05, 0.45, 0.55, MARBLE_LIGHT);
          opening(m.plain, f, s - 0.6, s + 0.6, mid + 0.2 * h2, mid + 0.8 * h2, 0.04, GLASS, true);
        }
        for (let k = 0; k <= n; k++) {
          const s = Math.min(L - 0.3, Math.max(0.3, (k * L) / n));
          box(m.ashlar, f, s - 0.3, s + 0.3, plinth + 0.25, top - 0.6, 0, 0.15, MARBLE_LIGHT);
        }
      }
    }
    wall(m.ashlar, f, 0, L, plinth, top, MARBLE);
    // Imposta, cornisa y balaustrada.
    box(m.ashlar, f, 0, L, plinth - 0.15, plinth + 0.25, 0, 0.3, MARBLE_LIGHT);
    box(m.ashlar, f, 0, L, top - 0.6, top, 0, 0.6, MARBLE_LIGHT);
    box(m.ashlar, f, 0, L, top, top + 0.18, -0.35, 0.05, MARBLE_LIGHT);
    box(m.ashlar, f, 0, L, top + 0.95, top + 1.1, -0.35, 0.05, MARBLE_LIGHT);
    for (let s = 0.25; s < L - 0.1; s += 0.5) box(m.ashlar, f, s - 0.07, s + 0.07, top + 0.18, top + 0.95, -0.25, -0.05, MARBLE_LIGHT);
  }

  // Columnas del pórtico, repartidas a lo largo de la punta.
  const line = inset(ring, 0.55);
  const pts = [portico[0].i, ...portico.map((e) => e.i + 1)].map((k) => line[k % ring.length]);
  const total = pts.slice(1).reduce((s, p, k) => s + len2(pts[k], p), 0);
  const count = Math.max(3, Math.round(total / 2.2) + 1);
  for (let k = 0; k < count; k++) {
    let want = (k / (count - 1)) * total;
    let j = 0;
    while (j < pts.length - 2 && want > len2(pts[j], pts[j + 1])) {
      want -= len2(pts[j], pts[j + 1]);
      j++;
    }
    const [x, z] = lerp2(pts[j], pts[j + 1], Math.min(1, want / (len2(pts[j], pts[j + 1]) || 1)));
    lathe(m.ashlar, x, z, [[0.45, floorY], [0.45, floorY + 0.35], [0.34, floorY + 0.45], [0.31, beam - 0.5], [0.45, beam - 0.3], [0.52, beam]], 10, MARBLE_LIGHT);
  }

  cap(m.tile, ring, top - 0.05, TILE);

  // Frontones: sobre el cuerpo central de la plaza y sobre el pórtico (el del pórtico lleva la fecha MCMVII).
  const pediment = (f, s, t, w) => {
    box(m.ashlar, f, s - w / 2 - 0.3, s + w / 2 + 0.3, top, top + 1.1, t - 0.5, t + 0.3, MARBLE_LIGHT);
    slab(m.ashlar, f, [[s - w / 2, top + 1.1], [s + w / 2, top + 1.1], [s, top + 1.1 + w * 0.36]], t - 0.4, t + 0.25, MARBLE_LIGHT);
    box(m.ashlar, f, s - 0.6, s + 0.6, top + 1.3, top + 2.3, t + 0.25, t + 0.45, MARBLE);
  };
  const plaza = front(ring, [-64.4, 114.7]);
  pediment(plaza.f, plaza.len / 2, 0, 8);
  const tipA = portico[0].a;
  const tipB = portico.at(-1).b;
  const chord = len2(tipA, tipB);
  const along = [(tipB[0] - tipA[0]) / chord, (tipB[1] - tipA[1]) / chord];
  let normal = [along[1], -along[0]];
  if ((tip[0] - centre[0]) * normal[0] + (tip[1] - centre[1]) * normal[1] < 0) normal = [-along[1], along[0]];
  const bulge = Math.max(...pts.map((p) => (p[0] - tipA[0]) * normal[0] + (p[1] - tipA[1]) * normal[1]));
  pediment(frame(tipA, along, normal), chord / 2, bulge - 0.3, 6);

  // Cúpulas de zinc sobre las esquinas, con buhardillas; la del pórtico, con linterna y aguja.
  const dome = (hint, r, lantern) => {
    const d = len2(hint, centre);
    const cx = hint[0] + ((centre[0] - hint[0]) / d) * r * 2;
    const cz = hint[1] + ((centre[1] - hint[1]) / d) * r * 2;
    lathe(m.ashlar, cx, cz, [[r * 0.92, top - 0.2], [r * 0.92, top + 1.6], [r * 1.02, top + 1.7], [r * 1.02, top + 2], [r * 0.95, top + 2]], 20, MARBLE_LIGHT);
    const k = (r * 1.2) / 4.75;
    lathe(m.zinc, cx, cz, BELL.map(([rr, yy]) => [rr * r, top + 2 + yy * k]), 20, '#858d93', { ribs: 4 });
    for (let q = 0; q < 4; q++) {
      const a = Math.atan2(centre[0] - cx, centre[1] - cz) + Math.PI + (q * Math.PI) / 2;
      const dir = [Math.sin(a), Math.cos(a)];
      const f = frame([cx + dir[0] * r * 0.82, cz + dir[1] * r * 0.82], [dir[1], -dir[0]], dir);
      box(m.ashlar, f, -0.55, 0.55, top + 2.3, top + 3.9, -0.8, 0.35, MARBLE_LIGHT);
      slab(m.ashlar, f, [[-0.7, top + 3.9], [0.7, top + 3.9], [0, top + 4.5]], -0.8, 0.4, MARBLE_LIGHT);
      opening(m.plain, f, -0.35, 0.35, top + 2.5, top + 3.7, 0.37, GLASS, true);
    }
    const peak = top + 2 + 4.75 * k;
    if (lantern) {
      lathe(m.ashlar, cx, cz, [[0.9, peak - 0.6], [0.9, peak + 1.8], [1.15, peak + 1.9], [1.15, peak + 2.1], [0, peak + 2.1]], 10, MARBLE_LIGHT);
      lathe(m.zinc, cx, cz, [[1, peak + 2.1], [0.7, peak + 2.6], [0.3, peak + 2.9], [0.25, peak + 3.6], [0.05, peak + 5.6], [0, peak + 5.7]], 10, '#6f777c');
    } else {
      lathe(m.plain, cx, cz, [[r * 0.3, peak - 0.4], [r * 0.3, peak + 0.5], [0, peak + 0.5]], 12, IRON);
      lathe(m.plain, cx, cz, [[0.15, peak + 0.5], [0.04, peak + 1.7], [0, peak + 1.8]], 6, IRON);
    }
  };
  dome([-84, 93.8], 5, false);
  dome([-107.6, 132], 4.2, false);
  dome(tip, 4, true);
}

// Real Basílica de la Caridad (1893): templo de planta central con fachada de orden gigante
// corintio, arco de medio punto con medallón sobre la puerta, frontón curvo y gran cúpula
// gris claro sobre tambor con ventanas y linterna. Fachada a la calle de la Caridad.
function caridad(c, b) {
  const { m } = c;
  const { low, top } = buildingSpan(c.world, b);
  const base = low - 0.5;
  const H = top - low;
  const OCHRE = '#e8c992';
  const PLINTH = '#d9d0c1';
  const fr = front(b.p, [126.3, -352.9]);
  for (const e of edgesOf(b.p)) {
    if (e.len < 0.3) continue;
    const { f, len: L } = e;
    const isFront = fr.edges.includes(e.i);
    wall(m.ashlar, f, 0, L, base, low + 1.1, PLINTH);
    wall(m.plain, f, 0, L, low + 1.1, top, OCHRE);
    box(m.plain, f, 0, L, top - 1.7, top - 0.5, 0, isFront ? 1.15 : 0.15, WHITE);
    box(m.plain, f, 0, L, top - 0.5, top, 0, isFront ? 1.5 : 0.6, WHITE);
    box(m.plain, f, 0, L, top, top + 0.9, -0.3, 0, WHITE);
    if (isFront || L < 6) continue;
    box(m.plain, f, 0, L, low + 0.45 * H, low + 0.45 * H + 0.35, 0, 0.2, WHITE);
    box(m.plain, f, 0, 0.9, low + 1.1, top - 1.7, 0, 0.12, WHITE);
    box(m.plain, f, L - 0.9, L, low + 1.1, top - 1.7, 0, 0.12, WHITE);
    if (L > 12) {
      for (const k of [0.3, 0.7]) {
        const s = k * L;
        wall(m.plain, f, s - 1.2, s + 1.2, low + 0.5 * H, top - 2.4, '#dcbc86', 0.03);
        for (const [s0, s1, y0, y1] of [[s - 1.4, s - 1.2, low + 0.5 * H, top - 2.2], [s + 1.2, s + 1.4, low + 0.5 * H, top - 2.2], [s - 1.4, s + 1.4, top - 2.4, top - 2.2]]) {
          box(m.plain, f, s0, s1, y0, y1, 0, 0.1, WHITE);
        }
        disc(m.plain, f, s, low + 0.37 * H, 0.25, 0.03, '#4a4038', 8);
      }
    }
  }
  // Fachada: seis columnas sobre pedestal, puerta, arco con medallón y frontón curvo.
  const { f, len: L } = fr;
  const sc = L / 2;
  // Las columnas arrancan sobre pedestales altos, por encima del coche.
  const colBase = Math.max(c.ground(...fr.a), c.ground(...fr.b)) + 2.1;
  const capY = top - 1.7;
  for (const s of [1.1, 3.3, 5.5, L - 5.5, L - 3.3, L - 1.1]) {
    box(m.ashlar, f, s - 0.75, s + 0.75, base, colBase, 0, 0.12, PLINTH);
    const [x, , z] = f.at(s, 0, 0.62);
    lathe(m.plain, x, z, [[0.62, colBase], [0.62, colBase + 0.3], [0.52, colBase + 0.4], [0.47, capY - 0.5], [0.62, capY - 0.2], [0.72, capY]], 12, WHITE, { ribs: 6 });
  }
  opening(m.plain, f, sc - 1.4, sc + 1.4, low + 0.3, low + 0.44 * H, 0.05, '#5b3a24');
  for (const s of [sc - 1.8, sc + 1.4]) box(m.plain, f, s, s + 0.4, low + 0.3, low + 0.44 * H, 0, 0.12, WHITE);
  box(m.plain, f, sc - 2.1, sc + 2.1, low + 0.44 * H, low + 0.48 * H, 0, 0.35, WHITE);
  const yA = low + 0.54 * H;
  arch(m.plain, f, sc, yA, 2.9, 3.4, 0, 0.25, WHITE, 14);
  for (const s of [sc - 3.4, sc + 2.9]) box(m.plain, f, s, s + 0.5, low + 1.1, yA, 0, 0.12, WHITE);
  const yM = low + 0.65 * H;
  arch(m.plain, f, sc, yM, 1.2, 1.75, 0, 0.25, WHITE, 16, true);
  disc(m.plain, f, sc, yM, 1.2, 0.1, '#ecdcb9');
  box(m.plain, f, sc - 0.35, sc + 0.35, yM - 0.5, yM + 0.4, 0, 0.3, WHITE);
  const rL = 0.3 * L;
  arch(m.plain, f, sc, top, rL - 0.8, rL, -0.4, 1.3, WHITE, 16);
  const tymp = Array.from({ length: 17 }, (_, k) => f.at(sc + Math.cos((k / 16) * Math.PI) * (rL - 0.8), top + Math.sin((k / 16) * Math.PI) * (rL - 0.8), 0.3));
  for (let k = 0; k < 16; k++) c.m.plain.tri(f.at(sc, top, 0.3), tymp[k], tymp[k + 1], OCHRE);
  cap(m.plain, b.p, top - 0.05, '#bdb6aa');

  // Cúpula sobre tambor con ventanas y pilastras, linterna y cruz.
  const [cx, cz] = centroid(b.p);
  const R = Math.min(10, ringDistance(cx, cz, b.p) - 1.2);
  const DRUM = '#cfd3d8';
  lathe(m.plain, cx, cz, [[R, top - 0.5], [R, top + 3.6]], 24, DRUM);
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    const dir = [Math.sin(a), Math.cos(a)];
    const fd = frame([cx + dir[0] * R, cz + dir[1] * R], [dir[1], -dir[0]], dir);
    if (k % 2) box(m.plain, fd, -0.35, 0.35, top - 0.5, top + 3.6, -0.1, 0.25, WHITE);
    else {
      opening(m.plain, fd, -0.6, 0.6, top + 0.7, top + 3, 0.08, GLASS, true);
      arch(m.plain, fd, 0, top + 2.4, 0.6, 0.85, 0, 0.12, WHITE, 8);
    }
  }
  lathe(m.plain, cx, cz, [[R, top + 3.6], [R + 0.5, top + 3.8], [R + 0.5, top + 4.3], [R * 0.96, top + 4.3]], 24, WHITE);
  const DOME = [[1, 0], [0.98, 0.2], [0.92, 0.4], [0.8, 0.58], [0.62, 0.72], [0.4, 0.8], [0.18, 0.83]];
  const r = R * 0.96;
  lathe(m.zinc, cx, cz, DOME.map(([u, v]) => [u * r, top + 4.3 + v * r]), 24, '#dde1e5', { ribs: 8 });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * Math.PI) / 4;
    const dir = [Math.sin(a), Math.cos(a)];
    const rr = r * 0.95;
    const fd = frame([cx + dir[0] * rr, cz + dir[1] * rr], [dir[1], -dir[0]], dir);
    arch(m.plain, fd, 0, top + 4.3 + r * 0.28, 0.3, 0.5, -0.3, 0.15, WHITE, 10, true);
    disc(m.plain, fd, 0, top + 4.3 + r * 0.28, 0.3, 0.05, GLASS, 10);
  }
  const yT = top + 4.3 + 0.83 * r - 0.4;
  lathe(m.plain, cx, cz, [[1.7, yT], [1.7, yT + 2.6]], 12, WHITE);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const dir = [Math.sin(a), Math.cos(a)];
    opening(m.plain, frame([cx + dir[0] * 1.7, cz + dir[1] * 1.7], [dir[1], -dir[0]], dir), -0.35, 0.35, yT + 0.5, yT + 2.1, 0.04, GLASS, true);
  }
  lathe(m.zinc, cx, cz, [[1.95, yT + 2.6], [1.95, yT + 2.9], [1.5, yT + 3.4], [0.7, yT + 3.9], [0.25, yT + 4.3], [0.25, yT + 4.8], [0, yT + 4.9]], 12, '#e3e5e8');
  const fc = frame([cx, cz], fr.along, fr.out);
  box(m.plain, fc, -0.08, 0.08, yT + 4.9, yT + 6.4, -0.08, 0.08, IRON);
  box(m.plain, fc, -0.45, 0.45, yT + 5.75, yT + 5.9, -0.08, 0.08, IRON);
}

// Fachada de ladrillo de Santa María de Gracia, según la foto: cuerpo central con frontón
// curvo, cruz y pináculos, cuerpos laterales con volutas, tres puertas y hornacinas.
function graciaFacade(c, F, W, H, g) {
  const { m } = c;
  const BRICK = '#f2a07f';
  const DARK = '#dc8a6a';
  const DOOR = '#2e4a3b';
  const HALF = [[0, 1], [0.42, 1], [0.44, 0.96], [0.48, 0.92], [0.54, 0.89], [0.6, 0.85], [0.68, 0.8], [0.78, 0.77], [0.9, 0.755], [1, 0.75]];
  slab(m.brick, F, silhouette(HALF, W, H, g), -0.7, 0, BRICK);
  const y = (v) => g + v * H;
  box(m.brick, F, 0, W, y(0.62), y(0.66), 0, 0.35, DARK);
  box(m.brick, F, 0.27 * W, 0.73 * W, y(0.865), y(0.89), 0, 0.3, DARK);
  box(m.brick, F, 0.29 * W, 0.71 * W, y(1) - 0.4, y(1), 0, 0.25, DARK);
  for (const [a, b] of [[0, 0.04], [0.21, 0.26], [0.28, 0.33], [0.67, 0.72], [0.74, 0.79], [0.96, 1]]) {
    box(m.brick, F, a * W, b * W, g - 0.6, y(0.62), 0, 0.1, DARK);
    if (a === 0.28 || a === 0.67) box(m.brick, F, a * W, b * W, y(0.66), y(0.865), 0, 0.1, DARK);
  }
  opening(m.plain, F, 0.44 * W, 0.56 * W, g, y(0.26), 0.04, DOOR);
  for (const [a, b] of [[0.35, 0.39], [0.61, 0.65]]) box(m.plain, F, a * W, b * W, y(0.05), y(0.42), 0, 0.06, CREAM);
  box(m.plain, F, 0.42 * W, 0.58 * W, y(0.26), y(0.29), 0, 0.08, CREAM);
  for (const s of [0.15, 0.85]) {
    opening(m.plain, F, (s - 0.045) * W, (s + 0.045) * W, g, y(0.25), 0.04, DOOR, true);
    arch(m.brick, F, s * W, y(0.25) - 0.045 * W, 0.045 * W, 0.045 * W + 0.5, 0, 0.12, DARK, 8);
    opening(m.plain, F, (s - 0.035) * W, (s + 0.035) * W, y(0.33), y(0.42), 0.07, GLASS);
    box(m.plain, F, (s - 0.045) * W, (s + 0.045) * W, y(0.32), y(0.43), 0, 0.06, CREAM);
  }
  for (const s of [0.27, 0.73]) opening(m.plain, F, s * W - 0.4, s * W + 0.4, y(0.15), y(0.22), 0.12, CREAM, true);
  opening(m.plain, F, 0.465 * W, 0.535 * W, y(0.36), y(0.46), 0.04, GLASS);
  const [x, , z] = F.at(0.5 * W, 0, 0.3);
  lathe(m.plain, x, z, [[0.4, y(0.53)], [0.35, y(0.6)], [0.25, y(0.64)], [0.2, y(0.66)], [0, y(0.67)]], 8, CREAM);
  for (const s of [0.33, 0.4, 0.6, 0.67]) {
    const [px, , pz] = F.at(s * W, 0, -0.3);
    lathe(m.plain, px, pz, [[0.4, y(1)], [0.4, y(1) + 0.3], [0.3, y(1) + 0.6], [0.1, y(1) + 0.9], [0, y(1) + 1]], 8, CREAM);
  }
  box(m.plain, F, 0.45 * W, 0.55 * W, y(1), y(1) + 0.6, -0.4, 0.15, CREAM);
  box(m.plain, F, 0.5 * W - 0.17, 0.5 * W + 0.17, y(1) + 0.6, y(1) + 3.2, -0.2, 0.15, CREAM);
  box(m.plain, F, 0.5 * W - 0.75, 0.5 * W + 0.75, y(1) + 2.2, y(1) + 2.55, -0.2, 0.15, CREAM);
}

// Iglesia de Santa María de Gracia: fachada a la calle del Aire, nave alta con tejado a dos
// aguas y cúpula en el crucero; el resto de la manzana, dependencias más bajas.
function gracia(c, b) {
  const { m, ground } = c;
  const { low, top } = buildingSpan(c.world, b);
  const base = low - 0.5;
  const ring = b.p;
  const fr = front(ring, [-79, -97.3]);
  const W = Math.min(30, fr.len - 2);
  const s0 = (fr.len - W) / 2;
  const F = frame(xz(fr.f.at(s0, 0, 0)), fr.along, fr.out);
  const g = Math.min(ground(...xz(F.at(0, 0, 0))), ground(...xz(F.at(W, 0, 0))));
  const H = top - g + 5;
  const annex = low + 0.6 * (top - low);
  for (const e of edgesOf(ring)) {
    if (e.len < 0.05) continue;
    let pieces = [[0, e.len]];
    if (fr.edges.includes(e.i)) {
      const sa = (e.a[0] - fr.a[0]) * fr.along[0] + (e.a[1] - fr.a[1]) * fr.along[1];
      pieces = [[0, s0 - sa], [s0 + W - sa, e.len]].map(([p, q]) => [Math.max(0, p), Math.min(e.len, q)]).filter(([p, q]) => q - p > 0.05);
    }
    for (const [p, q] of pieces) {
      wall(m.plain, e.f, p, q, base, annex, STUCCO);
      box(m.plain, e.f, p, q, annex - 0.4, annex, 0, 0.3, WHITE);
    }
    if (e.len > 8 && !fr.edges.includes(e.i)) {
      for (let s = 4; s < e.len - 3; s += 7) opening(m.plain, e.f, s - 0.7, s + 0.7, annex - 4.2, annex - 1.4, 0.04, GLASS, true);
    }
  }
  cap(m.plain, ring, annex, '#c9bea8');
  graciaFacade(c, F, W, H, g);

  // Nave: rectángulo tras la fachada, tan largo como quepa en la huella.
  const NW = 0.42 * W;
  const inward = [-fr.out[0], -fr.out[1]];
  const [ox, , oz] = F.at(W / 2, 0, -0.7);
  const at = (side, d) => [ox + fr.along[0] * side + inward[0] * d, oz + fr.along[1] * side + inward[1] * d];
  const fits = (p) => pointInRing(p[0], p[1], ring) && ringDistance(p[0], p[1], ring) > 0.8;
  let NL = 55;
  while (NL > 15 && ![at(-NW / 2, NL), at(NW / 2, NL), at(-NW / 2, NL * 0.75 + NW / 2), at(NW / 2, NL * 0.75 + NW / 2)].every(fits)) NL -= 1;
  const nave = [at(-NW / 2, 0), at(NW / 2, 0), at(NW / 2, NL), at(-NW / 2, NL)];
  for (const e of edgesOf(nave).slice(1)) {
    wall(m.plain, e.f, 0, e.len, annex, top, STUCCO);
    if (e.len > 10) for (let s = 3; s < e.len - 2; s += 5) opening(m.plain, e.f, s - 0.6, s + 0.6, annex + 1, top - 1, 0.04, GLASS, true);
  }
  const ridge = top + 0.28 * NW;
  pitched(m.tile, m.plain, nave, at(0, 0), at(0, NL), top, top, ridge, TILE, STUCCO);
  const [dx, dz] = at(0, NL * 0.75);
  const r = NW / 2 - 0.4;
  lathe(m.plain, dx, dz, [[r, top], [r, ridge + 2.5], [r + 0.3, ridge + 2.7], [r + 0.3, ridge + 3]], 8, STUCCO, { turn: Math.PI / 8 });
  lathe(m.tile, dx, dz, [[r, 0], [0.95 * r, 0.3 * r], [0.8 * r, 0.6 * r], [0.55 * r, 0.85 * r], [0.25 * r, 0.97 * r], [0, r]].map(([u, v]) => [u, ridge + 3 + v * 0.9]), 16, '#a8603f', { ribs: 8 });
  const yL = ridge + 3 + r * 0.9;
  lathe(m.plain, dx, dz, [[0.9, yL - 0.3], [0.9, yL + 1.5], [1.1, yL + 1.6], [0.4, yL + 2.3], [0, yL + 2.5]], 8, STUCCO);
}

// Iglesia del Carmen, según la foto: fachada de ladrillo con frontón curvo, espadaña con reloj
// y campana, pórtico de tres arcos tras una verja sobre zócalo de piedra, balcones de hierro
// y hornacina con la Virgen. La nave detrás es supuesta.
function carmen(c) {
  const { m, ground, world } = c;
  const ring = carmenFootprint();
  const [mx, mz] = centroid(ring);
  if (world.buildingAt(mx, mz)) return;
  const u = CARMEN.along;
  const F = frame(ring[1], [u[1], -u[0]], u);
  const W = CARMEN.t1 - CARMEN.t0;
  const H = W / 0.95;
  const g = Math.min(ground(...ring[1]), ground(...ring[2]));
  const base = Math.min(...ring.map((p) => ground(...p))) - 0.5;
  const BRICK = '#ecbb8f';
  const DARK = '#d6a275';
  const y = (v) => g + v * H;

  // Nave detrás de la fachada, con la cubierta por debajo del remate.
  const nave = [ring[0], lerp2(ring[0], ring[1], 1 - 0.7 / len2(ring[0], ring[1])), lerp2(ring[3], ring[2], 1 - 0.7 / len2(ring[3], ring[2])), ring[3]];
  pitched(m.tile, m.plain, nave, lerp2(nave[0], nave[3], 0.5), lerp2(nave[1], nave[2], 0.5), base, y(0.7), y(0.93), TILE, STUCCO);
  for (const e of edgesOf(nave)) {
    if (e.len < 30) continue;
    for (let s = 4; s < e.len - 3; s += 6) opening(m.plain, e.f, s - 0.6, s + 0.6, y(0.38), y(0.6), 0.04, GLASS, true);
  }

  const HALF = [[0, 1], [0.2, 1], [0.3, 0.98], [0.45, 0.95], [0.6, 0.89], [0.64, 0.86], [0.7, 0.8], [0.8, 0.74], [0.9, 0.71], [1, 0.69]];
  slab(m.brick, F, silhouette(HALF, W, H, g), -0.7, 0, BRICK);
  box(m.ashlar, F, 0, W, g - 0.6, g + 1.1, -0.2, 0.1, '#c9c2b5');
  for (const s of [0.03, 0.31, 0.97]) {
    box(m.ashlar, F, s * W - 0.35, s * W + 0.35, g - 0.6, y(0.27), -0.2, 0.12, '#cfc8bb');
    const [px, , pz] = F.at(s * W, 0, -0.04);
    lathe(m.ashlar, px, pz, [[0.3, y(0.27)], [0.3, y(0.27) + 0.1], [0.25, y(0.27) + 0.25], [0.18, y(0.27) + 0.45], [0, y(0.27) + 0.55]], 8, '#d8d2c6');
  }
  for (const s of [0.2, 0.5, 0.8]) {
    opening(m.plain, F, (s - 0.1) * W, (s + 0.1) * W, g + 1.1, y(0.36), 0.02, '#3a2f28', true);
    arch(m.brick, F, s * W, y(0.36) - 0.1 * W, 0.1 * W, 0.1 * W + 0.45, 0, 0.12, DARK, 10);
  }
  for (let s = 0.06 * W; s <= 0.94 * W; s += 0.25) box(m.plain, F, s - 0.025, s + 0.025, g + 1.1, g + 2.6, 0.04, 0.09, IRON);
  box(m.plain, F, 0.06 * W, 0.94 * W, g + 2.55, g + 2.65, 0.03, 0.1, IRON);
  box(m.brick, F, 0, W, y(0.395), y(0.415), 0, 0.18, DARK);
  box(m.brick, F, 0, W, y(0.66), y(0.69), 0, 0.3, DARK);
  for (const s of [0.13, 0.31, 0.69, 0.87]) {
    box(m.plain, F, s * W - 0.75, s * W + 0.75, y(0.44) - 0.15, y(0.56) + 0.15, 0, 0.06, WHITE);
    opening(m.plain, F, s * W - 0.55, s * W + 0.55, y(0.44), y(0.56), 0.07, GLASS);
    if (s === 0.31 || s === 0.69) {
      box(m.plain, F, s * W - 0.8, s * W + 0.8, y(0.43), y(0.43) + 0.1, 0, 0.5, IRON);
      box(m.plain, F, s * W - 0.8, s * W + 0.8, y(0.43) + 0.95, y(0.43) + 1.05, 0.44, 0.5, IRON);
      for (let b = -0.75; b <= 0.76; b += 0.25) box(m.plain, F, s * W + b - 0.02, s * W + b + 0.02, y(0.43) + 0.1, y(0.43) + 0.95, 0.45, 0.49, IRON);
    }
  }
  opening(m.plain, F, 0.45 * W, 0.55 * W, y(0.44), y(0.58), 0.04, CREAM, true);
  const [vx, , vz] = F.at(0.5 * W, 0, 0.25);
  lathe(m.plain, vx, vz, [[0.3, y(0.45)], [0.25, y(0.5)], [0.15, y(0.53)], [0.12, y(0.55)], [0, y(0.56)]], 8, '#4a4440');
  box(m.plain, F, 0.5 * W - 1, 0.5 * W + 1, y(0.7) - 0.15, y(0.86) + 0.15, 0, 0.06, WHITE);
  opening(m.plain, F, 0.5 * W - 0.8, 0.5 * W + 0.8, y(0.7), y(0.86), 0.07, GLASS);
  for (const s of [0.3, 0.7]) slab(m.brick, F, [[s * W - 0.5, y(0.78)], [s * W, y(0.78) + 0.55], [s * W + 0.5, y(0.78)], [s * W, y(0.78) - 0.55]], 0, 0.12, DARK);

  // Espadaña con reloj, campanario de hierro y cruz.
  const top = y(1);
  box(m.brick, F, 0.5 * W - 1.1, 0.5 * W + 1.1, top - 0.6, top + 1.4, -1, 0.05, BRICK);
  disc(m.plain, F, 0.5 * W, top + 0.5, 0.55, 0.08, '#f4f1ea');
  disc(m.plain, F, 0.5 * W, top + 0.5, 0.08, 0.1, IRON, 6);
  for (const ds of [-0.65, 0.65]) {
    for (const dt of [-0.85, -0.1]) box(m.plain, F, 0.5 * W + ds - 0.04, 0.5 * W + ds + 0.04, top + 1.4, top + 3, dt - 0.04, dt + 0.04, IRON);
  }
  const [bx, , bz] = F.at(0.5 * W, 0, -0.475);
  lathe(m.plain, bx, bz, [[0.4, top + 1.6], [0.35, top + 2], [0.2, top + 2.5], [0, top + 2.6]], 8, '#6b5a3a');
  lathe(m.plain, bx, bz, [[0.95, top + 3], [0.5, top + 3.5], [0, top + 3.8]], 4, WHITE, { turn: Math.atan2(u[1], -u[0]) + Math.PI / 4 });
  box(m.plain, F, 0.5 * W - 0.05, 0.5 * W + 0.05, top + 3.7, top + 4.8, -0.53, -0.43, IRON);
  box(m.plain, F, 0.5 * W - 0.35, 0.5 * W + 0.35, top + 4.35, top + 4.45, -0.53, -0.43, IRON);

  // Sin huella en el mapa: el contorno frena el coche con obstáculos.
  for (const e of edgesOf(ring)) {
    for (let s = 0; s < e.len; s += 1.4) {
      const [x, , z] = e.f.at(s, 0, -0.8);
      if (!world.onRoad(x, z)) world.addObstacle(x, z, 0.9);
    }
  }
}

// Parroquia de San Antonio María Claret: sin foto. Nave de una planta con tejado a dos aguas,
// hastial con puerta, marquesina, rosetón y cruz, y torre campanario en la esquina. Inventado.
function claret(c, b) {
  const { m } = c;
  const { low, top } = buildingSpan(c.world, b);
  const base = low - 0.5;
  const ring = b.p;
  const fr = front(ring, [-421, -340.9]);
  const inward = [-fr.out[0], -fr.out[1]];
  const ridge = top + 4;
  pitched(m.tile, m.plain, ring, fr.mid, [fr.mid[0] + inward[0] * 10, fr.mid[1] + inward[1] * 10], base, top, ridge, TILE, STUCCO);
  for (const e of edgesOf(ring)) {
    wall(m.ashlar, e.f, 0, e.len, base, low + 1, '#c4bdb0', 0.03);
    if (e.len > 30) for (let s = 4; s < e.len - 3; s += 4.5) opening(m.plain, e.f, s - 0.45, s + 0.45, low + 2.5, top - 1, 0.04, GLASS, true);
  }
  const { f, len: L } = fr;
  const sc = L / 2;
  opening(m.plain, f, sc - 1.3, sc + 1.3, low + 0.2, low + 4, 0.04, '#5b3a24');
  box(m.plain, f, sc - 2.2, sc + 2.2, low + 4.2, low + 4.5, 0, 1.2, WHITE);
  arch(m.plain, f, sc, top + 0.4, 1.6, 2.1, 0, 0.15, WHITE, 16, true);
  disc(m.plain, f, sc, top + 0.4, 1.6, 0.05, '#3e4f66');
  box(m.plain, f, sc - 0.1, sc + 0.1, ridge - 0.2, ridge + 2, -0.1, 0.1, WHITE);
  box(m.plain, f, sc - 0.6, sc + 0.6, ridge + 1.2, ridge + 1.4, -0.1, 0.1, WHITE);

  // Torre en la esquina del frente más cercana a la calle del Horno.
  const atStart = len2(fr.a, [-412.2, -334.1]) < len2(fr.b, [-412.2, -334.1]);
  const s0 = atStart ? 0.4 : L - 5;
  const T = frame(xz(f.at(s0, 0, -0.3)), fr.along, fr.out);
  const tTop = low + 20;
  const BRICK = '#c47b57';
  box(m.brick, T, 0, 4.6, base, tTop, -4.6, 0, BRICK);
  box(m.brick, T, -0.2, 4.8, tTop, tTop + 0.4, -4.8, 0.2, '#b06a48');
  const [cx, cz] = [T.at(2.3, 0, -2.3)[0], T.at(2.3, 0, -2.3)[2]];
  const faces = [[fr.along, fr.out], [fr.out, [-fr.along[0], -fr.along[1]]], [[-fr.along[0], -fr.along[1]], inward], [inward, fr.along]];
  for (const [al, out] of faces) {
    const fx = frame([cx - al[0] * 2.3 + out[0] * 2.3, cz - al[1] * 2.3 + out[1] * 2.3], al, out);
    opening(m.plain, fx, 1.6, 3, tTop - 4.2, tTop - 0.8, 0.04, '#25282b', true);
    arch(m.brick, fx, 2.3, tTop - 1.5, 0.7, 1.05, 0, 0.12, '#b06a48', 8);
    box(m.brick, fx, -0.2, 4.8, tTop - 5, tTop - 4.7, 0, 0.2, '#b06a48');
  }
  lathe(m.tile, cx, cz, [[2.3 * Math.SQRT2 + 0.4, tTop + 0.4], [0, tTop + 4]], 4, TILE, { turn: Math.atan2(fr.along[0] + fr.out[0], fr.along[1] + fr.out[1]) });
  const fc = frame([cx, cz], fr.along, fr.out);
  box(m.plain, fc, -0.08, 0.08, tTop + 3.8, tTop + 5.8, -0.08, 0.08, IRON);
  box(m.plain, fc, -0.5, 0.5, tTop + 5, tTop + 5.15, -0.08, 0.08, IRON);
}

// Catedral de Santa María la Vieja: ruina sin cubierta junto al Teatro Romano. Muros de
// mampostería de altura irregular que siguen la ladera, arquerías rotas de la nave y la
// portada neorrománica de la foto (arquivoltas, verja, ventana y frisos de arquillos).
function cathedral(c, b) {
  const { m, ground } = c;
  const ring = b.p;
  const fr = front(ring, [27.5, 107.4]);
  const inner = inset(ring, 1.1);
  const tall = Math.min(b.h, 10);
  const SAND = '#cbb99c';
  const STONE = '#b9a487';
  for (const e of edgesOf(ring)) {
    if (e.len < 0.05 || fr.edges.includes(e.i)) continue;
    const ia = inner[e.i];
    const ib = inner[(e.i + 1) % ring.length];
    const n = Math.ceil(e.len / 2.2);
    const pt = (k) => {
      const p = lerp2(e.a, e.b, k / n);
      const q = lerp2(ia, ib, k / n);
      const gr = ground(...p);
      return { p, q, low: gr - 0.6, high: gr + tall * (0.45 + 0.55 * noise(p[0], p[1])) };
    };
    let prev = pt(0);
    for (let k = 1; k <= n; k++) {
      const next = pt(k);
      for (const side of ['p', 'q']) {
        const a = prev[side];
        const d = next[side];
        quad(m.rubble, [a[0], prev.low, a[1]], [d[0], next.low, d[1]], [d[0], next.high, d[1]], [a[0], prev.high, a[1]], STONE);
      }
      quad(m.rubble, [prev.p[0], prev.high, prev.p[1]], [next.p[0], next.high, next.p[1]], [next.q[0], next.high, next.q[1]], [prev.q[0], prev.high, prev.q[1]], SAND);
      prev = next;
    }
  }

  // Portada: cuerpo bajo con arquivoltas y torre con ventana y friso de arquillos.
  const { f, len: L } = fr;
  const g = Math.min(ground(...fr.a), ground(...fr.b));
  const sc = L / 2;
  const yc = g + 3.4;
  const crown = g + 17;
  box(m.ashlar, f, 0, L, g - 0.6, g + 8, -3.4, 0, SAND);
  box(m.ashlar, f, 0, L, g + 8, g + 8.45, -3.4, 0.45, SAND);
  for (let s = 0.4; s < L; s += 0.75) box(m.ashlar, f, s - 0.15, s + 0.15, g + 7.6, g + 8, 0, 0.3, '#bba98c');
  opening(m.plain, f, sc - 1.2, sc + 1.2, g + 0.2, yc + 1.2, 0.03, '#2a2622', true);
  for (let s = sc - 1.1; s <= sc + 1.1; s += 0.2) {
    const h = Math.sqrt(Math.max(0, 1.44 - (s - sc) ** 2));
    box(m.plain, f, s - 0.025, s + 0.025, g + 0.2, yc + h - 0.05, 0.04, 0.07, IRON);
  }
  for (let k = 0; k < 4; k++) {
    const r0 = 1.2 + 0.42 * k;
    arch(m.ashlar, f, sc, yc, r0, r0 + 0.42, 0, 0.06 + 0.03 * (3 - k), k % 2 ? '#bfae91' : SAND, 12);
    for (const side of [-1, 1]) {
      const [x, , z] = f.at(sc + side * (r0 + 0.21), 0, -0.05);
      lathe(m.ashlar, x, z, [[0.16, g + 0.2], [0.16, yc - 0.3], [0.24, yc - 0.1], [0.24, yc]], 8, '#bfae91');
    }
  }
  arch(m.ashlar, f, sc, yc, 2.9, 3.25, 0, 0.12, '#c4b294', 14);
  box(m.ashlar, f, 0.3, L - 0.3, g + 8.45, crown, -3.1, 0, SAND);
  opening(m.plain, f, sc - 0.55, sc + 0.55, g + 10.6, g + 12.6, 0.03, '#3b3a38', true);
  arch(m.ashlar, f, sc, g + 12.05, 0.55, 0.85, 0, 0.1, '#c4b294', 8);
  const n = Math.floor((L - 0.6) / 0.85);
  for (let k = 0; k < n; k++) {
    const s = 0.3 + ((k + 0.5) * (L - 0.6)) / n;
    opening(m.plain, f, s - 0.3, s + 0.3, crown - 2.2, crown - 1.1, 0.02, '#a9987c', true);
    box(m.ashlar, f, s + 0.32, s + 0.5, crown - 1.5, crown - 1.1, 0, 0.2, '#bba98c');
  }
  box(m.ashlar, f, 0.1, L - 0.1, crown - 0.7, crown, -3.3, 0.35, SAND);

  // Arquerías de la nave, hacia el interior desde la portada; algunos arcos caídos.
  const inward = [-fr.out[0], -fr.out[1]];
  const [ox, , oz] = f.at(sc, 0, -4.6);
  for (const side of [-1, 1]) {
    const origin = [ox + fr.along[0] * side * 4.5, oz + fr.along[1] * side * 4.5];
    const A = frame(origin, inward, fr.along);
    const pier = [];
    for (let k = 0; k < 5; k++) {
      const [x, , z] = A.at(k * 4.6, 0, 0);
      if (!pointInRing(x, z, ring) || ringDistance(x, z, ring) < 1.2) break;
      const gr = ground(x, z);
      pier.push(gr);
      box(m.ashlar, A, k * 4.6 - 0.55, k * 4.6 + 0.55, gr - 0.5, gr + 5.2 - (k % 2) * 0.8, -0.55, 0.55, SAND);
    }
    for (let k = 0; k < pier.length - 1; k++) {
      if ((side > 0 && k === 2) || (side < 0 && k === 3)) continue;
      arch(m.ashlar, A, (k + 0.5) * 4.6, Math.min(pier[k], pier[k + 1]) + 4.4, 1.75, 2.35, -0.5, 0.5, '#c2b08f', 10);
    }
  }
}

const BUILDERS = { palace, caridad, claret, gracia, cathedral };

// Edificios que dibuja este módulo en lugar de city.js; su colisión sigue siendo la huella.
export function landmarkBuildings(world) {
  return new Set(Object.values(SITES).map((p) => siteIndex(world, p)).filter((i) => i >= 0));
}

// Los modelados aquí frenan aunque el mapa meta una calle peatonal dentro de su huella.
export function solidLandmarks(world) {
  for (const i of landmarkBuildings(world)) world.data.buildings[i].solid = true;
}

// Edificios cuya foto de fachada no debe pegarse: los modelados aquí y la manzana 402,
// cuya foto de la iglesia del Carmen está en una calle equivocada (la iglesia va aparte).
export function photoFree(world) {
  const set = landmarkBuildings(world);
  const block = siteIndex(world, CARMEN_BLOCK);
  if (block >= 0) set.add(block);
  return set;
}

export function buildLandmarks(world) {
  const maps = textures();
  const m = { plain: mesher(1), ashlar: mesher(1.8), brick: mesher(1.2), rubble: mesher(3), zinc: mesher(1.2), tile: mesher(2) };
  const ground = (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT);
  const c = { world, m, ground };
  const total = () => Object.values(m).reduce((s, out) => s + out.triangles(), 0);
  const triangles = {};
  const run = (name, make) => {
    const before = total();
    make();
    triangles[name] = total() - before;
  };
  for (const [name, point] of Object.entries(SITES)) {
    const i = siteIndex(world, point);
    if (i >= 0) run(name, () => BUILDERS[name](c, world.data.buildings[i]));
  }
  run('carmen', () => carmen(c));
  const group = new THREE.Group();
  group.name = 'landmarks';
  group.userData.triangles = triangles;
  for (const [key, out] of Object.entries(m)) {
    if (!out.triangles()) continue;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[key] ?? null, side: THREE.DoubleSide });
    group.add(Object.assign(new THREE.Mesh(out.geometry(), material), { name: key }));
  }
  return group;
}
