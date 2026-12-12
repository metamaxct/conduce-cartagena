import * as THREE from '../vendor/three.module.js';
import { editorRoadKey, isEditableRoad, OBJECT_LABELS, validRoadEdit } from './map-edits.js';
import { frame, mesher } from './landmarks-kit.js';
import { addEditedTreesAndLamps } from './props.js';
import { addEditorFurniture } from './street-objects.js';
import { byTile } from './tiles.js';

export function editedRoad(road, edit) {
  if (!validRoadEdit(edit)) return road;
  const { forward, backward } = edit;
  const edited = { ...road, lanes: forward + backward, editorLanes: true };
  delete edited.lanesBothWays;
  delete edited.lanesForward;
  delete edited.lanesBackward;
  delete edited.o;
  if (forward && backward) {
    edited.lanesForward = forward;
    edited.lanesBackward = backward;
  } else {
    edited.o = 1;
    edited.lanesForward = edited.lanes;
  }
  if (!forward) {
    // Conserva los perfiles de altura de cada extremo al invertir el sentido del trazado.
    for (const field of ['p', 'e', 'span', 'y']) {
      if (Array.isArray(edited[field])) edited[field] = [...edited[field]].reverse();
    }
  }
  return edited;
}

export function applyRoadEdits(map, edits) {
  if (!Object.keys(edits?.roads ?? {}).length) return map;
  map.roads = map.roads.map((road) => isEditableRoad(road) ? editedRoad(road, edits.roads[editorRoadKey(road)]) : road);
  return map;
}

export function applyBuildingEdits(map, edits) {
  if (!Object.keys(edits?.buildings ?? {}).length) return map;
  for (const building of map.buildings) {
    const change = Object.hasOwn(edits.buildings, building.id) ? edits.buildings[building.id] : null;
    if (/^#[0-9a-f]{6}$/i.test(change?.color ?? '')) building.editorColor = change.color;
  }
  return map;
}

export function buildEditorObjects(world, edits, { collision = true } = {}) {
  const group = new THREE.Group();
  group.name = 'Mobiliario añadido en el editor';
  const tiles = byTile(mesher);
  const trees = [], lamps = [];
  for (const item of edits?.objects ?? []) {
    const { x, z, kind, heading } = item;
    if (!Object.hasOwn(OBJECT_LABELS, kind) || ![x, z, heading].every(Number.isFinite)) continue;
    const turn = heading * Math.PI / 180;
    if (kind === 'tree') {
      trees.push(item);
    } else if (kind === 'lamp') {
      lamps.push({ ...item, angle: Math.PI - turn });
    } else {
      const front = [Math.sin(turn), -Math.cos(turn)];
      const f = frame([x, z], [-front[1], front[0]], front);
      addEditorFurniture(tiles.at(x, z), f, kind, x, world.groundAt(x, z) + 0.18, z);
    }
    if (collision) world.addObstacle(x, z, { tree: 0.29, lamp: 0.15, bench: 0.9, planter: 1.08 }[kind]);
  }
  if (tiles.values().length) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const tile of tiles.values()) group.add(new THREE.Mesh(tile.geometry().deleteAttribute('uv'), material));
  }
  addEditedTreesAndLamps(group, world, trees, lamps);
  return group;
}
