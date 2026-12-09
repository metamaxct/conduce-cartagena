import * as THREE from '../vendor/three.module.js';
import { applyHeights, createWorld, createCar, stepCar, resetCar, carBlocked, SEA_LIMIT, TUNNEL_HEIGHT, tunnelFrame, tunnelFloor } from './world.js';
import { buildTunnels } from './tunnels.js';
import { buildBridges } from './bridges.js';
import { VEHICLES, vehicleModel } from './vehicles.js';
import { buildCity } from './city.js';
import { buildProps } from './props.js';
import { buildMonuments } from './monuments.js';
import { buildDetails } from './details.js';
import { arsenalBuildings, buildArsenal } from './arsenal.js';
import { landmarkBuildings, solidLandmarks, photoFree, buildLandmarks } from './landmarks.js';
import { buildRooftops } from './rooftops.js';
import { planFacades } from './frontage.js';
import { buildPhotos } from './photos.js';
import { loadModels } from './models.js';
import { buildSeamarks } from './seamarks.js';
import { siteBuildings, solidSites, buildSites } from './sites.js';
import { buildStatues } from './statues.js';
import { placeBuildings, solidPlaces, buildPlaces } from './places.js';
import { fortBuildings, solidForts, buildForts } from './forts.js';
import { civicBuildings, solidCivic, buildCivic } from './civic.js';
import { ancientBuildings, solidAncient, buildAncient } from './ancient.js';
import { outerBuildings, solidOuter, buildOuter } from './outer.js';
import { createTours } from './tours.js';
import { createAmbient } from './ambient.js';
import { createTraffic } from './traffic.js';
import { createPedestrians } from './pedestrians.js';
import { createPad, mergeInput } from './gamepad.js';
import { createSound } from './sound.js';

const padEl = document.getElementById('pad');
const status = document.getElementById('status');
const speedEl = document.getElementById('speed');
const streetEl = document.getElementById('street');
const placeEl = document.getElementById('place');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9d3ee');
scene.fog = new THREE.Fog('#a9d3ee', 350, 1500);
// La niebla tapa todo a 1500 m: no hace falta dibujar más lejos.
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 1600);
scene.add(new THREE.HemisphereLight('#eaf6ff', '#8a7a5c', 1.7));
const sun = new THREE.DirectionalLight('#fff2d6', 1.7);
sun.position.set(200, 400, 260);
scene.add(sun);

// Plano completo dibujado una vez; el minimapa recorta alrededor del coche.
function planImage(world, scale) {
  const { bounds, terrain, roads, buildings } = world.data;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((bounds.maxX - bounds.minX) * scale);
  canvas.height = Math.ceil((bounds.maxZ - bounds.minZ) * scale);
  const g = canvas.getContext('2d');
  g.fillStyle = '#1f6f8b';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, -bounds.minX * scale, -bounds.minZ * scale);
  g.fillStyle = '#cbbd9d';
  for (let iz = 0; iz < terrain.nz; iz++) {
    for (let ix = 0; ix < terrain.nx; ix++) {
      if (terrain.h[iz * terrain.nx + ix] / 10 >= SEA_LIMIT) {
        g.fillRect(terrain.x0 + (ix - 0.5) * terrain.step, terrain.z0 + (iz - 0.5) * terrain.step, terrain.step + 0.6, terrain.step + 0.6);
      }
    }
  }
  g.fillStyle = '#8d7b66';
  for (const b of buildings) {
    if (b.gone) continue;
    g.beginPath();
    b.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.fill();
  }
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (const road of roads) {
    if (road.t && !road.y) continue;
    g.setLineDash(road.y ? [6, 5] : []);
    g.lineWidth = Math.max(road.w, 3);
    g.beginPath();
    road.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  }
  return canvas;
}

function fillCredits(facades) {
  const list = document.getElementById('credits-list');
  const link = (text, href) => {
    const a = document.createElement('a');
    a.textContent = text;
    // Solo enlaces web: los datos vienen de fuentes externas.
    if (/^https?:\/\//.test(href ?? '')) a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  };
  for (const { subject, credit } of facades) {
    const item = document.createElement('li');
    item.append(`${subject}: `, link(credit.title.replace(/^File:/, ''), credit.pageUrl), `, de ${credit.author}, `, link(credit.licence, credit.licenceUrl));
    list.append(item);
  }
  const dialog = document.getElementById('credits-dialog');
  document.getElementById('credits-open').addEventListener('click', (event) => {
    event.currentTarget.blur();
    dialog.showModal();
  });
}

function creditModels(models) {
  const list = document.getElementById('credits-list');
  for (const m of models) {
    const item = document.createElement('li');
    const link = Object.assign(document.createElement('a'), { textContent: m.title, target: '_blank', rel: 'noopener' });
    if (/^https:\/\//.test(m.url ?? '')) link.href = m.url;
    item.append('Modelo 3D: ', link, `, de ${m.author}, ${m.licence} (reescalado)`);
    list.append(item);
  }
}

async function start() {
  const response = await fetch('data/cartagena.json');
  if (!response.ok) throw new Error(`No se pudo cargar el mapa (${response.status})`);
  const optional = (url) => fetch(url).then((r) => (r.ok ? r.json() : undefined));
  const [map, extras, measured, listed, detail, rooftops] = await Promise.all([
    response.json(), optional('data/extras.json'), optional('data/heights.json'), optional('data/facades.json'), optional('data/detail.json'),
    optional('data/rooftops.json'),
  ]);
  applyHeights(map.buildings, measured?.heights);
  const world = createWorld({ ...map, extras });
  solidLandmarks(world);
  solidSites(world);
  solidPlaces(world);
  solidForts(world);
  solidCivic(world);
  solidAncient(world);
  solidOuter(world);
  // El fichero anota también los edificios descartados, sin recorte.
  const facades = (listed ?? []).filter((f) => f.quad);
  const facadePlan = planFacades(world, facades, measured?.heights);
  // Donde hay una fachada modelada, la foto sobra.
  const unused = photoFree(world);
  for (const i of [...placeBuildings(world), ...fortBuildings(world), ...civicBuildings(world), ...ancientBuildings(world), ...outerBuildings(world)]) unused.add(i);
  for (const key of world.photoEdges) if (unused.has(Number(key.split(':')[0]))) world.photoEdges.delete(key);
  fillCredits(facades.filter((f) => !unused.has(f.building)));
  const monuments = buildMonuments(world);
  // world.industrial son los edificios que city.js no levanta. El Arsenal dibuja los suyos
  // antes de que se sumen las iglesias y el Consistorial.
  world.industrial = detail ? arsenalBuildings(world) : new Set();
  if (detail) scene.add(buildArsenal(world, detail));
  world.industrial = new Set([...world.industrial, ...landmarkBuildings(world), ...siteBuildings(world), ...placeBuildings(world), ...fortBuildings(world), ...civicBuildings(world), ...ancientBuildings(world), ...outerBuildings(world)]);
  scene.add(
    buildCity(world), buildPhotos(world, facadePlan.filter((p) => !unused.has(p.facade.building))),
    buildLandmarks(world), buildRooftops(world, rooftops ?? []), monuments, buildSeamarks(world), buildTunnels(world), buildBridges(world), buildSites(world), buildPlaces(world), buildForts(world), buildCivic(world), buildAncient(world), buildOuter(world), buildDetails(world, detail), buildStatues(world, detail), buildProps(world),
  );
  loadModels(world, monuments).then(creditModels).catch((error) => console.warn(error.message));

  const car = createCar(world.data.start);
  resetCar(world, car);
  const traffic = createTraffic(world);
  const people = createPedestrians(world);
  scene.add(traffic.group, people.group);
  // Después de todo lo sólido: las paradas se comprueban contra los obstáculos.
  const tours = createTours(world);
  scene.add(tours.group);
  let vehicle;
  let model;
  function choose(id) {
    if (!Object.hasOwn(VEHICLES, id) || id === vehicle) return;
    vehicle = id;
    if (model) scene.remove(model);
    model = vehicleModel(id);
    scene.add(model);
    car.spec = VEHICLES[id];
    // Uno más grande puede no caber donde estaba el anterior.
    if (carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level)) resetCar(world, car);
    for (const button of document.querySelectorAll('[data-vehicle]')) button.setAttribute('aria-pressed', button.dataset.vehicle === id);
    try { localStorage.setItem('vehiculo', id); } catch { /* sin almacenamiento */ }
  }
  const cycle = () => {
    const ids = Object.keys(VEHICLES);
    choose(ids[(ids.indexOf(vehicle) + 1) % ids.length]);
  };
  for (const button of document.querySelectorAll('[data-vehicle]')) {
    button.addEventListener('click', () => { choose(button.dataset.vehicle); button.blur(); });
  }
  let saved;
  try { saved = localStorage.getItem('vehiculo'); } catch { /* sin almacenamiento */ }
  choose(Object.hasOwn(VEHICLES, saved) ? saved : 'coche');

  const mini = document.getElementById('minimap');
  const mg = mini.getContext('2d');
  const SCALE = 0.9;
  const plan = planImage(world, SCALE);

  const keys = new Set();
  let farCamera = false;

  let silent = false;
  try { silent = localStorage.getItem('silencio') === 'si'; } catch { /* sin almacenamiento */ }
  const sound = createSound({ muted: silent });
  const ambient = createAmbient(world, sound);
  const muteButton = document.getElementById('mute');
  const showMute = () => {
    muteButton.textContent = sound.muted ? '🔇 Sin sonido' : '🔊 Sonido';
    muteButton.setAttribute('aria-pressed', !sound.muted);
  };
  function toggleSound() {
    sound.setMuted(!sound.muted);
    showMute();
    try { localStorage.setItem('silencio', sound.muted ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
  }
  showMute();
  muteButton.addEventListener('click', () => { toggleSound(); muteButton.blur(); });
  const ring = () => { if (vehicle === 'bici') sound.bell(); };
  // El navegador exige una pulsación antes de dejar sonar nada.
  for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => sound.unlock());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.context?.suspend();
    else sound.context?.resume();
  });
  addEventListener('keydown', (event) => {
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyR') resetCar(world, car);
    if (event.code === 'KeyC') farCamera = !farCamera;
    if (event.code === 'KeyM' && !event.repeat) toggleSound();
    if (event.code === 'KeyH' && !event.repeat) ring();
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
    if (number) choose(Object.keys(VEHICLES)[number - 1]);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());
  for (const button of document.querySelectorAll('[data-key]')) {
    const code = button.dataset.key;
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(code); });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, () => keys.delete(code));
  }
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const pad = createPad({
    onCamera: () => { farCamera = !farCamera; },
    onReset: () => resetCar(world, car),
    onVehicle: cycle,
    onHorn: ring,
    onStatus: (text) => { padEl.textContent = text; },
  });
  const input = () => mergeInput({
    throttle: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
    steer: held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
    handbrake: keys.has('Space'),
  }, pad.read());

  const ground = (x, z) => Math.max(world.groundAt(x, z, car.tunnel, car.level), SEA_LIMIT) + 0.22;
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let first = true;

  // Acerca la cámara si entre ella y el coche hay una fachada.
  function placeCamera(dt, y) {
    // La bajada entre muros no tiene techo: allí la cámara lejana sigue valiendo hasta cerca de la boca.
    const roofed = car.tunnel && tunnelFrame(car.tunnel, car.x, car.z).s > car.tunnel.open - 25;
    const far = farCamera && !roofed;
    const [back, up] = far ? [22, 16] : car.spec.camera;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    let reach = back;
    for (let d = 1; d <= back; d += 0.5) {
      if (!far && !car.tunnel && world.buildingAt(car.x - fx * d, car.z - fz * d)) {
        reach = Math.max(2.5, d - 1);
        break;
      }
    }
    const x = car.x - fx * reach;
    const z = car.z - fz * reach;
    eye.set(x, Math.max(y + up + (back - reach) * 0.35, ground(x, z) + 1.5), z);
    if (car.tunnel) {
      // La cámara no sale del hueco del túnel.
      const { s, side } = tunnelFrame(car.tunnel, x, z);
      const limit = car.tunnel.half - 0.5;
      const back2 = Math.max(-limit, Math.min(limit, side)) - side;
      eye.x -= car.tunnel.u[1] * back2;
      eye.z += car.tunnel.u[0] * back2;
      if (s > car.tunnel.open - 1) eye.y = Math.min(eye.y, tunnelFloor(car.tunnel, s) + TUNNEL_HEIGHT - 0.6);
    }
    if (first) camera.position.copy(eye);
    else camera.position.lerp(eye, 1 - Math.exp(-7 * dt));
    first = false;
    target.set(car.x + fx * 6, y + 1.4, car.z + fz * 6);
    camera.lookAt(target);
  }

  function drawMinimap() {
    const { bounds } = world.data;
    mg.save();
    mg.fillStyle = '#1f6f8b';
    mg.fillRect(0, 0, mini.width, mini.height);
    mg.translate(mini.width / 2, mini.height / 2);
    mg.drawImage(plan, -(car.x - bounds.minX) * SCALE, -(car.z - bounds.minZ) * SCALE);
    mg.rotate(Math.PI - car.heading);
    mg.fillStyle = '#c8232c';
    mg.strokeStyle = '#fff';
    mg.lineWidth = 2;
    mg.beginPath();
    mg.moveTo(0, -10);
    mg.lineTo(7, 8);
    mg.lineTo(-7, 8);
    mg.closePath();
    mg.fill();
    mg.stroke();
    mg.restore();
    tours.drawMinimap(mg, car, SCALE);
  }

  function drawHud() {
    speedEl.textContent = Math.round(Math.abs(car.speed) * 3.6);
    const near = world.nearestRoad(car.x, car.z, 2);
    streetEl.textContent = car.tunnel ? car.tunnel.n : near && near.d < 12 ? near.road.n ?? '' : '';
    const mark = world.data.landmarks
      .map((m) => ({ m, d: Math.hypot(m.x - car.x, m.z - car.z) }))
      .sort((a, b) => a.d - b.d)[0];
    placeEl.textContent = mark ? `${mark.m.n} · ${Math.round(mark.d)} m` : '';
  }

  let last = performance.now();
  let frames = 0;
  function update(dt) {
    const drive = input();
    stepCar(world, car, drive, dt);
    traffic.update(dt, car, people.walkers);
    people.update(dt, car, traffic.cars);
    sound.update(vehicle, car.speed, drive.throttle, car.spec.top);
    tours.update(dt, car, vehicle);
    ambient.update(dt, car);
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const front = ground(car.x + fx * 1.5, car.z + fz * 1.5);
    const rear = ground(car.x - fx * 1.5, car.z - fz * 1.5);
    const left = ground(car.x + fz * 0.9, car.z - fx * 0.9);
    const right = ground(car.x - fz * 0.9, car.z + fx * 0.9);
    const y = (front + rear) / 2;
    model.position.set(car.x, y, car.z);
    // La moto se tumba hacia el lado de la curva.
    const lean = -Math.max(-0.5, Math.min(0.5, car.turning * car.speed * car.spec.lean));
    model.rotation.set(-Math.atan2(front - rear, 3), car.heading, Math.atan2(left - right, 1.8) + lean);
    placeCamera(dt, y);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (frames++ % 6 === 0) drawHud();
    drawMinimap();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  status.remove();
  requestAnimationFrame(frame);

  // Para pruebas desde la consola.
  window.__debug = { world, car, traffic, people, tours, ambient, keys, sound, renderer, scene, camera, update, render: () => { drawHud(); drawMinimap(); renderer.render(scene, camera); }, frames: () => frames };
}

start().catch((error) => {
  console.error(error);
  status.textContent = error.message;
});
