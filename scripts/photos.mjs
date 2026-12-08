// Downloads one reduced Wikimedia Commons photo per building (plus four monument references)
// from raw/research/candidates.json into raw/photos/. Only upload.wikimedia.org is contacted.
// Files already there are skipped; raw/photos/manifest.json records which candidate each one is.
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RAW } from './config.mjs';

const UA = 'cartagena-driver-prototype/0.1';
const HOST = 'upload.wikimedia.org';
const WIDTH = 1280;
const MAX_TOTAL = 60 * 1024 * 1024;
const PAUSE_MS = 1500;

// Which candidate to take when it is not the first (default 0), chosen after looking at the photos.
const PICK = {
  'Palacio Consistorial': 1,
  'Gran Hotel': 1,
  'Casino de Cartagena (Palacio de Casa Tilly)': 1,
  'Palacio Pedreño / Casa Pedreño (Calle del Carmen)': 2,
  'Casa Dorda (Calle del Carmen)': 1,
  'Iglesia del Carmen': 1,
  'Ascensor panorámico': 1,
  'Casa Zapata': 1,
  'Teatro Romano': 2,
};
// Buildings with no usable exterior candidate.
const NO_DOWNLOAD = new Set(['Submarino Peral (original, Sala Isaac Peral, indoors)']);
// Reference photos for 3D modelling (no building index).
const MONUMENTS = {
  'Teatro Romano': 'teatro-romano',
  'Monumento a los Héroes de Cavite': 'heroes-cavite',
  'El Zulo (memorial to victims of terrorism)': 'el-zulo',
  'Maqueta Submarino Peral (outdoor replica per OSM)': 'submarino-peral-replica',
};

const slug = (s) => s.replace(/^Generic facade: /, '').replace(/\(.*?\)/g, '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// candidates.json carries thumb.wikimedia.org links; rebuild them on the allowed host.
function urlFor(photo) {
  const u = new URL(photo.thumbUrl);
  const m = u.pathname.match(/^\/wikipedia\/commons\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2})\/([^/]+)(?:\/[^/]+)?$/);
  if (!m) throw new Error(`unexpected URL ${photo.thumbUrl}`);
  const [, dir, name] = m;
  return photo.width > WIDTH
    ? `https://${HOST}/wikipedia/commons/thumb/${dir}/${name}/${WIDTH}px-${name}`
    : `https://${HOST}/wikipedia/commons/${dir}/${name}`;
}

async function download(url) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    // redirect: 'manual' so that a redirect can never take us to another host.
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(60000) });
    if (res.status === 200) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429 && res.status < 500) {
      throw new Error(`HTTP ${res.status} ${res.headers.get('location') ?? ''}`.trim());
    }
    const wait = Math.max(Number(res.headers.get('retry-after')) || 0, 5 * 2 ** attempt);
    console.log(`  HTTP ${res.status}, waiting ${wait} s`);
    await sleep(wait * 1000);
  }
  throw new Error('gave up after 5 attempts');
}

function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  for (let i = 2; i + 9 < buf.length;) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    }
    i += marker === 0xff ? 1 : 2 + (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9) ? 0 : buf.readUInt16BE(i + 2));
  }
  throw new Error('no JPEG size found');
}

const dir = path.join(RAW, 'photos');
await mkdir(dir, { recursive: true });
const subjects = JSON.parse(await readFile(path.join(RAW, 'research', 'candidates.json'), 'utf8'));
const manifestPath = path.join(dir, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8').catch(() => '{}'));

let total = 0;
for (const f of await readdir(dir)) if (f.endsWith('.jpg')) total += (await stat(path.join(dir, f))).size;

const used = new Set();
let fetched = 0;
const failed = [];
for (const s of subjects) {
  const monument = MONUMENTS[s.subject];
  if (!monument && s.buildingIndex == null) continue;
  if (!s.photos.length || NO_DOWNLOAD.has(s.subject)) continue;

  // Several subjects can share a building index; later ones get a suffix.
  let key = monument ?? String(s.buildingIndex);
  if (used.has(key)) key = `${key}-${slug(s.subject)}`;
  used.add(key);

  const pick = PICK[s.subject] ?? 0;
  const photo = s.photos[pick];
  const file = path.join(dir, `${key}.jpg`);
  // A file already there is skipped, unless the pick above has changed since it was fetched.
  const present = await stat(file).catch(() => null);
  if (present && (manifest[key]?.pick ?? pick) === pick) continue;

  try {
    const url = urlFor(photo);
    const buf = await download(url);
    const size = jpegSize(buf);
    const next = total - (present?.size ?? 0) + buf.length;
    if (next > MAX_TOTAL) throw new Error('size budget reached');
    await writeFile(`${file}.part`, buf);
    await rename(`${file}.part`, file);
    total = next;
    fetched++;
    manifest[key] = { subject: s.subject, building: s.buildingIndex, pick, size, url, title: photo.title };
    await writeFile(manifestPath, JSON.stringify(manifest, null, 1));
    console.log(`${key}.jpg ${size.join('x')} ${(buf.length / 1024).toFixed(0)} kB`);
  } catch (err) {
    failed.push(`${key} (${s.subject}): ${err.message}`);
    console.log(`FAILED ${failed.at(-1)}`);
    if (err.message === 'size budget reached') break;
  }
  await sleep(PAUSE_MS);
}
console.log(`downloaded ${fetched}, failed ${failed.length}, total ${(total / 1048576).toFixed(1)} MB`);
