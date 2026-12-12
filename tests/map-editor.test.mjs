import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBuildingEdits, applyRoadEdits, buildEditorObjects } from '../src/editor-runtime.js';
import { editorRoadKey, normalizeMapEdits } from '../src/map-edits.js';
import { laneLayout } from '../src/markings.js';
import { indexEditorRoads, streetDirections } from '../tools/editor-roads.js';

const previous = { revision: 8, headings: { zulo: 90 }, requests: [] };
const streetRoad = (p) => ({ p, w: 10, k: 'residential', n: 'Calle del Editor' });

test('acepta los cambios anteriores y valida la ampliación del JSON', () => {
  assert.deepEqual(normalizeMapEdits(previous), { ...previous, roads: {}, buildings: {}, objects: [] });
  assert.throws(() => normalizeMapEdits({ ...previous, roads: { 'r-1': { forward: 0, backward: 0 } } }));
  assert.throws(() => normalizeMapEdits({ ...previous, buildings: { 'w-1': { reconstruct: true, color: 'rgb(0,0,0)' } } }));
  assert.throws(() => normalizeMapEdits({ ...previous, objects: [{ id: 'a', kind: 'tree', x: 0, z: 0, heading: 360 }] }));
});

test('invierte el sentido de una calzada conservando los perfiles y el original', () => {
  const road = { ...streetRoad([[0, 0], [3, 0], [6, 0]]), e: [3, 4, 5], span: [3, 5], lanesBothWays: 1 };
  const path = mapRoad(road, { forward: 0, backward: 2 });
  assert.equal(path.o, 1);
  assert.deepEqual(path.p, [[6, 0], [3, 0], [0, 0]]);
  assert.deepEqual(path.e, [5, 4, 3]);
  assert.deepEqual(path.span, [5, 3]);
  assert.equal(path.lanesBothWays, undefined);
  assert.equal(laneLayout(path).n, 2);
  assert.deepEqual(road.p, [[0, 0], [3, 0], [6, 0]]);
});

test('reparte carriles de ida y vuelta y mantiene la referencia en tramos invertidos', () => {
  const a = streetRoad([[0, 0], [20, 0]]);
  const b = streetRoad([[40, 0], [20, 0]]);
  const c = streetRoad([[40, 0], [40, 20]]);
  const roads = indexEditorRoads([a, b, c]);
  const refs = streetDirections(roads.streets[0]);
  assert.deepEqual([a, b, c].map((road) => refs.get(roads.segments.get(editorRoadKey(road)))), [1, -1, 1]);
  const layout = laneLayout(mapRoad(a, { forward: 2, backward: 1 }));
  assert.equal(layout.oneWay, false);
  assert.equal(layout.n, 3);
  assert.equal(layout.dividers.length, 1);
});

test('aplica color al edificio y crea los cuatro elementos en el juego', () => {
  const map = { buildings: [{ id: 'w1' }, { id: 'w2' }] };
  applyBuildingEdits(map, { buildings: { w1: { reconstruct: true, color: '#113355' } } });
  assert.equal(map.buildings[0].editorColor, '#113355');
  assert.equal(map.buildings[1].editorColor, undefined);
  const added = [];
  const world = { groundAt: () => 3, addObstacle: (...args) => added.push(args) };
  const objects = ['tree', 'lamp', 'bench', 'planter'].map((kind, i) => ({ id: kind, kind, x: i * 5, z: 0, heading: 90 }));
  const group = buildEditorObjects(world, { objects });
  assert.ok(group.children.every((node) => node.isMesh && node.geometry.attributes.position.count > 0));
  assert.deepEqual(added.map(([x, z]) => [x, z]), objects.map(({ x, z }) => [x, z]));
});

function mapRoad(road, edit) {
  return applyRoadEdits({ roads: [road] }, { roads: { [editorRoadKey(road)]: edit } }).roads[0];
}
