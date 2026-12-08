// Modelos 3D de terceros (assets/models). Sustituyen a la versión dibujada por código
// cuando están en assets/models/manifest.json; si algo falla, se queda la dibujada.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

// Dónde va cada uno y qué medida real (en metros) fija su escala.
const SLOTS = {
  cavite: { x: -71.2, z: 198.6, height: 11.8 },
  zulo: { x: -106.2, z: 271.7, height: 3.5 },
  marinero: { x: -32.4, z: 165.4, height: 2.4, radius: 0.8 },
  peral: { x: 629.7, z: -777, length: 22, lift: 0.2, far: 700 },
  conde: { x: -315.1, z: -377.2, height: 1.5, radius: 1 },
  alonso: { x: -280.4, z: -41.4, height: 2.3, radius: 0.7 },
};
// Los escaneados pesan mucho: a partir de esta distancia (en metros) no se dibujan.
const FAR = 160;

// Escala y apoya el modelo: centrado en su punto y con la base en el suelo.
export function fit(object, slot) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const scale = slot.height ? slot.height / size.y : slot.length / Math.max(size.x, size.z);
  const centre = box.getCenter(new THREE.Vector3());
  object.position.set(-centre.x * scale, -box.min.y * scale, -centre.z * scale);
  object.scale.setScalar(scale);
  const holder = new THREE.Group();
  holder.add(object);
  return holder;
}

export async function loadModels(world, monuments) {
  const response = await fetch('assets/models/manifest.json');
  if (!response.ok) return [];
  const loader = new GLTFLoader();
  const loaded = [];
  for (const entry of await response.json()) {
    const slot = SLOTS[entry.id];
    if (!slot) continue;
    try {
      const gltf = await loader.loadAsync(`assets/models/${entry.file}`);
      const holder = fit(gltf.scene, slot);
      const drawn = monuments.getObjectByName(entry.id);
      const turn = drawn ? drawn.rotation.y : 0;
      const placed = new THREE.LOD();
      placed.addLevel(holder, 0);
      placed.addLevel(new THREE.Group(), slot.far ?? (slot.height > 8 ? 700 : FAR));
      placed.position.set(slot.x, world.heightAt(slot.x, slot.z) + (slot.lift ?? 0), slot.z);
      placed.rotation.y = turn + THREE.MathUtils.degToRad(entry.turn ?? 0);
      // El submarino conserva su estanque: solo se oculta el casco dibujado.
      if (entry.id === 'peral') drawn?.getObjectByName('hull') && (drawn.getObjectByName('hull').visible = false);
      else if (drawn) drawn.visible = false;
      if (slot.radius) world.addObstacle(slot.x, slot.z, slot.radius);
      monuments.add(placed);
      loaded.push(entry);
    } catch (error) {
      console.warn(`No se pudo cargar el modelo ${entry.file}: ${error.message}`);
    }
  }
  return loaded;
}
