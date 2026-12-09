// Los dos faros de la bocana y el escudo de la Alameda: donde acaba el mapa que se pide recorrer.
// Formas aproximadas a partir de fotos de Wikimedia Commons; ninguna foto va en el juego.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';

// Alturas de OpenStreetMap; colores de las fotos y de la luz de cada faro.
export const LIGHTHOUSES = [
  { mark: 'Faro de Navidad', colour: '#b8302a', height: 15 },
  { mark: 'Faro de la Curra', colour: '#1f7a55', height: 14 },
];
export const SHIELD = { mark: 'Escudo de Cartagena', towards: [-860, -1490] }; // mira Alameda abajo

const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

function lighthouse({ colour, height }) {
  const group = new THREE.Group();
  const add = (geometry, color, y) => {
    const mesh = new THREE.Mesh(geometry, lambert(color));
    mesh.position.y = y;
    group.add(mesh);
  };
  const shaft = height - 5;
  add(new THREE.CylinderGeometry(2.7, 3, 1, 20), '#a8a196', 0.5);
  add(new THREE.CylinderGeometry(1.45, 1.9, shaft, 20), '#ece9e1', 1 + shaft / 2);
  add(new THREE.CylinderGeometry(1.5, 1.45, 1.5, 20), colour, 1 + shaft + 0.75);
  add(new THREE.CylinderGeometry(2, 1.6, 0.6, 20), colour, 1 + shaft + 1.8);
  add(new THREE.CylinderGeometry(1, 1, 1.2, 12), '#26363c', 1 + shaft + 2.7);
  add(new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), colour, 1 + shaft + 3.3);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), '#26363c', 1 + shaft + 4.8);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.2), lambert(colour));
  door.position.set(0, 1.95, 1.82);
  group.add(door);
  return group;
}

// Dibujo simplificado: bordura roja, castillo sobre peñas y mar, y corona.
function shieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 384;
  const g = canvas.getContext('2d');
  const rect = (color, x, y, w, h) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  rect('#e9e4d6', 0, 0, 384, 384);
  rect('#b23a32', 18, 66, 348, 300);
  rect('#f4f1e8', 56, 100, 272, 232);
  for (let x = 30; x < 350; x += 62) for (const y of [72, 338]) rect('#e9e4d6', x, y, 30, 22);
  for (let y = 124; y < 320; y += 64) for (const x of [24, 336]) rect('#e9e4d6', x, y, 24, 34);
  rect('#2f6f9e', 56, 276, 272, 56);
  g.strokeStyle = '#e9f2f7';
  g.lineWidth = 5;
  for (const y of [292, 312]) {
    g.beginPath();
    for (let x = 56; x <= 328; x += 8) g.lineTo(x, y + 5 * Math.sin(x / 14));
    g.stroke();
  }
  g.fillStyle = '#8d7a5e';
  g.beginPath();
  g.moveTo(96, 286);
  g.lineTo(150, 238);
  g.lineTo(236, 232);
  g.lineTo(292, 286);
  g.fill();
  rect('#b9985f', 140, 180, 104, 66);
  rect('#b9985f', 168, 130, 48, 56);
  for (let x = 140; x < 244; x += 28) rect('#b9985f', x, 164, 18, 18);
  for (let x = 168; x < 216; x += 18) rect('#b9985f', x, 116, 12, 16);
  rect('#4a3a2a', 180, 208, 24, 38);
  // Corona mural.
  rect('#d8b45a', 112, 30, 160, 36);
  for (let x = 112; x < 272; x += 35) rect('#d8b45a', x, 8, 20, 24);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Losa inclinada hacia atrás en el centro de la rotonda, entre piedras y cipreses.
function shield(texture) {
  const group = new THREE.Group();
  const stone = lambert('#cfc8b8');
  const face = texture ? new THREE.MeshLambertMaterial({ map: texture }) : stone;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 6, 0.7), [stone, stone, stone, stone, face, stone]);
  slab.rotation.x = -0.4;
  slab.position.set(0, 3.1, -0.6);
  group.add(slab);
  const rock = new THREE.IcosahedronGeometry(0.55, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const mesh = new THREE.Mesh(rock, lambert('#9b8f7a', { flatShading: true }));
    mesh.position.set(Math.cos(a) * 4.6, 0.3, Math.sin(a) * 3);
    mesh.rotation.y = i;
    group.add(mesh);
  }
  for (const x of [-4.2, 3.8]) {
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6.5, 10), lambert('#2f5232'));
    tree.position.set(x, 3.25, -3);
    group.add(tree);
  }
  return group;
}

export function buildSeamarks(world) {
  const group = new THREE.Group();
  group.name = 'seamarks';
  const place = (name, object) => {
    const mark = world.data.landmarks.find((m) => m.n === name);
    if (!mark) return null;
    object.name = name;
    object.position.set(mark.x, Math.max(world.heightAt(mark.x, mark.z), SEA_LIMIT), mark.z);
    group.add(object);
    return mark;
  };
  for (const light of LIGHTHOUSES) {
    const mark = place(light.mark, lighthouse(light));
    if (mark) world.addObstacle(mark.x, mark.z, 3);
  }
  const object = shield(typeof document === 'undefined' ? null : shieldTexture());
  const mark = place(SHIELD.mark, object);
  if (mark) {
    object.rotation.y = Math.atan2(SHIELD.towards[0] - mark.x, SHIELD.towards[1] - mark.z);
    world.addObstacle(mark.x, mark.z, 4);
  }
  return group;
}
