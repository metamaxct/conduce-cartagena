import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { box, cap, edgesOf, frame, mesher, shade, slab, wall } from './landmarks-kit.js';
import { CASCO_BUILDINGS } from './casco-streets-plan.js';
import { CENTRAL_BUILDINGS } from './casco-central-plan.js';
import { CENTRAL_FRONTS } from './casco-central-facades.js';
import { casaClares, casaFlores, foroPavilion, granHotel, hacienda, palacioMolina } from './casco-landmarks.js';
import { CAMPOS_SHOPS, camposShop, dordaFront, dordaTower, isaacPeralEntrance } from './campos-facades.js';
import { PALAS_BUILDINGS } from './campos-plan.js';
import { duqueFront } from './duque-facades.js';
import { DUQUE_BUILDINGS } from './duque-plan.js';
import { buildSoledad, soledadApproach, soledadOpening, SOLEDAD_BUILDING, SOLEDAD_PASSAGE } from './soledad.js';

const FACADES = {
  crema: ['#c5b795', '#d8cdb5', '#988a78', '#9c7863'],
  arena: ['#b2a28a', '#cfbfaa', '#8c8173', '#997460'],
  claro: ['#c3beb4', '#dcd5c9', '#95928b', '#a28c78'],
  ocre: ['#c3a36a', '#d9c79d', '#a0957a', '#a2856b'],
  ladrillo: ['#a77762', '#c8b699', '#9e9080', '#986b58'],
  rosa: ['#a57a6d', '#dac1a9', '#9c8b7b', '#9a7463'],
  alesson: ['#9b6150', '#cfab66', '#a19988', '#936b59'],
  marrajos: ['#aa7865', '#cdbda1', '#928374', '#8d665a'],
  clares: ['#c5ad8f', '#dfd4b8', '#a29581', '#a5836b'],
  lizana: ['#a47b62', '#d2c2aa', '#b4a497', '#9c7863'],
  najera: ['#c89489', '#e1cbb0', '#b8a389', '#9f795f'],
  castello: ['#9f6151', '#e5dcc9', '#b8a494', '#8e6e5f'],
  dorda: ['#ad806a', '#e6d9bf', '#c2b097', '#927363'],
  galiana: ['#ad7f66', '#e3d3b9', '#b5a28a', '#9c7863'],
  real: ['#c5b7a3', '#d2c7b7', '#a69d91', '#9c9387'],
};

const specialShell = {
  hotel: ['#a06450', '#dfd4bc', '#b1a58d', '#a4927a'],
  hacienda: ['#c5bdad', '#d3c8b1', '#9c8e7c', '#a7917c'],
  flores: ['#a0a18d', '#d9d4c6', '#aa9e8a', '#9c8573'],
  molina: ['#c5bdb0', '#d9d2c4', '#a8a095', '#9c7966'],
  pabellon: ['#7a7f75', '#acb1a3', '#6a6d63', '#92958c'],
};

function signFactory(group) {
  return (f, s, y, width, height, depth, text, ink, backing) => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = height > width * 0.21 ? 128 : 64;
    const g = canvas.getContext('2d');
    if (backing) {
      g.fillStyle = backing;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${canvas.height * 0.64}px serif`;
    g.fillText(text, 192, canvas.height / 2 + 1, 359);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const points = [f.at(s - width / 2, y - height / 2, depth), f.at(s + width / 2, y - height / 2, depth),
      f.at(s - width / 2, y + height / 2, depth), f.at(s + width / 2, y + height / 2, depth)];
    const forward = f.along[0] * f.out[1] - f.along[1] * f.out[0] > 0;
    const u = forward ? 0 : 1;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u, 0, 1 - u, 0, u, 1, 1 - u, 1], 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    const mesh = new THREE.Mesh(geometry,
      new THREE.MeshBasicMaterial({ map, transparent: !backing, alphaTest: 0.35, side: THREE.DoubleSide }));
    mesh.name = text;
    group.add(mesh);
  };
}

function upperWindow(m, f, s, bottom, width, height, trim, glass) {
  const a = s - width / 2, b = s + width / 2;
  wall(m, f, a - 0.068, b + 0.068, bottom - 0.033, bottom + height + 0.068, trim, 0.035);
  wall(m, f, a, b, bottom, bottom + height, shade(glass, 0.63), 0.043);
  wall(m, f, s - 0.026, s + 0.026, bottom, bottom + height, trim, 0.051);
}

function historicFront(m, { f, len }, y, top, count, floors, colors, style) {
  const [stone, trim, foot] = colors;
  const ornate = style === 'alesson' || style === 'marrajos';
  const base = y + Math.min(3.55, (top - y) / floors);
  const floor = (top - base - 0.43) / (floors - 1);
  const bay = len / count;
  const metal = style === 'alesson' ? '#e1d6be' : '#3d3b35';
  const wood = style === 'alesson' || style === 'marrajos' ? '#ddd7c8' : trim;
  if (ornate) ashlar(m, f, len, base, top - base - 0.12, stone, true, 1.20);
  box(m, f, 0, len, y - 0.16, base - 0.09, 0.009, 0.088, foot);
  moulding(m, f, 0, len, base, 0.23, trim);
  moulding(m, f, 0, len, top - 0.22, ornate ? 0.43 : 0.29, trim);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * bay, edgeBay = i === 0 || i === count - 1;
    const width = Math.min(bay * 0.62, 1.68);
    const at = i === 0 && count % 2 ? '#715849' : '#71817a';
    windowFrame(m, f, s, y + 0.19, Math.min(bay * 0.75, 2.45), base - y - 0.68, trim,
      { curved: ornate && i === Math.floor(count / 2), depth: 0.08, glass: at });
    for (let j = 0; j < floors - 1; j++) {
      const b = base + j * floor + 0.30;
      const h = floor * 0.66;
      const enclosed = (style === 'alesson' && edgeBay) || (style === 'marrajos' && i === Math.floor(count / 2));
      if (enclosed) gallery(m, f, s, b - 0.07, bay * 0.77, h + 0.28, wood, '#778782', 0.59);
      else {
        if (ornate) windowFrame(m, f, s, b, width, h, trim, { glass: at });
        else upperWindow(m, f, s, b, width, h, trim, at);
        balcony(m, f, s, b - 0.11, Math.min(bay * 0.9, width + 0.45), ornate ? 0.58 : 0.37, trim, metal);
      }
      if (ornate && !enclosed) carvedCrest(m, f, s, b + h + 0.09, width * 1.15, trim, 0.123);
    }
    if (ornate && !edgeBay) {
      slab(m, f, [[s - width * 0.41, top - 0.25], [s + width * 0.41, top - 0.25],
        [s + width * 0.32, top + 0.20], [s, top + 0.53], [s - width * 0.32, top + 0.20]], 0.014, 0.20, trim);
    }
  }
}

export function planCascoBuildings(world) {
  const buildings = new Map();
  for (const [i, building] of world.data.buildings.entries()) {
    const style = CASCO_BUILDINGS[building.id] ?? DUQUE_BUILDINGS[building.id] ??
      PALAS_BUILDINGS[building.id] ?? CENTRAL_BUILDINGS[building.id];
    if (!style || building.gone) continue;
    const edges = edgesOf(building.p);
    buildings.set(i, { building, style, edges });
  }
  return buildings;
}

export function prepareCascoBuildings(plan) {
  for (const { building, style } of plan.values()) {
    if (style.name) building.n = style.name;
    if (style.height) building.h = style.height;
    if (building.id === SOLEDAD_BUILDING && !building.holes?.includes(SOLEDAD_PASSAGE)) {
      (building.holes ??= []).push(SOLEDAD_PASSAGE);
    }
  }
}

function drawBuilding(m, world, { building, style, edges }, index, sign) {
  const kind = style.kind;
  const colors = specialShell[kind] ?? FACADES[kind] ?? FACADES[style.tone];
  const [stone, , , roof] = colors;
  const { low, top } = buildingSpan(world, building);
  const eaves = kind === 'flores' ? top - 2.15 : top;
  const shell = world.axisShells?.get(index);
  const heightAt = (point) => shell?.topAt(point) ?? eaves;
  if (!style.overlay) {
    for (const edge of edges) {
      const { f, i, len } = edge;
      if (len < 0.02) continue;
      const finish = style.walls?.[i] ?? shade(stone, 0.91);
      if (building.id !== SOLEDAD_BUILDING || !soledadOpening(m, world, edge, low - 0.23, eaves, finish)) {
        wall(m, f, 0, len, low - 0.23, eaves, finish);
      }
      if (style.soledadSide === i) soledadApproach(m, world, edge, i === 4);
    }
    cap(m, building.p, eaves, roof);
  }
  if (building.id === 'w273604010' && edges[9]) dordaTower(m, edges[9], edges[0], eaves);
  if (building.id === 'w273604013' && edges.length >= 2) isaacPeralEntrance(m, edges, world, sign);
  if (kind === 'hotel') granHotel(m, edges, world, top);
  if (kind === 'hacienda') hacienda(m, edges, world, top, sign);
  if (kind === 'molina') palacioMolina(m, edges, world, top, sign);
  if (kind === 'flores' && edges[6]) casaFlores(m, edges[6], world.heightAt(...edges[6].mid), eaves, sign);
  if (kind === 'clares' && edges[3]) casaClares(m, edges[3], world.heightAt(...edges[3].mid), top);
  for (const [i, bays] of style.fronts ?? []) {
    const edge = edges[i];
    if (!edge || edge.len < 1.05) continue;
    const y = world.heightAt(...edge.mid);
    if (kind === 'pabellon') foroPavilion(m, edge, y, top);
    else historicFront(m, edge, y, heightAt(edge.mid), bays, style.floors ?? (kind === 'flores' ? 3 : 4), colors, kind);
    if (kind === 'marrajos' && i === 1) {
      sign(edge.f, edge.len * 0.5, y + 2.81, 3.2, 0.34, 0.25, 'COFRADÍA MARRAJA', '#eeeadf', '#594364');
    }
    if (kind === 'marrajos' && i === 2) {
      sign(edge.f, edge.len * 0.15, y + 3.2, 1.6, 0.23, 0.27, 'CALLEJÓN DE BRETAU', '#4d6176', '#d4d7ce');
    }
  }
  for (const [i, start, end, bays, tone, floors, model] of style.sections ?? []) {
    const edge = edges[i];
    if (!edge) continue;
    const len = Math.min(end ?? edge.len, edge.len) - start;
    if (len < 1.05) continue;
    const [x, , z] = edge.f.at(start, 0, 0.018);
    const f = frame([x, z], edge.along, edge.out);
    const [cx, , cz] = f.at(len / 2, 0);
    const y = world.groundAt(cx, cz);
    const palette = FACADES[tone];
    const line = heightAt([cx, cz]);
    if (line - y < 2.5) continue;
    wall(m, f, 0, len, low - 0.22, line, palette[0]);
    if (model === 'dorda') dordaFront(m, { f, len }, y, line, bays, i === 0 || i === 9);
    else if (CENTRAL_FRONTS[model]) CENTRAL_FRONTS[model](m, { f, len }, y, line, bays, floors, palette, sign);
    else if (model) {
      const streetLevel = (s) => {
        const [px, , pz] = f.at(s, 0, 0.20);
        return world.groundAt(px, pz);
      };
      duqueFront(m, { f, len }, y, line, bays, floors, palette, model, sign, streetLevel);
    }
    else historicFront(m, { f, len }, y, line, bays, floors, palette);
  }
}

export function buildCascoBuildings(world, plan) {
  const group = new THREE.Group();
  group.name = 'Fachadas del casco antiguo';
  const sign = signFactory(group);
  const batches = new Map();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const [index, entry] of plan) {
    const name = entry.style.name ?? `Fachadas de ${entry.style.street}`;
    if (!batches.has(name)) batches.set(name, mesher());
    drawBuilding(batches.get(name), world, entry, index, sign);
  }
  const soledad = mesher();
  buildSoledad(soledad, world, sign);
  batches.set('Callejón de la Soledad', soledad);
  const shops = mesher();
  for (const building of world.data.buildings) {
    const shopfronts = CAMPOS_SHOPS[building.id];
    if (!shopfronts || building.gone) continue;
    const edges = edgesOf(building.p);
    for (const shop of shopfronts) if (edges[shop.edge]) camposShop(shops, edges[shop.edge], world, shop, sign);
  }
  if (shops.triangles()) batches.set('Bajos comerciales de Campos y San Francisco', shops);
  for (const [name, bucket] of batches) {
    const mesh = new THREE.Mesh(bucket.geometry().deleteAttribute('uv'), material);
    mesh.name = name;
    group.add(mesh);
  }
  return group;
}
