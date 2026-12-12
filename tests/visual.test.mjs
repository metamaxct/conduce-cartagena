import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { createSpatialThrottle, disposeTileResources, facadeDistricts } from '../src/visual.js';

function point(x, z) {
  return {
    x, z,
    distanceToSquared(other) { return (this.x - other.x) ** 2 + (this.z - other.z) ** 2; },
    clone() { return point(this.x, this.z); },
  };
}

test('district updates are throttled until time passes or the camera moves', () => {
  const due = createSpatialThrottle(0.22, 36);
  assert.equal(due(0, point(0, 0)), true, 'initial update runs immediately');
  assert.equal(due(0.1, point(0, 0)), false, 'stationary camera skips work');
  assert.equal(due(0.12, point(0, 0)), true, 'periodic refresh still runs');
  assert.equal(due(0.01, point(40, 0)), true, 'large movement refreshes immediately');
  assert.equal(due(0.01, point(50, 0)), false, 'small movement is coalesced');
});

test('tile disposal leaves resources referenced by resident tiles alive', () => {
  const sharedMaterial = { disposeCount: 0, dispose() { this.disposeCount++; } };
  const texture = { isTexture: true, disposeCount: 0, dispose() { this.disposeCount++; } };
  sharedMaterial.map = texture;
  const geometry = { disposeCount: 0, dispose() { this.disposeCount++; } };
  const root = { traverse(fn) { fn({ geometry, material: sharedMaterial }); } };
  disposeTileResources(root, new Set([sharedMaterial, texture]));
  assert.equal(geometry.disposeCount, 1);
  assert.equal(sharedMaterial.disposeCount, 0);
  assert.equal(texture.disposeCount, 0);
  disposeTileResources(root);
  assert.equal(sharedMaterial.disposeCount, 1);
  assert.equal(texture.disposeCount, 1);
});

test('evicted facade tiles are rebuilt when the player returns', () => {
  const builtAt = [];
  const disposedGeometry = [];
  const sharedMaterial = { disposeCount: 0, dispose() { this.disposeCount++; } };
  const plans = [[
    { building: { p: [[0, 0]] } },
    { building: { p: [[160, 0]] } },
    { building: { p: [[1600, 0]] } },
  ]];
  const districts = facadeDistricts({ data: { start: { x: 0, z: 0 } } }, plans, {
    maxTiles: 1,
    buildTile(_world, entries) {
      builtAt.push(entries[0].building.p[0][0]);
      const geometry = new THREE.BufferGeometry();
      geometry.dispose = () => disposedGeometry.push(geometry);
      const mesh = new THREE.Mesh(geometry, sharedMaterial);
      const group = new THREE.Group();
      group.add(mesh);
      return group;
    },
  });
  districts.update({ x: 1600, z: 0 }, 10);
  districts.update({ x: 0, z: 0 }, 10);
  assert.deepEqual(builtAt, [0, 160, 1600, 0]);
  assert.equal(districts.group.children.length, 1, 'resident tile count stays within the limit');
  assert.equal(disposedGeometry.length, 3, 'all evicted geometries are released');
  assert.equal(sharedMaterial.disposeCount, 0, 'shared material remains alive while a tile uses it');
});

test('districts expose pending tiles so the frame loop can build them without throttle delay', () => {
  const builtAt = [];
  const plans = [[0, 160, 320, 480, 640].map((x) => ({ building: { p: [[x, 0]] } }))];
  const districts = facadeDistricts({ data: { start: { x: 0, z: 0 } } }, plans, {
    maxTiles: 10,
    buildTile(_world, entries) {
      builtAt.push(entries[0].building.p[0][0]);
      return new THREE.Group();
    },
  });
  districts.update({ x: 0, z: 0 }, 800);
  assert.equal(districts.hasPending, true);
  districts.update({ x: 0, z: 0 }, 800);
  assert.equal(districts.hasPending, true);
  districts.update({ x: 0, z: 0 }, 800);
  assert.equal(districts.hasPending, false);
  assert.deepEqual(builtAt, [0, 160, 320, 480, 640]);
});
