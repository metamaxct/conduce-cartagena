import { createBasemap, fitView, toScreen, toWorld, zoomAt } from '../src/navmap.js';
import { createWorld } from '../src/world.js';
import { centroid } from '../src/landmarks-kit.js';
import { loadJson } from '../src/resources.js';
import { extendMap } from '../src/map-extension.js';
import { headingFromTurn } from '../src/map-edits.js';
import { statueSites, STATUE_IDS } from '../src/statues.js';
import { memorialSites, MEMORIAL_IDS } from '../src/memorials.js';
import { monumentSites } from '../src/details.js';
import { MONUMENT_MODEL_SLOTS } from '../src/models.js';
import { PERAL } from '../src/peral.js';
import { prepareStationMap, STATION_MONUMENTS } from '../src/station-plan.js';
import { prepareAlamedaMap } from '../src/alameda-plan.js';
import { INMACULADA_MONUMENT, preparePlazaDestinations } from '../src/plazas-plan.js';
import { LAGO_EXCAVATIONS, prepareLagoDestinations } from '../src/lago-plan.js';

const $ = (id) => document.getElementById(id);
const labelFor = { building: 'Edificio', monument: 'Monumento', street: 'Calle', place: 'Lugar' };
const requestFor = { modelar: 'Modelar en 3D', corregir: 'Corregir un detalle', colocar: 'Colocar elementos' };
const zoomLimits = { min: 0.02, max: 8 };
const keyOf = ({ type, id }) => `${type}:${id}`;
const wholeHeading = (heading) => Math.round(heading) % 360;
const pointText = (x, z) => `X ${Math.round(x)} · Z ${Math.round(z)}`;
const cellCount = (n) => `${n} ${n === 1 ? 'celda' : 'celdas'}`;
const cellText = ([x, z, step]) => `X de ${x} a ${x + step} m · Z de ${z} a ${z + step} m`;
const fold = (text) => text.normalize('NFD').replace(/[\p{M}\p{Pd}]/gu, '').toLowerCase();
const textElement = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

function status(message, error = false) {
  $('status').textContent = message;
  $('status').toggleAttribute('data-error', error);
}

function monumentsOf(world, detail) {
  const features = new Map((detail?.features ?? []).map((feature) => [feature.id, feature]));
  const available = [
    ...statueSites(world, detail).map((site) => ({ ...site, fixed: site.pier !== undefined })),
    ...memorialSites(world, detail),
    ...(detail ? monumentSites(world, detail).filter(({ id }) => !MEMORIAL_IDS.has(id) && !STATUE_IDS.has(id)) : []),
    ...Object.entries(MONUMENT_MODEL_SLOTS).map(([id, slot]) => ({ id, ...slot, turn: 0 })),
    { id: 'peral', x: PERAL.x, z: PERAL.z, name: 'Submarino Peral (rotonda)', fixed: true },
    ...STATION_MONUMENTS,
    INMACULADA_MONUMENT,
  ];
  return available.map((site) => ({
    ...site,
    type: 'monument',
    name: site.name || features.get(site.id)?.tags.name || `${site.kind ?? 'Monumento'} ${site.id}`,
  }));
}

function streetsOf(roads) {
  const streets = new Map();
  for (const { n: name, p } of roads) {
    if (!name) continue;
    for (let i = 1; i < p.length; i++) {
      const [[ax, az], [bx, bz]] = [p[i - 1], p[i]];
      const length = Math.hypot(ax - bx, az - bz);
      if (length > (streets.get(name)?.length ?? 0)) {
        streets.set(name, { type: 'street', name, x: (ax + bx) / 2, z: (az + bz) / 2, length });
      }
    }
  }
  return [...streets.values()];
}

function setup(data, detail, edits) {
  if (!Number.isInteger(edits.revision) || !edits.headings || !Array.isArray(edits.requests)) {
    throw new Error('El archivo de cambios tiene un formato inesperado.');
  }
  prepareStationMap(data);
  prepareAlamedaMap(data);
  preparePlazaDestinations(data);
  prepareLagoDestinations(data);
  const world = createWorld(data);
  const buildings = data.buildings.filter((b) => !b.gone).map((building) => {
    const [x, z] = centroid(building.p);
    return { type: 'building', id: building.id, name: building.n || `Edificio ${building.id}`, x, z, building };
  });
  const monuments = monumentsOf(world, detail);
  const landmarks = (data.landmarks ?? []).map(({ n: name, x, z }) => ({ type: 'place', name, x, z }));
  const elements = new Map([...buildings, ...monuments].map((item) => [keyOf(item), item]));
  const places = [...monuments, ...landmarks, ...buildings, ...streetsOf(data.roads)].map((item) => ({ item, text: fold(`${item.name} ${item.id ?? ''}`) }));
  const limits = data.limits ?? [[data.bounds.minX, data.bounds.maxX, data.bounds.minZ, data.bounds.maxZ]];
  const mapCorners = limits.flatMap(([x0, x1, z0, z1]) => [[x0, z0], [x1, z1]]);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const drawBasemap = createBasemap(document, world);
  const initialView = { x: -175, z: -130, k: 0.57 };
  let view = { ...initialView };
  let size;
  let selected = [];
  let selectedCells = [];
  let located;
  let marked = [];
  let markedCells = [];
  let mode = 'pick';
  let gesture;
  let cursor;
  let pendingFrame;
  let changes = 0;
  let savedChanges = 0;
  let saving = false;

  const screen = (x, z) => toScreen(view, size.w, size.h, x, z);
  const ground = (x, y) => toWorld(view, size.w, size.h, x, y);
  const single = () => selected.length === 1 ? selected[0] : undefined;
  const headingOf = (item) => edits.headings[item.id] ?? wholeHeading(headingFromTurn(item.turn));

  function invalidate() {
    pendingFrame ??= requestAnimationFrame(() => { pendingFrame = undefined; draw(); });
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    const { width: w, height: h } = canvas.getBoundingClientRect();
    if (!size) view.k = Math.min(initialView.k, w / 1300);
    size = { w, h, dpr };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    invalidate();
  }

  function gridStep() {
    const setting = $('grid').value;
    return setting === 'auto' ? ([10, 25, 50, 100, 250, 500, 1000].find((n) => n * view.k >= 62) ?? 1000) : Number(setting);
  }

  function drawGrid() {
    const step = gridStep();
    const visible = step && step * view.k >= 8;
    const position = cursor ? ground(...cursor) : [view.x, view.z];
    $('coordinates').textContent = `${pointText(...position)}${visible ? ` · ${step} m/celda` : ''}`;
    if (!visible) return;
    const { w, h } = size;
    const [x0, z0] = ground(0, 0);
    const [x1, z1] = ground(w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#10273440';
    ctx.beginPath();
    for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
      const [px] = screen(x, 0);
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let z = Math.ceil(z0 / step) * step; z <= z1; z += step) {
      const [, py] = screen(0, z);
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
  }

  function paintCells(cells, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    for (const [x, z, step] of cells) {
      const [left, top] = screen(x, z);
      const span = step * view.k;
      ctx.fillRect(left, top, span, span);
      ctx.strokeRect(left, top, span, span);
    }
  }

  function paintBuildings(items, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    for (const { building } of items) {
      if (!building) continue;
      ctx.beginPath();
      for (const ring of [building.p, ...(building.holes ?? [])]) {
        ring.forEach(([x, z], i) => (i ? ctx.lineTo(...screen(x, z)) : ctx.moveTo(...screen(x, z))));
        ctx.closePath();
      }
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }

  function arrow(x, y, heading) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, -30);
    ctx.lineTo(-5, -24);
    ctx.moveTo(0, -30);
    ctx.lineTo(5, -24);
    ctx.strokeStyle = '#10232c';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#80e5d7';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!size) return;
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBasemap(ctx, view, w, h);
    if (view.k >= 0.6) {
      ctx.fillStyle = '#d6bc8c';
      ctx.strokeStyle = '#846e56';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const ring of LAGO_EXCAVATIONS) {
        ctx.moveTo(...screen(...ring[0]));
        for (const p of ring.slice(1)) ctx.lineTo(...screen(...p));
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }
    drawGrid();
    paintCells(markedCells, '#ffc45d4d', '#745623');
    paintCells(selectedCells, '#55e0cb6e', '#0b4646');
    paintBuildings(marked, '#ffc45d92', '#745623');
    paintBuildings(selected, '#55e0cba3', '#0b4646');
    const picked = new Set(selected);
    const queued = new Set(marked);
    const labels = [];
    for (const item of monuments) {
      const [x, y] = screen(item.x, item.z);
      if (x < -32 || x > w + 32 || y < -32 || y > h + 32) continue;
      const active = picked.has(item);
      if (active && !item.fixed) arrow(x, y, headingOf(item));
      const r = active ? 7 : view.k > 0.55 ? 4.5 : 3.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#142b36';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = active ? '#80e5d7' : queued.has(item) ? '#ffce75' : '#f5f4e5';
      ctx.fill();
      ctx.stroke();
      if (active || (view.k >= 1.9 && selected.length < 2)) labels.push([item.name, x + r + 4, y - 5]);
    }
    if (located) {
      const [x, y] = screen(located.x, located.z);
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffce75';
      ctx.strokeStyle = '#142b36';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      labels.push([located.name, x + 12, y - 5]);
    }
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillStyle = '#fff8e6';
    ctx.strokeStyle = '#10232c';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    for (const [name, x, y] of labels) {
      ctx.strokeText(name, x, y);
      ctx.fillText(name, x, y);
    }
    if (mode === 'area' && gesture?.moved) {
      const [x, y] = gesture.start;
      const [ex, ey] = gesture.end;
      ctx.fillStyle = '#80e5d73a';
      ctx.strokeStyle = '#10383d';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, ex - x, ey - y);
      ctx.strokeRect(x, y, ex - x, ey - y);
    }
  }

  function setMode(next) {
    mode = next;
    canvas.dataset.mode = mode;
    $('pick').setAttribute('aria-pressed', mode === 'pick');
    $('area').setAttribute('aria-pressed', mode === 'area');
    $('cells').setAttribute('aria-pressed', mode === 'cells');
    $('aim').setAttribute('aria-pressed', mode === 'aim');
    $('map-help').textContent = {
      pick: 'Clic para seleccionar · Mayús para añadir · Arrastra para mover',
      area: 'Arrastra un recuadro · Se eligen los edificios con el centro dentro',
      cells: 'Clic para marcar o quitar una celda · Arrastra para mover',
      aim: 'Haz clic hacia donde debe mirar el monumento',
    }[mode];
    invalidate();
  }

  function displayHeading(item, value = headingOf(item), error = '') {
    $('heading').value = value;
    $('heading-slider').value = value;
    $('heading-message').textContent = error || '0° norte · 90° este';
    $('heading-message').toggleAttribute('data-error', !!error);
    $('reset-heading').disabled = !Object.hasOwn(edits.headings, item.id);
  }

  function showSelection(items, reference, cells = []) {
    const enteredCells = cells.length && !selectedCells.length;
    const leftCells = !cells.length && selectedCells.length;
    selected = [...new Set(items)];
    selectedCells = cells;
    located = reference;
    const item = single() ?? reference;
    const count = selected.length;
    const inspected = !!item || count > 0 || cells.length > 0;
    const rotating = item?.type === 'monument' && !item.fixed;
    $('selection-empty').hidden = inspected;
    $('selection-name').hidden = !inspected;
    $('selection-meta').hidden = !inspected || cells.length > 1;
    $('clear').hidden = !inspected;
    $('request').hidden = !count && !cells.length;
    $('rotate').hidden = !rotating;
    if (cells.length) {
      $('selection-name').textContent = cellCount(cells.length) + (cells.length === 1 ? ' marcada' : ' marcadas');
      $('selection-meta').textContent = cells.length === 1 ? cellText(cells[0]) : '';
    } else {
      $('selection-name').textContent = item?.name ?? `${count} elementos seleccionados`;
      $('selection-meta').textContent = item ? [labelFor[item.type], item.id, pointText(item.x, item.z)].filter(Boolean).join(' · ') :
        `${selected.filter((target) => target.type === 'building').length} edificios`;
    }
    if (enteredCells) $('kind').value = 'colocar';
    if (leftCells && $('kind').value === 'colocar') $('kind').value = 'modelar';
    $('note').placeholder = cells.length ? 'Ej. Colocar farolas junto a la acera y un banco en la esquina.' : 'Ej. Modelar las fachadas que dan a la plaza.';
    if (rotating) displayHeading(item);
    if (mode === 'aim') setMode('pick');
    invalidate();
  }

  function include(items, extend) {
    if (!extend) { showSelection(items); return; }
    if (items.length === 1 && selected.includes(items[0])) showSelection(selected.filter((item) => item !== items[0]));
    else showSelection([...selected, ...items]);
  }

  function changed() {
    changes++;
    $('save').disabled = saving;
    if (!saving) status('Cambios sin guardar');
    invalidate();
  }

  function rotate(value) {
    const item = single();
    if (!item || item.type !== 'monument' || item.fixed) return;
    const current = headingOf(item);
    if (!Number.isInteger(value) || value < 0 || value > 359) {
      displayHeading(item, current, 'Introduce un número del 0 al 359.');
      return;
    }
    if (item.acceptsTurn && !item.acceptsTurn(Math.PI - value * Math.PI / 180)) {
      displayHeading(item, current, 'Con ese giro, la pieza invade una calle o un edificio.');
      return;
    }
    if (current !== value) {
      edits.headings[item.id] = value;
      changed();
    }
    displayHeading(item);
  }

  function clickMap(sx, sy, extend) {
    const [x, z] = ground(sx, sy);
    if (mode === 'aim') {
      const item = single();
      if (item && Math.hypot(x - item.x, z - item.z) > 4 / view.k) {
        rotate(wholeHeading(headingFromTurn(Math.atan2(x - item.x, z - item.z))));
      }
      setMode('pick');
      return;
    }
    if (mode === 'cells') {
      if ($('grid').value === '0') $('grid').value = 'auto';
      const step = gridStep();
      const index = selectedCells.findIndex(([left, top, width]) => x >= left && x < left + width && z >= top && z < top + width);
      const next = index < 0 ? [...selectedCells, [Math.floor(x / step) * step, Math.floor(z / step) * step, step]] :
        selectedCells.filter((_, i) => i !== index);
      showSelection([], undefined, next);
      return;
    }
    let monument;
    let closest = 10;
    for (const item of monuments) {
      const distance = Math.hypot(x - item.x, z - item.z) * view.k;
      if (distance < closest) { monument = item; closest = distance; }
    }
    const building = elements.get(`building:${world.buildingAt(x, z)?.id}`);
    const item = monument ?? building;
    include(item ? [item] : [], extend);
  }

  const pointer = ({ clientX, clientY }) => {
    const { left, top } = canvas.getBoundingClientRect();
    return [clientX - left, clientY - top];
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    gesture = { id: event.pointerId, start: pointer(event), view: { ...view }, extend: event.shiftKey };
  });
  canvas.addEventListener('pointermove', (event) => {
    cursor = pointer(event);
    if (gesture?.id === event.pointerId) {
      gesture.end = cursor;
      const dx = cursor[0] - gesture.start[0];
      const dy = cursor[1] - gesture.start[1];
      gesture.moved ||= Math.hypot(dx, dy) >= 5;
      if ((mode === 'pick' || mode === 'cells') && gesture.moved) view = { ...gesture.view, x: gesture.view.x - dx / view.k, z: gesture.view.z - dy / view.k };
    }
    invalidate();
  });
  canvas.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const { start, extend, moved } = gesture;
    gesture = undefined;
    const end = pointer(event);
    if (!moved) clickMap(...end, extend);
    else if (mode === 'area') {
      const [ax, az] = ground(...start);
      const [bx, bz] = ground(...end);
      const inside = (a, b, point) => point >= Math.min(a, b) && point <= Math.max(a, b);
      include(buildings.filter(({ x, z }) => inside(ax, bx, x) && inside(az, bz, z)), extend);
    }
    invalidate();
  });
  canvas.addEventListener('lostpointercapture', () => { gesture = undefined; invalidate(); });
  canvas.addEventListener('pointerleave', () => { cursor = undefined; invalidate(); });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (gesture) return;
    cursor = pointer(event);
    const amount = Math.sign(event.deltaY) * Math.min(Math.abs(event.deltaY), 160);
    view = zoomAt(view, Math.exp(-amount * (event.deltaMode ? 0.24 : 0.0025)), size.w, size.h, ...cursor, zoomLimits);
    invalidate();
  }, { passive: false });

  function zoom(factor) {
    view = zoomAt(view, factor, size.w, size.h, size.w / 2, size.h / 2, zoomLimits);
    invalidate();
  }
  canvas.addEventListener('keydown', (event) => {
    const direction = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }[event.key];
    if (direction) {
      view.x += direction[0] * 60 / view.k;
      view.z += direction[1] * 60 / view.k;
      invalidate();
    } else if (event.key === '+' || event.key === '=') zoom(1.45);
    else if (event.key === '-') zoom(1 / 1.45);
    else if (event.key === 'Escape') {
      if (mode === 'aim') setMode('pick');
      else showSelection([]);
    } else return;
    event.preventDefault();
  });

  function focusOn(items) {
    if (items.length === 1) view = { x: items[0].x, z: items[0].z, k: Math.max(view.k, 1.8) };
    else if (items.length) view = fitView(items.map(({ x, z }) => [x, z]), size.w, size.h, 52, zoomLimits);
    invalidate();
  }

  function visit(item) {
    if (item.type === 'building' || item.type === 'monument') showSelection([item]);
    else showSelection([], item);
    if (item.type === 'place') view = { x: item.x, z: item.z, k: 0.8 };
    else focusOn([item]);
    $('results').hidden = true;
  }

  function find() {
    const words = fold($('search').value.trim()).split(/\s+/).filter(Boolean);
    const results = $('results');
    results.replaceChildren();
    results.hidden = !words.length;
    if (results.hidden) return;
    const matches = places.filter(({ text }) => words.every((word) => text.includes(word)));
    matches.sort((a, b) => Number(b.text.startsWith(words[0])) - Number(a.text.startsWith(words[0])));
    for (const { item } of matches.slice(0, 12)) {
      const button = textElement('button', item.name);
      button.type = 'button';
      button.append(textElement('small', labelFor[item.type], 'hint'));
      button.addEventListener('click', () => visit(item));
      results.append(button);
    }
    if (!matches.length) results.append(textElement('p', 'Sin resultados.', 'hint'));
  }

  function queue() {
    const box = $('queue');
    box.replaceChildren();
    marked = [];
    markedCells = [];
    $('queue-count').textContent = edits.requests.length;
    $('copy').disabled = !edits.requests.length;
    if (!edits.requests.length) box.append(textElement('p', 'Los encargos que añadas aparecerán aquí.', 'hint'));
    for (const request of edits.requests) {
      const items = request.targets.flatMap((target) => elements.get(keyOf(target)) ?? []);
      for (const item of items) marked.push(item);
      const cells = request.cells ?? [];
      for (const cell of cells) markedCells.push(cell);
      const card = textElement('article', '', 'queue-item');
      const total = request.targets.length;
      const title = `${requestFor[request.kind]} · ${cells.length ? cellCount(cells.length) : total === 1 ? request.targets[0].name : `${total} elementos`}`;
      card.append(textElement('strong', title));
      if (request.note) card.append(textElement('p', request.note, 'hint'));
      if (items.length < total) card.append(textElement('p', `${total - items.length} referencias fuera del mapa actual.`, 'hint'));
      const actions = textElement('div', '', 'split');
      const show = textElement('button', 'Ver en el mapa', 'quiet');
      show.type = 'button';
      show.addEventListener('click', () => {
        showSelection(items, undefined, cells);
        if (cells.length) setMode('cells');
        focusOn([
          ...request.targets.map(({ at: [x, z] }) => ({ x, z })),
          ...cells.flatMap(([x, z, width]) => [{ x, z }, { x: x + width, z: z + width }]),
        ]);
      });
      const remove = textElement('button', 'Retirar', 'quiet');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Retirar encargo: ${title}`);
      remove.addEventListener('click', () => {
        edits.requests = edits.requests.filter(({ id }) => id !== request.id);
        queue();
        changed();
      });
      actions.append(show, remove);
      card.append(actions);
      box.append(card);
    }
    marked = [...new Set(marked)];
    invalidate();
  }

  $('search').disabled = false;
  $('search').addEventListener('input', find);
  $('search').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') $('results').hidden = true;
    else if (event.key === 'Enter' && !$('results').hidden) $('results').querySelector('button')?.click();
  });
  $('clear').addEventListener('click', () => showSelection([]));
  $('pick').addEventListener('click', () => setMode('pick'));
  $('area').addEventListener('click', () => setMode(mode === 'area' ? 'pick' : 'area'));
  $('cells').addEventListener('click', () => setMode(mode === 'cells' ? 'pick' : 'cells'));
  $('aim').addEventListener('click', () => { setMode(mode === 'aim' ? 'pick' : 'aim'); canvas.focus(); });
  $('heading').addEventListener('change', (event) => rotate(event.currentTarget.valueAsNumber));
  $('heading-slider').addEventListener('input', (event) => rotate(event.currentTarget.valueAsNumber));
  $('reset-heading').addEventListener('click', () => {
    const item = single();
    delete edits.headings[item.id];
    displayHeading(item);
    changed();
  });
  $('grid').addEventListener('change', invalidate);
  $('zoom-in').addEventListener('click', () => zoom(1.45));
  $('zoom-out').addEventListener('click', () => zoom(1 / 1.45));
  $('fit').addEventListener('click', () => { view = fitView(mapCorners, size.w, size.h, 45, zoomLimits); invalidate(); });

  $('request').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!selected.length && !selectedCells.length) return;
    const targets = selected.map(({ type, id, name, x, z }) => ({ type, id, name, at: [Math.round(x * 10) / 10, Math.round(z * 10) / 10] }));
    const request = { id: crypto.randomUUID(), kind: $('kind').value, note: $('note').value.trim(), targets };
    if (selectedCells.length) request.cells = selectedCells;
    edits.requests.push(request);
    $('note').value = '';
    queue();
    changed();
  });
  $('copy').addEventListener('click', async () => {
    const text = edits.requests.map(({ kind, note, targets, cells = [] }) => [
      `## ${requestFor[kind]}`, note,
      ...targets.map(({ name, id, at: [x, z] }) => `- ${name} (${id}, ${pointText(x, z)})`),
      ...cells.map((cell) => `- Celda de ${cell[2]} m (${cellText(cell)})`),
    ].filter(Boolean).join('\n')).join('\n\n');
    try {
      await navigator.clipboard.writeText(`Aplica estos encargos del editor del mapa de Cartagena Virtual.\n\n${text}`);
      status('Encargos copiados para pegar en el chat.');
    } catch {
      status('No se pudo copiar. Guarda los cambios y usa el archivo data/map-edits.json.', true);
    }
  });
  $('save').addEventListener('click', async () => {
    const savingChanges = changes;
    saving = true;
    $('save').disabled = true;
    status('Guardando…');
    try {
      const response = await fetch('../save/map-edits', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits),
      });
      if (response.status === 409) throw new Error('El archivo cambió en otra ventana. Copia tus encargos antes de recargar.');
      if (!response.ok) throw new Error(`No se guardó (HTTP ${response.status}). Abre editar-mapa.cmd para guardar en el proyecto.`);
      edits.revision++;
      savedChanges = savingChanges;
      status(changes === savedChanges ? 'Guardado. Recarga el juego para ver los giros.' : 'Guardado. Hay cambios más recientes por guardar.');
    } catch (error) {
      status(error.message, true);
    } finally {
      saving = false;
      $('save').disabled = changes === savedChanges;
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (changes !== savedChanges) event.preventDefault();
  });
  resize();
  new ResizeObserver(resize).observe($('map'));
  queue();
  const query = new URLSearchParams(location.search).get('buscar');
  const destination = query && landmarks.find(({ name }) => fold(name) === fold(query) ||
    fold(name.split(' · ')[0]) === fold(query));
  if (destination) {
    $('search').value = destination.name;
    visit(destination);
  }
  status('Mapa listo');
}

try {
  const [data, detail, edits, extension] = await Promise.all([
    loadJson('../data/cartagena.json'), loadJson('../data/detail.json', { optional: true }), loadJson('../data/map-edits.json'),
    loadJson('../data/avance-costa.json'),
  ]);
  setup(extendMap(data, extension), detail, edits);
} catch (error) {
  status(`No se pudo abrir el editor. ${error.message}`, true);
  console.error(error);
}
