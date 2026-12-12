// Converts raw/ (OSM + IGN relief) into data/cartagena.json. Re-runnable, no dependencies.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BBOX, CORE, FAR_STEP, ORIGIN, OUT, OUTER, PARK, RAW, STEP, WIDE } from './config.mjs';
import { existsSync } from 'node:fs';
import { planSenda } from './senda.mjs';

const SEA = -40; // decimetres
const MIN_LAND = 8;

// ---------- projection ----------
const { lat: lat0, lon: lon0 } = ORIGIN;
const KX = Math.cos((lat0 * Math.PI) / 180) * 111320;
const KZ = 110574;
const r1 = (v) => Math.round(v * 10) / 10 || 0;
const project = (lat, lon) => [(lon - lon0) * KX, -(lat - lat0) * KZ];
const unproject = (x, z) => [lat0 - z / KZ, lon0 + x / KX];

const boundsOf = (box) => ({
  minX: r1((box.west - lon0) * KX),
  maxX: r1((box.east - lon0) * KX),
  minZ: r1(-(box.north - lat0) * KZ),
  maxZ: r1(-(box.south - lat0) * KZ),
});
const bounds = boundsOf(BBOX);
const core = boundsOf(CORE);
// La ampliación: el mapa jugable es la unión de `bounds` (el centro, relieve de 5 m) y los recuadros de OUTER
// (relieve de 10 m, ver más abajo). Ninguno se solapa con otro, así que cada trozo de calle sale una sola vez.
const wide = boundsOf(WIDE);
const previousRects = [bounds, ...Object.entries(OUTER).filter(([name]) => name !== 'enlace').map(([, box]) => boundsOf(box))];
const rects = [...previousRects, boundsOf(OUTER.enlace)];
const park = boundsOf(PARK);
const inside = ([x, z], box) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
const inPreviousRects = (point) => previousRects.some((box) => inside(point, box));
const inRects = (point) => rects.some((box) => inside(point, box));
const inOld = ([x, z]) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;

// ---------- geometry ----------
const inBounds = ([x, z]) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;

function dedupe(points) {
  return points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
}
const roundPoints = (pts) => dedupe(pts.map(([x, z]) => [r1(x), r1(z)]));

function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a / 2);
}

// Rounded ring without the closing point, or null if degenerate.
function cleanRing(pts) {
  const r = roundPoints(pts);
  while (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop();
  return r.length >= 3 && ringArea(r) > 0.5 ? r : null;
}

function pointInRing([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment([px, pz], [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

// Liang-Barsky clip of a polyline to the bounds; returns the pieces inside.
function clipLine(pts, box = bounds) {
  const pieces = [];
  let current = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const dx = pts[i + 1][0] - ax;
    const dz = pts[i + 1][1] - az;
    let t0 = 0;
    let t1 = 1;
    let visible = true;
    for (const [p, q] of [[-dx, ax - box.minX], [dx, box.maxX - ax], [-dz, az - box.minZ], [dz, box.maxZ - az]]) {
      if (p === 0) visible &&= q >= 0;
      else if (p < 0) t0 = Math.max(t0, q / p);
      else t1 = Math.min(t1, q / p);
    }
    if (!visible || t0 > t1) {
      current = null;
      continue;
    }
    if (!current || t0 > 0) pieces.push((current = [[ax + t0 * dx, az + t0 * dz]]));
    current.push([ax + t1 * dx, az + t1 * dz]);
    if (t1 < 1) current = null;
  }
  return pieces.map(roundPoints).filter((p) => p.length >= 2);
}

// Sutherland-Hodgman clip of a ring to the bounds.
function clipRing(ring, box = bounds) {
  let out = ring;
  for (const [axis, limit, sign] of [[0, box.minX, 1], [0, box.maxX, -1], [1, box.minZ, 1], [1, box.maxZ, -1]]) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i];
      const b = input[(i + 1) % input.length];
      const aIn = (a[axis] - limit) * sign >= 0;
      const bIn = (b[axis] - limit) * sign >= 0;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
  }
  return cleanRing(out);
}

// El trozo de cada recuadro (los recuadros no se solapan, así que no hay calles dobles).
const clipLines = (pts) => rects.flatMap((box) => clipLine(pts, box));

// ---------- OSM ----------
const readJson = async (file) => JSON.parse(await readFile(path.join(RAW, file), 'utf8'));
const oldOsm = await readJson('osm.json');
// Los recuadros nuevos: lo que ya estaba en osm.json no se repite, y sus elementos van después de los antiguos.
const osm = { elements: [...oldOsm.elements] };
const oldIds = new Set(oldOsm.elements.map((e) => e.type[0] + e.id));
const seenIds = new Set(oldIds);
const enlaceOnly = new Set();

// La API de OpenStreetMap devuelve nodos y referencias; Overpass ya adjunta la geometría.
function withGeometry(tile) {
  if (tile.osm3s) return tile.elements;
  const nodes = new Map(tile.elements.filter((e) => e.type === 'node').map(({ id, lat, lon }) => [id, { lat, lon }]));
  const ways = new Map(tile.elements.filter((e) => e.type === 'way').map((e) => {
    const points = e.nodes.map((id) => nodes.get(id));
    return [e.id, { ...e, geometry: points.every(Boolean) ? points : [] }];
  }));
  const relations = tile.elements.filter((e) => e.type === 'relation' && e.tags?.type === 'multipolygon').map((e) => ({
    ...e,
    members: e.members.map((member) => ({ ...member, geometry: ways.get(member.ref)?.geometry })),
  }));
  return [...ways.values(), ...relations];
}

for (const name of Object.keys(OUTER)) {
  const file = `osm-${name}.json`;
  if (!existsSync(path.join(RAW, file))) continue;
  for (const e of withGeometry(await readJson(file))) {
    const key = e.type[0] + e.id;
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    osm.elements.push(e);
    if (name === 'enlace') enlaceOnly.add(e);
  }
}
const lookup = await readJson('landmarks.json');

const toPoints = (geometry) => (geometry ?? []).filter(Boolean).map((g) => project(g.lat, g.lon));
const samePoint = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
const isClosed = (pts) => pts.length > 3 && samePoint(pts[0], pts.at(-1));

// Joins the member ways of one role into closed rings.
function stitch(members) {
  const parts = members.map((m) => toPoints(m.geometry)).filter((p) => p.length >= 2);
  const rings = [];
  let broken = 0;
  while (parts.length) {
    let ring = parts.pop();
    while (!samePoint(ring[0], ring.at(-1))) {
      const end = ring.at(-1);
      const i = parts.findIndex((p) => samePoint(p[0], end) || samePoint(p.at(-1), end));
      if (i < 0) break;
      const [next] = parts.splice(i, 1);
      if (!samePoint(next[0], end)) next.reverse();
      ring = ring.concat(next.slice(1));
    }
    if (samePoint(ring[0], ring.at(-1))) rings.push(ring);
    else broken++;
  }
  return { rings, broken };
}

const number = (value) => {
  const n = parseFloat(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const yes = (value) => value !== undefined && value !== 'no';

const WIDTHS = {
  motorway: 11, trunk: 10, primary: 10, secondary: 9, tertiary: 8, unclassified: 6, residential: 6,
  motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 5,
  living_street: 5, service: 4, pedestrian: 5, track: 3, cycleway: 2, footway: 2, steps: 2, path: 1.5,
};
// Anchuras de la calzada útil comprobadas en ortofoto PNOA, sin carril bici, acera ni isletas.
const ROAD_SURVEY = {
  146412538: { w: 5.2, lanes: 1 }, // Calle Real, hacia el puerto
  158710476: { w: 5.2, lanes: 1 }, // Calle Real, hacia Plaza de España
  276586347: { w: 5.2, lanes: 1 },
  23152666: { w: 6.8 }, // Glorieta de la estación
  1302882686: { w: 6.8 },
  1302882687: { w: 6.8 },
  1302882688: { w: 6.8 },
  1302882689: { w: 6.8 },
  259232505: { w: 7.6 }, // Aproximación occidental a la glorieta del Peral
  488411483: { w: 7.6 },
  340273032: { w: 7.6 },
  1100651417: { w: 7.6 },
  33779823: { w: 5.1 }, // Ramal de un carril en las Puertas de San José
  1097398641: { w: 5.1 },
};
const laneCount = (value) => /^[1-9]\d*$/.test(value ?? '') ? Number(value) : undefined;
const NOT_A_ROAD = new Set(['proposed', 'construction', 'platform', 'elevator', 'corridor', 'razed', 'abandoned', 'ladder']);
const LOW_BUILDINGS = new Set(['garage', 'garages', 'shed', 'roof', 'carport', 'hut']);
const CITY_VIADUCT = new Set([361560602, 361560603, 361560604, 361574784]);

const roads = [];
const cityViaduct = new Set();
const buildings = [];
const areas = [];
const lines = [];
const coastline = []; // unclipped, for the sea flood fill
const stats = { taggedHeight: 0, brokenRings: 0 };
const inCore = new Set();
const addedBuildings = new Set(); // id|primer vértice, para no repetir un edificio que llega por dos descargas
const laterBuildings = []; // los de fuera del centro: se añaden al final para no mover el número de los de dentro
const enlaceBuildings = [];

function addBuilding(tags, outer, holes, id, accept = inBounds) {
  const ring = cleanRing(outer);
  if (!ring) return;
  const centre = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  if (!accept(centre)) return;
  const once = `${id}|${ring[0]}`;
  if (addedBuildings.has(once)) return;
  addedBuildings.add(once);
  const height = number(tags.height);
  const levels = number(tags['building:levels']);
  if (height || levels) stats.taggedHeight++;
  const building = { p: ring };
  const inner = holes.map(cleanRing).filter(Boolean);
  if (inner.length) building.holes = inner;
  building.h = r1(height ?? (levels ? levels * 3 + 0.5 : LOW_BUILDINGS.has(tags.building) ? 4 : 10));
  if (tags.name) building.n = tags.name;
  building.id = id;
  // El contorno de OSM (w221486829) une el bloque del este con el paso elevado que cruza la calle Gisbert
  // (el centro de formación de Cruz Roja, a 5 m de la calzada). El paso no es un edificio: se dibuja
  // aparte en src/gisbert.js, y aquí solo queda el bloque, que es el vecino en el que se apoya.
  // El centro se calculó arriba con el contorno entero, para que el edificio conserve su número.
  if (id === 'w221486829') {
    const block = [13, 0, 1, 2, 3, 4, 5, 6];
    const keep = ring.length === 14 && [[323, -119.4], [323.8, -119.9], [334.4, -126.2], [343.6, -109.7], [342.4, -109.1], [332.8, -104.1], [329.8, -109.3], [329, -108.8]].every((q, i) => Math.hypot(ring[block[i]][0] - q[0], ring[block[i]][1] - q[1]) < 0.3);
    if (!keep) throw new Error('el contorno de w221486829 ha cambiado: revisar el bloque que se conserva junto al paso elevado de Gisbert');
    building.p = block.map((i) => ring[i]);
  }
  // El Museo-Refugio está excavado en la ladera: solo asoma su frente, no un bloque hasta la cima.
  if (id === 'w226000065') building.cave = 1;
  const [x, z] = centre;
  if (x >= core.minX && x <= core.maxX && z >= core.minZ && z <= core.maxZ) inCore.add(building);
  buildings.push(building);
}

function collectBuilding(el, outer, holes) {
  const id = el.type[0] + el.id;
  const append = (accept) => addBuilding(el.tags, outer, holes, id, accept);
  if (enlaceOnly.has(el)) enlaceBuildings.push(append);
  else {
    append(inBounds);
    laterBuildings.push(append);
  }
}

const areaKind = (t) =>
  t.leisure === 'park' || t.leisure === 'garden' ? 'park'
  : t.natural === 'beach' ? 'beach'
  : t.natural === 'water' ? 'water'
  : t.man_made === 'pier' || t.man_made === 'breakwater' ? t.man_made
  : null;

function addArea(kind, ring) {
  for (const box of rects) {
    const clipped = clipRing(ring, box);
    if (clipped) areas.push({ k: kind, p: clipped });
  }
}

// Fuera del centro no se guardan los pasos de peatones, escaleras ni caminos sueltos (pesan mucho y no se conducen):
// solo los del Parque de los Canales y del monte Roldán, donde está la senda. Las pistas y caminos de tierra del
// resto, solo si son de un mínimo de importancia (los de la ronda y las carreteras sí entran siempre).
const FAR_FOOT = new Set(['footway', 'steps', 'corridor', 'path', 'cycleway', 'bridleway', 'track', 'pedestrian']);
const ROLDAN = { minX: -5600, maxX: -3400, minZ: -700, maxZ: 1500 };
function keepRoad(highway, piece, tags) {
  if (!FAR_FOOT.has(highway) || piece.every(inOld)) return true;
  const inside = (box) => piece.some(([x, z]) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ);
  if (inside(park) || inside(ROLDAN)) return highway !== 'steps' && highway !== 'corridor';
  return highway === 'pedestrian' || (highway === 'cycleway' && tags.name) || (highway === 'track' && Boolean(tags.name));
}

// Outer ways of building relations are emitted by the relation only.
const relationOuters = new Set(
  osm.elements
    .filter((e) => e.type === 'relation' && yes(e.tags?.building))
    .flatMap((e) => e.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => m.ref)),
);

// Piezas que se añaden a mano más abajo: si una descarga nueva las trae, no se repiten.
const BY_HAND = new Set([277617800, 56061860, 56061859, 36894302]);
for (const el of osm.elements) {
  if (BY_HAND.has(el.id)) continue;
  const tags = el.tags ?? {};
  if (el.type === 'relation') {
    const members = el.members.filter((m) => m.type === 'way');
    const outer = stitch(members.filter((m) => m.role !== 'inner'));
    const inner = stitch(members.filter((m) => m.role === 'inner'));
    stats.brokenRings += outer.broken + inner.broken;
    if (yes(tags.building)) {
      for (const ring of outer.rings) {
        const holes = inner.rings.filter((h) => pointInRing(h[0], ring));
        collectBuilding(el, ring, holes);
      }
    }
    const kind = areaKind(tags);
    if (kind) for (const ring of outer.rings) addArea(kind, ring);
    continue;
  }
  if (el.type !== 'way') continue;
  const pts = toPoints(el.geometry);
  if (pts.length < 2) continue;

  // La carretera del monte al faro de Navidad figura en obras en OSM, pero es la que se recorre.
  const highway = tags.highway === 'construction' && /Espalmador/.test(tags.name ?? '') ? 'tertiary' : tags.highway;
  // Los túneles cerrados al público (los diques de submarinos) no se abren.
  if (highway && !NOT_A_ROAD.has(highway) && !(yes(tags.tunnel) && tags.access === 'no')) {
    const reversed = tags.oneway === '-1';
    const ring = ['roundabout', 'circular'].includes(tags.junction);
    const oneway = reversed || ['yes', 'true', '1'].includes(tags.oneway) ||
      (tags.oneway === undefined && (tags.junction === 'roundabout' || highway === 'motorway'));
    const surveyed = ROAD_SURVEY[el.id];
    const lanes = surveyed?.lanes ?? laneCount(tags.lanes);
    const forward = laneCount(tags[reversed ? 'lanes:backward' : 'lanes:forward']);
    const backward = laneCount(tags[reversed ? 'lanes:forward' : 'lanes:backward']);
    const shared = laneCount(tags['lanes:both_ways']);
    for (const piece of clipLines(reversed ? [...pts].reverse() : pts)) {
      if (!keepRoad(highway, piece, tags)) continue;
      const nominal = WIDTHS[highway] ?? 4;
      const count = lanes ?? ((forward ?? 0) + (backward ?? 0) + (shared ?? 0));
      const width = surveyed?.w ?? number(tags.width) ?? Math.max(nominal, count >= 3 ? count * 2.85 + 0.4 : 0);
      const road = { p: piece, w: r1(width), k: highway };
      const access = tags.motor_vehicle ?? tags.vehicle ?? tags.access;
      if (['no', 'private', 'destination', 'delivery', 'customers', 'permit'].includes(access)) road.access = access;
      if (['yes', 'designated', 'permissive', 'no', 'private'].includes(tags.bicycle)) road.cycleAccess = tags.bicycle;
      const foot = tags.foot ?? tags.access;
      if (['yes', 'designated', 'permissive', 'no', 'private'].includes(foot)) road.footAccess = foot;
      for (const side of ['left', 'right']) {
        const parking = tags[`parking:${side}`] ?? tags['parking:both'];
        if (parking !== 'street_side') continue;
        const orientation = tags[`parking:${side}:orientation`] ?? tags['parking:both:orientation'];
        const field = (side === 'left') !== reversed ? 'parkingLeft' : 'parkingRight';
        road[field] = orientation === 'diagonal' ? 'd' : orientation === 'perpendicular' ? 'p' : 'l';
      }
      if (tags.name) road.n = tags.name;
      if (oneway) road.o = 1;
      if (ring) road.r = 1;
      if (lanes) road.lanes = lanes;
      if (forward) road.lanesForward = forward;
      if (backward) road.lanesBackward = backward;
      if (shared) road.lanesBothWays = shared;
      if (yes(tags.bridge)) road.b = 1;
      // Un paso bajo un edificio no es un túnel que haya que excavar.
      // Sin aquel edificio encima, su "túnel" de la calle Gisbert es calle normal.
      if (yes(tags.tunnel) && el.id !== 452547581) road.t = tags.tunnel === 'building_passage' ? 2 : 1;
      if (el.id === 33837751) road.n = 'Túnel de Cala Cortina';
      // El de la calle Gisbert, junto al puerto: pasa bajo la Muralla del Mar.
      if (el.id === 367857656) road.deck = 1;
      roads.push(road);
      if (CITY_VIADUCT.has(el.id)) cityViaduct.add(road);
    }
  }
  if (yes(tags.building) && !relationOuters.has(el.id) && isClosed(pts)) {
    collectBuilding(el, pts, []);
  }
  if (tags.natural === 'coastline') {
    coastline.push(pts);
    for (const p of clipLines(pts)) lines.push({ k: 'coastline', p });
  }

  const kind = areaKind(tags);
  const linear = kind === 'pier' || kind === 'breakwater';
  if (kind && isClosed(pts) && !(linear && tags.area === 'no')) addArea(kind, pts);
  else if (linear) for (const p of clipLines(pts)) lines.push({ k: kind, p });
}

// Cuatro piezas de OpenStreetMap que caen justo fuera de lo descargado, copiadas a mano.
const degrees = (list) => list.map(([lat, lon]) => project(lat, lon));
// El punto de una carretera ya cargada más cercano a otro, para que queden enlazadas.
const joint = (target) => {
  let best = null;
  let gap = Infinity;
  for (const road of roads) {
    for (const p of road.p) {
      const d = Math.hypot(p[0] - target[0], p[1] - target[1]);
      if (d < gap) [best, gap] = [p, d];
    }
  }
  return best;
};
{
  // Puente de la carretera al Espalmador (w277617800). Sigue sin llegar con ninguna de las descargas (OpenStreetMap ya
  // no lo trae con ese número), y de él depende el acceso en coche al faro de Navidad: se copia a mano.
  const [west, middle, east] = degrees([[37.596990, -0.999046], [37.5968908, -0.9988712], [37.5967779, -0.9986508]]);
  roads.push({ p: [joint(west), ...roundPoints(degrees([[37.5969459, -0.9989787]])), ...roundPoints([middle]), joint(east)], w: 8, k: 'tertiary', n: 'Carretera al Espalmador', b: 1 });
  // Bajada a Cala Cortina (w56061860 y w56061859) y la playa (w36894302), en metros locales.
  // En OSM pasa bajo la carretera; aquí es un cruce a nivel, con el punto metido en las dos.
  const crossing = [913.5, 2001.7];
  const over = roads.find((r) => r.k === 'tertiary' && r.p.some((p, i) => i && distToSegment(crossing, r.p[i - 1], p) < 0.5));
  over.p.splice(over.p.findIndex((p, i) => i && distToSegment(crossing, over.p[i - 1], p) < 0.5), 0, crossing);
  roads.push({ p: [joint([919, 1996]), crossing, [909, 2007]], w: 6, k: 'residential', n: 'Cala Cortina' });
  roads.push({ p: [[909, 2007], [905, 2012], [905, 2016], [907, 2021], [921, 2035], [925, 2040], [937, 2062], [945, 2084], [940, 2089], [930, 2090]], w: 6, k: 'residential', n: 'Cala Cortina' });
  addArea('beach', [[805, 2038], [810, 2046], [823, 2040], [860, 2043], [872, 2052], [895, 2074], [903, 2099], [922, 2102], [910, 2044], [892, 2030], [869, 2036], [848, 2029], [828, 2029]]);
}

// La ordenación es estable: los del recuadro original conservan su número.
buildings.sort((a, b) => !inCore.has(a) - !inCore.has(b));
// Los edificios nuevos (fuera del mapa original) van detrás de todos los antiguos, que conservan su número.
const oldCount = buildings.length;
for (const later of laterBuildings) later(inPreviousRects);
// Los tejados, fachadas y alturas citan el índice de los edificios ya publicados.
for (const later of laterBuildings) later((point) => !inPreviousRects(point) && inRects(point));
for (const later of enlaceBuildings) later(inRects);

// ---------- landmarks ----------
const centreOf = (e) => project(e.center?.lat ?? e.lat, e.center?.lon ?? e.lon);
function find(label, test, near) {
  let hits = lookup.elements.filter((e) => test(e.tags ?? {}, e));
  if (near) hits = hits.sort((a, b) => Math.hypot(...centreOf(a).map((v, i) => v - near[i])) - Math.hypot(...centreOf(b).map((v, i) => v - near[i])));
  if (!hits.length) throw new Error(`landmark not found: ${label}`);
  const [x, z] = centreOf(hits[0]);
  return { n: label, x: r1(x), z: r1(z) };
}
const palace = find('Palacio Consistorial', (t) => /Palacio Consistorial/.test(t.name) && yes(t.building));
const castle = find('Castillo de la Concepción', (t) => t.historic === 'castle' && /Concepci/.test(t.name));
const landmarks = [
  find('Teatro Romano', (t) => t.historic === 'archaeological_site' && /^Teatro Romano/.test(t.name)),
  palace,
  find('Muralla del Mar', (t) => t.name === 'Calle Muralla del Mar' && t.highway, [palace.x, palace.z]),
  castle,
  find('Faro de Navidad', (t) => t.man_made === 'lighthouse' && /Navidad/.test(t.name)),
  find('Faro de la Curra', (t) => t.man_made === 'lighthouse' && /Curra/.test(t.name)),
  find('Escudo de Cartagena', (t) => t.historic === 'monument' && t.name === 'Escudo de Cartagena'),
  // Rótulos de sitios que no salen en la consulta de hitos (metros locales).
  { n: 'Estadio Cartagonova', x: -975, z: -1071 },
  { n: 'Fuerte de Navidad', x: -68, z: 1590 },
  { n: 'Cala Cortina', x: 870, z: 2036 },
  // La ampliación (metros locales sacados de OpenStreetMap): el centro comercial Parque Mediterráneo, el polígono de
  // Cabezo Beaza, el parque de Tentegorra (el «de los Canales», junto al depósito de los Canales del Taibilla), su
  // complejo deportivo y la cima del Roldán.
  { n: 'Parque Mediterráneo', x: 3072, z: -2686 },
  { n: 'Polígono Cabezo Beaza', x: 2361, z: -2734 },
  { n: 'Acceso A-30 a Cabezo Beaza', x: 2700, z: -1925 },
  { n: 'Parque de los Canales', x: -4105, z: -319 },
  { n: 'Polideportivo de Tentegorra', x: -4130, z: -420 },
  { n: 'Monte Roldán', x: -4934, z: 1356 },
  find('Monumento a los Héroes de Cavite', (t) => t.historic === 'monument' && /Cavite/.test(t.name)),
];

// ---------- terrain ----------
// El relieve del IGN (MDT05). El servicio remuestrea la cuadrícula en cada petición, así que dem.asc (el centro) y
// dem-wide.asc (todo el mapa) no coinciden celda a celda: el centro sigue con el primero, para que su terreno no
// cambie ni un decímetro, y el resto del mapa usa el segundo.
function loadDem(ascText) {
  const header = {};
  const values = [];
  for (const line of ascText.slice(ascText.indexOf('ncols')).split(/\r?\n/)) {
    const tokens = line.trim().split(/\s+/);
    if (/^[a-z_]+$/i.test(tokens[0])) header[tokens[0].toLowerCase()] = Number(tokens[1]);
    else if (tokens[0].startsWith('--')) break; // end of the multipart section
    else if (tokens[0]) for (const t of tokens) values.push(Number(t));
  }
  const { ncols, nrows } = header;
  const dLon = header.dx ?? header.cellsize;
  const dLat = header.dy ?? header.cellsize;
  if (values.length !== ncols * nrows) throw new Error(`relief grid has ${values.length} values, expected ${ncols * nrows}`);
  return {
    west: header.xllcorner, east: header.xllcorner + ncols * dLon, south: header.yllcorner, north: header.yllcorner + nrows * dLat,
    at(lat, lon) {
      // Cell-centre bilinear sampling; the first data row is the northernmost.
      const cx = Math.max(0, Math.min(ncols - 1, (lon - header.xllcorner) / dLon - 0.5));
      const cy = Math.max(0, Math.min(nrows - 1, (header.yllcorner + nrows * dLat - lat) / dLat - 0.5));
      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      const x1 = Math.min(x0 + 1, ncols - 1);
      const y1 = Math.min(y0 + 1, nrows - 1);
      const cell = (x, y) => {
        const v = values[y * ncols + x];
        return v === header.nodata_value || !(v > -100 && v < 4000) ? 0 : v;
      };
      const tx = cx - x0;
      const ty = cy - y0;
      return (cell(x0, y0) * (1 - tx) + cell(x1, y0) * tx) * (1 - ty) + (cell(x0, y1) * (1 - tx) + cell(x1, y1) * tx) * ty;
    },
  };
}
const demCentre = loadDem(await readFile(path.join(RAW, 'dem.asc'), 'utf8'));
const demWide = existsSync(path.join(RAW, 'dem-wide.asc')) ? loadDem(await readFile(path.join(RAW, 'dem-wide.asc'), 'utf8')) : null;
function elevation(lat, lon) {
  const margin = 0.0002; // unas cuatro celdas: el centro no se acerca al borde de su descarga
  const inside = lat > demCentre.south + margin && lat < demCentre.north - margin && lon > demCentre.west + margin && lon < demCentre.east - margin;
  return !demWide || inside ? demCentre.at(lat, lon) : demWide.at(lat, lon);
}

// Alineada con la rejilla del primer recuadro para que su relieve no cambie.
const x0 = r1(core.minX - Math.ceil((core.minX - bounds.minX) / STEP) * STEP);
const z0 = r1(core.minZ - Math.ceil((core.minZ - bounds.minZ) / STEP) * STEP);
const nx = Math.ceil((bounds.maxX - x0) / STEP) + 1;
const nz = Math.ceil((bounds.maxZ - z0) / STEP) + 1;
const h = new Array(nx * nz);
for (let iz = 0; iz < nz; iz++) {
  for (let ix = 0; ix < nx; ix++) {
    h[iz * nx + ix] = Math.max(MIN_LAND, Math.round(elevation(...unproject(x0 + ix * STEP, z0 + iz * STEP)) * 10));
  }
}

const cellIndex = (x, z) => {
  const ix = Math.max(0, Math.min(nx - 1, Math.round((x - x0) / STEP)));
  const iz = Math.max(0, Math.min(nz - 1, Math.round((z - z0) / STEP)));
  return iz * nx + ix;
};

// Coastline barrier: sampling densely and joining diagonal steps leaves no gap for a 4-connected fill.
// It uses the unclipped ways, because the grid reaches a few metres past the bounds.
const barrier = new Uint8Array(nx * nz);
const mark = (ix, iz) => {
  if (ix >= 0 && iz >= 0 && ix < nx && iz < nz) barrier[iz * nx + ix] = 1;
};
for (const way of coastline) {
  for (let i = 0; i + 1 < way.length; i++) {
    const [ax, az] = way[i];
    const [bx, bz] = way[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (STEP / 10)) || 1;
    let px = null;
    let pz = null;
    for (let s = 0; s <= n; s++) {
      const ix = Math.round((ax + ((bx - ax) * s) / n - x0) / STEP);
      const iz = Math.round((az + ((bz - az) * s) / n - z0) / STEP);
      mark(ix, iz);
      if (px !== null && ix !== px && iz !== pz) mark(ix, pz);
      px = ix;
      pz = iz;
    }
  }
}

// Open water of the harbour, plus the south-west corner and Cala Cortina, which the map edge cuts off.
const SEEDS = [project(37.5935, -0.983), project(37.5833, -0.9952), [840, 2080]];
const sea = new Uint8Array(nx * nz);
const queue = SEEDS.map((p) => {
  const cell = cellIndex(...p);
  if (barrier[cell]) throw new Error('flood seed lies on the coastline');
  sea[cell] = 1;
  return cell;
});
while (queue.length) {
  const c = queue.pop();
  const ix = c % nx;
  for (const n of [ix > 0 ? c - 1 : -1, ix < nx - 1 ? c + 1 : -1, c - nx, c + nx]) {
    if (n >= 0 && n < nx * nz && !sea[n] && !barrier[n]) {
      sea[n] = 1;
      queue.push(n);
    }
  }
}

// Piers and breakwaters stand out of the water.
const solid = [
  ...areas.filter((a) => a.k === 'pier' || a.k === 'breakwater').map((a) => ({ ring: a.p, reach: STEP / 2 })),
  ...lines.filter((l) => l.k !== 'coastline').map((l) => ({ line: l.p, reach: STEP / 2 })),
];
for (const { ring, line, reach } of solid) {
  const pts = ring ?? line;
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const segments = ring ? pts.length : pts.length - 1;
  for (let iz = Math.floor((Math.min(...zs) - reach - z0) / STEP); iz <= Math.ceil((Math.max(...zs) + reach - z0) / STEP); iz++) {
    for (let ix = Math.floor((Math.min(...xs) - reach - x0) / STEP); ix <= Math.ceil((Math.max(...xs) + reach - x0) / STEP); ix++) {
      if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const p = [x0 + ix * STEP, z0 + iz * STEP];
      let covered = ring ? pointInRing(p, ring) : false;
      for (let i = 0; !covered && i < segments; i++) covered = distToSegment(p, pts[i], pts[(i + 1) % pts.length]) <= reach;
      if (covered) sea[iz * nx + ix] = 0;
    }
  }
}
for (let i = 0; i < h.length; i++) if (sea[i]) h[i] = SEA;

// ---------- relieve lejano ----------
// Fuera del centro, rejilla de 10 m con un valor cada dos de la fina en su borde, para que no haya grietas.
// La zona fina va de la segunda a la última fila y columna de la rejilla de 5 m: la primera (que queda 2,8 m fuera del
// mapa original) la dibuja la lejana, y las líneas pares de la lejana coinciden con las impares de la fina.
const fineZone = { minX: x0 + STEP, maxX: x0 + STEP * (nx - 1), minZ: z0 + STEP, maxZ: z0 + STEP * (nz - 1) };
const inFine = (x, z) => x >= fineZone.minX && x <= fineZone.maxX && z >= fineZone.minZ && z <= fineZone.maxZ;
const farX0 = r1(fineZone.minX - FAR_STEP * Math.ceil((fineZone.minX - wide.minX) / FAR_STEP));
const farZ0 = r1(fineZone.minZ - FAR_STEP * Math.ceil((fineZone.minZ - wide.minZ) / FAR_STEP));
const far = {
  x0: farX0, z0: farZ0, step: FAR_STEP,
  nx: Math.ceil((wide.maxX - farX0) / FAR_STEP) + 1,
  nz: Math.ceil((wide.maxZ - farZ0) / FAR_STEP) + 1,
};
far.h = new Array(far.nx * far.nz);
for (let iz = 0; iz < far.nz; iz++) {
  for (let ix = 0; ix < far.nx; ix++) {
    far.h[iz * far.nx + ix] = Math.max(MIN_LAND, Math.round(elevation(...unproject(far.x0 + ix * FAR_STEP, far.z0 + iz * FAR_STEP)) * 10));
  }
}
// Qué vértices lejanos se guardan: los de los recuadros nuevos (y una fila más) y el borde de la zona fina.
const farUsed = new Uint8Array(far.nx * far.nz);
{
  const near = rects.slice(1);
  for (let iz = 0; iz < far.nz; iz++) {
    for (let ix = 0; ix < far.nx; ix++) {
      const x = far.x0 + ix * FAR_STEP;
      const z = far.z0 + iz * FAR_STEP;
      if (x > fineZone.minX + 0.01 && x < fineZone.maxX - 0.01 && z > fineZone.minZ + 0.01 && z < fineZone.maxZ - 0.01) continue;
      if (near.some((b) => x >= b.minX - FAR_STEP && x <= b.maxX + FAR_STEP && z >= b.minZ - FAR_STEP && z <= b.maxZ + FAR_STEP)) farUsed[iz * far.nx + ix] = 1;
    }
  }
}

// ---------- túneles ----------
// Los de verdad son los que pasan bajo el terreno: llevan la altura de la calzada en sus dos bocas
// (road.y) y se excava la trinchera de entrada. Los demás son pasos a ras de suelo: calles normales.
const CARS = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service|pedestrian)$/;
const gridAt = ({ x0, z0, step, nx, nz, h }) => (x, z) => {
  const gx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step));
  const gz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
  const i = Math.floor(gz) * nx + Math.floor(gx);
  const fx = gx % 1;
  const fz = gz % 1;
  const v = fx + fz <= 1 ? h[i] + (h[i + 1] - h[i]) * fx + (h[i + nx] - h[i]) * fz : h[i + nx + 1] + (h[i + nx] - h[i + nx + 1]) * (1 - fx) + (h[i + 1] - h[i + nx + 1]) * (1 - fz);
  return v / 10;
};
// Dentro de la zona de 5 m manda el relieve fino; fuera, el de 10 m (misma regla que world.js).
const fineAt = gridAt({ x0, z0, step: STEP, nx, nz, h });
const farAt = gridAt(far);
const terrainAt = (x, z) => (inFine(x, z) ? fineAt(x, z) : farAt(x, z));
const along = (line, distance) => {
  let left = distance;
  for (let i = 1; i < line.length; i++) {
    const len = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (left <= len || i === line.length - 1) {
      const t = len ? Math.min(1, left / len) : 0;
      return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
    }
    left -= len;
  }
  return line[0];
};
// La calzada que sale de una boca, empezando en ella.
function approach(tunnel, end, inner) {
  for (const road of roads) {
    if (road === tunnel || road.t || !CARS.test(road.k)) continue;
    if (samePoint(road.p[0], end)) return road.p;
    if (samePoint(road.p.at(-1), end)) return [...road.p].reverse();
  }
  const len = Math.hypot(end[0] - inner[0], end[1] - inner[1]);
  return [end, [end[0] + ((end[0] - inner[0]) / len) * 15, end[1] + ((end[1] - inner[1]) / len) * 15]];
}
// El relieve del IGN es el suelo desnudo: bajo la Muralla del Mar solo ve la calle Gisbert, no el
// tablero que pasa por encima. A ese túnel se le sube después el terreno hasta DECK sobre su calzada.
const DECK = 6.2; // algo más que la losa de tunnels.js (TUNNEL_HEIGHT + 0.8)
const SHELF = [4.5, 7.5]; // m desde cada boca (norte, sur) sin subir, para que la calzada no trepe
const NORTH_EXTRA = 7; // la boca norte se adelanta para que la calle de arriba quede bien sobre el hueco
// Antes de esa boca la calle baja encajada entre muros: forma parte del paso, sin techo (road.open).
// Con celdas de 5 m el terreno solo daría una calzada ondulada.
const TRENCH = 70;
const cuts = [];
for (const road of roads) {
  if (road.t !== 1 || !CARS.test(road.k)) continue;
  if (road.deck) {
    const a = road.p[0];
    const [px, pz] = approach(road, a, road.p[1])[1];
    const len = Math.hypot(px - a[0], pz - a[1]);
    const back = TRENCH + NORTH_EXTRA;
    const mouth = [r1(a[0] + ((px - a[0]) / len) * back), r1(a[1] + ((pz - a[1]) / len) * back)];
    road.open = TRENCH;
    for (const other of roads) {
      if (other === road || !CARS.test(other.k)) continue;
      if (samePoint(other.p[0], a)) other.p = [mouth, ...other.p.slice(1)];
      else if (samePoint(other.p.at(-1), a)) other.p = [...other.p.slice(0, -1), mouth];
    }
    road.p = [mouth, ...road.p.slice(1)];
  }
  const mouths = [[road.p[0], road.p[1]], [road.p.at(-1), road.p.at(-2)]].map(([end, inner]) => {
    const out = approach(road, end, inner);
    return { end, out, y: terrainAt(...along(out, 10)) };
  });
  const [a, b] = mouths;
  // La calzada baja un poco antes de entrar, y así el tablero queda a la altura de la muralla.
  if (road.deck) a.y = Math.min(a.y, 5.2);
  const length = Math.hypot(b.end[0] - a.end[0], b.end[1] - a.end[1]);
  let cover = 0;
  for (let s = 0; s <= length; s += 2) {
    const t = s / length;
    cover = Math.max(cover, terrainAt(a.end[0] + (b.end[0] - a.end[0]) * t, a.end[1] + (b.end[1] - a.end[1]) * t) - (a.y + (b.y - a.y) * t));
  }
  if (cover < 3 && !road.deck) {
    delete road.t;
    continue;
  }
  if (road.p.some((p) => distToSegment(p, a.end, b.end.slice()) > 1)) throw new Error(`túnel curvo sin resolver: ${road.n}`);
  road.y = [r1(a.y), r1(b.y)];
  for (const { end, out, y } of mouths) {
    // Hasta 14 m por fuera y unos pocos por dentro de la boca, para que el talud quede tras el frontal.
    const other = end === a.end ? b.end : a.end;
    const depth = Math.min(6, length / 4);
    const line = [along([end, other], depth), end, ...Array.from({ length: 7 }, (_, k) => along(out, (k + 1) * 2))];
    const into = [(other[0] - end[0]) / length, (other[1] - end[1]) / length];
    cuts.push({ line, end, into, depth, reach: road.w / 2 + (road.deck ? 5 : 3), y: Math.round(y * 10) });
  }
}
// ---------- senda de bici al Roldán ----------
// Un trazado inventado (ver scripts/senda.mjs): arranca en el extremo de la pista que sube desde el parque de los Canales
// (el portillo) y sube hasta el mirador de la Batería de Roldán. Lleva road.bike: solo la bici la pisa. Después pasa por
// el mismo perfilado y nivelado que las carreteras, con rampas de como mucho el 10 %.
const SENDA = { from: [-4339.2, -312.3], to: [-4934, 1356], name: 'Senda del Roldán', width: 2.8 };
const sendaPath = (() => {
  if (!roads.some((r) => r.k === 'track' && r.p.some((q) => Math.hypot(q[0] - SENDA.from[0], q[1] - SENDA.from[1]) < 1))) return null;
  const near = buildings.filter((b) => b.p.some(([x, z]) => x > -5600 && x < -3800 && z > -700 && z < 1500));
  const inRing = (x, z, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i];
      const [xj, zj] = ring[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const boxes = near.map((b) => ({ ring: b.p, minX: Math.min(...b.p.map((q) => q[0])) - 12, maxX: Math.max(...b.p.map((q) => q[0])) + 12, minZ: Math.min(...b.p.map((q) => q[1])) - 12, maxZ: Math.max(...b.p.map((q) => q[1])) + 12 }));
  // Tramos de calzada de coches: la senda no los cruza (las pistas de tierra del monte sí: world.js no cierra el paso a un
  // coche que las recorre al pasar por el cruce).
  const wheels = roads.filter((r) => !r.t && CARS.test(r.k));
  const segments = [];
  for (const r of wheels) for (let i = 1; i < r.p.length; i++) segments.push({ a: r.p[i - 1], b: r.p[i], reach: r.w / 2 + 5 });
  const blocked = (x, z) => {
    if (terrainAt(x, z) < 8) return true;
    if (Math.hypot(x - SENDA.from[0], z - SENDA.from[1]) < 25) return false;
    for (const box of boxes) if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ && (inRing(x, z, box.ring) || box.ring.some((q) => Math.hypot(q[0] - x, q[1] - z) < 12))) return true;
    return segments.some(({ a, b, reach }) => Math.min(a[0], b[0]) - reach < x && x < Math.max(a[0], b[0]) + reach && Math.min(a[1], b[1]) - reach < z && z < Math.max(a[1], b[1]) + reach && distToSegment([x, z], a, b) < reach);
  };
  return planSenda({ heightAt: terrainAt, blocked, from: SENDA.from, to: SENDA.to, window: [-5550, -3900, -600, 1480], hard: 0.16, soft: 0.07, weight: 1 });
})();
if (sendaPath) {
  roads.push({ p: sendaPath.map(([x, z]) => [r1(x), r1(z)]), w: SENDA.width, k: 'cycleway', n: SENDA.name, bike: 1 });
  // El mirador de la cima es donde acaba la senda, no donde se pidió (el A* para en lo más alto que alcanza).
  const top = landmarks.find((l) => l.n === 'Monte Roldán');
  if (top) Object.assign(top, { x: r1(sendaPath.at(-1)[0]), z: r1(sendaPath.at(-1)[1]) });
  console.log(`senda del Roldán: ${sendaPath.length} puntos, ${Math.round(sendaPath.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - sendaPath[i][0], q[1] - sendaPath[i][1]), 0))} m`);
}
// ---------- carreteras sobre el monte ----------
// Una carretera no copia la orografía: se le calcula un perfil suave y se allana el terreno a su
// ancho. En el casco antiguo, ajustado a mano, solo las avenidas (como la calle Gisbert): las demás
// calles, y el terreno que las sostiene, se quedan como estaban.
const OLD_TOWN = { minX: -600, maxX: 600, minZ: -700, maxZ: 400 };
const SPACING = 4;
const nodes = new Map();
const links = [];
const nodeAt = ([x, z]) => {
  const k = `${r1(x)},${r1(z)}`;
  if (!nodes.has(k)) nodes.set(k, { x, z, y: Math.max(MIN_LAND / 10, elevation(...unproject(x, z))), near: [], pinned: false });
  return nodes.get(k);
};
for (const road of roads) {
  if (road.t || !(CARS.test(road.k) || road.bike)) continue;
  for (let i = 1; i < road.p.length; i++) {
    const [ax, az] = road.p[i - 1];
    const [bx, bz] = road.p[i];
    const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / SPACING));
    let from = nodeAt(road.p[i - 1]);
    for (let k = 1; k <= parts; k++) {
      const to = nodeAt(k === parts ? road.p[i] : [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]);
      if (to === from) continue;
      const link = { a: from, b: to, len: Math.hypot(to.x - from.x, to.z - from.z), half: road.w / 2, minor: road.k === 'service' || road.k === 'pedestrian' || Boolean(road.bike), bike: Boolean(road.bike), main: /^(trunk|primary|secondary|tertiary)/.test(road.k), viaduct: cityViaduct.has(road), bridge: road.b && road.n !== 'Carretera al Espalmador' };
      from.near.push(to);
      to.near.push(from);
      links.push(link);
      from = to;
    }
  }
}
// Las bocas de los túneles y sus primeros metros quedan a la altura del túnel.
for (const road of roads) {
  if (!road.y) continue;
  for (const [end, y] of [[road.p[0], road.y[0]], [road.p.at(-1), road.y[1]]]) {
    const [a, b] = [road.p[0], road.p.at(-1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const node of nodes.values()) {
      if (Math.hypot(node.x - end[0], node.z - end[1]) > 10) continue;
      // En el de Gisbert, las calles de arriba no bajan a la boca.
      const s = ((node.x - a[0]) * (b[0] - a[0]) + (node.z - a[1]) * (b[1] - a[1])) / len;
      const side = ((node.z - a[1]) * (b[0] - a[0]) - (node.x - a[0]) * (b[1] - a[1])) / len;
      if (road.deck && ((s > 0 && s < len) || Math.abs(side) > road.w / 2 + 2)) continue;
      Object.assign(node, { y, pinned: true });
    }
  }
}
// Las calles que pasan por encima del túnel de Gisbert van a la altura de su tablero.
for (const road of roads) {
  if (!road.deck || !road.y) continue;
  const a = road.p[0];
  const b = road.p.at(-1);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const node of nodes.values()) {
    const s = ((node.x - a[0]) * (b[0] - a[0]) + (node.z - a[1]) * (b[1] - a[1])) / length;
    const side = ((node.z - a[1]) * (b[0] - a[0]) - (node.x - a[0]) * (b[1] - a[1])) / length;
    if (s < road.open + SHELF[0] || s > length - SHELF[1] || Math.abs(side) > road.w / 2 + 3) continue;
    Object.assign(node, { y: road.y[0] + ((road.y[1] - road.y[0]) * s) / length + DECK, pinned: true });
  }
}
const all = [...nodes.values()];
// La senda arranca y acaba a la altura del terreno (el portillo y el mirador).
for (const road of roads) if (road.bike) for (const end of [road.p[0], road.p.at(-1)]) nodeAt(end).pinned = true;
// Los nudos de dentro de un puente van rectos de un apoyo a otro, sin mirar el cauce de debajo.
const spanned = new Map(); // nudo -> sus tramos de puente
for (const link of links) {
  for (const node of [link.a, link.b]) {
    if (!spanned.has(node)) spanned.set(node, []);
    spanned.get(node).push(link);
  }
}
const midspan = [...spanned].filter(([, own]) => own.length > 1 && own.every((link) => link.bridge));
const straighten = () => {
  for (let pass = 0; pass < 600; pass++) {
    for (const [node, own] of midspan) {
      if (node.pinned) continue;
      let sum = 0;
      let weight = 0;
      for (const { a, b, len } of own) {
        sum += (a === node ? b : a).y / len;
        weight += 1 / len;
      }
      node.y = sum / weight;
    }
  }
};
// Los pasos elevados de fuera del centro (enlaces de la autovía, pasos sobre rondas): el relieve es suelo desnudo, así que
// un puente que cruza una calle tendría el tablero a ras de ella. Se suben sus dos extremos hasta dejar gálibo
// (la rampa de acceso sale de la regla del 14 %) y quedan fijos para que el suavizado no los baje.
{
  const CLEARANCE = 6;
  const crossing = (a, b, c, d) => {
    const r = [b[0] - a[0], b[1] - a[1]];
    const q = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * q[1] - r[1] * q[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den;
    const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
  };
  const under = roads.filter((r) => !r.t && !r.b && CARS.test(r.k) && r.k !== 'pedestrian');
  let lifted = 0;
  for (const road of roads) {
    if (!road.b || road.t || !CARS.test(road.k) || cityViaduct.has(road) || road.n === 'Carretera al Espalmador' || road.p.every(inOld)) continue;
    let needed = -Infinity;
    for (let i = 1; i < road.p.length; i++) {
      for (const other of under) {
        for (let j = 1; j < other.p.length; j++) {
          const hit = crossing(road.p[i - 1], road.p[i], other.p[j - 1], other.p[j]);
          // Solo cruces de verdad: una calle que arranca en el extremo del puente no pasa por debajo.
          if (!hit) continue;
          if (i === 1 && hit.t < 0.03 || i === road.p.length - 1 && hit.t > 0.97) continue;
          const y = nodeAt(other.p[j - 1]).y * (1 - hit.u) + nodeAt(other.p[j]).y * hit.u;
          needed = Math.max(needed, y + CLEARANCE);
        }
      }
    }
    if (needed === -Infinity) continue;
    for (const end of [road.p[0], road.p.at(-1)]) {
      const node = nodeAt(end);
      if (node.y < needed) {
        node.y = needed;
        lifted++;
      }
      node.pinned = true;
    }
  }
  console.log(`pasos elevados con gálibo: ${lifted} extremos subidos`);
}

// La rasante fija deja paso a Juan Muñoz Delgado y solo llega a los apoyos del viaducto.
// El suavizado posterior empalma ese tablero con el perfil del resto de la A-30.
const viaduct = links.filter((link) => link.viaduct);
if (viaduct.length) {
  const west = Math.min(...viaduct.flatMap(({ a, b }) => [a.x, b.x]));
  const reach = new Map();
  for (const { a, b } of viaduct) for (const node of [a, b]) if (node.x < west + 8) reach.set(node, { d: 0, y: node.y });
  for (let changed = true; changed; ) {
    changed = false;
    for (const { a, b, len } of viaduct) {
      for (const [from, to] of [[a, b], [b, a]]) {
        const known = reach.get(from);
        if (known && !(reach.get(to)?.d <= known.d + len)) {
          reach.set(to, { d: known.d + len, y: known.y });
          changed = true;
        }
      }
    }
  }
  for (const [node, { d, y }] of reach) Object.assign(node, { y: y + Math.min(6.5, 0.07 * d), pinned: true });
}

straighten();
for (let pass = 0; pass < 160; pass++) {
  const next = all.map((n) => (n.pinned || !n.near.length ? n.y : (n.y + n.near.reduce((s, m) => s + m.y, 0) / n.near.length) / 2));
  all.forEach((n, i) => (n.y = next[i]));
}
// Ninguna rampa de más del 14 %.
for (let pass = 0; pass < 200; pass++) {
  for (const link of links) {
    const { a, b, len } = link;
    const excess = (Math.abs(b.y - a.y) - len * (link.bike ? 0.1 : 0.14)) / 2;
    if (excess <= 0) continue;
    const push = Math.sign(b.y - a.y) * excess;
    if (!a.pinned) a.y += push;
    if (!b.pinned) b.y -= push;
  }
}
// La senda sube de un tirón largo: se le impone su límite (10 %) de una vez, no a empujones: la media de las dos
// envolventes de Lipschitz del perfil (la que lo cubre por abajo y la que lo cubre por arriba) lo cumple siempre y se aparta
// poco del terreno donde este ya era suave.
for (const road of roads) {
  if (!road.bike) continue;
  const chain = [nodeAt(road.p[0])];
  const spacing = [0];
  for (let i = 1; i < road.p.length; i++) {
    const [ax, az] = road.p[i - 1];
    const [bx, bz] = road.p[i];
    const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / SPACING));
    for (let k = 1; k <= parts; k++) {
      chain.push(nodeAt(k === parts ? road.p[i] : [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]));
      spacing.push(Math.hypot(chain.at(-1).x - chain.at(-2).x, chain.at(-1).z - chain.at(-2).z));
    }
  }
  const t = chain.map((n) => n.y);
  const L = 0.1;
  const envelope = (sign) => {
    const out = t.map((v) => v * sign);
    for (let i = 1; i < out.length; i++) out[i] = Math.min(out[i], out[i - 1] + L * spacing[i]);
    for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] + L * spacing[i + 1]);
    return out.map((v) => v * sign);
  };
  const low = envelope(1);
  const high = envelope(-1);
  let worst = 0;
  // Los dos extremos se quedan a la altura del terreno (el portillo y el mirador): se recorta entre los dos conos de
  // pendiente que salen de ellos, que también cumplen el límite.
  const total = spacing.reduce((a, b) => a + b, 0);
  let along = 0;
  chain.forEach((n, i) => {
    along += spacing[i];
    const floor = Math.max(t[0] - L * along, t.at(-1) - L * (total - along));
    const roof = Math.min(t[0] + L * along, t.at(-1) + L * (total - along));
    const y = Math.max(floor, Math.min(roof, (low[i] + high[i]) / 2));
    worst = Math.max(worst, Math.abs(y - n.y));
    n.y = y;
  });
  console.log(`senda: perfil al 10 % (separación máxima con el terreno ${worst.toFixed(2)} m)`);
  if (process.env.DEBUG_SENDA) console.log(chain.map((n, i) => [i, Math.round(t[i]), Math.round(n.y)]).filter((_, i) => i % 40 === 0 || i === chain.length - 1).map((v) => v.join(':')).join(' '));
}
straighten();
// Cada calzada guarda su perfil (road.e, en metros, cada SPACING o menos): por ahí se circula y se
// pinta, aunque la malla de 5 m del terreno no pueda seguirlo. Lo lee world.js.
for (const road of roads) {
  if (road.t || !(CARS.test(road.k) || road.bike)) continue;
  const e = [nodeAt(road.p[0]).y];
  for (let i = 1; i < road.p.length; i++) {
    const [ax, az] = road.p[i - 1];
    const [bx, bz] = road.p[i];
    const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / SPACING));
    for (let k = 1; k <= parts; k++) e.push(nodeAt(k === parts ? road.p[i] : [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]).y);
  }
  road.e = e.map((y) => Math.round(y * 100) / 100);
}
// El relieve del IGN es el suelo desnudo: bajo un puente solo ve el cauce. Se guarda la altura del
// tablero en cada extremo (road.span) y world.js lo pone encima del terreno, que no se toca.
const spans = roads.filter((r) => r.b && !r.t && CARS.test(r.k) && r.n !== 'Carretera al Espalmador');
for (const road of spans) road.span = [road.p[0], road.p.at(-1)].map((p) => Math.round(nodeAt(p).y * 100) / 100);
// Las aceras que van pegadas a un puente de coches cruzan a su misma altura.
for (const road of roads) {
  if (!road.b || road.span || road.k !== 'footway') continue;
  const ends = [road.p[0], road.p.at(-1)].map((p) => {
    for (const main of spans) {
      const a = main.p[0];
      const b = main.p.at(-1);
      if (distToSegment(p, a, b) > 12) continue;
      const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
      return Math.round((main.span[0] + (main.span[1] - main.span[0]) * Math.max(0, Math.min(1, t))) * 100) / 100;
    }
    return null;
  });
  if (!ends.includes(null)) road.span = ends;
}
console.log('puentes', roads.filter((r) => r.span).map((r) => `${r.n ?? r.k} ${r.span.join('→')}`).join(', '));
// La nivelación de calzadas sobre una rejilla de relieve: la fina (5 m) y la lejana (10 m) pasan por lo mismo.
function levelGrid(G) {
const { step: STEP, x0, z0, nx, nz, h } = G;
const BLEND = 9;
const relief = h.slice(); // sin nivelar, para devolver el monte de encima de los túneles
const graded = new Map(); // vértice -> tramo más cercano
for (const link of links) {
  const { a, b, half } = link;
  const reach = half + 6;
  const far = reach + BLEND;
  for (let iz = Math.ceil((Math.min(a.z, b.z) - far - z0) / STEP); iz <= Math.floor((Math.max(a.z, b.z) + far - z0) / STEP); iz++) {
    for (let ix = Math.ceil((Math.min(a.x, b.x) - far - x0) / STEP); ix <= Math.floor((Math.max(a.x, b.x) + far - x0) / STEP); ix++) {
      if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      const x = x0 + ix * STEP;
      const z = z0 + iz * STEP;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      const i = iz * nx + ix;
      // Manda la carretera principal: un camino de servicio no la hunde ni la levanta.
      const rank = d - half + (link.minor ? 5 : 0);
      if (d <= far && (!graded.has(i) || rank < graded.get(i).rank)) graded.set(i, { d, rank, y: a.y + (b.y - a.y) * t, reach, link });
    }
  }
}
// Solo donde el terreno se aparta de verdad del perfil: en llano no se cambia nada.
const rough = new Set();
for (const link of links) {
  const { a, b, len, half } = link;
  const [ox, oz] = [((a.z - b.z) / len) * half, ((b.x - a.x) / len) * half];
  for (const node of [a, b]) {
    if ([-1, 0, 1].some((k) => Math.abs(terrainAt(node.x + ox * k, node.z + oz * k) - node.y) > 0.5)) rough.add(link);
  }
}
const inOldTown = (x, z) => x > OLD_TOWN.minX && x < OLD_TOWN.maxX && z > OLD_TOWN.minZ && z < OLD_TOWN.maxZ;
const keep = new Set(); // apoyo de las calles del casco antiguo
for (const { a, b, half, main } of links) {
  if (main || !inOldTown(a.x, a.z)) continue;
  for (let iz = Math.ceil((Math.min(a.z, b.z) - half - 5 - z0) / STEP); iz <= Math.floor((Math.max(a.z, b.z) + half + 5 - z0) / STEP); iz++) {
    for (let ix = Math.ceil((Math.min(a.x, b.x) - half - 5 - x0) / STEP); ix <= Math.floor((Math.max(a.x, b.x) + half + 5 - x0) / STEP); ix++) {
      if (distToSegment([x0 + ix * STEP, z0 + iz * STEP], [a.x, a.z], [b.x, b.z]) <= half + 4) keep.add(iz * nx + ix);
    }
  }
}
let moved = 0;
for (const [i, { d, y, reach, link }] of graded) {
  if (!rough.has(link) || link.bridge) continue;
  const x = x0 + (i % nx) * STEP;
  const z = z0 + Math.floor(i / nx) * STEP;
  if (!link.main && inOldTown(x, z)) continue;
  if (keep.has(i) && d > link.half + 1) continue;
  // En el mar solo se rellena el apoyo de la calzada.
  if (h[i] === SEA && d > link.half + 3) continue;
  const t = Math.max(0, (d - reach) / BLEND);
  const value = Math.round((y + (h[i] / 10 - y) * t) * 10);
  if (value !== h[i]) moved++;
  h[i] = value;
}
console.log(`carreteras niveladas (${G.name}): ${moved} puntos del terreno`);
for (const road of roads) {
  if (!road.y) continue;
  const a = road.p[0];
  const b = road.p.at(-1);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < h.length; i++) {
    const x = x0 + (i % nx) * STEP - a[0];
    const z = z0 + Math.floor(i / nx) * STEP - a[1];
    const s = (x * (b[0] - a[0]) + z * (b[1] - a[1])) / length;
    const side = (z * (b[0] - a[0]) - x * (b[1] - a[1])) / length;
    if (s >= 0 && s <= length && Math.abs(side) <= road.w / 2 + 8) h[i] = relief[i];
  }
}

for (const { line, end, into, depth, reach, y } of cuts) {
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iz * nx + ix;
      if (h[i] <= y) continue;
      const p = [x0 + ix * STEP, z0 + iz * STEP];
      // Nunca más adentro de la boca: el monte de encima del túnel se queda.
      if ((p[0] - end[0]) * into[0] + (p[1] - end[1]) * into[1] > depth) continue;
      if (line.some((q, k) => k && distToSegment(p, line[k - 1], q) <= reach)) h[i] = y;
    }
  }
}

// El tablero sobre el túnel de Gisbert: liso encima del hueco y fundido con los lados.
for (const road of roads) {
  if (!road.deck || !road.y) continue;
  const a = road.p[0];
  const b = road.p.at(-1);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < h.length; i++) {
    const x = x0 + (i % nx) * STEP - a[0];
    const z = z0 + Math.floor(i / nx) * STEP - a[1];
    const s = (x * (b[0] - a[0]) + z * (b[1] - a[1])) / length;
    if (s < road.open + SHELF[0] || s > length - SHELF[1]) continue;
    const side = (z * (b[0] - a[0]) - x * (b[1] - a[1])) / length;
    const t = Math.max(0, Math.min(1, (Math.abs(side) - road.w / 2 - 2) / 8));
    const deck = (road.y[0] + ((road.y[1] - road.y[0]) * s) / length + DECK) * 10;
    h[i] = Math.max(h[i], Math.round(deck + (h[i] - deck) * t));
  }
}

// Lo que pisa un túnel o su trinchera no se toca.
const tubes = roads.filter((r) => r.y).map((r) => ({ a: r.p[0], b: r.p.at(-1), half: r.w / 2 }));
const inTube = (x, z, pad) => tubes.some(({ a, b, half }) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const s = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / len;
  const side = ((z - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1])) / len;
  return s > -10 && s < len + 10 && Math.abs(side) < half + pad;
});
const frozen = Uint8Array.from(h, (v, i) => (v === SEA || inTube(x0 + (i % nx) * STEP, z0 + Math.floor(i / nx) * STEP, 2) ? 1 : 0));
// La malla es de 5 m: lo que aún asome sobre una calzada se rebaja, repartiendo según el peso de
// cada vértice para no excavar más de la cuenta. Si deja otra calle en el aire (dos a distinta altura a pocos metros),
// esa va sobre su perfil con un muro de contención.
const covered = [];
for (const { a, b, len, half } of links) {
  const wide = half + 0.3;
  const steps = Math.ceil(len);
  const [ox, oz] = len ? [(a.z - b.z) / len, (b.x - a.x) / len] : [0, 0];
  for (let k = 0; k <= steps; k++) {
    const t = k / (steps || 1);
    for (let o = -wide; o <= wide + 0.01; o += wide / Math.ceil(wide)) {
      const gx = (a.x + (b.x - a.x) * t + ox * o - x0) / STEP;
      const gz = (a.z + (b.z - a.z) * t + oz * o - z0) / STEP;
      if (gx < 0 || gz < 0 || gx >= nx - 1 || gz >= nz - 1) continue;
      const i = Math.floor(gz) * nx + Math.floor(gx);
      const [fx, fz] = [gx % 1, gz % 1];
      const at = fx + fz <= 1 ? [[i, 1 - fx - fz], [i + 1, fx], [i + nx, fz]] : [[i + nx + 1, fx + fz - 1], [i + nx, 1 - fx], [i + 1, 1 - fz]];
      covered.push({ at, top: (a.y + (b.y - a.y) * t + 0.08) * 10 }); // la calzada se pinta algo más alta
    }
  }
}
const cut = Float64Array.from(h);
for (let pass = 0; pass < 12; pass++) {
  for (const { at, top } of covered) {
    let excess = -top;
    let norm = 0;
    for (const [i, w] of at) {
      excess += cut[i] * w;
      if (cut[i] > top) norm += w * w;
    }
    if (excess <= 0 || !norm) continue;
    // Solo bajan los vértices que sobresalen, y nunca por debajo de la calzada.
    for (const [i, w] of at) if (!frozen[i] && cut[i] > top) cut[i] = Math.max(MIN_LAND, top, cut[i] - (excess * w) / norm);
  }
}
let lowered = 0;
for (let i = 0; i < h.length; i++) {
  if (frozen[i] || Math.round(cut[i]) >= h[i]) continue;
  h[i] = Math.round(cut[i]);
  lowered++;
}
console.log(`terreno rebajado bajo las calzadas (${G.name}): ${lowered} puntos`);
}
levelGrid({ name: 'fino', step: STEP, x0, z0, nx, nz, h });
levelGrid({ name: 'lejano', step: FAR_STEP, x0: far.x0, z0: far.z0, nx: far.nx, nz: far.nz, h: far.h });

// Las juntas: el borde de la zona fina manda sobre el lejano, y los vértices intermedios de ese borde (que la
// rejilla de 10 m no tiene) se ponen en la recta entre sus vecinos, para que no quede grieta.
{
  const fineIx = (x) => Math.round((x - x0) / STEP);
  const fineIz = (z) => Math.round((z - z0) / STEP);
  const [ax, bx, az, bz] = [fineIx(fineZone.minX), fineIx(fineZone.maxX), fineIz(fineZone.minZ), fineIz(fineZone.maxZ)];
  for (let iz = 0; iz < far.nz; iz++) {
    for (let ix = 0; ix < far.nx; ix++) {
      const x = far.x0 + ix * FAR_STEP;
      const z = far.z0 + iz * FAR_STEP;
      if (x < fineZone.minX - 0.01 || x > fineZone.maxX + 0.01 || z < fineZone.minZ - 0.01 || z > fineZone.maxZ + 0.01) continue;
      const onEdge = Math.abs(x - fineZone.minX) < 0.01 || Math.abs(x - fineZone.maxX) < 0.01 || Math.abs(z - fineZone.minZ) < 0.01 || Math.abs(z - fineZone.maxZ) < 0.01;
      if (onEdge) far.h[iz * far.nx + ix] = h[fineIz(z) * nx + fineIx(x)];
    }
  }
  const mid = (i0, i1) => Math.round((h[i0] + h[i1]) / 2);
  const farUsedAt = (x, z) => {
    const ix = Math.round((x - far.x0) / FAR_STEP);
    const iz = Math.round((z - far.z0) / FAR_STEP);
    return ix >= 0 && iz >= 0 && ix < far.nx && iz < far.nz && farUsed[iz * far.nx + ix] === 1;
  };
  for (let iz = az + 1; iz < bz; iz += 2) {
    for (const [ix, out] of [[ax, -FAR_STEP], [bx, FAR_STEP]]) {
      if (farUsedAt(x0 + ix * STEP + out, z0 + iz * STEP)) h[iz * nx + ix] = mid((iz - 1) * nx + ix, (iz + 1) * nx + ix);
    }
  }
  for (let ix = ax + 1; ix < bx; ix += 2) {
    for (const [iz, out] of [[az, -FAR_STEP], [bz, FAR_STEP]]) {
      if (farUsedAt(x0 + ix * STEP, z0 + iz * STEP + out)) h[iz * nx + ix] = mid(iz * nx + ix - 1, iz * nx + ix + 1);
    }
  }
  // Lo que no se usa (dentro de la zona fina o lejos de los recuadros) se guarda como 0, que comprime y no se ve.
  for (let i = 0; i < far.h.length; i++) if (!farUsed[i]) far.h[i] = 0;
}

// ---------- start ----------
const DRIVABLE = /^(primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street)$/;
const insideBuilding = (p) => buildings.some((b) => pointInRing(p, b.p) && !(b.holes ?? []).some((r) => pointInRing(p, r)));
const wallDistance = (p) =>
  buildings.reduce((best, b) => b.p.reduce((d, a, i) => Math.min(d, distToSegment(p, a, b.p[(i + 1) % b.p.length])), best), Infinity);

// Road network connectivity, so that the car never starts on an isolated stub.
const parent = new Map();
const key = (p) => p.join();
const root = (k) => {
  if (!parent.has(k)) parent.set(k, k);
  while (parent.get(k) !== k) {
    parent.set(k, parent.get(parent.get(k)));
    k = parent.get(k);
  }
  return k;
};
const drivable = roads.filter((r) => (DRIVABLE.test(r.k) || r.k === 'service') && !r.t);
for (const r of drivable) for (const p of r.p) parent.set(root(key(p)), root(key(r.p[0])));
const sizes = new Map();
for (const k of [...parent.keys()]) sizes.set(root(k), (sizes.get(root(k)) ?? 0) + 1);
const mainNetwork = [...sizes].sort((a, b) => b[1] - a[1])[0][0];

// Prefer the carriageway of Plaza Héroes de Cavite (between the Palacio Consistorial and the harbour),
// as close to the monument as possible; any other street is only a fallback.
const monument = landmarks.at(-1);
const anchor = [monument.x, monument.z];
let start = null;
let startRoad = null;
let best = Infinity;
for (const road of drivable) {
  if (!DRIVABLE.test(road.k) || road.b || root(key(road.p[0])) !== mainNetwork) continue;
  for (let i = 0; i + 1 < road.p.length; i++) {
    const [ax, az] = road.p[i];
    const [bx, bz] = road.p[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 8) continue;
    for (let s = 4; s <= length - 4; s += 2) {
      const p = [ax + ((bx - ax) * s) / length, az + ((bz - az) * s) / length];
      const away = Math.hypot(p[0] - anchor[0], p[1] - anchor[1]);
      const d = away + (/Héroes de Cavite/.test(road.n ?? '') ? 0 : 1000);
      if (d >= best || sea[cellIndex(...p)] || insideBuilding(p) || wallDistance(p) < 2.5) continue;
      best = d;
      startRoad = road;
      start = { x: r1(p[0]), z: r1(p[1]), heading: Math.round(Math.atan2(bx - ax, bz - az) * 10000) / 10000 };
    }
  }
}
if (!start) throw new Error('no valid start point found (is the sea leaking inland?)');

// ---------- output and checks ----------
const result = {
  origin: { lat: Math.round(lat0 * 1e7) / 1e7, lon: Math.round(lon0 * 1e7) / 1e7 },
  bounds,
  terrain: { x0, z0, step: STEP, nx, nz, h },
  // Relieve de 10 m fuera del centro (solo los vértices que se usan; el resto es 0) y los recuadros que forman el mapa.
  far: { x0: far.x0, z0: far.z0, step: FAR_STEP, nx: far.nx, nz: far.nz, h: far.h, fine: [fineZone.minX, fineZone.maxX, fineZone.minZ, fineZone.maxZ].map(r1) },
  limits: rects.map(({ minX, maxX, minZ, maxZ }) => [minX, maxX, minZ, maxZ]),
  roads, buildings, areas, lines, landmarks, start,
};
const json = JSON.stringify(result);
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, json);

const count = (list) => list.reduce((m, e) => ((m[e.k] = (m[e.k] ?? 0) + 1), m), {});
console.log(`roads ${roads.length}, buildings ${buildings.length} (${oldCount} del mapa original, ${buildings.length - oldCount} nuevos; ${stats.taggedHeight} with height/levels tags)`);
console.log(`far terrain ${far.nx}x${far.nz}, ${farUsed.reduce((a, b) => a + b, 0)} vértices usados`);
console.log(`areas ${areas.length}`, count(areas), `lines ${lines.length}`, count(lines));
console.log(`landmarks ${landmarks.length}, broken relation rings ${stats.brokenRings}`);
console.log(`terrain ${nx}x${nz}, sea ${((100 * sea.reduce((s, v) => s + v, 0)) / sea.length).toFixed(1)}%, max ${h.reduce((m, v) => Math.max(m, v), 0) / 10} m`);
console.log('túneles', roads.filter((r) => r.y).map((r) => `${r.n ?? r.k} ${r.y.join('→')}`).join(', '));
console.log(`start`, start, `on ${startRoad.n ?? '(unnamed)'} [${startRoad.k}], ${Math.hypot(start.x - anchor[0], start.z - anchor[1]).toFixed(0)} m from the monument`);
console.log(`wrote ${(Buffer.byteLength(json) / 1024).toFixed(0)} KB`);

let castleTop = 0;
for (let dz = -60; dz <= 60; dz += STEP) {
  for (let dx = -60; dx <= 60; dx += STEP) castleTop = Math.max(castleTop, h[cellIndex(castle.x + dx, castle.z + dz)]);
}
const harbour = h[cellIndex(...project(37.5945, -0.981))]; // deliberately not the flood seed
const checks = [
  [`Ayuntamiento is land (${h[cellIndex(palace.x, palace.z)] / 10} m)`, h[cellIndex(palace.x, palace.z)] >= MIN_LAND],
  [`mid-harbour is sea (${harbour / 10} m)`, harbour === SEA],
  [`castle hill is high (${castleTop / 10} m)`, castleTop >= 300],
  ['no landmark in the sea', landmarks.every((l) => !sea[cellIndex(l.x, l.z)])],
  ['harbour mouth between the lighthouses is sea', h[cellIndex(...project(37.587, -0.9838))] === SEA],
  ['Cala Cortina is sea', h[cellIndex(840, 2080)] === SEA],
  ['south-west corner is sea', h[cellIndex(bounds.minX + 30, bounds.maxZ - 30)] === SEA],
  ['start is on land and outside buildings', !sea[cellIndex(start.x, start.z)] && !insideBuilding([start.x, start.z])],
  ['terrain array is complete and integer', h.length === nx * nz && h.every(Number.isInteger)],
];
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
