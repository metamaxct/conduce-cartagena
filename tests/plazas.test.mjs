import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { prepareAxisElevations } from '../src/axis-streets.js';
import { buildPlazaBuildings, plazaBuildingIndices } from '../src/plaza-buildings.js';
import { buildPlazaSpaces, mandarachePalms } from '../src/plazas.js';
import { DAVO, INMACULADA, INMACULADA_MONUMENT, MANDARACHE_MONOLITH, PLAZA_APPEARANCES, PLAZA_FRONTS, RISUENO, preparePlazaDestinations } from '../src/plazas-plan.js';
import { carBlocked, createWorld, pointInRing } from '../src/world.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
preparePlazaDestinations(data);
const world = createWorld(data);
const indices = plazaBuildingIndices(world);
const plazas = buildPlazaSpaces(world);

test('la entrada del Teatro Romano, el Gobierno Militar y el cine sustituyen sus edificios genéricos', () => {
  const buildings = buildPlazaBuildings(world, indices);
  for (const [id,name] of [['w49293824','Palacio Riquelme'],['w49261221','Gobierno Militar'],['w48774733','Cine Central']]) {
    assert.ok(indices.some((i)=>data.buildings[i].id===id));
    const model = buildings.getObjectByName(name);
    assert.ok(model);
    const box = new THREE.Box3().setFromObject(model);
    assert.ok(box.max.y - box.min.y > 12,name);
  }
  const plan = prepareAxisElevations(world,new Set(indices),{fronts:PLAZA_FRONTS,appearances:PLAZA_APPEARANCES,replacedBuildings:[348]});
  assert.ok(plan.facades.length >= 30 && plan.facades.every(({height})=>Number.isFinite(height)));
  assert.ok(plan.shells.has(429) && plan.shells.has(348));
});

test('Risueño incorpora la estatua y los destinos se pueden localizar', () => {
  const statue=plazas.getObjectByName('Monumento a la Inmaculada · Manuel Ardil');
  const box=new THREE.Box3().setFromObject(statue);
  assert.ok(box.max.y-box.min.y>6);
  assert.equal(world.blockedAt(...INMACULADA),'objeto');
  assert.ok(pointInRing(...INMACULADA,RISUENO) && !world.onRoad(...INMACULADA));
  assert.ok(Math.abs(INMACULADA_MONUMENT.turn-Math.atan2(DAVO[0]-INMACULADA[0],DAVO[1]-INMACULADA[1]))<1e-8);
  assert.ok(data.landmarks.some(({n})=>/Risueño/.test(n)));
  assert.ok(data.landmarks.some(({n})=>/Mandarache/.test(n)));
});

test('la vela supera 34 metros y las cuatro entradas de la rotonda siguen transitables', () => {
  const model=plazas.getObjectByName('Rotonda del Mandarache');
  const box=new THREE.Box3().setFromObject(model);
  assert.ok(box.max.y-world.heightAt(...MANDARACHE_MONOLITH)>34);
  assert.ok(mandarachePalms().every(({x,z})=>!world.onRoad(x,z)));
  assert.equal(world.blockedAt(...MANDARACHE_MONOLITH),'edificio');
  const circulation=data.roads.filter(({n})=>n==='Plaza Severo Ochoa');
  for (const {p} of circulation) for (let i=1;i<p.length;i++) {
    const [[a,b],[x,z]]=[p[i-1],p[i]];
    const heading=Math.atan2(x-a,z-b);
    assert.equal(carBlocked(world,(a+x)/2,(b+z)/2,heading),null,`paso en ${a}, ${b}`);
  }
});
