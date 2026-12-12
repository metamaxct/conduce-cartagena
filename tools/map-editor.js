import { createBasemap, fitView, toScreen, toWorld, zoomAt } from '../src/navmap.js';
import { applyHeights, createWorld } from '../src/world.js';
import { centroid } from '../src/landmarks-kit.js';
import { loadJson } from '../src/resources.js';
import { extendMap } from '../src/map-extension.js';
import { headingFromTurn, normalizeMapEdits, OBJECT_LABELS, validRoadEdit } from '../src/map-edits.js';
import { indexEditorRoads, nearestEditorRoad, roadCounts, roadLaneSymbols, streetDirections } from './editor-roads.js';
import { createOrthophoto } from './editor-ortho.js';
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
const labelFor = { building: 'Edificio', monument: 'Monumento', street: 'Calle', place: 'Lugar', object: 'Mobiliario' };
const OBJECT_COLORS = { tree: '#6cc58b', bench: '#e8b285', lamp: '#ffe084', planter: '#eb98b6' };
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

function setup(data, detail, fileEdits, facades, heights, modelled, localServer) {
  let edits = normalizeMapEdits(fileEdits);
  const draftKey = 'cartagena-ediciones:' + location.pathname;
  let draftProblem = false;
  if (!localServer) {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) edits = { ...normalizeMapEdits(JSON.parse(saved)), revision: fileEdits.revision };
    } catch { draftProblem = true; }
    $('save').textContent = 'Guardar en este navegador';
  }
  const detailed = new Set(Array.isArray(modelled) ? modelled : []);
  for (const { building, quad } of facades ?? []) {
    if (quad) detailed.add(data.buildings[building]?.id);
  }
  try {
    const stored = JSON.parse(localStorage.getItem('cartagena-modelados') ?? '[]');
    if (Array.isArray(stored)) for (const id of stored) detailed.add(id);
  } catch { /* El mapa ya incluye las fachadas fotografiadas. */ }
  applyHeights(data.buildings, heights?.heights);
  prepareStationMap(data);
  prepareAlamedaMap(data);
  preparePlazaDestinations(data);
  prepareLagoDestinations(data);
  const world = createWorld(data);
  const buildings = data.buildings.filter((b) => !b.gone).map((building) => {
    const [x, z] = centroid(building.p);
    return { type: 'building', id: building.id, name: building.n || `Edificio ${building.id}`, x, z, building, generic: !detailed.has(building.id) };
  });
  const roads = indexEditorRoads(data.roads);
  const monuments = monumentsOf(world, detail);
  const genericBuildings = new Path2D();
  for (const { building, generic } of buildings) {
    if (!generic) continue;
    for (const ring of [building.p, ...(building.holes ?? [])]) {
      ring.forEach(([x, z], i) => (i ? genericBuildings.lineTo(x, z) : genericBuildings.moveTo(x, z)));
      genericBuildings.closePath();
    }
  }
  const landmarks = (data.landmarks ?? []).map(({ n: name, x, z }) => ({ type: 'place', name, x, z }));
  const elements = new Map([...buildings, ...monuments, ...roads.streets, ...roads.segments.values()].map((item) => [keyOf(item), item]));
  const places = [...monuments, ...landmarks, ...buildings, ...roads.streets].map((item) => ({ item, text: fold(`${item.name} ${item.id ?? ''}`) }));
  const limits = data.limits ?? [[data.bounds.minX, data.bounds.maxX, data.bounds.minZ, data.bounds.maxZ]];
  const mapCorners = limits.flatMap(([x0, x1, z0, z1]) => [[x0, z0], [x1, z1]]);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const drawBasemap = createBasemap(document, world);
  const drawOrthophoto = createOrthophoto(data.origin, invalidate, (text) => { $('ortho-credit').textContent = text; }, localServer);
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
  let saving = false;
  let orthophoto = false;
  let showGeneric = false;
  let movingObject;
  let activeRoads = new Map();
  const undo = [], redo = [];
  const snapshot = () => {
    const { revision, ...content } = edits;
    return JSON.stringify(content);
  };
  let lastSnapshot = snapshot();
  let savedSnapshot = lastSnapshot;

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

  function roadArrow(x, y, heading, length, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(-length / 2, 0);
    ctx.lineTo(length / 2, 0);
    ctx.moveTo(length / 2 - 4, -3);
    ctx.lineTo(length / 2, 0);
    ctx.lineTo(length / 2 - 4, 3);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0c252f';
    ctx.lineWidth = 3.75;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.65;
    ctx.stroke();
    ctx.restore();
  }

  function paintRoad(item, sign, active) {
    const { p, w } = item.road;
    const coords = p.map(([x, z]) => screen(x, z));
    const tint = active ? '#4adbc8' : '#fcc06a';
    ctx.save();
    ctx.beginPath();
    coords.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = active ? '#06786cb8' : '#986132af';
    ctx.lineWidth = Math.max(6, w * view.k + 3);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = tint;
    ctx.setLineDash([2, 5]);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    const symbols = roadLaneSymbols(item.road, edits.roads[item.id]);
    let remaining = 20;
    for (let i = 1; i < coords.length; i++) {
      const [[ax, ay], [bx, by]] = [coords[i - 1], coords[i]];
      const length = Math.hypot(bx - ax, by - ay);
      if (!length) continue;
      const dx = (bx - ax) / length, dy = (by - ay) / length;
      const heading = Math.atan2(dy, dx);
      for (; remaining < length; remaining += 53) {
        const x = ax + dx * remaining, y = ay + dy * remaining;
        if (x < -32 || x > size.w + 32 || y < -32 || y > size.h + 32) continue;
        if (w * view.k >= symbols.length * 5) {
          for (const { side, direction } of symbols) {
            const offset = side * view.k;
            roadArrow(x - dy * offset, y + dx * offset, heading + (direction === 1 ? 0 : Math.PI), 14, '#fff3d5');
          }
          if (active) {
            const offset = w * view.k / 2 + 5;
            roadArrow(x - dy * offset, y + dx * offset, heading + (sign === 1 ? 0 : Math.PI), 17, tint);
          }
        } else {
          const direction = active ? sign : symbols[0].direction;
          roadArrow(x, y, heading + (direction === 1 ? 0 : Math.PI), 17, tint);
        }
      }
      remaining -= length;
    }
    if (active && item.length * view.k < 22) {
      const [x, y] = screen(item.x, item.z);
      const [a, b] = [coords[0], coords.at(-1)];
      roadArrow(x, y, Math.atan2(b[1] - a[1], b[0] - a[0]) + (sign === 1 ? 0 : Math.PI), 12, tint);
    }
  }

  function paintObjects() {
    for (const object of edits.objects) {
      const [x, y] = screen(object.x, object.z);
      if (x < -20 || x > size.w + 20 || y < -20 || y > size.h + 20) continue;
      const active = single()?.type === 'object' && single().id === object.id;
      if (active && object.kind !== 'tree') arrow(x, y, object.heading);
      ctx.beginPath();
      if (object.kind === 'tree') ctx.arc(x, y, 6, 0, Math.PI * 2);
      else if (object.kind === 'bench') ctx.rect(x - 7, y - 3.5, 14, 7);
      else if (object.kind === 'planter') ctx.rect(x - 5, y - 5, 10, 10);
      else {
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 5, y + 4);
        ctx.lineTo(x - 5, y + 4);
        ctx.closePath();
      }
      ctx.fillStyle = OBJECT_COLORS[object.kind];
      ctx.strokeStyle = active ? '#e7ffff' : '#142b36';
      ctx.lineWidth = active ? 2.8 : 1.6;
      ctx.fill();
      ctx.stroke();
    }
  }

  function draw() {
    if (!size) return;
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBasemap(ctx, view, w, h);
    if (orthophoto) drawOrthophoto(ctx, view, w, h);
    if (!orthophoto && view.k >= 0.6) {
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
    if (showGeneric) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(view.k, view.k);
      ctx.translate(-view.x, -view.z);
      ctx.fillStyle = '#a06bdd75';
      ctx.strokeStyle = '#603a91';
      ctx.lineWidth = 0.9 / view.k;
      ctx.fill(genericBuildings, 'evenodd');
      ctx.stroke(genericBuildings);
      ctx.restore();
    }
    paintCells(markedCells, '#ffc45d4d', '#745623');
    paintCells(selectedCells, '#55e0cb6e', '#0b4646');
    paintBuildings(marked, '#ffc45d92', '#745623');
    for (const [id, { reconstruct, color }] of Object.entries(edits.buildings)) {
      const item = elements.get(`building:${id}`);
      if (item) paintBuildings([item], color ? color + 'c4' : '#ffc45d92', reconstruct ? '#ffe095' : '#152e39');
    }
    paintBuildings(selected, '#55e0cb48', '#0b4646');
    const painted = new Set(activeRoads.keys());
    for (const id of Object.keys(edits.roads)) {
      const item = roads.segments.get(id);
      if (item && !painted.has(item)) paintRoad(item, 1, false);
    }
    for (const [item, sign] of activeRoads) paintRoad(item, sign, true);
    paintObjects();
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
    $('streets').setAttribute('aria-pressed', mode === 'streets');
    $('objects').setAttribute('aria-pressed', mode === 'objects');
    if (mode !== 'objects') movingObject = undefined;
    $('object-settings').hidden = mode !== 'objects' && single()?.type !== 'object';
    $('map-help').textContent = {
      pick: 'Clic para seleccionar · Mayús para añadir · Arrastra para mover',
      area: 'Arrastra un recuadro · Se eligen los edificios con el centro dentro',
      cells: 'Clic para marcar o quitar una celda · Arrastra para mover',
      aim: 'Haz clic hacia donde debe mirar el monumento',
      streets: 'Clic en una calzada para editar el tramo · Busca por nombre para seleccionar la calle completa',
      objects: 'Clic para colocar un elemento o seleccionar uno existente · Arrastra para mover el mapa',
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

  function roadSettings(item, scope = item?.segments ? 'street' : 'segment') {
    $('road-settings').hidden = item?.type !== 'street';
    activeRoads = new Map();
    if (item?.type !== 'street') return;
    const street = roads.byName.get(item.road.n);
    const segment = item.segments ? roads.segments.get(item.id.slice(2)) : item;
    $('road-scope').value = scope;
    $('road-scope').querySelector('[value="street"]').disabled = !street;
    activeRoads = scope === 'street' && street ? streetDirections(street, segment) : new Map([[segment, 1]]);
    const counts = [...activeRoads].map(([target, sign]) => roadCounts(target.road, edits.roads[target.id], sign));
    const [first] = counts;
    for (const field of ['forward', 'backward']) {
      $(field).value = counts.every((count) => count[field] === first[field]) ? first[field] : '';
      $(field).placeholder = 'Variable';
    }
    $('reset-road').disabled = [...activeRoads.keys()].every(({ id }) => !Object.hasOwn(edits.roads, id));
    $('road-help').textContent = `${activeRoads.size} ${activeRoads.size === 1 ? 'tramo' : 'tramos'} · La flecha turquesa indica el sentido de referencia`;
    invalidate();
  }

  function buildingSettings() {
    const markedCount = Object.values(edits.buildings).filter(({ reconstruct }) => reconstruct).length;
    $('reconstruction-count').hidden = !markedCount;
    $('reconstruction-count').textContent = `${markedCount} para reconstruir`;
    const target = selected.filter((item) => item.type === 'building');
    const generic = target.filter((item) => item.generic);
    $('building-settings').hidden = !target.length;
    if (!target.length) return;
    const marked = target.filter(({ id }) => edits.buildings[id]?.reconstruct).length;
    $('building-type').textContent = target.length === 1 ?
      `${generic.length ? 'Edificio genérico' : 'Edificio modelado o con fachada fotográfica'}${marked ? ' · Marcado para reconstruir' : ''}` :
      `${generic.length} de ${target.length} edificios genéricos · ${marked} marcados`;
    if (target.length === 1) $('reconstruction-color').value = edits.buildings[target[0].id]?.color ?? '#e7ae68';
    $('set-color').disabled = !generic.length;
    $('mark-building').disabled = !generic.some(({ id }) => !edits.buildings[id]?.reconstruct);
    $('reset-building').disabled = !target.some(({ id }) => Object.hasOwn(edits.buildings, id));
  }

  function objectSettings(item) {
    const object = item?.type === 'object' && edits.objects.find(({ id }) => id === item.id);
    $('object-settings').hidden = mode !== 'objects' && !object;
    $('object-actions').hidden = !object;
    $('move-object').setAttribute('aria-pressed', movingObject ? 'true' : 'false');
    $('object-help').textContent = movingObject ? 'Haz clic en el mapa para elegir la ubicación nueva.' :
      object ? 'Ajusta el elemento seleccionado o haz clic en un punto libre para colocar otro.' :
        'Elige un elemento y haz clic en el mapa para colocarlo.';
    if (object) {
      $('object-kind').value = object.kind;
      $('object-heading').value = object.heading;
    }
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
    $('request').hidden = (!count || item?.type === 'object') && !cells.length;
    $('rotate').hidden = !rotating;
    roadSettings(item);
    buildingSettings();
    objectSettings(item);
    if (cells.length) {
      $('selection-name').textContent = cellCount(cells.length) + (cells.length === 1 ? ' marcada' : ' marcadas');
      $('selection-meta').textContent = cells.length === 1 ? cellText(cells[0]) : '';
    } else {
      $('selection-name').textContent = item?.name ?? `${count} elementos seleccionados`;
      $('selection-meta').textContent = item ? [labelFor[item.type], item.type !== 'street' && item.type !== 'object' ? item.id : '', pointText(item.x, item.z)].filter(Boolean).join(' · ') :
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
    const compatible = selected.filter(({ type }) => type === 'building' || type === 'monument');
    if (items.length === 1 && compatible.includes(items[0])) showSelection(compatible.filter((item) => item !== items[0]));
    else showSelection([...compatible, ...items]);
  }

  function changed() {
    const next = snapshot();
    if (next === lastSnapshot) return;
    undo.push(lastSnapshot);
    if (undo.length > 100) undo.shift();
    lastSnapshot = next;
    redo.length = 0;
    updateHistory();
    invalidate();
  }

  function updateHistory() {
    $('undo').disabled = !undo.length;
    $('redo').disabled = !redo.length;
    $('save').disabled = saving || lastSnapshot === savedSnapshot;
    if (!saving) status(lastSnapshot === savedSnapshot ? 'Cambios guardados' : 'Cambios sin guardar');
  }

  function travelHistory(from, to) {
    if (!from.length) return;
    to.push(lastSnapshot);
    lastSnapshot = from.pop();
    edits = { revision: edits.revision, ...JSON.parse(lastSnapshot) };
    const item = single();
    const object = item?.type === 'object' && edits.objects.find(({ id }) => id === item.id);
    movingObject = undefined;
    const scope = $('road-scope').value;
    showSelection(item?.type === 'object' ? object ? [objectItem(object)] : [] : selected, located, selectedCells);
    if (item?.type === 'street') roadSettings(item, scope);
    queue();
    updateHistory();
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
    if (mode === 'streets') {
      const nearest = nearestEditorRoad(roads, x, z, 12 / view.k);
      showSelection(nearest ? [nearest] : []);
      return;
    }
    if (mode === 'objects') {
      clickObject(x, z);
      return;
    }
    const object = pickObject(x, z);
    if (object) {
      showSelection([objectItem(object)]);
      return;
    }
    let monument;
    let closest = 10;
    for (const item of monuments) {
      const distance = Math.hypot(x - item.x, z - item.z) * view.k;
      if (distance < closest) { monument = item; closest = distance; }
    }
    const building = elements.get(`building:${world.buildingAt(x, z)?.id}`);
    const item = monument ?? building ?? nearestEditorRoad(roads, x, z, 7 / view.k);
    if (item?.type === 'street') {
      showSelection([item]);
      return;
    }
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
      if (mode !== 'area' && mode !== 'aim' && gesture.moved) view = { ...gesture.view, x: gesture.view.x - dx / view.k, z: gesture.view.z - dy / view.k };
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
      if (mode === 'aim' || mode === 'objects' || mode === 'streets') setMode('pick');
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
    if (item.type === 'building' || item.type === 'monument' || item.type === 'street') showSelection([item]);
    else showSelection([], item);
    if (item.type === 'place') view = { x: item.x, z: item.z, k: 0.8 };
    else if (item.segments?.length > 1) view = fitView(item.segments.flatMap(({ road }) => road.p), size.w, size.h, 64, zoomLimits);
    else focusOn([item]);
    invalidate();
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

  const objectItem = (object) => ({ ...object, type: 'object', name: OBJECT_LABELS[object.kind] });

  function pickObject(x, z) {
    let nearest, distance = 10 / view.k;
    for (const object of edits.objects) {
      const current = Math.hypot(x - object.x, z - object.z);
      if (current < distance) {
        nearest = object;
        distance = current;
      }
    }
    return nearest;
  }

  function clickObject(x, z) {
    if (!movingObject) {
      const picked = pickObject(x, z);
      if (picked) {
        showSelection([objectItem(picked)]);
        return;
      }
    }
    if (!limits.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) {
      status('Elige un punto dentro del área del mapa.', true);
      return;
    }
    if (!$('object-settings').reportValidity()) return;
    const position = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    const existing = edits.objects.find(({ id }) => id === movingObject);
    const object = existing ? { ...existing, ...position } : {
      ...position, id: crypto.randomUUID(), kind: $('object-kind').value, heading: $('object-heading').valueAsNumber,
    };
    if (existing) edits.objects = edits.objects.map((item) => item.id === existing.id ? object : item);
    else edits.objects.push(object);
    movingObject = undefined;
    showSelection([objectItem(object)]);
    changed();
  }

  $('search').disabled = false;
  $('generic-overlay').disabled = false;
  $('generic-overlay').addEventListener('click', () => {
    showGeneric = !showGeneric;
    $('generic-overlay').setAttribute('aria-pressed', showGeneric);
    invalidate();
  });
  $('search').addEventListener('input', find);
  $('search').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') $('results').hidden = true;
    else if (event.key === 'Enter' && !$('results').hidden) $('results').querySelector('button')?.click();
  });
  $('clear').addEventListener('click', () => showSelection([]));
  $('pick').addEventListener('click', () => setMode('pick'));
  $('area').addEventListener('click', () => setMode(mode === 'area' ? 'pick' : 'area'));
  $('cells').addEventListener('click', () => setMode(mode === 'cells' ? 'pick' : 'cells'));
  $('streets').addEventListener('click', () => setMode(mode === 'streets' ? 'pick' : 'streets'));
  $('objects').addEventListener('click', () => { setMode(mode === 'objects' ? 'pick' : 'objects'); objectSettings(single()); });
  $('ortho').addEventListener('click', () => {
    orthophoto = !orthophoto;
    $('ortho').setAttribute('aria-pressed', orthophoto);
    $('ortho-credit').hidden = !orthophoto;
    invalidate();
  });
  $('preview').disabled = false;
  $('preview').addEventListener('click', async () => {
    $('preview').disabled = true;
    try {
      const { previewEdits } = await import('./editor-preview.js');
      previewEdits($('preview-dialog'), world, edits, view);
    } catch (error) {
      if ($('preview-dialog').open) $('preview-dialog').close();
      status(`No se pudo abrir la vista 3D. ${error.message}`, true);
    } finally {
      $('preview').disabled = false;
    }
  });
  $('close-preview').addEventListener('click', () => $('preview-dialog').close());
  $('aim').addEventListener('click', () => { setMode(mode === 'aim' ? 'pick' : 'aim'); canvas.focus(); });
  $('heading').addEventListener('change', (event) => rotate(event.currentTarget.valueAsNumber));
  $('heading-slider').addEventListener('change', (event) => rotate(event.currentTarget.valueAsNumber));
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

  $('road-scope').addEventListener('change', (event) => roadSettings(single(), event.currentTarget.value));
  $('road-settings').addEventListener('submit', (event) => {
    event.preventDefault();
    const forward = $('forward').valueAsNumber, backward = $('backward').valueAsNumber;
    if (!validRoadEdit({ forward, backward })) {
      status('Introduce entre 1 y 12 carriles en total.', true);
      return;
    }
    for (const [{ id }, sign] of activeRoads) {
      edits.roads[id] = sign === 1 ? { forward, backward } : { forward: backward, backward: forward };
    }
    roadSettings(single(), $('road-scope').value);
    changed();
  });
  $('reset-road').addEventListener('click', () => {
    for (const { id } of activeRoads.keys()) delete edits.roads[id];
    roadSettings(single(), $('road-scope').value);
    changed();
  });
  $('building-settings').addEventListener('submit', (event) => event.preventDefault());
  $('set-color').addEventListener('click', () => {
    for (const { id, generic } of selected) {
      if (generic) edits.buildings[id] = { reconstruct: false, ...edits.buildings[id], color: $('reconstruction-color').value };
    }
    buildingSettings();
    changed();
  });
  $('mark-building').addEventListener('click', () => {
    for (const { id, generic } of selected) {
      if (generic) edits.buildings[id] = { ...edits.buildings[id], reconstruct: true };
    }
    buildingSettings();
    changed();
  });
  $('reset-building').addEventListener('click', () => {
    for (const { id, type } of selected) if (type === 'building') delete edits.buildings[id];
    buildingSettings();
    changed();
  });
  $('object-settings').addEventListener('submit', (event) => {
    event.preventDefault();
    const item = single();
    if (item?.type !== 'object') return;
    const { id, x, z } = item;
    const object = { id, x, z, kind: $('object-kind').value, heading: $('object-heading').valueAsNumber };
    edits.objects = edits.objects.map((entry) => entry.id === id ? object : entry);
    showSelection([objectItem(object)]);
    changed();
  });
  $('move-object').addEventListener('click', () => {
    if (single()?.type !== 'object') return;
    movingObject = movingObject ? undefined : single().id;
    setMode('objects');
    objectSettings(single());
    canvas.focus();
  });
  $('remove-object').addEventListener('click', () => {
    if (single()?.type !== 'object') return;
    edits.objects = edits.objects.filter(({ id }) => id !== single().id);
    movingObject = undefined;
    showSelection([]);
    changed();
  });
  $('undo').addEventListener('click', () => travelHistory(undo, redo));
  $('redo').addEventListener('click', () => travelHistory(redo, undo));
  window.addEventListener('keydown', (event) => {
    if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.target.matches?.('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      const reversing = key === 'z' && !event.shiftKey;
      travelHistory(reversing ? undo : redo, reversing ? redo : undo);
    }
  });

  $('request').addEventListener('submit', (event) => {
    event.preventDefault();
    if ((!selected.length || single()?.type === 'object') && !selectedCells.length) return;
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
  $('export').disabled = false;
  $('import').disabled = false;
  $('export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(edits, null, 2) + '\n'], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'map-edits.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('JSON exportado.');
  });
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async (event) => {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      const imported = normalizeMapEdits(JSON.parse(await file.text()));
      edits = { ...imported, revision: edits.revision };
      movingObject = undefined;
      showSelection([]);
      queue();
      changed();
      status('JSON importado. Puedes deshacer la importación.');
    } catch (error) {
      status(`No se pudo importar el archivo. ${error.message}`, true);
    }
  });
  $('save').addEventListener('click', async () => {
    const savingSnapshot = lastSnapshot;
    saving = true;
    $('save').disabled = true;
    status('Guardando…');
    try {
      if (localServer) {
        const response = await fetch('../save/map-edits', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(edits),
        });
        if (response.status === 409) throw new Error('El archivo cambió en otra ventana. Exporta tus cambios antes de recargar.');
        if (!response.ok) throw new Error(`No se guardó (HTTP ${response.status}). Puedes exportar el JSON.`);
        edits.revision++;
      } else {
        localStorage.setItem(draftKey, JSON.stringify(edits));
      }
      savedSnapshot = savingSnapshot;
      const message = localServer ? 'Guardado. Recarga el juego para ver los cambios.' : 'Guardado en este navegador. Exporta el JSON para llevarlo al proyecto.';
      status(lastSnapshot === savedSnapshot ? message : 'Guardado. Hay cambios más recientes por guardar.');
    } catch (error) {
      status(error.message, true);
    } finally {
      saving = false;
      $('save').disabled = lastSnapshot === savedSnapshot;
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (lastSnapshot !== savedSnapshot) event.preventDefault();
  });
  resize();
  new ResizeObserver(resize).observe($('map'));
  queue();
  buildingSettings();
  const query = new URLSearchParams(location.search).get('buscar');
  const destination = query && landmarks.find(({ name }) => fold(name) === fold(query) ||
    fold(name.split(' · ')[0]) === fold(query));
  if (destination) {
    $('search').value = destination.name;
    visit(destination);
  }
  status(draftProblem ? 'El borrador local no se pudo leer. Se abrió el archivo del proyecto.' : 'Mapa listo', draftProblem);
}

try {
  const [data, detail, edits, extension, facades, heights, modelled, localServer] = await Promise.all([
    loadJson('../data/cartagena.json'), loadJson('../data/detail.json', { optional: true }), loadJson('../data/map-edits.json'),
    loadJson('../data/avance-costa.json'),
    loadJson('../data/facades.json', { optional: true }),
    loadJson('../data/heights.json', { optional: true }),
    loadJson('../data/modelled-buildings.json', { optional: true }),
    /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ?
      fetch('../data/map-edits.json', { method: 'HEAD' }).then((response) => response.headers.has('X-Cartagena-Workspace')).catch(() => false) :
      false,
  ]);
  setup(extendMap(data, extension), detail, edits, facades, heights, modelled, localServer);
} catch (error) {
  status(`No se pudo abrir el editor. ${error.message}`, true);
  console.error(error);
}
