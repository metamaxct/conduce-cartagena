import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { prepareAxisElevations } from '../src/axis-streets.js';
import { centroid } from '../src/landmarks-kit.js';
import { buildLago } from '../src/lago.js';
import { ARCO, LAGO_APPEARANCES, LAGO_EXCAVATIONS, LAGO_FRONTS, prepareLagoDestinations } from '../src/lago-plan.js';
import { buildRectorado, rectoradoBuildingIndices } from '../src/rectorado.js';
import { carBlocked, createWorld, pointInRing, segmentDistance } from '../src/world.js';

const data=JSON.parse(readFileSync(new URL('../data/cartagena.json',import.meta.url),'utf8'));
const world=createWorld(data);
const lago=buildLago(world);
const rectorado=buildRectorado(world,rectoradoBuildingIndices(world));

test('las dos catas tienen un fondo por debajo del pavimento y un borde protegido', () => {
  for (const ring of LAGO_EXCAVATIONS) {
    const [x,z]=centroid(ring);
    const surface=world.heightAt(x,z);
    const ray=new THREE.Raycaster(new THREE.Vector3(x,surface+3,z),new THREE.Vector3(0,-1,0));
    const [hit]=ray.intersectObject(lago,true);
    assert.ok(hit && hit.point.y<surface-1);
    for (const [j,[ax,az]] of ring.entries()) {
      const [bx,bz]=ring[(j+1)%ring.length];
      assert.equal(world.blockedAt((ax+bx)/2,(az+bz)/2),'objeto');
      assert.ok(!world.onRoad(ax,az));
    }
  }
});

test('se reconstruyen las fachadas por parcelas y los vehículos pueden rodear El Lago', () => {
  const plan=prepareAxisElevations(world,new Set(),{fronts:LAGO_FRONTS,appearances:LAGO_APPEARANCES,replacedBuildings:[]});
  assert.ok(plan.facades.length>=24 && plan.facades.every(({height})=>Number.isFinite(height)));
  assert.ok(plan.facades.some(({building,height})=>building.id==='w273616575' && height>30));
  for (const {p} of data.roads.filter(({n})=>n==='Plaza de La Merced' || n==='Calle San Diego')) {
    for (let i=1;i<p.length;i++) {
      const [[a,b],[x,z]]=[p[i-1],p[i]];
      assert.equal(carBlocked(world,(a+x)/2,(b+z)/2,Math.atan2(x-a,z-b)),null);
    }
  }
});

test('el arco conserva el vano central junto a San Diego y el Rectorado conserva el patio abierto', () => {
  const arc=rectorado.getObjectByName('Arco de la Misericordia · La Milagrosa');
  const bounds=new THREE.Box3().setFromObject(arc);
  assert.ok(bounds.max.y-bounds.min.y>5.5);
  const sanDiego=data.roads.filter(({n})=>n==='Calle San Diego');
  for (const {p,w} of sanDiego) {
    assert.ok(p.slice(1).every((b,i)=>segmentDistance(...ARCO,p[i],b).d>w/2+2));
  }
  assert.equal(world.blockedAt(...ARCO),null);
  const b=data.buildings.find(({id})=>id==='w48683536');
  assert.ok(!pointInRing(490,-430,b.p));
  assert.ok(Number.isFinite(b.roofAt()));
  prepareLagoDestinations(data);
  prepareLagoDestinations(data);
  assert.equal(data.landmarks.filter(({n})=>n==='Arco de la Misericordia').length,1);
});
