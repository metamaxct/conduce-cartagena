// Señales verticales de tráfico: un solo InstancedMesh para todas. Las placas se dibujan con canvas en un
// atlas de 4 x 4 casillas; cada instancia lleva el desplazamiento de su casilla (atributo `cell`) y el
// sombreador lo suma a las UV solo en la placa, no en el poste ni en el dorso gris.
import * as THREE from '../vendor/three.module.js';

// Orden = casilla del atlas (columna = i % 4, fila = i / 4).
export const SIGN_CELLS = [
  'metal', 'stop', 'ceda', 'prohibida', 'obligatoria', 'sentidoUnico', 'peatones', 'zona',
  'v20', 'v30', 'v40', 'v50', 'v60', 'v80', 'v100', 'giratoria',
];
export const SPEEDS = [20, 30, 40, 50, 60, 80, 100];
export const SIGN_TRIANGLES = 14;

const CELL_PX = 128;
const GRID = 4;
const PAD = 4 / (CELL_PX * GRID); // margen transparente entre casillas, en UV

// ---------- dibujo ----------

const RED = '#c4161c';
const BLUE = '#0b5aa8';

function polygon(g, points, centre, radius, turn = 0) {
  g.beginPath();
  for (let i = 0; i < points; i++) {
    const a = turn + (i / points) * Math.PI * 2;
    const x = centre[0] + Math.sin(a) * radius;
    const y = centre[1] - Math.cos(a) * radius;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
}

function arrowUp(g, cx, top, bottom, width, color) {
  g.fillStyle = color;
  const head = (bottom - top) * 0.45;
  g.beginPath();
  g.moveTo(cx, top);
  g.lineTo(cx + width * 0.95, top + head);
  g.lineTo(cx + width * 0.3, top + head);
  g.lineTo(cx + width * 0.3, bottom);
  g.lineTo(cx - width * 0.3, bottom);
  g.lineTo(cx - width * 0.3, top + head);
  g.lineTo(cx - width * 0.95, top + head);
  g.closePath();
  g.fill();
}

// Peatón de perfil: cabeza, tronco y piernas en zancada.
function walker(g, x, y, size, color) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineCap = 'round';
  g.lineWidth = size * 0.16;
  g.beginPath();
  g.arc(x, y - size * 0.82, size * 0.15, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(x, y - size * 0.62);
  g.lineTo(x - size * 0.04, y - size * 0.18);
  g.moveTo(x - size * 0.04, y - size * 0.18);
  g.lineTo(x - size * 0.26, y + size * 0.3);
  g.moveTo(x - size * 0.04, y - size * 0.18);
  g.lineTo(x + size * 0.22, y + size * 0.3);
  g.moveTo(x, y - size * 0.5);
  g.lineTo(x - size * 0.28, y - size * 0.22);
  g.moveTo(x, y - size * 0.5);
  g.lineTo(x + size * 0.26, y - size * 0.3);
  g.stroke();
}

const DRAW = {
  metal(g) {
    g.fillStyle = '#8b9096';
    g.fillRect(0, 0, CELL_PX, CELL_PX);
  },
  stop(g) {
    g.fillStyle = '#ffffff';
    polygon(g, 8, [64, 64], 60, Math.PI / 8);
    g.fill();
    g.fillStyle = RED;
    polygon(g, 8, [64, 64], 54, Math.PI / 8);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 33px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('STOP', 64, 66);
  },
  ceda(g) {
    const tri = (r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(64 - r * 1.0, 22 + (60 - r) * 0.5);
      g.lineTo(64 + r * 1.0, 22 + (60 - r) * 0.5);
      g.lineTo(64, 116 - (60 - r) * 0.2);
      g.closePath();
      g.fill();
    };
    g.lineJoin = 'round';
    tri(62, '#ffffff');
    tri(58, RED);
    tri(36, '#ffffff');
  },
  prohibida(g) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = RED;
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(24, 53, 80, 22);
  },
  obligatoria(g) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = BLUE;
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    arrowUp(g, 64, 24, 104, 24, '#ffffff');
  },
  sentidoUnico(g) {
    g.fillStyle = '#ffffff';
    g.fillRect(6, 14, 116, 100);
    g.fillStyle = BLUE;
    g.fillRect(12, 20, 104, 88);
    arrowUp(g, 64, 28, 100, 26, '#ffffff');
  },
  peatones(g) {
    g.fillStyle = '#ffffff';
    g.fillRect(6, 6, 116, 116);
    g.fillStyle = BLUE;
    g.fillRect(11, 11, 106, 106);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(64, 20);
    g.lineTo(108, 100);
    g.lineTo(20, 100);
    g.closePath();
    g.fill();
    walker(g, 64, 80, 46, '#111111');
  },
  zona(g) {
    g.fillStyle = '#ffffff';
    g.fillRect(6, 6, 116, 116);
    g.fillStyle = BLUE;
    g.fillRect(11, 11, 106, 106);
    walker(g, 46, 66, 50, '#ffffff');
    walker(g, 82, 72, 34, '#ffffff');
    g.fillStyle = '#ffffff';
    g.font = '700 12px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ZONA PEATONAL', 64, 104);
  },
  giratoria(g) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = BLUE;
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 9;
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + (k * Math.PI * 2) / 3 + 0.25;
      const a1 = a0 + 1.35;
      g.beginPath();
      g.arc(64, 64, 29, a0, a1);
      g.stroke();
      const tx = 64 + Math.cos(a1) * 29;
      const ty = 64 + Math.sin(a1) * 29;
      const tangent = a1 + Math.PI / 2;
      g.beginPath();
      g.moveTo(tx + Math.cos(tangent) * 15, ty + Math.sin(tangent) * 15);
      g.lineTo(tx + Math.cos(a1) * 12, ty + Math.sin(a1) * 12);
      g.lineTo(tx - Math.cos(a1) * 12, ty - Math.sin(a1) * 12);
      g.closePath();
      g.fill();
    }
  },
};

function speedSign(g, kmh) {
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = RED;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 64, 41, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#111111';
  g.font = `800 ${kmh >= 100 ? 40 : 52}px Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(kmh), 64, 68);
}

export function drawAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL_PX * GRID;
  const g = canvas.getContext('2d');
  SIGN_CELLS.forEach((name, i) => {
    g.save();
    g.translate((i % GRID) * CELL_PX, Math.floor(i / GRID) * CELL_PX);
    g.beginPath();
    g.rect(0, 0, CELL_PX, CELL_PX);
    g.clip();
    g.lineJoin = 'round';
    if (/^v\d+$/.test(name)) speedSign(g, Number(name.slice(1)));
    else DRAW[name](g);
    g.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// ---------- geometría: poste, placa y dorso ----------

const PLATE = 0.78; // lado de la placa en metros
const PLATE_Y = 2.3; // altura de su centro
const POST_TOP = 2.55;
const POST_FOOT = -0.55; // clavado: tapa el hueco si el suelo cae un poco

export function signGeometry() {
  const position = [];
  const normal = [];
  const uv = [];
  const onPlate = [];
  const metal = [0.125, 0.875]; // el centro de la casilla 0
  const quad = (corners, n, uvs, flag) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[k]);
      normal.push(...n);
      uv.push(...uvs[k]);
      onPlate.push(flag);
    }
  };
  const h = PLATE / 2;
  const [y0, y1] = [PLATE_Y - h, PLATE_Y + h];
  // La placa de la casilla 0 (arriba a la izquierda): u en [PAD, 0.25-PAD], v en [0.75+PAD, 1-PAD].
  const u0 = PAD;
  const u1 = 0.25 - PAD;
  const v0 = 0.75 + PAD;
  const v1 = 1 - PAD;
  quad([[-h, y0, 0.05], [h, y0, 0.05], [h, y1, 0.05], [-h, y1, 0.05]], [0, 0, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1);
  quad([[h, y0, 0.045], [-h, y0, 0.045], [-h, y1, 0.045], [h, y1, 0.045]], [0, 0, -1], [metal, metal, metal, metal], 0);
  const r = 0.045;
  const sides = [
    [[-r, POST_FOOT, r], [r, POST_FOOT, r], [r, POST_TOP, r], [-r, POST_TOP, r], [0, 0, 1]],
    [[r, POST_FOOT, -r], [-r, POST_FOOT, -r], [-r, POST_TOP, -r], [r, POST_TOP, -r], [0, 0, -1]],
    [[r, POST_FOOT, r], [r, POST_FOOT, -r], [r, POST_TOP, -r], [r, POST_TOP, r], [1, 0, 0]],
    [[-r, POST_FOOT, -r], [-r, POST_FOOT, r], [-r, POST_TOP, r], [-r, POST_TOP, -r], [-1, 0, 0]],
    [[-r, POST_TOP, r], [r, POST_TOP, r], [r, POST_TOP, -r], [-r, POST_TOP, -r], [0, 1, 0]],
  ];
  for (const side of sides) quad(side.slice(0, 4), side[4], [metal, metal, metal, metal], 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('onPlate', new THREE.Float32BufferAttribute(onPlate, 1));
  return geometry;
}

// Desplazamiento de UV de una casilla respecto a la 0.
export function cellOffset(type) {
  const i = SIGN_CELLS.indexOf(type);
  if (i < 0) throw new Error(`señal desconocida: ${type}`);
  return [(i % GRID) / GRID, -Math.floor(i / GRID) / GRID];
}

export const speedType = (kmh) => `v${SPEEDS.reduce((best, s) => (Math.abs(s - kmh) < Math.abs(best - kmh) ? s : best), SPEEDS[0])}`;

// signs: [{ type, x, y, z, angle, scale }]. El ángulo gira +z hacia el lado al que mira la placa.
export function buildSigns(signs) {
  const geometry = signGeometry();
  const cell = new Float32Array(signs.length * 2);
  signs.forEach((s, i) => cell.set(cellOffset(s.type), i * 2));
  geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
  const material = new THREE.MeshLambertMaterial({ map: drawAtlas(), alphaTest: 0.5, emissive: '#2a2a2a' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 cell;\nattribute float onPlate;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv += onPlate * cell;\n#endif');
  };
  const mesh = new THREE.InstancedMesh(geometry, material, signs.length);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  signs.forEach((s, i) => {
    const k = s.scale ?? 1;
    turn.setFromAxisAngle(up, s.angle);
    matrix.compose(new THREE.Vector3(s.x, s.y, s.z), turn, new THREE.Vector3(k, k, k));
    mesh.setMatrixAt(i, matrix);
  });
  mesh.name = 'señales';
  mesh.computeBoundingSphere();
  return mesh;
}
