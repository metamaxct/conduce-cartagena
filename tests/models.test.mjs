import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import * as THREE from '../vendor/three.module.js';
import { createModelStreaming } from '../src/models.js';

const world = { heightAt: () => 0, addObstacle() {} };
const entries = [{ id: 'cavite', file: 'cavite.glb' }, { id: 'zulo', file: 'zulo.glb' }];

test('los monumentos descargables tienen una sola malla ligera con color por vértice', () => {
  const manifest = JSON.parse(readFileSync(new URL('../assets/models/manifest.json', import.meta.url), 'utf8'));
  for (const { id, file } of manifest) {
    const bytes = readFileSync(new URL(`../assets/models/${file}`, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF', id);
    assert.equal(bytes.readUInt32LE(8), bytes.length, id);
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.equal(gltf.meshes.length, 1, id);
    assert.equal(gltf.meshes[0].primitives.length, 1, id);
    const [primitive] = gltf.meshes[0].primitives;
    assert.equal(primitive.mode ?? 4, 4, id);
    assert.ok(Number.isInteger(primitive.attributes.COLOR_0), id);
    assert.equal(gltf.images?.length ?? 0, 0, id);
    const count = gltf.accessors[primitive.indices].count / 3;
    assert.ok(count > 0 && count <= (id === 'zulo' ? 7000 : 2500), `${id}: ${count} triángulos`);
    assert.ok(bytes.length < (id === 'zulo' ? 800000 : 300000), `${id}: ${bytes.length} bytes`);
  }
});

function viewer() {
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 1600);
  return (z, targetZ) => {
    camera.position.set(-71, 5, z);
    camera.lookAt(-71, 5, targetZ);
    camera.updateMatrixWorld();
    return camera;
  };
}

test('solo descarga monumentos cercanos y visibles, de uno en uno y sin duplicados', async () => {
  const monuments = new THREE.Group();
  const fallback = new THREE.Group();
  fallback.name = 'cavite';
  monuments.add(fallback);
  const requested = [];
  const credited = [];
  let resolve;
  const stream = createModelStreaming(world, monuments, entries, {
    load: (url) => {
      requested.push(url);
      return new Promise((done) => { resolve = done; });
    },
    onLoaded: (entry) => credited.push(entry.id),
  });
  const view = viewer();

  stream.update(view(-200, 200));
  stream.update(view(160, 0));
  assert.deepEqual(requested, [], 'lejos o detrás de la cámara');

  const near = view(160, 250);
  stream.update(near);
  stream.update(near);
  assert.deepEqual(requested, ['assets/models/cavite.glb']);
  assert.equal(fallback.visible, true);

  resolve({ scene: new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)) });
  await setImmediate();
  stream.update(near);
  assert.deepEqual(requested, ['assets/models/cavite.glb', 'assets/models/zulo.glb']);
  assert.deepEqual(credited, ['cavite']);
  assert.equal(fallback.visible, false);

  resolve({ scene: new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)) });
  await setImmediate();
  stream.update(view(-900, 200));
  assert.equal(fallback.visible, true);
  assert.ok(monuments.children.slice(1).every((child) => !child.visible));

  stream.update(view(160, 250));
  assert.equal(fallback.visible, false);
  assert.deepEqual(credited, ['cavite', 'zulo']);
  assert.equal(requested.length, 2);
});

test('si un modelo falla conserva el original y pasa al siguiente', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const fallback = new THREE.Group();
  fallback.name = 'cavite';
  const monuments = new THREE.Group().add(fallback);
  const requested = [];
  const stream = createModelStreaming(world, monuments, entries, {
    async load(url) {
      requested.push(url);
      throw new Error('No disponible');
    },
  });
  const near = viewer()(160, 250);
  stream.update(near);
  await setImmediate();
  stream.update(near);
  await setImmediate();
  stream.update(near);
  assert.deepEqual(requested, ['assets/models/cavite.glb', 'assets/models/zulo.glb']);
  assert.deepEqual(monuments.children, [fallback]);
  assert.equal(fallback.visible, true);
});
