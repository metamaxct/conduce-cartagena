// Descarga la ortofoto PNOA (IGN, CC BY 4.0) de las zonas con edificios, en teselas PNG de 2048 px, a raw/ortho/.
// Uso: node scripts/ortho.mjs core|rest   (core = edificios < 2702 a 0,25 m/px; rest = el resto a 0,5 m/px)
// Las teselas se piden en EPSG:4326 con el cuadro calculado desde las coordenadas locales (mismas constantes que
// build.mjs), así la imagen es lineal en x/z locales: x = x0 + px * m, z = z0 + py * m.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ORIGIN, RAW, ROOT } from './config.mjs';

const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KZ = 110574;
const PX = 2048;
const SETS = {
  core: { m: 0.25, from: 0, to: 2702, gx: -1280, gz: -1792 },
  rest: { m: 0.5, from: 2702, to: Infinity, gx: -5632, gz: -3328 },
};
const URL = 'https://www.ign.es/wms-inspire/pnoa-ma';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const name = process.argv[2];
const set = SETS[name];
if (!set) throw new Error('uso: node scripts/ortho.mjs core|rest');
const side = PX * set.m;
const dir = path.join(RAW, 'ortho');
await mkdir(dir, { recursive: true });
const data = JSON.parse(await readFile(path.join(ROOT, 'data', 'cartagena.json'), 'utf8'));
const need = new Map();
data.buildings.forEach((b, i) => {
  if (i < set.from || i >= set.to) return;
  const xs = b.p.map((p) => p[0]);
  const zs = b.p.map((p) => p[1]);
  for (let ti = Math.floor((Math.min(...xs) - set.gx) / side); ti <= Math.floor((Math.max(...xs) - set.gx) / side); ti++) {
    for (let tj = Math.floor((Math.min(...zs) - set.gz) / side); tj <= Math.floor((Math.max(...zs) - set.gz) / side); tj++) {
      need.set(`${ti}_${tj}`, [ti, tj]);
    }
  }
});
// Las del recuadro CORE (el centro) primero: más cerca del origen antes.
const tiles = [...need.values()].sort((a, b) => Math.hypot(a[0] * side + set.gx + side / 2, a[1] * side + set.gz + side / 2) - Math.hypot(b[0] * side + set.gx + side / 2, b[1] * side + set.gz + side / 2));
console.log(`${name}: ${tiles.length} teselas de ${side} m`);
const indexFile = path.join(dir, `index-${name}.json`);
const index = existsSync(indexFile) ? JSON.parse(await readFile(indexFile, 'utf8')) : {};
let fails = 0;
for (const [ti, tj] of tiles) {
  const file = `${name}_${ti}_${tj}.png`;
  if (existsSync(path.join(dir, file)) && index[file]) continue;
  const x0 = set.gx + ti * side;
  const z0 = set.gz + tj * side;
  const south = ORIGIN.lat - (z0 + side) / KZ;
  const north = ORIGIN.lat - z0 / KZ;
  const west = ORIGIN.lon + x0 / KX;
  const east = ORIGIN.lon + (x0 + side) / KX;
  const url = `${URL}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:4326&BBOX=${south},${west},${north},${east}&WIDTH=${PX}&HEIGHT=${PX}&FORMAT=image/png`;
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'cartagena-driver-offline-tool' }, signal: AbortSignal.timeout(120000) });
      const buf = Buffer.from(await r.arrayBuffer());
      if (r.ok && /image\/png/.test(r.headers.get('content-type') ?? '') && buf.length > 10000) {
        await writeFile(path.join(dir, file), buf);
        index[file] = { x0, z0, size: side, px: PX, m: set.m, bytes: buf.length };
        await writeFile(indexFile, JSON.stringify(index));
        ok = true;
        console.log(file, buf.length);
      } else console.log(file, 'fallo', r.status, buf.length);
    } catch (error) {
      console.log(file, 'error', error.message);
    }
    if (!ok) await wait(10000 * attempt);
  }
  if (!ok && ++fails >= 3) { console.log('tres teselas seguidas con fallo: paro'); break; }
  if (ok) fails = 0;
  await wait(3000);
}
