import * as THREE from '../vendor/three.module.js';
import { applyHeights, createWorld, createCar, stepCar, resetCar, carBlocked, SEA_LIMIT, TUNNEL_HEIGHT, tunnelFrame, tunnelFloor } from './world.js';
import { buildTunnels } from './tunnels.js';
import { buildBridges } from './bridges.js';
import { buildGisbert } from './gisbert.js';
import { buildLiftArea, solidLiftArea } from './lift-area.js';
import { VEHICLES, vehicleModel, pickVehicle, spinRotors, airShadow } from './vehicles.js';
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
import { buildMemorials } from './memorials.js';
import { placeBuildings, solidPlaces, buildPlaces } from './places.js';
import { fortBuildings, solidForts, buildForts } from './forts.js';
import { civicBuildings, solidCivic, buildCivic } from './civic.js';
import { ancientBuildings, solidAncient, buildAncient } from './ancient.js';
import { outerBuildings, solidOuter, buildOuter } from './outer.js';
import { historicBuildings, solidHistoric, buildHistoric } from './historic.js';
import { sanFranciscoBuildings } from './san-francisco-facades.js';
import { buildSanFrancisco } from './san-francisco.js';
import { createTours } from './tours.js';
import { createNavigation } from './navigation.js';
import { createPlan } from './plan.js';
import { sportsBuildings, solidSports, buildSports } from './sports.js';
import { createAmbient } from './ambient.js';
import { createTraffic } from './traffic.js';
import { createPedestrians } from './pedestrians.js';
import { buildMarkings } from './markings.js';
import { createPad, mergeInput, flightInput } from './gamepad.js';
import { takeOff, land, stepDrone, droneCamera, inside, createRoofScan } from './drone.js';
import { createSound } from './sound.js';

const padEl = document.getElementById('pad');
const status = document.getElementById('status');
const speedEl = document.getElementById('speed');
const altEl = document.getElementById('alt');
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
  const [map, extras, measured, listed, detail, rooftops, sports] = await Promise.all([
    response.json(), optional('data/extras.json'), optional('data/heights.json'), optional('data/facades.json'), optional('data/detail.json'),
    optional('data/rooftops.json'), optional('data/sports.json'),
  ]);
  applyHeights(map.buildings, measured?.heights);
  const world = createWorld({ ...map, extras });
  // Tejados reales (color y forma) sacados de la ortofoto del IGN; sin el fichero, city.js usa azoteas de colores al azar.
  world.roofs = await optional('data/roofs.json');
  solidLandmarks(world);
  solidSites(world);
  solidPlaces(world);
  solidLiftArea(world);
  solidForts(world);
  solidCivic(world);
  solidAncient(world);
  solidOuter(world);
  solidHistoric(world);
  solidSports(world, sports);
  // El fichero anota también los edificios descartados, sin recorte.
  const facades = (listed ?? []).filter((f) => f.quad);
  const facadePlan = planFacades(world, facades, measured?.heights);
  // Donde hay una fachada modelada, la foto sobra.
  const unused = photoFree(world);
  const sanFrancisco = sanFranciscoBuildings(world);
  for (const i of sanFrancisco) {
    world.data.buildings[i].solid = true;
    unused.add(i);
  }
  for (const i of [...placeBuildings(world), ...fortBuildings(world), ...civicBuildings(world), ...ancientBuildings(world), ...outerBuildings(world), ...historicBuildings(world), ...sportsBuildings(world, sports)]) unused.add(i);
  for (const key of world.photoEdges) if (unused.has(Number(key.split(':')[0]))) world.photoEdges.delete(key);
  fillCredits(facades.filter((f) => !unused.has(f.building)));
  const monuments = buildMonuments(world);
  // world.industrial son los edificios que city.js no levanta. El Arsenal dibuja los suyos
  // antes de que se sumen las iglesias y el Consistorial.
  world.industrial = detail ? arsenalBuildings(world) : new Set();
  if (detail) scene.add(buildArsenal(world, detail));
  world.industrial = new Set([...world.industrial, ...landmarkBuildings(world), ...siteBuildings(world), ...placeBuildings(world), ...fortBuildings(world), ...civicBuildings(world), ...ancientBuildings(world), ...outerBuildings(world), ...historicBuildings(world), ...sportsBuildings(world, sports)]);
  for (const i of sanFrancisco) world.industrial.add(i);
  scene.add(buildSanFrancisco(world, sanFrancisco));
  scene.add(
    buildCity(world), buildPhotos(world, facadePlan.filter((p) => !unused.has(p.facade.building))),
    buildLandmarks(world), buildRooftops(world, rooftops ?? []), monuments, buildSeamarks(world), buildTunnels(world), buildBridges(world), buildGisbert(world), buildLiftArea(world), buildSites(world), buildPlaces(world), buildForts(world), buildCivic(world), buildAncient(world), buildOuter(world), buildHistoric(world), buildDetails(world, detail), buildStatues(world, detail), buildMemorials(world, detail), buildProps(world), buildSports(world, sports),
  );
  scene.add(buildMarkings(world, await optional('data/marks.json')));
  loadModels(world, monuments).then(creditModels).catch((error) => console.warn(error.message));

  const car = createCar(world.data.start);
  resetCar(world, car);
  const traffic = createTraffic(world);
  const people = createPedestrians(world);
  scene.add(traffic.group, people.group);
  // Después de todo lo sólido: las paradas se comprueban contra los obstáculos.
  const tours = createTours(world);
  scene.add(tours.group);
  const nav = createNavigation(world, { detail });
  scene.add(nav.group);
  let vehicle;
  let model;
  // Mancha en el suelo bajo el dron (la escena no usa mapas de sombras) y lo que ven el tráfico
  // y los peatones mientras vuela: un coche muy por encima de la calle.
  const shadow = airShadow();
  scene.add(shadow);
  const ghost = {};
  let roofScan;
  function choose(id) {
    if (!Object.hasOwn(VEHICLES, id) || id === vehicle) return;
    vehicle = id;
    if (model) scene.remove(model);
    model = vehicleModel(id);
    scene.add(model);
    car.spec = VEHICLES[id];
    // El dron despega de donde esté el coche; al dejarlo, el coche se posa donde quepa.
    if (car.spec.fly) {
      if (!car.air) takeOff(world, car);
      // Los modelos propios (torres, cúpulas) suben la azotea que debe respetar el dron: se miden por trozos.
      roofScan ??= createRoofScan(world, scene.children.filter((c) => c.isGroup && c.children.length <= 100 && ![traffic.group, people.group, tours.group, nav.group, model].includes(c)));
    } else if (car.air) land(world, car);
    document.body.dataset.mode = id;
    // Uno más grande puede no caber donde estaba el anterior.
    if (carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level, car.spec.bike)) resetCar(world, car);
    for (const button of document.querySelectorAll('[data-vehicle]')) button.setAttribute('aria-pressed', button.dataset.vehicle === id);
    try { localStorage.setItem('vehiculo', id); } catch { /* sin almacenamiento */ }
  }
  const reset = () => {
    resetCar(world, car);
    if (car.air) takeOff(world, car);
  };
  const cycle = () => {
    const ids = Object.keys(VEHICLES);
    choose(ids[(ids.indexOf(vehicle) + 1) % ids.length]);
  };
  for (const button of document.querySelectorAll('[data-vehicle]')) {
    button.addEventListener('click', () => { choose(button.dataset.vehicle); button.blur(); });
  }
  let saved;
  try { saved = localStorage.getItem('vehiculo'); } catch { /* sin almacenamiento */ }
  choose(pickVehicle(saved));

  const mini = document.getElementById('minimap');
  const mg = mini.getContext('2d');
  const SCALE = 0.9;
  const plan = createPlan(world, SCALE);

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
  // Interfaz oculta: solo la calle (y los créditos, que han de verse). Se recuerda entre visitas.
  const setClean = (on) => {
    document.body.classList.toggle('clean', on);
    try { localStorage.setItem('interfaz', on ? 'oculta' : 'visible'); } catch { /* sin almacenamiento */ }
  };
  const toggleClean = () => setClean(!document.body.classList.contains('clean'));
  try { if (localStorage.getItem('interfaz') === 'oculta') document.body.classList.add('clean'); } catch { /* sin almacenamiento */ }
  document.getElementById('ui-toggle').addEventListener('click', (e) => { toggleClean(); e.currentTarget.blur(); });
  addEventListener('keydown', (event) => {
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyR') reset();
    if (event.code === 'KeyC') farCamera = !farCamera;
    if (event.code === 'KeyM' && !event.repeat) toggleSound();
    if (event.code === 'KeyH' && !event.repeat) ring();
    if (event.code === 'KeyO' && !event.repeat && !/^(INPUT|TEXTAREA)$/.test(event.target?.tagName)) toggleClean();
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
    onReset: reset,
    onVehicle: cycle,
    onHorn: ring,
    onMap: () => nav.toggleMap(),
    onRoute: () => nav.cancel('Ruta cancelada.'),
    onStatus: (text) => { padEl.textContent = text; },
  });
  const input = () => {
    const keyboard = {
      throttle: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
      steer: held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
      handbrake: keys.has('Space'),
    };
    if (!car.air) return mergeInput(keyboard, pad.read());
    // Dron: Espacio o E suben, Shift o Q bajan (Ctrl+W cerraría la pestaña).
    return flightInput({ ...keyboard, rise: held('Space', 'KeyE'), fall: held('ShiftLeft', 'ShiftRight', 'KeyQ') }, pad.read());
  };

  const ground = (x, z) => Math.max(world.groundAt(x, z, car.tunnel, car.level), SEA_LIMIT) + 0.22;
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let first = true;

  // Cámara del dron: más lejos y más alta, y no atraviesa edificios ni terreno.
  const airEye = { x: 0, y: 0, z: 0 };
  function placeDroneCamera(dt) {
    const [back, up] = farCamera ? [26, 14] : car.spec.camera;
    droneCamera(world, car, back, up, airEye);
    eye.set(airEye.x, airEye.y, airEye.z);
    if (first) camera.position.copy(eye);
    else {
      camera.position.lerp(eye, 1 - Math.exp(-9 * dt));
      // El suavizado corta esquinas: si ha dejado la cámara dentro de algo, va directa a su sitio.
      if (inside(world, camera.position.x, camera.position.y, camera.position.z)) camera.position.copy(eye);
    }
    first = false;
    target.set(car.x + Math.sin(car.heading) * 6, car.air.y + 0.4, car.z + Math.cos(car.heading) * 6);
    camera.lookAt(target);
  }

  // Acerca la cámara si entre ella y el coche hay una fachada.
  function placeCamera(dt, y) {
    if (car.air) return placeDroneCamera(dt);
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
    mg.save();
    mg.fillStyle = '#1f6f8b';
    mg.fillRect(0, 0, mini.width, mini.height);
    mg.translate(mini.width / 2, mini.height / 2);
    plan.draw(mg, car.x, car.z, mini.width, mini.height);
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
    nav.drawMinimap(mg, car, SCALE);
  }

  function drawHud() {
    speedEl.textContent = Math.round(Math.abs(car.speed) * 3.6);
    // Altitud sobre lo que tenga debajo (suelo, mar o azotea); solo se ve con el dron.
    if (car.air) altEl.textContent = Math.round(car.air.agl);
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
    if (car.air) stepDrone(world, car, drive, dt);
    else stepCar(world, car, drive, dt);
    if (roofScan && !roofScan.done) roofScan.step(4);
    const seen = car.air ? Object.assign(ghost, car, { level: 1e4 }) : car;
    traffic.update(dt, seen, people.walkers);
    people.update(dt, seen, traffic.cars);
    sound.update(vehicle, car.speed, drive.throttle, car.spec.top, car.air ? Math.min(1, car.air.agl / car.spec.ceiling) : 0);
    tours.update(dt, car, vehicle);
    nav.update(dt, car, car.spec.top);
    ambient.update(dt, car);
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    if (car.air) {
      // El dron: inclinado al avanzar, con las hélices girando y su mancha en el suelo.
      const { y: height, agl, pitch, roll } = car.air;
      model.position.set(car.x, height, car.z);
      model.rotation.set(pitch, car.heading, roll);
      spinRotors(model, dt, 60 + (20 * Math.abs(car.speed)) / car.spec.top);
      shadow.visible = true;
      shadow.position.set(car.x, height - agl + 0.25, car.z);
      shadow.scale.setScalar(0.9 + Math.min(agl, 40) * 0.05);
      shadow.material.opacity = 0.4 * Math.max(0.1, 1 - agl / 60);
      placeCamera(dt, height);
      return;
    }
    shadow.visible = false;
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
    if (nav.open) { pad.read(); sound.update(vehicle, 0, 0, car.spec.top); requestAnimationFrame(frame); return; }
    update(dt);
    if (frames++ % 6 === 0) drawHud();
    drawMinimap();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  status.remove();
  requestAnimationFrame(frame);

  // Para pruebas desde la consola.
  window.__debug = { world, car, traffic, people, tours, nav, ambient, keys, sound, renderer, scene, camera, update, render: () => { drawHud(); drawMinimap(); renderer.render(scene, camera); }, frames: () => frames };
}

start().catch((error) => {
  console.error(error);
  status.textContent = error.message;
});
