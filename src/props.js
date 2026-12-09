// Mallas instanciadas de árboles, palmeras y farolas.
import * as THREE from '../vendor/three.module.js';
import { placeFurniture } from './furniture.js';
import { byTile } from './tiles.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// Una malla instanciada por cuadro del mapa.
function instances(geometry, material, list, ground, lift = 0) {
  const tiles = byTile(() => []);
  for (const item of list) tiles.at(item.x, item.z).push(item);
  return tiles.values().map((part) => tileMesh(geometry, material, part, ground, lift));
}

function tileMesh(geometry, material, list, ground, lift) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  list.forEach((item, i) => {
    const s = item.scale ?? 1;
    turn.setFromAxisAngle(up, item.angle ?? (item.x + item.z) * 2.4);
    matrix.compose(new THREE.Vector3(item.x, ground(item.x, item.z) + lift * s, item.z), turn, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, matrix);
  });
  return mesh;
}

function merge(parts) {
  const position = [];
  const normal = [];
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part;
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

// Corona de palmera: hojas arqueadas alrededor del extremo del tronco.
function palmCrown() {
  const leaves = [];
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(0.75, 3, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, 1.5);
    const p = leaf.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const t = p.getZ(v) / 3;
      p.setY(v, Math.sin(t * Math.PI * 0.75) * 0.9 - t * t * 1.1);
      p.setX(v, p.getX(v) * (1 - t * 0.85));
    }
    leaf.computeVertexNormals();
    leaves.push(leaf.rotateY((i / 9) * Math.PI * 2));
  }
  return merge(leaves);
}

export function buildProps(world) {
  const { trees, lamps } = placeFurniture(world);
  const ground = (x, z) => world.heightAt(x, z);
  const broad = trees.filter((t) => !t.palm);
  const palms = trees.filter((t) => t.palm);
  const group = new THREE.Group();
  const layers = [
    instances(new THREE.CylinderGeometry(0.16, 0.26, 2.6, 6), lambert('#6b4a2f'), broad, ground, 1.3),
    instances(new THREE.IcosahedronGeometry(1.9, 1), lambert('#4f7a36', { flatShading: true }), broad, ground, 3.7),
    instances(new THREE.CylinderGeometry(0.17, 0.27, 6.4, 7), lambert('#8a6b4a'), palms, ground, 3.2),
    instances(palmCrown(), lambert('#3f7d3a', { side: THREE.DoubleSide }), palms, ground, 6.4),
    instances(merge([
      new THREE.CylinderGeometry(0.06, 0.11, 4.2, 6).translate(0, 2.1, 0),
      new THREE.BoxGeometry(0.08, 0.08, 0.7).translate(0, 4.15, 0.3),
    ]), lambert('#20272b'), lamps, ground),
    instances(new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(0, 3.98, 0.62), lambert('#fbe9b0', { emissive: '#5a4a18' }), lamps, ground),
  ];
  for (const meshes of layers) group.add(...meshes);
  return group;
}
