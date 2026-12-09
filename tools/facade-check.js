// Ayudante de revisión de fachadas con foto (solo para la vista previa, no entra en el juego).
// Uso, con la página cargada en http://localhost:8794/ :
//   const fc = await import('/tools/facade-check.js');
//   await fc.sheet([304, 28, 36, 319, 274, 918]);   // dibuja una hoja encima de la página (2 x 3); captura de pantalla
//   fc.clear();                                      // quita la hoja
//   fc.report()                                      // medidas de todas: ancho, alto, deformación, frente
// Cada celda: a la izquierda la vista de calle (cámara a 10-30 m, a ~3 m del suelo, sin edificios de por medio);
// a la derecha la foto original con el recorte y debajo la textura rectificada.
const THREE = await import('/vendor/three.module.js');

const facadesJson = await (await fetch('/data/facades.json', { cache: 'reload' })).json();
const byBuilding = new Map(facadesJson.filter((f) => f.quad).map((f) => [f.building, f]));

// Mallas de foto que el juego ha puesto de verdad (las fachadas sustituidas por modelos propios no salen).
export function placed() {
  const { scene } = window.__debug;
  const out = new Map();
  scene.traverse((o) => {
    const src = o.isMesh && o.material?.map?.image?.src;
    const m = src && src.match(/assets\/facades\/(\d+)\.webp/);
    if (m) out.set(Number(m[1]), o);
  });
  return out;
}

export function measure(building) {
  const mesh = placed().get(building);
  const facade = byBuilding.get(building);
  if (!mesh || !facade) return null;
  const a = mesh.geometry.attributes.position.array;
  let W = 0, nx = 0, nz = 0, cx = 0, cz = 0, n = 0;
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < a.length; i += 18) {
    const px = a[i], pz = a[i + 2], qx = a[i + 3], qz = a[i + 5];
    const len = Math.hypot(qx - px, qz - pz);
    W += len;
    nx += (qz - pz); nz += -(qx - px);
    cx += (px + qx) / 2 * len; cz += (pz + qz) / 2 * len; n += len;
    y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 7]);
  }
  const l = Math.hypot(nx, nz) || 1;
  const wo = window.__debug.world;
  let N = [nx / l, nz / l];
  const C = [cx / n, cz / n];
  // normal hacia fuera: del lado donde no hay edificio
  if (wo.buildingAt(C[0] + N[0] * 1.5, C[1] + N[1] * 1.5) && !wo.buildingAt(C[0] - N[0] * 1.5, C[1] - N[1] * 1.5)) N = [-N[0], -N[1]];
  const H = y1 - y0;
  return { building, facade, mesh, W, H, N, C, y0, y1, stretch: W / H / facade.widthOverHeight };
}

export function report() {
  const rows = [];
  for (const b of byBuilding.keys()) {
    const m = measure(b);
    if (!m) { rows.push({ b, placed: false, subject: byBuilding.get(b).subject.slice(0, 30) }); continue; }
    const [qa, qb, qc, qd] = m.facade.quad;
    const qw = (Math.hypot(qb[0] - qa[0], qb[1] - qa[1]) + Math.hypot(qc[0] - qd[0], qc[1] - qd[1])) / 2;
    const qh = (Math.hypot(qd[0] - qa[0], qd[1] - qa[1]) + Math.hypot(qc[0] - qb[0], qc[1] - qb[1])) / 2;
    rows.push({ b, placed: true, W: +m.W.toFixed(1), H: +m.H.toFixed(1), stretch: +m.stretch.toFixed(2), woh: m.facade.widthOverHeight, quadAspect: +(qw / qh).toFixed(2), N: m.N.map((v) => +v.toFixed(2)) });
  }
  return rows;
}

const SEA = 0;
function free(x, z) {
  const w = window.__debug.world;
  return !w.buildingAt(x, z) && w.heightAt(x, z) > 0.3;
}
function clearLine(x0, z0, x1, z1) {
  const w = window.__debug.world;
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (w.buildingAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
  }
  return true;
}

// Coloca la cámara. Devuelve {ok, dist, lateral} o {ok:false}.
export function place(building, opts = {}) {
  const m = measure(building);
  if (!m) return null;
  const { camera, world } = window.__debug;
  camera.fov = 68;
  camera.aspect = 4 / 3;
  camera.updateProjectionMatrix();
  const tanV = Math.tan((camera.fov / 2) * Math.PI / 180);
  opts = { ...opts, ...(opts.per?.[building] ?? {}) };
  const need = opts.dist ?? Math.max((m.H / 2) / tanV, (m.W / 2) / (tanV * camera.aspect)) * 1.12;
  const [nx, nz] = m.N;
  const tx = -nz, tz = nx;
  const mid = [m.C[0] + nx * 0.4, m.C[1] + nz * 0.4];
  const lateral = opts.lateral ?? [0, 3, -3, 6, -6, 10, -10, 15, -15];
  const hCam = opts.height ?? 3;
  const cands = [];
  const relaxed = opts.relaxed;
  for (let d = relaxed ? 4 : 7; d < 60; d += 1.5) {
    for (const lat of relaxed ? [0, 4, -4, 8, -8, 12, -12, 18, -18, 25, -25] : lateral) {
      const x = m.C[0] + nx * d + tx * lat, z = m.C[1] + nz * d + tz * lat;
      if (!free(x, z)) continue;
      // línea de vista a ambos extremos y al centro (sin contar el último metro, junto a la pared)
      const ends = [-m.W / 2 * 0.9, 0, m.W / 2 * 0.9].map((s) => [m.C[0] + tx * s + nx * 1.5, m.C[1] + tz * s + nz * 1.5]);
      if (!(relaxed ? [ends[1]] : ends).every(([ex, ez]) => clearLine(x, z, ex, ez))) continue;
      cands.push({ d, lat, x, z });
    }
  }
  if (cands.length) {
    // la más cercana a la distancia que encuadra todo; si no hay, la más cercana en general
    cands.sort((a, b) => (Math.abs(a.d - need) + Math.abs(a.lat) * 0.3) - (Math.abs(b.d - need) + Math.abs(b.lat) * 0.3));
    const c = cands[0];
    const y = world.groundAt(c.x, c.z) + hCam;
    camera.position.set(c.x, y, c.z);
    camera.lookAt(m.C[0], m.y0 + Math.min(m.H / 2, Math.max(4, hCam + c.d * 0.25)), m.C[1]);
    camera.updateMatrixWorld();
    return { ok: true, dist: c.d, lat: c.lat, m };
  }
  return { ok: false, m };
}

function img(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

export function clear() { document.getElementById('fc-sheet')?.remove(); }

// Hoja de contacto: 2 columnas x 3 filas.
export async function sheet(list, opts = {}) {
  const { renderer, scene, camera, car, update } = window.__debug;
  clear();
  const cols = opts.cols ?? 2, rows = Math.ceil(list.length / cols);
  const cw = 512, ch = 256;
  const canvas = document.createElement('canvas');
  canvas.width = cw * cols; canvas.height = ch * rows;
  canvas.id = 'fc-sheet';
  Object.assign(canvas.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, width: '100vw', height: 'auto', background: '#000' });
  const g = canvas.getContext('2d');
  g.fillStyle = '#111'; g.fillRect(0, 0, canvas.width, canvas.height);
  const info = [];
  for (let k = 0; k < list.length; k++) {
    const b = list[k];
    const ox = (k % cols) * cw, oy = Math.floor(k / cols) * ch;
    const facade = byBuilding.get(b);
    const p = place(b, opts);
    const label = `${b} ${facade ? facade.subject.replace(/^Generic facade: /, '').slice(0, 26) : '?'}`;
    if (p?.ok) {
      // acerca el coche para que el mundo cargue alrededor si hace falta
      if (opts.moveCar) { car.x = p.m.C[0]; car.z = p.m.C[1]; for (let i = 0; i < 2; i++) update(0.016); }
      camera.fov = 68; camera.aspect = 4 / 3; camera.updateProjectionMatrix();
      const px = camera.position.x, py = camera.position.y, pz = camera.position.z;
      const m = p.m;
      camera.position.set(px, py, pz);
      camera.lookAt(m.C[0], m.y0 + Math.min(m.H / 2, Math.max(4, 3 + p.dist * 0.25)), m.C[1]);
      renderer.render(scene, camera);
      g.drawImage(renderer.domElement, ox, oy, 341, 256);
    } else {
      g.fillStyle = '#400'; g.fillRect(ox, oy, 341, 256);
      g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText(p ? 'sin cámara libre' : 'no colocada (sustituida)', ox + 10, oy + 120);
    }
    if (facade) {
      const photo = await img('/' + facade.file);
      if (photo) {
        const s = Math.min(171 / photo.naturalWidth, 128 / photo.naturalHeight);
        g.drawImage(photo, ox + 341, oy, photo.naturalWidth * s, photo.naturalHeight * s);
        const sc = (photo.naturalWidth / facade.size[0]) * s;
        g.strokeStyle = '#ff0'; g.lineWidth = 1.5; g.beginPath();
        facade.quad.forEach(([x, y], i) => (i ? g.lineTo(ox + 341 + x * sc, oy + y * sc) : g.moveTo(ox + 341 + x * sc, oy + y * sc)));
        g.closePath(); g.stroke();
      }
      const tex = await img(`/assets/facades/${b}.webp?${Date.now()}`);
      if (tex) {
        const s = Math.min(171 / tex.naturalWidth, 126 / tex.naturalHeight);
        g.drawImage(tex, ox + 341, oy + 130, tex.naturalWidth * s, tex.naturalHeight * s);
      }
    }
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(ox, oy, 341, 18);
    g.fillStyle = '#fff'; g.font = '13px sans-serif';
    const st = p?.m ? ` ${p.m.W.toFixed(0)}x${p.m.H.toFixed(0)}m str${p.m.stretch.toFixed(2)} d${p.dist ?? '-'}` : '';
    g.fillText(label + st, ox + 3, oy + 13);
    g.strokeStyle = '#555'; g.strokeRect(ox, oy, cw, ch);
    info.push({ b, ok: !!p?.ok, W: p?.m?.W, H: p?.m?.H, stretch: p?.m?.stretch, dist: p?.dist, lat: p?.lat });
  }
  document.body.append(canvas);
  return info;
}

// Rejilla de texturas rectificadas (6 columnas) con su número, para ver de un vistazo recortes torcidos, cielo, coches...
export async function textures(list, cols = 6) {
  clear();
  const rows = Math.ceil(list.length / cols), cw = Math.floor(1024 / cols), ch = Math.floor(768 / rows);
  const canvas = document.createElement('canvas');
  canvas.width = cw * cols; canvas.height = ch * rows; canvas.id = 'fc-sheet';
  Object.assign(canvas.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, width: '100vw', height: 'auto', background: '#222' });
  const g = canvas.getContext('2d');
  g.fillStyle = '#222'; g.fillRect(0, 0, canvas.width, canvas.height);
  for (let k = 0; k < list.length; k++) {
    const tex = await img(`/assets/facades/${list[k]}.webp?${Date.now()}`);
    const x = (k % cols) * cw, y = Math.floor(k / cols) * ch;
    if (tex) {
      const s = Math.min((cw - 4) / tex.naturalWidth, (ch - 4) / tex.naturalHeight);
      g.drawImage(tex, x + 2, y + 2, tex.naturalWidth * s, tex.naturalHeight * s);
    }
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x + 2, y + 2, 30, 14);
    g.fillStyle = '#ff0'; g.font = '12px sans-serif'; g.fillText(list[k], x + 4, y + 13);
  }
  document.body.append(canvas);
}

// Foto original con rejilla (cada 100 px de la foto, en las coordenadas de `size` del JSON) y su recorte, junto a la textura actual.
// Sirve para leer a ojo las esquinas de un `quad` nuevo.
export async function inspect(building, quad) {
  clear();
  const facade = byBuilding.get(building);
  const photo = await img('/' + facade.file);
  const q = quad ?? facade.quad;
  const W = 1024, H = 768;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; canvas.id = 'fc-sheet';
  Object.assign(canvas.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, width: '100vw', height: 'auto' });
  const g = canvas.getContext('2d');
  g.fillStyle = '#222'; g.fillRect(0, 0, W, H);
  const s = Math.min(700 / facade.size[0], 760 / facade.size[1]);
  const k = (photo.naturalWidth / facade.size[0]);
  g.drawImage(photo, 4, 4, facade.size[0] * s, facade.size[1] * s);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.fillStyle = '#fff'; g.font = '10px sans-serif'; g.lineWidth = 1;
  for (let x = 0; x <= facade.size[0]; x += 100) { g.beginPath(); g.moveTo(4 + x * s, 4); g.lineTo(4 + x * s, 4 + facade.size[1] * s); g.stroke(); g.fillText(x, 6 + x * s, 12); }
  for (let y = 0; y <= facade.size[1]; y += 100) { g.beginPath(); g.moveTo(4, 4 + y * s); g.lineTo(4 + facade.size[0] * s, 4 + y * s); g.stroke(); g.fillText(y, 6, 14 + y * s); }
  g.strokeStyle = '#ff0'; g.lineWidth = 2; g.beginPath();
  q.forEach(([x, y], i) => (i ? g.lineTo(4 + x * s, 4 + y * s) : g.moveTo(4 + x * s, 4 + y * s)));
  g.closePath(); g.stroke();
  const tex = await img(`/assets/facades/${building}.webp?${Date.now()}`);
  if (tex) g.drawImage(tex, 720, 4, 300, 300 * tex.naturalHeight / tex.naturalWidth);
  g.fillStyle = '#fff'; g.font = '13px sans-serif';
  g.fillText(`${building} size ${facade.size} file ${photo.naturalWidth}x${photo.naturalHeight} wOH ${facade.widthOverHeight} floors ${facade.floors}`, 720, 330);
  document.body.append(canvas);
}
