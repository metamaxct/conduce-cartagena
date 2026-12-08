// Murallas, recinto militar, diques, grúas y piezas de edificios desde OpenStreetMap
// -> raw/detail-osm.json -> data/detail.json (coordenadas locales en metros).
import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, RAW, BBOX } from './config.mjs';

const source = path.join(RAW, 'detail-osm.json');
const { south, west, north, east } = BBOX;
const query = `[out:json][timeout:120][bbox:${south},${west},${north},${east}];(
  way["barrier"~"^(wall|city_wall|fence|retaining_wall)$"];
  nwr["historic"];
  nwr["landuse"="military"];
  nwr["military"];
  nwr["man_made"~"^(crane|dry_dock|tower|water_tower|lighthouse|chimney)$"];
  nwr["waterway"~"^(dock|boatyard)$"];
  way["building:part"];
  nwr["tourism"~"^(artwork|museum|attraction)$"];
  node["barrier"="gate"];
);
out tags geom;`;

if (!(await access(source).then(() => true, () => false))) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: new URLSearchParams({ data: query }),
      headers: { 'User-Agent': 'cartagena-driver-prototype' },
    });
    if (res.ok) {
      await writeFile(source, await res.text());
      break;
    }
    if (attempt >= 6) throw new Error(`Overpass respondió ${res.status}`);
    await new Promise((r) => setTimeout(r, attempt * 8000));
  }
}

const { origin } = JSON.parse(await readFile(path.join(ROOT, 'data', 'cartagena.json'), 'utf8'));
const KX = Math.cos((origin.lat * Math.PI) / 180) * 111320;
const KZ = 110574;
const round = (v) => Math.round(v * 10) / 10 || 0;
const project = ({ lat, lon }) => [round((lon - origin.lon) * KX), round(-(lat - origin.lat) * KZ)];

const KEEP = ['name', 'barrier', 'historic', 'landuse', 'military', 'man_made', 'waterway', 'building', 'building:part',
  'tourism', 'artwork_type', 'height', 'min_height', 'building:levels', 'roof:shape'];

const raw = JSON.parse(await readFile(source, 'utf8'));
const features = [];
for (const element of raw.elements) {
  const tags = Object.fromEntries(Object.entries(element.tags ?? {}).filter(([k]) => KEEP.includes(k)));
  const parts = element.type === 'node'
    ? [[element]]
    : element.type === 'way'
      ? [element.geometry]
      : (element.members ?? []).filter((m) => m.role !== 'inner').map((m) => m.geometry ?? (m.lat ? [m] : null));
  for (const part of parts) {
    if (!part) continue;
    const p = part.filter(Boolean).map(project);
    if (p.length) features.push({ id: `${element.type[0]}${element.id}`, tags, p });
  }
}
await writeFile(path.join(ROOT, 'data', 'detail.json'), JSON.stringify({ source: '© OpenStreetMap contributors (ODbL)', features }));
console.log(`data/detail.json: ${features.length} elementos`);
