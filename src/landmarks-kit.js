// Piezas de geometría para los edificios singulares. Todo acaba fusionado en pocas mallas
// con color por vértice; las texturas de lienzo solo se crean si hay navegador.
import * as THREE from '../vendor/three.module.js';

const tone = new THREE.Color();

function faceNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const len = Math.hypot(...n) || 1;
  return n.map((v) => v / len);
}

// Coordenadas de textura en metros ancladas al mundo: las paredes usan su dirección
// horizontal y la altura; los suelos y tejados, x y z.
function planar(p, n) {
  if (Math.abs(n[1]) > 0.7) return [p[0], p[2]];
  const len = Math.hypot(n[0], n[2]) || 1;
  return [(p[0] * -n[2] + p[2] * n[0]) / len, p[1]];
}

// Acumula triángulos. scale: metros que cubre una repetición de la textura.
export function mesher(scale = 1) {
  const position = [];
  const normal = [];
  const color = [];
  const uv = [];
  return {
    // Puntos [x, y, z]; uvs en metros y normales por vértice son opcionales.
    tri(a, b, c, col, uvs, normals) {
      let n = faceNormal(a, b, c);
      let pts = [a, b, c];
      if (normals) {
        // Con normales suaves, el orden debe mirar hacia ellas para que DoubleSide no las invierta.
        if (n[0] * normals[0][0] + n[1] * normals[0][1] + n[2] * normals[0][2] < 0) {
          pts = [a, c, b];
          normals = [normals[0], normals[2], normals[1]];
          if (uvs) uvs = [uvs[0], uvs[2], uvs[1]];
        }
      }
      tone.set(col);
      pts.forEach((p, k) => {
        const nk = normals ? normals[k] : n;
        const [u, v] = uvs ? uvs[k] : planar(p, n);
        position.push(p[0], p[1], p[2]);
        normal.push(nk[0], nk[1], nk[2]);
        color.push(tone.r, tone.g, tone.b);
        uv.push(u / scale, v / scale);
      });
    },
    triangles: () => position.length / 9,
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return geometry;
    },
  };
}

// Cuadrilátero con las esquinas en orden alrededor del borde.
export function quad(m, a, b, c, d, col) {
  m.tri(a, b, c, col);
  m.tri(a, c, d, col);
}

// Barra de sección cuadrada entre dos puntos [x, y, z].
export function beam(m, p, q, half, col) {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(d);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize().multiplyScalar(half);
  const v = d.clone().cross(u).normalize().multiplyScalar(half);
  const corner = (o, a, b) => [o[0] + u.x * a + v.x * b, o[1] + u.y * a + v.y * b, o[2] + u.z * a + v.z * b];
  const around = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  around.forEach(([a, b], i) => {
    const [c, e] = around[(i + 1) % 4];
    quad(m, corner(p, a, b), corner(p, c, e), corner(q, c, e), corner(q, a, b), col);
  });
}

// Polígono convexo en abanico.
export function fan(m, points, col) {
  for (let i = 1; i < points.length - 1; i++) m.tri(points[0], points[i], points[i + 1], col);
}

export const shade = (col, f) => new THREE.Color(col).multiplyScalar(f);

// Sistema local de un frente: s a lo largo, y arriba, t hacia fuera.
export function frame(origin, along, out) {
  return { at: (s, y, t = 0) => [origin[0] + along[0] * s + out[0] * t, y, origin[1] + along[1] * s + out[1] * t], along, out };
}

export function area(ring) {
  let sum = 0;
  ring.forEach(([x, z], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length];
    sum += x * z2 - x2 * z;
  });
  return sum / 2;
}

export function centroid(ring) {
  let cx = 0, cz = 0, sum = 0;
  ring.forEach(([x, z], i) => {
    const [x2, z2] = ring[(i + 1) % ring.length];
    const k = x * z2 - x2 * z;
    cx += (x + x2) * k;
    cz += (z + z2) * k;
    sum += k;
  });
  return [cx / (3 * sum), cz / (3 * sum)];
}

// Lados con su normal hacia fuera y un sistema local que arranca en el primer vértice.
export function edgesOf(ring) {
  const sign = area(ring) > 0 ? 1 : -1;
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const along = [(b[0] - a[0]) / (len || 1), (b[1] - a[1]) / (len || 1)];
    const out = [along[1] * sign, -along[0] * sign];
    return { i, a, b, len, along, out, f: frame(a, along, out), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  });
}

// Recorre el contorno hacia dentro una distancia d, con inglete limitado en esquinas agudas.
export function inset(ring, d) {
  const edges = edgesOf(ring);
  return ring.map((p, i) => {
    const n1 = edges[(i + edges.length - 1) % edges.length].out;
    const n2 = edges[i].out;
    const k = d / Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] - (n1[0] + n2[0]) * k, p[1] - (n1[1] + n2[1]) * k];
  });
}

// Planta de un punto [x, y, z].
export const xz = (p) => [p[0], p[2]];

// Distancia de un punto al contorno más cercano, esté dentro o fuera.
export function ringDistance(x, z, ring) {
  let best = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  });
  return best;
}

// Paño de pared vertical en un sistema local.
export function wall(m, f, s0, s1, y0, y1, col, t = 0) {
  quad(m, f.at(s0, y0, t), f.at(s1, y0, t), f.at(s1, y1, t), f.at(s0, y1, t), col);
}

// Prisma en un sistema local: s0..s1, y0..y1, t0..t1.
export function box(m, f, s0, s1, y0, y1, t0, t1, col) {
  const p = (s, y, t) => f.at(s, y, t);
  const A = p(s0, y0, t1), B = p(s1, y0, t1), C = p(s1, y1, t1), D = p(s0, y1, t1);
  const E = p(s0, y0, t0), F = p(s1, y0, t0), G = p(s1, y1, t0), H = p(s0, y1, t0);
  quad(m, A, B, C, D, col);
  quad(m, F, E, H, G, col);
  quad(m, E, A, D, H, col);
  quad(m, B, F, G, C, col);
  quad(m, D, C, G, H, col);
  quad(m, E, F, B, A, col);
}

// Figura plana (s, y) extruida entre t0 y t1. Admite huecos.
export function slab(m, f, outline, t0, t1, col, holes = []) {
  const shape = outline.map(([s, y]) => new THREE.Vector2(s, y));
  const all = [...outline, ...holes.flat()];
  const faces = THREE.ShapeUtils.triangulateShape(shape, holes.map((h) => h.map(([s, y]) => new THREE.Vector2(s, y))));
  for (const [i, j, k] of faces) {
    for (const t of [t0, t1]) m.tri(f.at(...all[i], t), f.at(...all[j], t), f.at(...all[k], t), col);
  }
  for (const ring of [outline, ...holes]) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      quad(m, f.at(...p, t0), f.at(...q, t0), f.at(...q, t1), f.at(...p, t1), col);
    });
  }
}

// Arco de medio punto (o anillo completo con full) de radios r0..r1 entre t0 y t1.
export function arch(m, f, sc, yc, r0, r1, t0, t1, col, seg = 10, full = false) {
  const span = full ? Math.PI * 2 : Math.PI;
  const p = (r, k, t) => {
    const a = (k / seg) * span;
    return f.at(sc + Math.cos(a) * r, yc + Math.sin(a) * r, t);
  };
  for (let k = 0; k < seg; k++) {
    quad(m, p(r0, k, t1), p(r1, k, t1), p(r1, k + 1, t1), p(r0, k + 1, t1), col);
    quad(m, p(r0, k, t0), p(r1, k, t0), p(r1, k + 1, t0), p(r0, k + 1, t0), col);
    quad(m, p(r0, k, t0), p(r0, k + 1, t0), p(r0, k + 1, t1), p(r0, k, t1), col);
    quad(m, p(r1, k, t0), p(r1, k + 1, t0), p(r1, k + 1, t1), p(r1, k, t1), col);
  }
}

// Disco plano de cara al frente.
export function disc(m, f, sc, yc, r, t, col, seg = 16) {
  const ring = Array.from({ length: seg }, (_, k) => f.at(sc + Math.cos((k / seg) * Math.PI * 2) * r, yc + Math.sin((k / seg) * Math.PI * 2) * r, t));
  fan(m, ring, col);
}

// Hueco pintado: panel oscuro, rectangular o rematado en medio punto.
export function opening(m, f, s0, s1, y0, y1, t, col, arched = false) {
  const r = (s1 - s0) / 2;
  const pts = [f.at(s0, y0, t), f.at(s1, y0, t)];
  if (arched && y1 - y0 > r) {
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      pts.push(f.at(s0 + r + Math.cos(a) * r, y1 - r + Math.sin(a) * r, t));
    }
  } else {
    pts.push(f.at(s1, y1, t), f.at(s0, y1, t));
  }
  fan(m, pts, col);
}

// Sólido de revolución sobre el eje vertical. profile: [[radio, y]] de abajo arriba.
// ribs alterna el tono por gajos; turn gira el primer gajo (p. ej. pi/4 en planta cuadrada).
export function lathe(m, cx, cz, profile, seg, col, { ribs = 0, turn = 0 } = {}) {
  const dark = shade(col, 0.86);
  const lengths = [0];
  for (let j = 1; j < profile.length; j++) lengths.push(lengths[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const rMax = Math.max(...profile.map((p) => p[0]));
  for (let k = 0; k < seg; k++) {
    const a0 = turn + (k / seg) * Math.PI * 2;
    const a1 = turn + ((k + 1) / seg) * Math.PI * 2;
    const c = ribs && Math.floor((k * ribs * 2) / seg) % 2 ? dark : col;
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, y0] = profile[j];
      const [r1, y1] = profile[j + 1];
      const nl = Math.hypot(y1 - y0, r0 - r1) || 1;
      const nr = (y1 - y0) / nl;
      const ny = (r0 - r1) / nl;
      const pt = (r, y, a) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
      const nm = (a) => [Math.sin(a) * nr, ny, Math.cos(a) * nr];
      const u0 = (k / seg) * Math.PI * 2 * rMax;
      const u1 = ((k + 1) / seg) * Math.PI * 2 * rMax;
      const A = pt(r0, y0, a0), B = pt(r0, y0, a1), C = pt(r1, y1, a1), D = pt(r1, y1, a0);
      const uvA = [u0, lengths[j]], uvB = [u1, lengths[j]], uvC = [u1, lengths[j + 1]], uvD = [u0, lengths[j + 1]];
      if (r0 > 0.001) m.tri(A, B, C, c, [uvA, uvB, uvC], [nm(a0), nm(a1), nm(a1)]);
      if (r1 > 0.001) m.tri(A, C, D, c, [uvA, uvC, uvD], [nm(a0), nm(a1), nm(a0)]);
    }
  }
}

// Recorta un contorno con el semiplano side * d >= 0, siendo d la distancia firmada a una recta.
function clip(ring, dist, side) {
  const out = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const dp = dist(p) * side;
    const dq = dist(q) * side;
    if (dp >= 0) out.push(p);
    if ((dp >= 0) !== (dq >= 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

// Tejado a dos aguas sobre un contorno: cumbrera en la recta a-b, aleros a la altura eave.
// Los muros suben desde base hasta el faldón, así que los hastiales salen solos.
export function pitched(roofMesh, wallMesh, ring, a, b, base, eave, ridge, roofCol, wallCol) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  const dist = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
  const reach = [1, -1].map((side) => Math.max(0.5, ...ring.map((p) => dist(p) * side)));
  const height = (p) => {
    const d = dist(p);
    return ridge - (ridge - eave) * Math.abs(d) / reach[d >= 0 ? 0 : 1];
  };
  for (const side of [1, -1]) {
    const half = clip(ring, dist, side);
    if (half.length < 3) continue;
    const faces = THREE.ShapeUtils.triangulateShape(half.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of faces) roofMesh.tri(...[half[i], half[j], half[k]].map((p) => [p[0], height(p), p[1]]), roofCol);
  }
  if (!wallMesh) return;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const pts = [p];
    const dp = dist(p);
    const dq = dist(q);
    if (dp * dq < 0) {
      const t = dp / (dp - dq);
      pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    pts.push(q);
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k];
      const [x1, z1] = pts[k + 1];
      quad(wallMesh, [x0, base, z0], [x1, base, z1], [x1, height(pts[k + 1]), z1], [x0, height(pts[k]), z0], wallCol);
    }
  });
}

// Tapa plana de un contorno, con huecos para los patios.
export function cap(m, ring, y, col, holes = []) {
  const vectors = (outline) => outline.map(([x, z]) => new THREE.Vector2(x, z));
  const points = holes.length ? ring.concat(...holes) : ring;
  const at = (i) => [points[i][0], y, points[i][1]];
  const faces = THREE.ShapeUtils.triangulateShape(vectors(ring), holes.map(vectors));
  for (const [i, j, k] of faces) m.tri(at(i), at(j), at(k), col);
}

// Ruido determinista en [0, 1).
export const noise = (x, z) => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function canvasTexture(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const grey = (v) => `rgb(${v},${v},${v})`;

// Texturas casi blancas: el color lo pone cada vértice.
export function textures() {
  if (typeof document === 'undefined') return {};
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    // Sillería: hiladas de 0,45 m con piezas de 0,9 m y vetas suaves (mármol, granito, arenisca).
    ashlar: canvasTexture((g) => {
      for (let row = 0; row < 4; row++) {
        for (let k = -1; k < 2; k++) {
          const x = k * 128 + (row % 2) * 64;
          g.fillStyle = grey(232 + Math.floor(rnd() * 20));
          g.fillRect(x, row * 64, 128, 64);
          g.strokeStyle = 'rgba(150,140,130,.25)';
          g.beginPath();
          g.moveTo(x + rnd() * 128, row * 64);
          g.bezierCurveTo(x + rnd() * 128, row * 64 + 20, x + rnd() * 128, row * 64 + 44, x + rnd() * 128, row * 64 + 64);
          g.stroke();
          g.fillStyle = grey(196);
          g.fillRect(x, row * 64, 3, 64);
        }
        g.fillStyle = grey(196);
        g.fillRect(0, row * 64, 256, 3);
      }
    }),
    // Ladrillo: llagas claras y gruesas, como en las fachadas del Carmen y de Santa María de Gracia.
    brick: canvasTexture((g) => {
      g.fillStyle = grey(250);
      g.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 16; row++) {
        for (let k = -1; k < 5; k++) {
          g.fillStyle = grey(190 + Math.floor(rnd() * 40));
          g.fillRect(k * 64 + (row % 2) * 32 + 3, row * 16 + 3, 58, 11);
        }
      }
    }),
    // Mampostería de las ruinas.
    rubble: canvasTexture((g) => {
      g.fillStyle = grey(205);
      g.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 170; k++) {
        const x = rnd() * 256;
        const y = rnd() * 256;
        g.fillStyle = grey(170 + Math.floor(rnd() * 80));
        for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
          g.beginPath();
          g.ellipse(x + dx, y + dy, 8 + rnd() * 14, 6 + rnd() * 8, rnd() * 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }),
    // Escamas de zinc o pizarra de las cúpulas.
    zinc: canvasTexture((g) => {
      g.fillStyle = grey(236);
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = grey(150);
      g.lineWidth = 2;
      for (let row = 0; row < 17; row++) {
        for (let k = -1; k < 9; k++) {
          g.beginPath();
          g.arc(k * 32 + (row % 2) * 16 + 16, row * 16, 16, 0, Math.PI);
          g.stroke();
        }
      }
    }),
    // Teja curva.
    tile: canvasTexture((g) => {
      for (let x = 0; x < 256; x += 32) {
        const grad = g.createLinearGradient(x, 0, x + 32, 0);
        grad.addColorStop(0, grey(170));
        grad.addColorStop(0.5, grey(250));
        grad.addColorStop(1, grey(170));
        g.fillStyle = grad;
        g.fillRect(x, 0, 32, 256);
      }
      g.fillStyle = 'rgba(0,0,0,.18)';
      for (let y = 0; y < 256; y += 42) g.fillRect(0, y, 256, 4);
    }),
  };
}
