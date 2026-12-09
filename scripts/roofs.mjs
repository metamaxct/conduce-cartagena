// Calcula data/roofs.json: color real y forma de tejado de cada edificio a partir de la ortofoto PNOA (raw/ortho/,
// bajada con scripts/ortho.mjs; IGN, CC BY 4.0). Lee data/cartagena.json y data/rooftops.json; no cambia nada más.
// Uso: node scripts/roofs.mjs [--limit N] [--debug fichero.json]
//
// Método (todo a 0,5 m por celda; las teselas de 0,25 m se promedian de 2 en 2):
//  1. Celdas dentro de la huella (sin patios), a más de 0,5 m del borde, sin sombras muy oscuras ni vegetación.
//  2. Color = media recortada (sin el 4 % más claro: claraboyas, paneles) de esas celdas.
//  3. Forma, en el sistema del rectángulo orientado mínimo:
//     - a dos aguas: perfil de luminosidad a través de la cumbrera con un escalón cerca del centro, que se mantiene a lo largo de
//       toda la cumbrera y con el mismo tono de color en las dos mitades;
//     - a cuatro aguas: huella casi cuadrada y cuatro sectores (hacia cada lado) de tono distinto, con las caras opuestas
//       sumando lo mismo que el otro par (como en un reparto de luz lambertiano);
//     - lo demás, plano. Las dudas se anotan planas. No se detectan las de una vertiente: sin altura no se distinguen de una azotea.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, RAW } from './config.mjs';
import { decodePng } from './png.mjs';
import { minRect, hull, ringArea, roofGeometry, FLAT, GABLE, HIP } from '../src/roofs.js';

const CS = 0.5;
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const LIMIT = Number(opt('--limit') ?? Infinity);
const DEBUG = opt('--debug');

const data = JSON.parse(readFileSync(path.join(ROOT, 'data', 'cartagena.json'), 'utf8'));
const rooftops = JSON.parse(readFileSync(path.join(ROOT, 'data', 'rooftops.json'), 'utf8'));
const marked = new Set([...rooftops.map((r) => r.building), 0, 2, 8, 9, 120, 402, 450]);

// ---- teselas ----
const sets = [];
for (const name of ['core', 'rest']) {
  const file = path.join(RAW, 'ortho', `index-${name}.json`);
  if (!existsSync(file)) continue;
  const index = JSON.parse(readFileSync(file, 'utf8'));
  const tiles = new Map();
  let gx;
  let gz;
  for (const [f, t] of Object.entries(index)) {
    const [, ti, tj] = /^\w+_(-?\d+)_(-?\d+)\.png$/.exec(f);
    gx = t.x0 - Number(ti) * t.size;
    gz = t.z0 - Number(tj) * t.size;
    tiles.set(`${ti}_${tj}`, { file: path.join(RAW, 'ortho', f), ...t, data: undefined });
  }
  if (tiles.size) sets.push({ name, tiles, gx, gz, size: Object.values(index)[0].size });
}
const cache = [];
function tileAt(x, z, load = true) {
  for (const set of sets) {
    const tile = set.tiles.get(`${Math.floor((x - set.gx) / set.size)}_${Math.floor((z - set.gz) / set.size)}`);
    if (!tile) continue;
    if (load && !tile.data) {
      const png = decodePng(readFileSync(tile.file));
      const k = Math.round(CS / tile.m);
      const n = Math.floor(tile.px / k);
      const rgb = new Uint8Array(n * n * 3);
      for (let y = 0; y < n; y++) {
        for (let xx = 0; xx < n; xx++) {
          for (let c = 0; c < 3; c++) {
            let sum = 0;
            for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) sum += png.rgb[((y * k + dy) * tile.px + xx * k + dx) * 3 + c];
            rgb[(y * n + xx) * 3 + c] = Math.round(sum / (k * k));
          }
        }
      }
      let nat;
      if (tile.m <= 0.3) {
        nat = new Uint8Array(tile.px * tile.px);
        for (let q = 0; q < nat.length; q++) nat[q] = Math.round(lum(png.rgb[q * 3], png.rgb[q * 3 + 1], png.rgb[q * 3 + 2]));
      }
      tile.data = { n, rgb, nat };
      cache.push(tile);
      if (cache.length > 8) cache.shift().data = undefined;
    }
    return tile;
  }
  return undefined;
}
const tileKey = (b) => {
  const [x, z] = b.p.reduce((s, q) => [s[0] + q[0] / b.p.length, s[1] + q[1] / b.p.length], [0, 0]);
  const t = tileAt(x, z, false);
  return t ? t.file : '';
};

// ---- utilidades ----
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const hex = (r, g, b) => `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

function pixelsOf(building) {
  const rings = [building.p, ...(building.holes ?? [])];
  const xs = building.p.map((p) => p[0]);
  const zs = building.p.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const z0 = Math.min(...zs);
  const nx = Math.ceil((Math.max(...xs) - x0) / CS) + 1;
  const nz = Math.ceil((Math.max(...zs) - z0) / CS) + 1;
  const cells = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * CS;
      const z = z0 + (j + 0.5) * CS;
      let inside = false;
      let d2 = Infinity;
      for (const ring of rings) {
        for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) {
          const [ax, az] = ring[m];
          const [bx, bz] = ring[k];
          if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
          const dx = bx - ax;
          const dz = bz - az;
          const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
          d2 = Math.min(d2, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
        }
      }
      if (!inside || d2 < 0.25) continue;
      const tile = tileAt(x, z);
      if (!tile) continue;
      const cx = Math.floor((x - tile.x0) / CS);
      const cz = Math.floor((z - tile.z0) / CS);
      if (cx < 0 || cz < 0 || cx >= tile.data.n || cz >= tile.data.n) continue;
      const o = (cz * tile.data.n + cx) * 3;
      const [r, g, b] = [tile.data.rgb[o], tile.data.rgb[o + 1], tile.data.rgb[o + 2]];
      cells.push({ x, z, r, g, b, y: lum(r, g, b) });
    }
  }
  return cells;
}

// Quita sombras, vegetación y los reflejos más claros.
function usable(cells) {
  if (cells.length < 8) return [];
  const sorted = cells.map((c) => c.y).sort((a, b) => a - b);
  const median = sorted[sorted.length >> 1];
  const dark = Math.max(38, median * 0.55);
  const kept = cells.filter((c) => c.y >= dark && 2 * c.g - c.r - c.b < 14);
  if (kept.length < 8) return [];
  const cut = kept.map((c) => c.y).sort((a, b) => a - b)[Math.floor(kept.length * 0.96)];
  return kept.filter((c) => c.y <= cut);
}

const mean = (list, f) => list.reduce((s, c) => s + f(c), 0) / (list.length || 1);
const chroma = (list) => {
  const r = mean(list, (c) => c.r);
  const g = mean(list, (c) => c.g);
  const b = mean(list, (c) => c.b);
  const t = r + g + b || 1;
  return [r / t, b / t];
};
const chromaGap = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

// Teja cerámica: rojiza a anaranjada (R > G > B con diferencia clara).
function tejaColor(list, min = 0.09) {
  const r = mean(list, (c) => c.r);
  const g = mean(list, (c) => c.g);
  const b = mean(list, (c) => c.b);
  return r > g && g >= b * 0.95 && (r - b) / (r + g + b) >= min;
}

// Textura de teja a 0,25 m: las hiladas bajan por la vertiente, así que el contraste varía sobre todo a lo largo de la cumbrera.
// Devuelve la razón entre la energía del gradiente a lo largo (u) y a través (v) de la cumbrera, sin la franja de 1 m de la cumbrera.
function textureRatio(building, angle, offset) {
  const rings = [building.p, ...(building.holes ?? [])];
  const xs = building.p.map((p) => p[0]);
  const zs = building.p.map((p) => p[1]);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let vm = 0;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const [x, z] of building.p) {
    const v = -x * s + z * c;
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  vm = (v0 + v1) / 2 + (offset ?? 0);
  let eu = 0;
  let ev = 0;
  let count = 0;
  const step = 0.25;
  for (let z = Math.min(...zs) + 1; z < Math.max(...zs) - 1; z += step) {
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 1; x += step) {
      let inside = false;
      let d2 = Infinity;
      for (const ring of rings) {
        for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) {
          const [ax, az] = ring[m];
          const [bx, bz] = ring[k];
          if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
          const dx = bx - ax;
          const dz = bz - az;
          const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
          d2 = Math.min(d2, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
        }
      }
      if (!inside || d2 < 1) continue;
      if (Math.abs(-x * s + z * c - vm) < 1) continue;
      const tile = tileAt(x, z);
      if (!tile?.data.nat) return null;
      const cx = Math.floor((x - tile.x0) / tile.m);
      const cz = Math.floor((z - tile.z0) / tile.m);
      if (cx < 1 || cz < 1 || cx >= tile.px - 1 || cz >= tile.px - 1) continue;
      const L = tile.data.nat;
      const gx = (L[cz * tile.px + cx + 1] - L[cz * tile.px + cx - 1]) / 2;
      const gz = (L[(cz + 1) * tile.px + cx] - L[(cz - 1) * tile.px + cx]) / 2;
      const mag = Math.hypot(gx, gz);
      if (mag > 14) continue; // aristas fuertes (sombras, claraboyas): no son teja
      eu += (gx * c + gz * s) ** 2;
      ev += (-gx * s + gz * c) ** 2;
      count++;
    }
  }
  return count < 200 ? null : { ratio: eu / (ev || 1), energy: (eu + ev) / count };
}

// ---- dos aguas ----
function gableTest(px, rect, angle, building) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const [x, z] of building.p) {
    const u = x * c + z * s;
    const v = -x * s + z * c;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const width = v1 - v0;
  if (width < 4.5 || width > 30 || u1 - u0 < 5) return null;
  const nb = Math.ceil(width / CS);
  const n = new Float64Array(nb);
  const sy = new Float64Array(nb);
  const sy2 = new Float64Array(nb);
  const pts = px.map((q) => ({ u: q.x * c + q.z * s, v: -q.x * s + q.z * c, q }));
  for (const { v, q } of pts) {
    const k = Math.min(nb - 1, Math.max(0, Math.floor((v - v0) / CS)));
    n[k]++;
    sy[k] += q.y;
    sy2[k] += q.y * q.y;
  }
  // Para cada reparto candidato, varianza explicada por dos niveles (bins de 0,5 m con su peso).
  const total = n.reduce((a, b) => a + b, 0);
  const mu = sy.reduce((a, b) => a + b, 0) / total;
  const binMean = (k) => (n[k] ? sy[k] / n[k] : 0);
  let sse1 = 0;
  for (let k = 0; k < nb; k++) sse1 += n[k] * (binMean(k) - mu) ** 2;
  let best;
  for (let split = Math.ceil(nb * 0.38); split <= Math.floor(nb * 0.62); split++) {
    let nl = 0;
    let sl = 0;
    let nr = 0;
    let sr = 0;
    for (let k = 0; k < nb; k++) {
      if (k < split) { nl += n[k]; sl += sy[k]; } else { nr += n[k]; sr += sy[k]; }
    }
    if (nl < total * 0.3 || nr < total * 0.3) continue;
    const ml = sl / nl;
    const mr = sr / nr;
    let sse2 = 0;
    for (let k = 0; k < nb; k++) sse2 += n[k] * (binMean(k) - (k < split ? ml : mr)) ** 2;
    const r2 = sse1 > 0 ? 1 - sse2 / sse1 : 0;
    const contrast = Math.abs(ml - mr) / ((ml + mr) / 2 || 1);
    const score = r2 * Math.min(1, contrast / 0.15);
    if (!best || score > best.score) best = { split, r2, contrast, ml, mr, score };
  }
  if (!best) return null;
  const vs = v0 + best.split * CS;
  const left = pts.filter((p) => p.v < vs).map((p) => p.q);
  const right = pts.filter((p) => p.v >= vs).map((p) => p.q);
  if (left.length < 12 || right.length < 12) return null;
  const hue = chromaGap(chroma(left), chroma(right));
  // El escalón debe verse en toda la cumbrera: a lo largo, en tramos de 2 m, el mismo lado más claro.
  const na = Math.ceil((u1 - u0) / 2);
  const along = Array.from({ length: na }, () => ({ l: [0, 0], r: [0, 0] }));
  for (const { u, v, q } of pts) {
    const a = along[Math.min(na - 1, Math.floor((u - u0) / 2))];
    const side = v < vs ? a.l : a.r;
    side[0]++;
    side[1] += q.y;
  }
  const sign = Math.sign(best.ml - best.mr);
  let agree = 0;
  let seen = 0;
  for (const a of along) {
    if (a.l[0] < 3 || a.r[0] < 3) continue;
    const d = a.l[1] / a.l[0] - a.r[1] / a.r[0];
    const w = a.l[0] + a.r[0];
    seen += w;
    if (Math.sign(d) === sign && Math.abs(d) > 0.4 * Math.abs(best.ml - best.mr)) agree += w;
  }
  if (seen < total * 0.6) return null;
  const consistency = agree / seen;
  const offset = vs - (v0 + v1) / 2;
  const conf = 0.35 * clamp((best.r2 - 0.4) / 0.5) + 0.35 * clamp(best.contrast / 0.3) + 0.3 * clamp((consistency - 0.6) / 0.35);
  const teja = tejaColor(left) && tejaColor(right);
  const ok = best.r2 >= 0.5 && best.contrast >= 0.05 && best.contrast <= 0.7 && consistency >= 0.78 && hue <= 0.03 && teja;
  return { ok, conf, r2: best.r2, contrast: best.contrast, consistency, hue, offset, angle };
}

// ---- cuatro aguas ----
function hipTest(px, rect, building) {
  const { angle, u0, u1, v0, v1 } = rect;
  const l = u1 - u0;
  const w = v1 - v0;
  if (w < 5 || l > 22 || l / w > 1.8) return null;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const sectors = [[], [], [], []];
  for (const q of px) {
    const u = q.x * c + q.z * s;
    const v = -q.x * s + q.z * c;
    const d = [u - u0, u1 - u, v - v0, v1 - v];
    sectors[d.indexOf(Math.min(...d))].push(q);
  }
  if (sectors.some((t) => t.length < 10)) return null;
  const t = sectors.map((list) => mean(list, (q) => q.y));
  const mu = t.reduce((a, b) => a + b, 0) / 4;
  const range = Math.max(...t) - Math.min(...t);
  const contrast = range / (mu || 1);
  const pair = Math.abs(t[0] + t[1] - t[2] - t[3]) / 2;
  const lambert = range > 0 ? 1 - clamp(pair / range) : 0;
  const spread = Math.max(...sectors.map((list) => Math.sqrt(mean(list, (q) => (q.y - mean(list, (r) => r.y)) ** 2)) / (mean(list, (q) => q.y) || 1)));
  const all = chroma(px);
  const hue = Math.max(...sectors.map((list) => chromaGap(chroma(list), all)));
  const opposite = Math.max(Math.abs(t[0] - t[1]), Math.abs(t[2] - t[3])) / (mu || 1);
  const conf = 0.4 * clamp((contrast - 0.05) / 0.2) + 0.35 * clamp((lambert - 0.4) / 0.5) + 0.25 * clamp((0.25 - spread) / 0.2);
  const ok = contrast >= 0.09 && opposite >= 0.06 && lambert >= 0.7 && spread <= 0.1 && hue <= 0.03 && tejaColor(px, 0.065);
  return { ok, conf, contrast, lambert, spread, hue, angle };
}

// ---- recorrido ----
const out = [];
const stats = { flat: 0, gable: 0, hip: 0, noColor: 0, noImage: 0 };
const debug = [];
const keys = data.buildings.map(tileKey);
const order = data.buildings.map((b, i) => i).filter((i) => i < LIMIT).sort((a, b) => keys[a].localeCompare(keys[b]) || a - b);
const t0 = Date.now();
for (const i of order) {
  const building = data.buildings[i];
  if (building.gone || /^Chimenea/.test(building.n ?? '')) continue;
  if (!keys[i]) { stats.noImage++; continue; }
  const cells = pixelsOf(building);
  const px = usable(cells);
  if (px.length < 8) { stats.noColor++; continue; }
  const color = hex(mean(px, (q) => q.r), mean(px, (q) => q.g), mean(px, (q) => q.b));
  const area = ringArea(building.p) - (building.holes ?? []).reduce((s, h) => s + ringArea(h), 0);
  const rect = minRect(building.p);
  const rectArea = rect.area;
  const ratio = area / (rectArea || 1);
  const hullRatio = ringArea(building.p) / (ringArea(hull(building.p)) || 1);
  let entry = [i, FLAT, color];
  const eligible = !marked.has(i) && !building.holes && !building.cave && building.p.length >= 4 && area >= 20 && area <= 1500 && ratio >= 0.85 && hullRatio >= 0.96 && (building.h ?? 0) <= 30 && px.length >= 40;
  if (eligible) {
    const tests = [];
    for (const angle of [rect.angle, rect.angle + Math.PI / 2]) {
      const g = gableTest(px, rect, angle, building);
      if (process.env.WHY?.split(',').includes(String(i))) console.log(i, 'gable', JSON.stringify(g));
      if (g?.ok) tests.push({ kind: GABLE, ...g });
    }
    // Las de cuatro aguas solo se fían con la ortofoto de 0,25 m (en la de 0,5 m salían falsas).
    const fine = keys[i].includes('core_');
    if (ratio >= 0.9 && fine) {
      const h = hipTest(px, rect, building);
      if (process.env.WHY?.split(',').includes(String(i))) console.log(i, 'hip', JSON.stringify(h));
      if (h?.ok) tests.push({ kind: HIP, ...h });
    }
    // Sin escalón de luz claro (cumbrera paralela al sol, o sombra): la textura de teja, que corre por la vertiente.
    if (!tests.length && tejaColor(px)) {
      const [r1, r2] = [rect.angle, rect.angle + Math.PI / 2].map((angle) => textureRatio(building, angle, 0));
      const best = r1 && r2 ? (r1.ratio >= r2.ratio ? [r1, rect.angle, r2] : [r2, rect.angle + Math.PI / 2, r1]) : undefined;
      if (best && best[0].ratio >= 2.2 && best[0].ratio >= 1.3 * best[2].ratio && best[0].energy <= 30) {
        const w = Math.min(rect.u1 - rect.u0, rect.v1 - rect.v0);
        if (w >= 4.5 && w <= 22) tests.push({ kind: GABLE, ok: true, conf: 0.5 + 0.1 * clamp((best[0].ratio - 2.2) / 1.5), angle: best[1], offset: 0, texture: true });
      }
    }
    tests.sort((a, b) => b.conf - a.conf);
    const top = tests[0];
    if (top && top.conf >= 0.5) {
      const deg = ((top.angle * 180) / Math.PI + 180) % 180;
      const free = building.p.map(() => true);
      const geometry = roofGeometry(building.p, top.kind, (deg * Math.PI) / 180, top.offset ?? 0, free);
      if (geometry) {
        entry = [i, top.kind, color, Math.round(top.conf * 100), Math.round(deg * 100) / 100, Math.round((top.offset ?? 0) * 10) / 10];
      }
    }
  }
  if (DEBUG) debug.push({ i, eligible, area: Math.round(area), ratio: Math.round(ratio * 100) / 100, hullRatio: Math.round(hullRatio * 100) / 100, holes: !!building.holes, teja: tejaColor(px), kind: entry[1] });
  stats[['flat', 'gable', 'hip'][entry[1]]]++;
  out.push(entry);
}
out.sort((a, b) => a[0] - b[0]);
const file = {
  v: 1,
  source: 'Ortofoto PNOA máxima actualidad, IGN, CC BY 4.0 (scripts/ortho.mjs). Formato: [edificio, tipo (0 plano, 1 dos aguas, 2 cuatro aguas), color, confianza %, ángulo de la cumbrera en grados, desvío m]',
  roofs: out,
};
if (!LIMIT || LIMIT === Infinity) writeFileSync(path.join(ROOT, 'data', 'roofs.json'), JSON.stringify(file).replace(/\],\[/g, '],\n['));
else writeFileSync(path.join(ROOT, 'data', 'roofs.partial.json'), JSON.stringify(file));
if (DEBUG) writeFileSync(DEBUG, JSON.stringify(debug));
console.log(stats, 'entradas', out.length, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
