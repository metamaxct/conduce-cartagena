// El mapa a pantalla completa: calles, edificios, mar, el coche, los destinos con su lista buscable y la ruta.
// Las cuentas (vista, zoom, búsqueda, elección) no necesitan navegador; el dibujo y los eventos solo existen
// si hay documento.
import { SEA_LIMIT } from './world.js';

const normalize = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------- vista ----------
// view = { x, z, k }: centro en metros del mundo y píxeles por metro.

export const ZOOM = { min: 0.12, max: 8 };
export const toScreen = (view, w, h, x, z) => [w / 2 + (x - view.x) * view.k, h / 2 + (z - view.z) * view.k];
export const toWorld = (view, w, h, sx, sy) => [view.x + (sx - w / 2) / view.k, view.z + (sy - h / 2) / view.k];

// Cambia el zoom dejando fijo el punto del mundo que hay bajo (sx, sy).
export function zoomAt(view, factor, w, h, sx, sy, zoom = ZOOM) {
  const k = Math.max(zoom.min, Math.min(zoom.max, view.k * factor));
  const [x, z] = toWorld(view, w, h, sx, sy);
  return { k, x: x - (sx - w / 2) / k, z: z - (sy - h / 2) / k };
}

// El zoom con que caben todos los puntos en la ventana, con margen.
export function fitView(points, w, h, margin = 70, zoom = ZOOM) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.max(zoom.min, Math.min(zoom.max, Math.min((w - margin * 2) / Math.max(1, x1 - x0), (h - margin * 2) / Math.max(1, z1 - z0))));
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, k };
}

// A qué zoom se dibuja cada destino: los grandes siempre, las plazas y las estatuas solo de cerca.
export const visibleAt = (poi, k) => poi.rank >= 3 || (poi.rank === 2 && k > 0.2) || (poi.rank === 1 && k > 0.38) || k > 0.8;

// El destino visible más cercano a (sx, sy) a menos de `radius` píxeles; a igualdad, el más importante.
export function pickPoi(pois, view, w, h, sx, sy, radius = 14) {
  let best = null;
  for (const poi of pois) {
    if (!visibleAt(poi, view.k)) continue;
    const [px, py] = toScreen(view, w, h, poi.x, poi.z);
    const d = Math.hypot(px - sx, py - sy);
    if (d <= radius && (!best || d - poi.rank * 3 < best.score)) best = { poi, score: d - poi.rank * 3, d };
  }
  return best?.poi ?? null;
}

// Búsqueda sin acentos ni mayúsculas. Sin texto, lo que hay (sin calles) por cercanía al coche; con texto, primero los
// que empiezan por él, luego los que lo contienen (palabra a palabra), y las calles solo si se busca.
export function filterPois(pois, query, cat, origin, limit = 200) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const out = [];
  for (const poi of pois) {
    if (cat && cat !== 'todos' && poi.cat !== cat) continue;
    if (!words.length && poi.cat === 'calle') continue;
    const name = normalize(poi.name);
    if (!words.every((w) => name.includes(w))) continue;
    const d = origin ? Math.hypot(poi.x - origin.x, poi.z - origin.z) : 0;
    out.push({ poi, d, score: (words.length && name.startsWith(words[0]) ? 0 : 1000000) + (poi.cat === 'calle' ? 500000 : 0) + d });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, limit).map((o) => o.poi);
}

// ---------- dibujo ----------

const ROAD_LAYERS = [
  { id: 'foot', kinds: ['pedestrian', 'footway', 'path', 'steps', 'cycleway', 'track'], width: 2.2, px: 1.1, colour: '#e8e0d0', casing: null },
  { id: 'minor', kinds: ['residential', 'unclassified', 'living_street', 'service'], width: 6, px: 2, colour: '#ffffff', casing: '#9c9486' },
  { id: 'mid', kinds: ['tertiary', 'secondary', 'tertiary_link', 'secondary_link'], width: 8, px: 3, colour: '#fff3c4', casing: '#b69a4a' },
  { id: 'major', kinds: ['primary', 'primary_link', 'trunk', 'trunk_link', 'motorway', 'motorway_link'], width: 11, px: 4, colour: '#ffc977', casing: '#b4742a' },
];

function paths(world) {
  const poly = (list, closed) => {
    const path = new Path2D();
    for (const p of list) {
      p.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z)));
      if (closed) path.closePath();
    }
    return path;
  };
  const { roads, buildings, areas } = world.data;
  const layers = ROAD_LAYERS.map((layer) => ({ ...layer, path: poly(roads.filter((r) => !r.t && !r.y && layer.kinds.includes(r.k)).map((r) => r.p), false) }));
  return {
    layers,
    tunnels: poly(roads.filter((r) => r.y).map((r) => r.p), false),
    buildings: poly(buildings.filter((b) => !b.gone).map((b) => b.p), true),
    parks: poly(areas.filter((a) => a.k === 'park').map((a) => a.p), true),
    water: poly(areas.filter((a) => a.k === 'water' || a.k === 'beach').map((a) => a.p), true),
  };
}

// La tierra, un píxel por celda de relieve, con un poco de sombra según la altura; el mar queda transparente.
function landMask(doc, terrain) {
  const canvas = doc.createElement('canvas');
  canvas.width = terrain.nx;
  canvas.height = terrain.nz;
  const g = canvas.getContext('2d');
  const image = g.createImageData(terrain.nx, terrain.nz);
  for (let i = 0; i < terrain.h.length; i++) {
    const height = terrain.h[i] / 10;
    if (height < SEA_LIMIT) continue;
    const shade = 1 - Math.min(1, height / 140) * 0.28;
    image.data.set([Math.round(214 * shade), Math.round(202 * shade), Math.round(168 * shade), 255], i * 4);
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

export function createBasemap(doc, world) {
  const shapes = paths(world);
  const grids = [world.data.far, world.data.terrain].filter(Boolean).map((grid) => [grid, landMask(doc, grid)]);
  return function drawBasemap(ctx, view, w, h) {
    ctx.fillStyle = '#1f6f8b';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(view.k, view.k);
    ctx.translate(-view.x, -view.z);
    ctx.imageSmoothingEnabled = true;
    // La rejilla lejana debajo de la fina del centro.
    for (const [{ x0, z0, step, nx, nz }, mask] of grids) {
      ctx.drawImage(mask, x0 - step / 2, z0 - step / 2, nx * step, nz * step);
    }
    ctx.fillStyle = '#9ec58a';
    ctx.fill(shapes.parks);
    ctx.fillStyle = '#5aa6c4';
    ctx.fill(shapes.water);
    ctx.fillStyle = '#b5a48c';
    ctx.fill(shapes.buildings);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const layer of shapes.layers) {
      const line = Math.max(layer.width, layer.px / view.k);
      if (layer.casing) {
        ctx.strokeStyle = layer.casing;
        ctx.lineWidth = line + 1.2 / view.k;
        ctx.stroke(layer.path);
      }
      ctx.strokeStyle = layer.colour;
      ctx.lineWidth = line;
      ctx.stroke(layer.path);
    }
    ctx.setLineDash([6 / view.k, 5 / view.k]);
    ctx.strokeStyle = '#8a7e6c';
    ctx.lineWidth = Math.max(6, 2.4 / view.k);
    ctx.stroke(shapes.tunnels);
    ctx.restore();
  };
}

// ---------- pantalla ----------

export function createNavMap(doc, nav) {
  const $ = (id) => doc.getElementById(id);
  const root = $('map-screen');
  const canvas = $('map-canvas');
  const search = $('map-search');
  const listEl = $('map-list');
  const catsEl = $('map-cats');
  const nameEl = $('map-detail-name');
  const textEl = $('map-detail-text');
  const routeEl = $('map-detail-route');
  const goEl = $('map-go');
  const cancelEl = $('map-cancel');
  if (!root || !canvas) return null;
  const ctx = canvas.getContext('2d');
  const all = [...nav.pois, ...nav.streets];

  let isOpen = false;
  let view = { x: 0, z: 0, k: 0.45 };
  let size = { w: 1, h: 1, dpr: 1 };
  let selected = null;
  let preview = null;
  let hover = null;
  let cat = 'todos';
  let drawing = null;
  let pending = false;
  let results = [];

  const world = nav.graph.world;
  const origin = () => nav.car ?? world.data.start;

  // ---- dibujo ----
  function draw() {
    if (!isOpen) return;
    drawing ??= createBasemap(doc, world);
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawing(ctx, view, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(view.k, view.k);
    ctx.translate(-view.x, -view.z);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // La ruta en curso y, si se está eligiendo, la vista previa de la elegida.
    const line = (r, colour, dash) => {
      if (!r) return;
      ctx.beginPath();
      r.points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
      ctx.setLineDash(dash ? [10 / view.k, 7 / view.k] : []);
      ctx.strokeStyle = '#0c1620';
      ctx.lineWidth = Math.max(8, 7 / view.k);
      ctx.stroke();
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(5, 4 / view.k);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    line(nav.route, '#12e0ff', false);
    if (preview && preview !== nav.route) line(preview, '#ffe14d', true);
    ctx.restore();

    // Todo lo que sigue va en píxeles de pantalla.
    const at = (x, z) => toScreen(view, w, h, x, z);
    ctx.textBaseline = 'middle';
    const label = (text, x, y, colour = '#fff') => {
      ctx.font = '12px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(12,22,32,.9)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = colour;
      ctx.fillText(text, x, y);
    };
    const dot = (poi, big) => {
      const [x, y] = at(poi.x, poi.z);
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
      const c = nav.cats[poi.cat];
      const r = big ? 10 : 7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = c.color;
      ctx.fill();
      ctx.lineWidth = big ? 3 : 2;
      ctx.strokeStyle = big ? '#fff' : '#0c1620';
      ctx.stroke();
      ctx.font = `bold ${big ? 12 : 9}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0c1620';
      ctx.fillText(c.glyph, x, y + 0.5);
      ctx.textAlign = 'left';
    };
    for (const poi of nav.pois) if (visibleAt(poi, view.k) && poi !== selected?.poi) dot(poi, false);
    if (view.k > 0.9) {
      for (const poi of nav.pois) {
        if (!visibleAt(poi, view.k) || poi === selected?.poi) continue;
        const [x, y] = at(poi.x, poi.z);
        if (x > 0 && y > 0 && x < w && y < h) label(poi.name, x + 11, y);
      }
    }
    if (nav.route) {
      const [x, y] = at(nav.route.goal.x, nav.route.goal.z);
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#12e0ff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0c1620';
      ctx.stroke();
    }
    if (selected) {
      if (selected.poi) dot(selected.poi, true);
      else {
        // Un punto cualquiera de una calle: chincheta.
        const [x, y] = at(selected.x, selected.z);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8, y - 20);
        ctx.arc(x, y - 24, 9, Math.PI * 0.85, Math.PI * 0.15, false);
        ctx.closePath();
        ctx.fillStyle = '#ffe14d';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0c1620';
        ctx.stroke();
      }
      const [x, y] = at(selected.x, selected.z);
      label(selected.name, x + 13, y - (selected.poi ? 0 : 24), '#ffe14d');
    }
    if (hover && hover !== selected?.poi) {
      const [x, y] = at(hover.x, hover.z);
      label(hover.name, x + 11, y - 13);
    }
    const car = nav.car;
    if (car) {
      const [x, y] = at(car.x, car.z);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI - car.heading);
      ctx.fillStyle = '#c8232c';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(8, 10);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function invalidate() {
    if (pending || !isOpen) return;
    pending = true;
    (globalThis.requestAnimationFrame ?? setTimeout)(() => { pending = false; draw(); });
  }

  // ---- lista y detalle ----
  function renderList() {
    const car = origin();
    results = filterPois(all, search.value, cat, car);
    listEl.replaceChildren();
    for (const poi of results.slice(0, 120)) {
      const item = doc.createElement('button');
      item.type = 'button';
      item.className = 'poi';
      const dot = doc.createElement('i');
      dot.style.background = nav.cats[poi.cat].color;
      const name = doc.createElement('span');
      name.textContent = poi.name;
      const far = doc.createElement('small');
      far.textContent = nav.fmtDistance(Math.hypot(poi.x - car.x, poi.z - car.z));
      item.append(dot, name, far);
      item.addEventListener('click', () => { choose(poi, true); });
      if (selected?.poi === poi) item.setAttribute('aria-current', 'true');
      listEl.append(item);
    }
    if (!results.length) {
      const none = doc.createElement('p');
      none.className = 'none';
      none.textContent = 'Nada con ese nombre.';
      listEl.append(none);
    }
  }

  function renderDetail() {
    const active = nav.destination;
    cancelEl.hidden = !nav.active;
    if (!selected) {
      nameEl.textContent = active ? `Ruta a ${active.name}` : 'Elige un destino';
      textEl.textContent = active ? '' : 'Toca un punto del mapa, una calle o la lista.';
      routeEl.textContent = '';
      goEl.hidden = true;
      return;
    }
    nameEl.textContent = selected.name;
    const kind = selected.poi ? nav.cats[selected.poi.cat].name.replace(/s$/, '') : 'Punto de una calle';
    textEl.textContent = selected.poi?.fact ? `${kind}. ${selected.poi.fact}` : kind;
    goEl.hidden = false;
    goEl.disabled = !preview;
    if (!preview) routeEl.textContent = nav.car?.spec?.water || nav.car?.spec?.fly ? 'El mapa muestra rutas por carretera. Elige un vehículo de tierra para calcularlas.' :
      nav.car ? 'No hay itinerario hasta allí con el modo actual.' : '';
    else {
      const away = preview.goal.d > 60 ? ` La calzada acaba a ${nav.fmtDistance(preview.goal.d)}.` : '';
      routeEl.textContent = `${nav.fmtDistance(preview.distance)} · ${nav.fmtTime(preview.seconds)}.${away}`;
    }
  }

  function choose(target, centre) {
    // Una calle buscada o un punto cualquiera de la calle no son un destino de la lista: llevan chincheta.
    const poi = target.cat && target.cat !== 'calle' ? target : null;
    selected = { name: target.name, x: target.x, z: target.z, poi };
    preview = nav.car ? nav.preview(selected) : null;
    if (centre) view = { ...view, x: selected.x, z: selected.z, k: Math.max(view.k, 0.7) };
    renderDetail();
    for (const item of listEl.children) item.removeAttribute('aria-current');
    const index = results.indexOf(selected.poi);
    if (index >= 0 && listEl.children[index]) listEl.children[index].setAttribute('aria-current', 'true');
    draw();
  }

  function go() {
    if (!selected || !nav.go({ name: selected.name, x: selected.x, z: selected.z, cat: selected.poi?.cat })) {
      renderDetail();
      return;
    }
    selected = null;
    preview = null;
    close();
  }

  // ---- abrir y cerrar ----
  function measure() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    size = { w: Math.max(1, rect.width), h: Math.max(1, rect.height), dpr };
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    root.showModal();
    measure();
    const car = origin();
    view = nav.route ? fitView([[car.x, car.z], [nav.route.goal.x, nav.route.goal.z]], size.w, size.h) : { x: car.x, z: car.z, k: 0.5 };
    selected = null;
    preview = null;
    renderList();
    renderDetail();
    draw();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    root.close();
  }

  const toggle = () => { if (isOpen) close(); else open(); return isOpen; };

  // ---- ratón y dedo ----
  const pointers = new Map();
  let drag = null;
  const local = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  canvas.addEventListener('pointerdown', (event) => {
    try { canvas.setPointerCapture?.(event.pointerId); } catch { /* puntero ya levantado */ }
    pointers.set(event.pointerId, local(event));
    drag = { moved: 0, start: local(event), time: performance.now(), pinch: pointers.size > 1 ? gap() : null };
  });
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  };
  canvas.addEventListener('pointermove', (event) => {
    const now = local(event);
    if (!pointers.has(event.pointerId)) {
      // Ratón sin pulsar: el nombre del destino bajo el puntero.
      const near = pickPoi(nav.pois, view, size.w, size.h, now[0], now[1]);
      if (near !== hover) {
        hover = near;
        canvas.style.cursor = near ? 'pointer' : '';
        invalidate();
      }
      return;
    }
    const before = pointers.get(event.pointerId);
    pointers.set(event.pointerId, now);
    if (pointers.size === 2 && drag?.pinch) {
      const next = gap();
      const [a, b] = [...pointers.values()];
      view = zoomAt(view, next / drag.pinch, size.w, size.h, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      drag.pinch = next;
      drag.moved = 99;
    } else if (pointers.size === 1 && drag) {
      drag.moved += Math.abs(now[0] - before[0]) + Math.abs(now[1] - before[1]);
      view = { ...view, x: view.x - (now[0] - before[0]) / view.k, z: view.z - (now[1] - before[1]) / view.k };
    }
    invalidate();
  });
  const release = (event) => {
    const was = pointers.has(event.pointerId);
    pointers.delete(event.pointerId);
    if (!was || !drag) return;
    const tap = drag.moved < 8 && performance.now() - drag.time < 600 && event.type === 'pointerup' && !drag.pinch;
    const [sx, sy] = drag.start;
    if (!pointers.size) drag = null;
    if (tap) pick(sx, sy);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; invalidate(); } });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const [sx, sy] = local(event);
    view = zoomAt(view, Math.exp(-event.deltaY * 0.0015), size.w, size.h, sx, sy);
    draw();
  }, { passive: false });

  // Un toque o clic: el destino bajo el dedo o, si no hay, el punto de calle más cercano.
  function pick(sx, sy) {
    const poi = pickPoi(nav.pois, view, size.w, size.h, sx, sy, 16);
    if (poi) return choose(poi, false);
    const [wx, wz] = toWorld(view, size.w, size.h, sx, sy);
    const hit = nav.snap(wx, wz, 26 / view.k);
    if (!hit) {
      selected = null;
      preview = null;
      renderDetail();
      draw();
      return;
    }
    choose({ name: `${hit.name ?? 'Calle sin nombre'} (punto elegido)`, x: hit.x, z: hit.z }, false);
  }

  // ---- controles ----
  const zoomBy = (factor) => { view = zoomAt(view, factor, size.w, size.h, size.w / 2, size.h / 2); draw(); };
  $('map-zoom-in')?.addEventListener('click', () => zoomBy(1.6));
  $('map-zoom-out')?.addEventListener('click', () => zoomBy(1 / 1.6));
  $('map-locate')?.addEventListener('click', () => {
    const car = origin();
    view = { ...view, x: car.x, z: car.z };
    draw();
  });
  $('map-close')?.addEventListener('click', close);
  root.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  goEl.addEventListener('click', go);
  cancelEl.addEventListener('click', () => { nav.cancel('Ruta cancelada.'); renderDetail(); draw(); });
  search.addEventListener('input', renderList);
  // Escribir en el buscador no debe disparar el juego (T recorridos, R recolocar, M sonido, cifras de vehículo...).
  search.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); if (search.value) { search.value = ''; renderList(); } else canvas.focus(); }
    if (event.key === 'Enter' && results[0]) { event.preventDefault(); choose(results[0], true); }
  });
  for (const [id, info] of [['todos', { name: 'Todos' }], ...Object.entries(nav.cats).filter(([key]) => key !== 'calle')]) {
    const chip = doc.createElement('button');
    chip.type = 'button';
    chip.textContent = info.name;
    chip.setAttribute('aria-pressed', id === cat);
    chip.addEventListener('click', () => {
      cat = id;
      for (const other of catsEl.children) other.setAttribute('aria-pressed', other === chip);
      renderList();
    });
    catsEl.append(chip);
  }
  // Con el mapa abierto el juego no recibe teclas (salvo el buscador, que las para él); N y Escape lo cierran.
  root.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape' || (event.code === 'KeyN' && !event.repeat)) {
      event.preventDefault();
      close();
    } else if (event.target === canvas && event.code === 'Enter' && selected && !goEl.disabled) {
      event.preventDefault();
      go();
    } else if (event.target === canvas && (event.key === '+' || event.key === '=')) {
      event.preventDefault();
      zoomBy(1.4);
    } else if (event.target === canvas && event.key === '-') {
      event.preventDefault();
      zoomBy(1 / 1.4);
    }
  });
  globalThis.addEventListener('resize', () => { if (isOpen) { measure(); draw(); } });

  return {
    open, close, toggle, draw,
    get isOpen() { return isOpen; },
    get view() { return view; },
    set view(value) { view = value; },
    get selected() { return selected; },
    get preview() { return preview; },
    choose, pick, go, renderList,
  };
}
