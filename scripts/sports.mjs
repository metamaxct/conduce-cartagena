// Polideportivo y parque de Tentegorra («de los Canales») y mirador del Roldán: lo que dibuja src/sports.js.
// Lee lo que descarga fetch.mjs (raw/sports-osm.json y raw/hill-osm.json, de OpenStreetMap) y escribe data/sports.json.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RAW, ROOT, ORIGIN, PARK } from './config.mjs';

const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KZ = 110574;
const r1 = (v) => Math.round(v * 10) / 10;
const project = (g) => [r1((g.lon - ORIGIN.lon) * KX), r1(-(g.lat - ORIGIN.lat) * KZ)];
const inPark = ([x, z]) => x >= PARK.minX && x <= PARK.maxX && z >= PARK.minZ && z <= PARK.maxZ;

const read = async (name) => JSON.parse(await readFile(path.join(RAW, name), 'utf8')).elements;
const sports = await read('sports-osm.json');
const hill = await read('hill-osm.json');

const out = { pitches: [], pools: [], parking: [], playgrounds: [], parks: [], forests: [], picnic: [], taps: [], fountains: [], toilets: [], places: [], reservoir: null, hall: null, viewpoints: [], peaks: [] };
const ring = (e) => {
  const p = (e.geometry ?? []).map(project);
  // Los anillos se guardan abiertos (sin repetir el primer punto).
  if (p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop();
  return p;
};
const centre = (p) => [r1(p.reduce((s, q) => s + q[0], 0) / p.length), r1(p.reduce((s, q) => s + q[1], 0) / p.length)];

for (const e of sports) {
  const t = e.tags ?? {};
  if (e.type === 'node') {
    const at = project(e);
    if (!inPark(at)) continue;
    if (t.leisure === 'picnic_table') out.picnic.push(at);
    else if (t.amenity === 'drinking_water') out.taps.push(at);
    else if (t.amenity === 'fountain') out.fountains.push(at);
    else if (t.amenity === 'toilets') out.toilets.push(at);
    else if (t.amenity === 'restaurant' || t.amenity === 'bar') out.places.push({ n: t.name ?? null, p: at });
    continue;
  }
  if (e.type !== 'way' || !e.geometry) continue;
  const p = ring(e);
  if (p.length < 3 || !inPark(centre(p))) continue;
  if (t.leisure === 'pitch') out.pitches.push({ s: t.sport ?? 'pitch', p });
  else if (t.leisure === 'swimming_pool') out.pools.push({ p });
  else if (t.amenity === 'parking') out.parking.push({ p });
  else if (t.leisure === 'playground') out.playgrounds.push({ p });
  else if (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'recreation_ground') out.parks.push({ k: t.leisure ?? 'recreation', n: t.name ?? null, p });
  else if (t.landuse === 'forest' || t.natural === 'wood') out.forests.push({ p });
  else if (t.man_made === 'reservoir_covered') out.reservoir = { id: `w${e.id}`, n: t.name ?? null, p };
}

// El pabellón: el edificio más grande que toca a las piscinas y pistas (el único con planta de nave).
// Se guarda por su id de OpenStreetMap (los índices de edificio los fija build.mjs).
const centroids = [...out.pools, ...out.pitches].map((q) => centre(q.p));
const halls = sports
  .filter((e) => e.type === 'way' && e.tags?.building && e.geometry && !e.tags.man_made)
  .map((e) => ({ id: `w${e.id}`, p: ring(e) }))
  .filter(({ p }) => p.length > 3 && inPark(centre(p)))
  .map((b) => {
    const xs = b.p.map((q) => q[0]);
    const zs = b.p.map((q) => q[1]);
    const near = centroids.filter((c) => Math.hypot(c[0] - centre(b.p)[0], c[1] - centre(b.p)[1]) < 90).length;
    return { ...b, size: (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)), near };
  })
  .filter((b) => b.near >= 3 && b.size > 300 && b.size < 3000)
  .sort((a, b) => b.near * 1000 + b.size - (a.near * 1000 + a.size));
if (halls[0]) out.hall = { id: halls[0].id, p: halls[0].p };

for (const e of hill) {
  const t = e.tags ?? {};
  if (e.type !== 'node') continue;
  const at = project(e);
  if (t.tourism === 'viewpoint') out.viewpoints.push({ n: t.name ?? null, p: at });
  if (t.natural === 'peak') out.peaks.push({ n: t.name ?? null, ele: Number(t.ele) || null, p: at });
}

await writeFile(path.join(ROOT, 'data', 'sports.json'), JSON.stringify(out));
const count = Object.entries(out).map(([k, v]) => `${k} ${Array.isArray(v) ? v.length : v ? 1 : 0}`).join(', ');
console.log(`data/sports.json: ${count}`);
