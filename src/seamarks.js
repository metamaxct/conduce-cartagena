// Los dos faros de la bocana y el escudo de la Alameda: donde acaba el mapa que se pide recorrer.
// Formas aproximadas a partir de fotos de Wikimedia Commons; ninguna foto va en el juego.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';

// Alturas de OpenStreetMap; colores de las fotos y de la luz de cada faro.
export const LIGHTHOUSES = [
  { mark: 'Faro de Navidad', colour: '#b8302a', light: '#ff3734', height: 15, period: 10, starts: [0, 3], duration: 1 },
  { mark: 'Faro de la Curra', colour: '#1f7a55', light: '#56ffaa', height: 14, period: 14, starts: [0, 3, 6], duration: 0.5 },
];
export const SHIELD = { mark: 'Escudo de Cartagena', towards: [-860, -1490] }; // mira Alameda abajo

const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

// Características de los números 23450 y 23470 del Libro de Faros.
export function flashStrength({ period, starts, duration }, seconds) {
  const phase = ((seconds % period) + period) % period;
  for (const start of starts) {
    const elapsed = phase - start;
    if (elapsed < 0 || elapsed >= duration) continue;
    return Math.min(1, elapsed / 0.07, (duration - elapsed) / 0.11);
  }
  return 0;
}

function glowTexture() {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) * 2 / size - 1, (y + 0.5) * 2 / size - 1);
      pixels.set([255, 255, 255, Math.round(242 * Math.max(0, 1 - r) ** 2.5)], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function lighthouse(spec, haloTexture) {
  const { colour, height, light } = spec;
  const group = new THREE.Group();
  const add = (geometry, color, y) => {
    const mesh = new THREE.Mesh(geometry, lambert(color));
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  const shaft = height - 5;
  add(new THREE.CylinderGeometry(2.7, 3, 1, 20), '#a8a196', 0.5);
  add(new THREE.CylinderGeometry(1.45, 1.9, shaft, 20), '#ece9e1', 1 + shaft / 2);
  add(new THREE.CylinderGeometry(1.5, 1.45, 1.5, 20), colour, 1 + shaft + 0.75);
  add(new THREE.CylinderGeometry(2, 1.6, 0.6, 20), colour, 1 + shaft + 1.8);
  const lantern = add(new THREE.CylinderGeometry(1, 1, 1.2, 12), '#26363c', 1 + shaft + 2.7);
  lantern.name = 'Linterna';
  lantern.material.emissive.set(light);
  lantern.material.emissiveIntensity = 0;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    color: light, map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  halo.name = 'Destello';
  halo.position.y = lantern.position.y + 0.14;
  halo.scale.set(13, 13, 1);
  halo.visible = false;
  group.add(halo);
  group.userData.setLight = (night, seconds) => {
    const strength = night * flashStrength(spec, seconds);
    lantern.material.emissiveIntensity = strength * 2.8;
    halo.visible = strength > 0;
    halo.material.opacity = strength;
  };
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
  const beacons = [];
  const halo = glowTexture();
  for (const light of LIGHTHOUSES) {
    const object = lighthouse(light, halo);
    const mark = place(light.mark, object);
    if (mark) {
      world.addObstacle(mark.x, mark.z, 3);
      beacons.push(object);
    }
  }
  group.userData.setNight = (level, seconds) => {
    for (const beacon of beacons) beacon.userData.setLight(level, seconds);
  };
  const object = shield(typeof document === 'undefined' ? null : shieldTexture());
  const mark = place(SHIELD.mark, object);
  if (mark) {
    object.rotation.y = Math.atan2(SHIELD.towards[0] - mark.x, SHIELD.towards[1] - mark.z);
    world.addObstacle(mark.x, mark.z, 4);
  }
  return group;
}
