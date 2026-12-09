// Datos para las marcas viales y las señales (src/markings.js) -> data/marks.json.
// Sale de raw/osm.json (sin descargar nada, salvo con --download: ver nodes) y sin tocar data/cartagena.json:
//  - ways: calles con límite de velocidad, sin marcas de carril o rotonda (junction=roundabout/circular);
//  - crossings: pasos de peatones (footway=crossing y similares), como líneas que cruzan la calzada.
//  - nodes: pasos de peatones, stop y ceda cartografiados como puntos (highway=crossing/stop/give_way). raw/osm.json
//    no trae nodos: salen de raw/marks-osm.json, que solo existe si se pide con «node scripts/marks.mjs --download»
//    (una consulta pequeña a Overpass, la misma fuente que fetch.mjs). Sin ese archivo, nodes queda vacío y el juego
//    pone los pasos y las líneas de detención por la clase de cada cruce. En el centro de Cartagena casi todos los
//    pasos están cartografiados como nodos, no como líneas.
// Las calles del juego no llevan identificador, así que el juego las empareja por geometría (dos vértices
// seguidos, ya redondeados a 0,1 m igual que build.mjs) y por tipo de calle.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { BBOX, ORIGIN, RAW, ROOT } from './config.mjs';

const { lat: lat0, lon: lon0 } = ORIGIN;
const KX = Math.cos((lat0 * Math.PI) / 180) * 111320;
const KZ = 110574;
const r1 = (v) => Math.round(v * 10) / 10 || 0;
const project = (lat, lon) => [(lon - lon0) * KX, -(lat - lat0) * KZ];
const dedupe = (pts) => pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
const roundPoints = (geometry) => dedupe((geometry ?? []).filter(Boolean).map((g) => project(g.lat, g.lon).map(r1)));

// Solo las calles por las que circula un coche.
const ROADS = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);

// maxspeed como número en km/h; "ES:urban" y similares se interpretan, lo demás se ignora.
function speedOf(value) {
  if (value === undefined) return null;
  const named = { 'ES:urban': 50, 'ES:zone30': 30, 'ES:zone20': 20, 'ES:living_street': 20, walk: 10 };
  if (Object.hasOwn(named, value)) return named[value];
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n >= 10 && n <= 130 ? n : null;
}

const osm = JSON.parse(await readFile(path.join(RAW, 'osm.json'), 'utf8'));
// Las zonas de fuera del centro (fetch.mjs) traen sus propias calles: limites de velocidad y rotondas.
for (const name of (await readdir(RAW)).filter((f) => /^osm-.*\.json$/.test(f)).sort()) osm.elements.push(...JSON.parse(await readFile(path.join(RAW, name), 'utf8')).elements);
const ways = [];
const crossings = [];
for (const el of osm.elements) {
  if (el.type !== 'way' || !el.tags?.highway) continue;
  const tags = el.tags;
  const pts = roundPoints(el.geometry);
  if (pts.length < 2) continue;
  if (ROADS.has(tags.highway)) {
    const s = speedOf(tags.maxspeed);
    const ring = tags.junction === 'roundabout' || tags.junction === 'circular';
    const bare = tags.lane_markings === 'no';
    if (s === null && !ring && !bare) continue;
    const way = { k: tags.highway, p: pts.flat() };
    if (tags.name) way.n = tags.name;
    if (s !== null) way.s = s;
    if (ring) way.r = 1;
    if (bare) way.m = 1;
    ways.push(way);
    continue;
  }
  // Pasos de peatones: sendas marcadas como cruce. «unmarked» no lleva pintura.
  const marked = tags.footway === 'crossing' || tags.cycleway === 'crossing' || tags.crossing !== undefined;
  if (!marked || tags.crossing === 'unmarked' || tags.crossing === 'no') continue;
  if (!['footway', 'cycleway', 'path', 'pedestrian'].includes(tags.highway)) continue;
  crossings.push({ p: pts.flat(), t: tags.crossing === 'traffic_signals' || tags.crossing_ref === 'pelican' ? 's' : 'z' });
}

// Nodos: solo si raw/marks-osm.json existe (o se pide bajarlo).
const nodesFile = path.join(RAW, 'marks-osm.json');
if (process.argv.includes('--download')) {
  const { south, west, north, east } = BBOX;
  const box = `(${south},${west},${north},${east})`;
  const query = `[out:json][timeout:90];(node["highway"~"^(crossing|stop|give_way)$"]${box};node["crossing"]${box};);out;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'cartagena-driver-prototype' }, redirect: 'error',
  });
  if (!res.ok) throw new Error(`Overpass respondió ${res.status}`);
  await writeFile(nodesFile, await res.text());
}
const nodes = [];
const raw = await readFile(nodesFile, 'utf8').then(JSON.parse, () => null);
for (const el of raw?.elements ?? []) {
  if (el.type !== 'node') continue;
  const t = el.tags ?? {};
  const at = project(el.lat, el.lon).map(r1);
  if (t.highway === 'stop') nodes.push([...at, 'S']);
  else if (t.highway === 'give_way') nodes.push([...at, 'G']);
  else if ((t.highway === 'crossing' || t.crossing) && t.crossing !== 'unmarked' && t.crossing !== 'no') nodes.push([...at, t.crossing === 'traffic_signals' ? 's' : 'z']);
}

const out = { version: 1, source: 'OpenStreetMap (ODbL), raw/osm.json', ways, crossings, nodes };
await mkdir(path.join(ROOT, 'data'), { recursive: true });
await writeFile(path.join(ROOT, 'data', 'marks.json'), JSON.stringify(out));
const count = (f) => ways.filter(f).length;
console.log(`data/marks.json: ${ways.length} calles (${count((w) => w.s)} con velocidad, ${count((w) => w.r)} rotonda, ${count((w) => w.m)} sin marcas), ${crossings.length} pasos de peatones y ${nodes.length} nodos`);
