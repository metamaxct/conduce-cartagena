import * as THREE from '../vendor/three.module.js';
import { applyHeights, createWorld, createCar, stepCar, resetCar, SEA_LIMIT } from './world.js';
import { buildCity } from './city.js';
import { buildProps } from './props.js';
import { buildMonuments } from './monuments.js';
import { planFacades } from './frontage.js';
import { buildPhotos } from './photos.js';
import { loadModels } from './models.js';
import { createPad, mergeInput } from './gamepad.js';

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
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 3000);
scene.add(new THREE.HemisphereLight('#eaf6ff', '#8a7a5c', 1.7));
const sun = new THREE.DirectionalLight('#fff2d6', 1.7);
sun.position.set(200, 400, 260);
scene.add(sun);

function carModel() {
  const car = new THREE.Group();
  const box = (w, h, d, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  };
  box(1.9, 0.55, 4.2, '#c8232c', 0, 0.72, 0);
  box(1.65, 0.55, 2.0, '#2b3844', 0, 1.25, -0.25);
  box(1.7, 0.12, 1.7, '#c8232c', 0, 1.56, -0.3);
  for (const x of [-0.65, 0.65]) {
    box(0.4, 0.18, 0.08, '#fff4c2', x, 0.8, 2.11);
    box(0.4, 0.18, 0.08, '#ff3b30', x, 0.8, -2.11);
  }
  const wheel = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 14).rotateZ(Math.PI / 2);
  for (const x of [-0.95, 0.95]) {
    for (const z of [-1.4, 1.4]) {
      const mesh = new THREE.Mesh(wheel, new THREE.MeshLambertMaterial({ color: '#17181a' }));
      mesh.position.set(x, 0.4, z);
      car.add(mesh);
    }
  }
  car.rotation.order = 'YXZ';
  return car;
}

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
    g.beginPath();
    b.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.fill();
  }
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (const road of roads) {
    if (road.t) continue;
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
  const [map, extras, measured, listed] = await Promise.all([
    response.json(), optional('data/extras.json'), optional('data/heights.json'), optional('data/facades.json'),
  ]);
  applyHeights(map.buildings, measured?.heights);
  const world = createWorld({ ...map, extras });
  // El fichero anota también los edificios descartados, sin recorte.
  const facades = (listed ?? []).filter((f) => f.quad);
  const facadePlan = planFacades(world, facades, measured?.heights);
  fillCredits(facades);
  const monuments = buildMonuments(world);
  scene.add(buildCity(world), buildPhotos(world, facadePlan), monuments, buildProps(world));
  loadModels(world, monuments).then(creditModels).catch((error) => console.warn(error.message));

  const car = createCar(world.data.start);
  resetCar(world, car);
  const model = carModel();
  scene.add(model);

  const mini = document.getElementById('minimap');
  const mg = mini.getContext('2d');
  const SCALE = 0.9;
  const plan = planImage(world, SCALE);

  const keys = new Set();
  let farCamera = false;
  addEventListener('keydown', (event) => {
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyR') resetCar(world, car);
    if (event.code === 'KeyC') farCamera = !farCamera;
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
    onStatus: (text) => { padEl.textContent = text; },
  });
  const input = () => mergeInput({
    throttle: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
    steer: held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
    handbrake: keys.has('Space'),
  }, pad.read());

  const ground = (x, z) => Math.max(world.heightAt(x, z), SEA_LIMIT) + 0.22;
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let first = true;

  // Acerca la cámara si entre ella y el coche hay una fachada.
  function placeCamera(dt, y) {
    const back = farCamera ? 22 : 9;
    const up = farCamera ? 16 : 4.2;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    let reach = back;
    for (let d = 1; d <= back; d += 0.5) {
      if (!farCamera && world.buildingAt(car.x - fx * d, car.z - fz * d)) {
        reach = Math.max(2.5, d - 1);
        break;
      }
    }
    const x = car.x - fx * reach;
    const z = car.z - fz * reach;
    eye.set(x, Math.max(y + up + (back - reach) * 0.35, ground(x, z) + 1.5), z);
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
  }

  function drawHud() {
    speedEl.textContent = Math.round(Math.abs(car.speed) * 3.6);
    const near = world.nearestRoad(car.x, car.z, 2);
    streetEl.textContent = near && near.d < 12 ? near.road.n ?? '' : '';
    const mark = world.data.landmarks
      .map((m) => ({ m, d: Math.hypot(m.x - car.x, m.z - car.z) }))
      .sort((a, b) => a.d - b.d)[0];
    placeEl.textContent = mark ? `${mark.m.n} · ${Math.round(mark.d)} m` : '';
  }

  let last = performance.now();
  let frames = 0;
  function update(dt) {
    stepCar(world, car, input(), dt);
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const front = ground(car.x + fx * 1.5, car.z + fz * 1.5);
    const rear = ground(car.x - fx * 1.5, car.z - fz * 1.5);
    const left = ground(car.x + fz * 0.9, car.z - fx * 0.9);
    const right = ground(car.x - fz * 0.9, car.z + fx * 0.9);
    const y = (front + rear) / 2;
    model.position.set(car.x, y, car.z);
    model.rotation.set(-Math.atan2(front - rear, 3), car.heading, Math.atan2(left - right, 1.8));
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
  window.__debug = { world, car, keys, renderer, scene, camera, update, render: () => { drawHud(); drawMinimap(); renderer.render(scene, camera); }, frames: () => frames };
}

start().catch((error) => {
  console.error(error);
  status.textContent = error.message;
});
