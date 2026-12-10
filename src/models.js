// Los modelos de terceros se descargan al verlos de cerca. Los modelos propios
// siguen visibles mientras se descargan y vuelven a verse desde lejos.
import * as THREE from '../vendor/three.module.js';
import { monumentTurn } from './map-edits.js';

// Dónde va cada uno y qué medida real (en metros) fija su escala.
export const MONUMENT_MODEL_SLOTS = {
  cavite: { x: -71.2, z: 198.6, height: 11.8, name: 'Héroes de Cavite' },
  zulo: { x: -106.2, z: 271.7, height: 3.5, name: 'El Zulo' },
  marinero: { x: -32.4, z: 165.4, height: 2.4, radius: 0.8, name: 'Marinero de Reemplazo' },
  conde: { x: -315.1, z: -377.2, height: 1.5, radius: 1, name: 'Carmen Conde' },
  alonso: { x: -280.4, z: -41.4, height: 2.3, radius: 0.7, name: 'Antonio Álvarez Alonso' },
};
const LOAD_DISTANCE = 160;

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

async function downloadModel(url) {
  const { GLTFLoader } = await import('../vendor/loaders/GLTFLoader.js');
  return new GLTFLoader().loadAsync(url);
}

export function createModelStreaming(world, monuments, manifest, { load = downloadModel, onLoaded = () => {} } = {}) {
  const waiting = new Map();
  const loaded = [];
  for (const entry of Array.isArray(manifest) ? manifest : []) {
    if (!Object.hasOwn(MONUMENT_MODEL_SLOTS, entry?.id) || typeof entry.file !== 'string' || waiting.has(entry.id)) continue;
    const slot = MONUMENT_MODEL_SLOTS[entry.id];
    const base = new THREE.Vector3(slot.x, world.heightAt(slot.x, slot.z), slot.z);
    const centre = base.clone().add(new THREE.Vector3(0, slot.height / 2, 0));
    const bounds = new THREE.Sphere(centre, slot.height);
    const drawn = monuments.getObjectByName(entry.id);
    const far = slot.height > 8 ? 700 : LOAD_DISTANCE;
    waiting.set(entry.id, { entry, slot, base, bounds, drawn, far });
    // La colisión no depende de la velocidad de descarga ni de dónde mira la cámara.
    if (slot.radius) world.addObstacle(slot.x, slot.z, slot.radius);
  }

  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  let busy = false;

  async function add(model) {
    busy = true;
    waiting.delete(model.entry.id);
    try {
      const { scene } = await load(`assets/models/${model.entry.file}`);
      const holder = fit(scene, model.slot);
      holder.position.copy(model.base);
      holder.rotation.y = monumentTurn(world, model.entry.id, model.drawn?.rotation.y ?? 0) + THREE.MathUtils.degToRad(model.entry.turn ?? 0);
      holder.visible = false;
      monuments.add(holder);
      loaded.push({ ...model, holder });
      onLoaded(model.entry);
    } catch (error) {
      console.warn(`No se pudo cargar el modelo ${model.entry.file}.`, error);
    } finally {
      busy = false;
    }
  }

  return {
    // Se llama después del render, con las matrices de la cámara ya actualizadas.
    update(camera) {
      for (const { base, drawn, far, holder } of loaded) {
        holder.visible = camera.position.distanceToSquared(base) < far * far;
        if (drawn) drawn.visible = !holder.visible;
      }
      if (busy || waiting.size === 0) return;
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      let nearest;
      let nearestDistance = LOAD_DISTANCE * LOAD_DISTANCE;
      for (const model of waiting.values()) {
        const distance = camera.position.distanceToSquared(model.bounds.center);
        if (distance < nearestDistance && frustum.intersectsSphere(model.bounds)) {
          nearest = model;
          nearestDistance = distance;
        }
      }
      if (nearest) void add(nearest);
    },
  };
}
