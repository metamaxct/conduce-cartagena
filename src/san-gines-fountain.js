import * as THREE from '../vendor/three.module.js';

const IVORY = '#e4dfcd';
const COBALT = '#263660';
const GLAZE = '#f2eee4';

// Rosetas de ocho pétalos simplificadas, con pequeñas piezas de otros colores en el paño.
function mosaic(k, x0, x1, y0, y1, depth) {
  const positions = [[], [], []];
  const petal = (out, x, y, w, h, z) => out.push(
    x - w, y, z, x, y - h, z, x + w, y, z,
    x - w, y, z, x + w, y, z, x, y + h, z,
  );
  const tile = 0.15;
  for (let row = 0; y0 + (row + 0.7) * tile < y1; row++) {
    const y = y0 + (row + 0.5) * tile;
    for (let col = 0; x0 + (col + 0.7) * tile < x1; col++) {
      const x = x0 + (col + 0.5) * tile;
      const z = depth(x, y);
      if (z === undefined) continue;
      const out = positions[(row * 5 + col * 3) % 17 === 0 ? 1 : (row + col * 3) % 11 === 0 ? 2 : 0];
      petal(out, x, y, 0.034, 0.011, z);
      petal(out, x, y, 0.010, 0.033, z);
      for (const dx of [-0.019, 0.019]) for (const dy of [-0.019, 0.019]) {
        petal(out, x + dx, y + dy, 0.010, 0.009, z + 0.0004);
      }
    }
  }
  for (const [i, points] of positions.entries()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    k.add(geometry, [COBALT, '#783d35', '#5a6651'][i]);
  }
}

export function fuenteSanGines(k) {
  k.plate([[-1.42, 0.13], [1.42, 0.13], [1.42, 0.81], [1.25, 0.81], [1.17, 1.14],
    [0.98, 1.36], [0.90, 1.62], [-0.90, 1.62], [-0.98, 1.36], [-1.17, 1.14], [-1.25, 0.81], [-1.42, 0.81]],
  0.36, -0.14, IVORY);
  k.plate([[-1.26, 0.25], [1.26, 0.25], [1.26, 0.72], [1.06, 0.72], [1.02, 1.05],
    [0.80, 1.29], [0.74, 1.47], [-0.74, 1.47], [-0.80, 1.29], [-1.02, 1.05], [-1.06, 0.72], [-1.26, 0.72]],
  0.014, 0.048, GLAZE);
  k.block(0.71, 0.36, 0.25, 1.98, GLAZE, 0, 0.01);
  k.block(0.76, 0.41, 1.94, 1.995, COBALT, 0, 0.01);
  for (const x of [-0.354, 0.354]) {
    k.box(0.041, 1.28, 0.036, x, 1.30, 0.195, COBALT);
    k.box(0.037, 0.44, 0.03, x * 1.33, 0.45, 0.068, COBALT, [0, 0, x > 0 ? -0.16 : 0.16]);
    k.box(0.17, 0.041, 0.034, x * 1.15, 0.69, 0.071, COBALT);
  }
  mosaic(k, -1.24, 1.24, 0.33, 1.95, (x, y) => {
    const a = Math.abs(x);
    if (a < 0.317) return 0.194;
    if (a > 0.395 && y < 1.39 && (y < 0.67 || a < (y < 1 ? 0.99 : 0.74))) return 0.058;
  });

  // Crestería del pilón semicircular, con el fondo mineral a la vista.
  const rim = (profile, color) => {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24, -Math.PI / 2, Math.PI);
    k.add(g.scale(1, 1, 0.69).translate(0, 0, 0.02), color);
  };
  rim([[1.33, 0.13], [1.39, 0.17], [1.42, 0.51], [1.28, 0.51], [1.26, 0.22], [0.001, 0.22]], GLAZE);
  rim([[1.42, 0.48], [1.435, 0.515], [1.425, 0.54], [1.29, 0.54], [1.28, 0.49]], COBALT);
  rim([[1.326, 0.135], [1.375, 0.157], [1.393, 0.205]], COBALT);
  rim([[1.21, 0.224], [0.001, 0.224]], '#b6a897');
  const medallion = new THREE.CircleGeometry(0.025, 6);
  for (let i = 1; i < 29; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 29;
    for (const y of [0.28, 0.40]) {
      const r = y > 0.3 ? 1.418 : 1.407;
      k.add(medallion.clone().rotateY(angle).translate(r * Math.sin(angle), y, 0.02 + r * 0.69 * Math.cos(angle)), COBALT);
    }
  }

  const gold = '#c9aa67';
  k.plate([[-0.14, 1.77], [0.14, 1.77], [0.109, 1.54], [0, 1.45], [-0.109, 1.54]], 0.036, 0.20, '#a27842');
  k.plate([[-0.16, 1.80], [-0.11, 1.86], [-0.038, 1.82], [0, 1.87], [0.04, 1.82],
    [0.12, 1.86], [0.16, 1.80], [0.12, 1.75], [-0.12, 1.75]], 0.04, 0.207, gold);
  k.box(0.072, 0.112, 0.02, 0, 1.6, 0.226, '#5e818a');
  k.ball(0.17, [0, 1.14, 0.197], '#a88750', [1.04, 1.19, 0.43], 12);
  for (const side of [-1, 1]) {
    for (const [x, y] of [[0.10, 1.28], [0.13, 1.22], [0.131, 1.15], [0.116, 1.09], [0.089, 1.028]]) {
      k.ball(0.045, [side * x, y, 0.231], gold, [1.0, 0.90, 0.53], 6);
    }
    k.ball(0.059, [side * 0.051, 1.13, 0.282], gold, [1, 0.72, 0.42], 8);
    k.ball(0.018, [side * 0.066, 1.212, 0.268], '#59452a', [1.16, 0.58, 0.65], 6);
  }
  k.ball(0.043, [0, 1.176, 0.303], '#ac8c51', [1, 0.72, 0.53], 8);
  k.ball(0.033, [0, 1.080, 0.276], '#685135', [1.18, 0.55, 0.43], 8);
  k.rod([0, 1.078, 0.292], [0, 1.066, 0.37], 0.028, 0.023, '#746049', 6);
  return [[-0.91, 0.15, 0.57], [0, 0.39, 0.61], [0.91, 0.15, 0.57]];
}
