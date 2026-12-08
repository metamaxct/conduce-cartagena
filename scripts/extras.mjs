// Árboles, fuentes y contorno del Teatro Romano desde OpenStreetMap -> data/extras.json
import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, RAW, BBOX } from './config.mjs';

const source = path.join(RAW, 'extras-osm.json');
const { south, west, north, east } = BBOX;
const box = `(${south},${west},${north},${east})`;
const query = `[out:json][timeout:120];(
  node["natural"="tree"]${box};
  way["natural"="tree_row"]${box};
  nwr["amenity"="fountain"]${box};
  way(1456893434);
);out tags geom;`;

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

const lat0 = (south + north) / 2;
const lon0 = (west + east) / 2;
const round = (v) => Math.round(v * 10) / 10;
const point = ({ lat, lon }) => [round((lon - lon0) * Math.cos((lat0 * Math.PI) / 180) * 111320), round(-(lat - lat0) * 110574)];

const { elements } = JSON.parse(await readFile(source, 'utf8'));
const out = { trees: [], fountains: [], theatre: null };
for (const e of elements) {
  const tags = e.tags ?? {};
  const line = (e.geometry ?? []).map(point);
  if (e.id === 1456893434) out.theatre = line;
  else if (tags.natural === 'tree') {
    const name = `${tags.genus ?? ''} ${tags.species ?? ''} ${tags.taxon ?? ''}`;
    out.trees.push([...point(e), /Phoenix|Washingtonia|Arecaceae|Palm/i.test(name) ? 1 : 0]);
  } else if (tags.natural === 'tree_row') {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const n = Math.floor(Math.hypot(bx - ax, bz - az) / 7);
      for (let k = 0; k < n; k++) out.trees.push([round(ax + ((bx - ax) * (k + 0.5)) / n), round(az + ((bz - az) * (k + 0.5)) / n), 0]);
    }
  } else if (tags.amenity === 'fountain') {
    if (line.length) out.fountains.push({ p: line });
    else if (e.type === 'node') out.fountains.push({ p: [point(e)] });
  }
}

await writeFile(path.join(ROOT, 'data', 'extras.json'), JSON.stringify(out));
console.log(`árboles ${out.trees.length}, fuentes ${out.fountains.length}, teatro ${out.theatre ? out.theatre.length + ' puntos' : 'no'}`);
