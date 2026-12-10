// Downloads the raw OSM and relief data into raw/. Files already there are skipped.
import { access, mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BBOX, DEM_PAD, OUTER, PARK, RAW, WIDE } from './config.mjs';

const UA = 'cartagena-driver-prototype';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const WCS = 'https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1';
const COVERAGE = 'Elevacion4258_5';

const { south, west, north, east } = BBOX;

const landmarkQuery = `[out:json][timeout:60];
nwr["name"~"Teatro Romano|Palacio Consistorial|Ayuntamiento|Muralla del Mar|Castillo de la Concepci|Cavite|Faro |Escudo de Cartagena"](${south},${west},${north},${east});
out center tags;`;

const mapQuery = `[out:json][timeout:120][bbox:${south},${west},${north},${east}];
(
  way["highway"];
  way["building"];
  relation["building"]["type"="multipolygon"];
  way["natural"="coastline"];
  way["man_made"~"^(pier|breakwater)$"];
  relation["man_made"~"^(pier|breakwater)$"];
  way["natural"="water"];
  relation["natural"="water"];
  way["leisure"~"^(park|garden)$"];
  relation["leisure"~"^(park|garden)$"];
);
out geom;`;

const overpass = (query) => ({
  url: OVERPASS,
  init: { method: 'POST', body: new URLSearchParams({ data: query }) },
  check(text) {
    const json = JSON.parse(text);
    if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark);
    if (!json.elements?.length) throw new Error('Overpass returned no elements');
  },
});

const dem =
  `${WCS}&request=GetCoverage&coverageId=${COVERAGE}` +
  `&subset=lat(${(south - DEM_PAD).toFixed(6)},${(north + DEM_PAD).toFixed(6)})` +
  `&subset=long(${(west - DEM_PAD).toFixed(6)},${(east + DEM_PAD).toFixed(6)})` +
  `&format=application/asc`;

// Los recuadros de la ampliación: la misma consulta que el mapa original, uno por recuadro.
const outerQuery = ({ south, west, north, east }) => `[out:json][timeout:180][bbox:${south},${west},${north},${east}];
(
  way["highway"];
  way["building"];
  relation["building"]["type"="multipolygon"];
  way["natural"="coastline"];
  way["man_made"~"^(pier|breakwater)$"];
  way["natural"="water"];
  relation["natural"="water"];
  way["leisure"~"^(park|garden)$"];
  relation["leisure"~"^(park|garden)$"];
);
out geom;`;

const osmMap = ({ south, west, north, east }) => ({
  url: `https://api.openstreetmap.org/api/0.6/map.json?bbox=${west},${south},${east},${north}`,
  check(text) {
    if (!JSON.parse(text).elements?.some((element) => element.type === 'way' && element.tags?.highway === 'motorway')) {
      throw new Error('El recuadro de OpenStreetMap no contiene la autovía');
    }
  },
});

// Instalaciones deportivas, parque, caminos y arbolado de Tentegorra (Parque de los Canales) -> data/sports.json.
const sportsQuery = `[out:json][timeout:120][bbox:${PARK.south},${PARK.west},${PARK.north},${PARK.east}];
(
  nwr["leisure"];
  nwr["sport"];
  nwr["landuse"~"^(recreation_ground|forest|grass|meadow|reservoir|basin)$"];
  nwr["natural"~"^(tree|tree_row|wood|scrub|water)$"];
  nwr["amenity"~"^(parking|toilets|drinking_water|bench|shelter|cafe|restaurant|bar|bbq|fountain)$"];
  nwr["tourism"];
  nwr["man_made"~"^(reservoir_covered|water_tower|storage_tank|tower|bridge)$"];
  way["barrier"~"^(fence|wall|retaining_wall)$"];
  way["highway"~"^(path|track|footway|cycleway|steps|bridleway|pedestrian)$"];
  way["building"];
);
out tags geom;`;

// Las pistas y sendas del monte Roldán y alrededores (el recuadro del Parque de los Canales no llega a la cima).
const hillQuery = `[out:json][timeout:120][bbox:${OUTER.oeste2a.south},${OUTER.oeste2a.west},${OUTER.oeste2a.north},${OUTER.oeste2a.east}];
(
  nwr["natural"~"^(peak|saddle|cliff|scree|bare_rock)$"];
  nwr["tourism"~"^(viewpoint|attraction|picnic_site)$"];
  nwr["historic"];
  nwr["military"];
  way["barrier"];
);
out tags geom;`;

const wideDem =
  `${WCS}&request=GetCoverage&coverageId=${COVERAGE}` +
  `&subset=lat(${(WIDE.south - DEM_PAD).toFixed(6)},${(WIDE.north + DEM_PAD).toFixed(6)})` +
  `&subset=long(${(WIDE.west - DEM_PAD).toFixed(6)},${(WIDE.east + DEM_PAD).toFixed(6)})` +
  `&format=application/asc`;

const jobs = [
  { file: 'landmarks.json', ...overpass(landmarkQuery) },
  { file: 'osm.json', ...overpass(mapQuery) },
  {
    file: 'describe.xml',
    url: `${WCS}&request=DescribeCoverage&coverageId=${COVERAGE}`,
    check(text) {
      if (!text.includes('CoverageDescription')) throw new Error('unexpected DescribeCoverage response');
    },
  },
  {
    file: 'dem.asc', // multipart/related response wrapping an ESRI ASCII grid
    url: dem,
    check(text) {
      if (/ExceptionReport|ServiceException/.test(text)) throw new Error(text.slice(0, 500));
      if (!/\bncols\s+\d+/.test(text)) throw new Error('response is not an ASCII grid: ' + text.slice(0, 200));
    },
  },
  ...Object.entries(OUTER).map(([name, rect]) => ({ file: `osm-${name}.json`, ...(name === 'enlace' ? osmMap(rect) : overpass(outerQuery(rect))) })),
  { file: 'sports-osm.json', ...overpass(sportsQuery) },
  { file: 'hill-osm.json', ...overpass(hillQuery) },
  {
    file: 'dem-wide.asc',
    url: wideDem,
    check(text) {
      if (/ExceptionReport|ServiceException/.test(text)) throw new Error(text.slice(0, 500));
      if (!/ncols\s+\d+/.test(text)) throw new Error('response is not an ASCII grid: ' + text.slice(0, 200));
    },
  },
];

async function download({ url, init = {}, check }) {
  let wait = 5000;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': UA },
        redirect: 'error', // only the two approved hosts
        signal: AbortSignal.timeout(180000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      check(text);
      return text;
    } catch (err) {
      if (attempt >= 3) throw err;
      console.log(`  attempt ${attempt} failed (${err.message.slice(0, 120)}), retrying in ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
      wait = Math.min(wait * 2, 60000);
    }
  }
}

await mkdir(RAW, { recursive: true });
for (const job of jobs) {
  const target = path.join(RAW, job.file);
  if (await access(target).then(() => true, () => false)) {
    console.log(`skip  raw/${job.file}`);
    continue;
  }
  console.log(`fetch raw/${job.file}`);
  const text = await download(job);
  await writeFile(target + '.part', text);
  await rename(target + '.part', target);
  console.log(`  ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
}
