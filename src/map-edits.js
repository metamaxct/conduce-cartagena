import { isDrivable } from './world.js';

export const OBJECT_LABELS = { tree: 'Árbol', bench: 'Banco', lamp: 'Farola', planter: 'Jardinera' };
const identifier = /^[a-z\d_-]{1,80}$/i;
const color = /^#[a-f\d]{6}$/i;
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const finitePosition = (value) => Number.isFinite(value) && Math.abs(value) <= 1e6;
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const keys = (value, required, optional = []) => record(value) && required.every((key) => Object.hasOwn(value, key)) &&
  Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
const entries = (value, check) => record(value) && Object.entries(value).every(([id, item]) => identifier.test(id) && check(item));
const validHeading = (value) => integer(value, 0, 359);
const validTarget = (target) => keys(target, ['type', 'id', 'name', 'at']) &&
  ['building', 'monument', 'street'].includes(target.type) && typeof target.id === 'string' && identifier.test(target.id) &&
  typeof target.name === 'string' && Array.isArray(target.at) && target.at.length === 2 && target.at.every(finitePosition);
const validCell = (cell) => Array.isArray(cell) && cell.length === 3 && cell.every((value) => integer(value, -1e6, 1e6)) && integer(cell[2], 1, 1000);
const validRequest = (request) => keys(request, ['id', 'kind', 'note', 'targets'], ['cells']) &&
  typeof request.id === 'string' && identifier.test(request.id) && ['modelar', 'corregir', 'colocar'].includes(request.kind) &&
  typeof request.note === 'string' && request.note.length <= 2000 &&
  Array.isArray(request.targets) && request.targets.every(validTarget) &&
  (!Object.hasOwn(request, 'cells') || Array.isArray(request.cells) && request.cells.every(validCell)) &&
  (request.targets.length > 0 || request.cells?.length > 0);
const validList = (value, check) => Array.isArray(value) && value.every(check) && new Set(value.map(({ id }) => id)).size === value.length;

export const validRoadEdit = (edit) => keys(edit, ['forward', 'backward']) &&
  integer(edit.forward, 0, 12) && integer(edit.backward, 0, 12) &&
  edit.forward + edit.backward >= 1 && edit.forward + edit.backward <= 12;

const validBuilding = (edit) => keys(edit, ['reconstruct'], ['color']) && typeof edit.reconstruct === 'boolean' &&
  (!Object.hasOwn(edit, 'color') || typeof edit.color === 'string' && color.test(edit.color));
const validObject = (item) => keys(item, ['id', 'kind', 'x', 'z', 'heading']) &&
  typeof item.id === 'string' && identifier.test(item.id) && Object.hasOwn(OBJECT_LABELS, item.kind) &&
  finitePosition(item.x) && finitePosition(item.z) && validHeading(item.heading);

export function normalizeMapEdits(data) {
  if (!keys(data, ['revision', 'headings', 'requests'], ['roads', 'buildings', 'objects']) ||
    !integer(data.revision, 0, Number.MAX_SAFE_INTEGER) || !entries(data.headings, validHeading) ||
    !validList(data.requests, validRequest) || !entries(data.roads ?? {}, validRoadEdit) ||
    !entries(data.buildings ?? {}, validBuilding) || !validList(data.objects ?? [], validObject) ||
    Object.values(data).includes(null)) {
    throw new Error('El archivo de cambios tiene un formato inesperado.');
  }
  return { ...data, roads: data.roads ?? {}, buildings: data.buildings ?? {}, objects: data.objects ?? [] };
}

const roadKeys = new WeakMap();

// Las vías del mapa compilado tienen geometría y nombre, pero no conservan el identificador OSM.
export function editorRoadKey(road) {
  if (roadKeys.has(road)) return roadKeys.get(road);
  const text = JSON.stringify([road.k, road.n ?? '', road.p, !!road.t, !!road.deck]);
  let hashA = 2166136261;
  let hashB = 5381;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    hashA = Math.imul(hashA ^ code, 16777619);
    hashB = Math.imul(hashB, 33) ^ code;
  }
  const key = 'r-' + (hashA >>> 0).toString(36) + '-' + (hashB >>> 0).toString(36);
  roadKeys.set(road, key);
  return key;
}

export const isEditableRoad = (road) => isDrivable(road) && !road.bike &&
  !['pedestrian', 'track', 'raceway'].includes(road.k);

export const headingFromTurn = (turn) => ((180 - turn * 180 / Math.PI) % 360 + 360) % 360;

export function monumentTurn(world, id, fallback) {
  const heading = world.monumentHeadings?.[id];
  return Number.isFinite(heading) && heading >= 0 && heading < 360 ? Math.PI - heading * Math.PI / 180 : fallback;
}
