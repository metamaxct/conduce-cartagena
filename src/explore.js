import * as THREE from '../vendor/three.module.js';
import { carBlocked, createCar, resetCar } from './world.js';
import { driveOffset } from './markings.js';
import { launchBoat } from './boat.js';
import { takeOff, airBlocked } from './drone.js';
import { VEHICLES, TURBO_DRONE } from './vehicles.js';

const byId = (id) => document.getElementById(id);
const slot = 'cartagena-partida-v1';
const parked = (car) => ({ x: car.x, z: car.z, heading: car.heading, level: car.level,
  tunnel: car.tunnel?.n, y: car.air?.y });

export function createExplorer({ world, scene, camera, renderer, daylight, car, keys, tours, nav,
  traffic, auto, guide, choose, current, resetCamera, getModel, visual }) {
  const panel = byId('options');
  const feedback = byId('feedback');
  const destination = byId('destination');
  const info = byId('drive-info');
  const board = byId('dashboard');
  const mirror = byId('mirror');
  const context = mirror.getContext('2d');
  const rear = new THREE.PerspectiveCamera(78, mirror.width / mirror.height, 0.3, 340);
  const target = new THREE.WebGLRenderTarget(mirror.width, mirror.height);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const pixels = new Uint8Array(mirror.width * mirror.height * 4);
  const reflected = context.createImageData(mirror.width, mirror.height);
  const speeds = new Map(scene.getObjectByName('marcas viales').userData.plan.paths.map(p => [p.road, p.speed]));
  let walking = false, interior = false, photo = false, previousClean = false;
  let previousLocation, nextCheck = 0, lastMirror = 0, violations = 0, warning = '';
  let redTime = 0;
  let yaw = 0, pitch = 0, pointer;
  const realism = byId('realism');
  const places = [...guide.places];
  for (const [index, sight] of places.entries()) destination.add(new Option(sight.name, index));
  for (const item of world.data.landmarks) {
    if (!item.n || places.some(p => p.name === item.n)) continue;
    destination.add(new Option(item.n, places.length));
    places.push(item);
  }

  function close() {
    keys.clear();
    panel.close();
  }
  function open() {
    if (photo || nav.open || document.querySelector('dialog[open]')) return;
    feedback.textContent = '';
    keys.clear();
    const ground = !car.air && !car.spec.water;
    byId('walk').disabled = !ground;
    byId('walk').textContent = walking ? 'Volver al vehículo' : 'Bajar del vehículo';
    byId('cockpit').textContent = interior ? 'Tercera persona' : 'Primera persona';
    panel.showModal();
  }
  byId('explore').onclick = open;
  byId('return-game').onclick = close;
  panel.onclose = () => keys.clear();
  byId('fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      close();
    } catch { feedback.textContent = 'Este navegador no permite la pantalla completa.'; }
  };
  byId('weather').onchange = e => visual.setWeather(e.target.value);
  byId('quality').onchange = e => visual.setQuality(e.target.value);
  byId('quality').value = visual.quality;
  realism.onchange = () => { violations = 0; warning = ''; info.hidden = true; };

  const avatar = new THREE.Group();
  avatar.name = 'Visitante a pie';
  avatar.visible = false;
  scene.add(avatar);
  const limb = (color,w,h,d,x,y,z) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w,h,d).translate(0,-h/2,0), new THREE.MeshLambertMaterial({color}));
    piece.position.set(x,y,z);
    piece.castShadow = true;
    avatar.add(piece);
    return piece;
  };
  limb('#429b98',.40,.58,.24,0,1.43,0);
  limb('#c88f69',.24,.31,.23,0,1.72,0);
  limb('#342a2b',.26,.14,.26,0,1.77,-.01);
  limb('#a5522c',.34,.4,.15,0,1.39,-.17);
  limb('#e1974b',.29,.13,.06,0,1.15,-.26);
  const limbs = [-1,1].map(side=>[
    limb('#2c4157',.16,.83,.19,side*.11,.87,0),
    limb('#c88f69',.12,.62,.14,side*.267,1.41,0),
  ]);
  let stride = 0;
  function walkView(y,dt) {
    if (interior) { view(y); return; }
    avatar.position.set(car.x,y,car.z);
    avatar.rotation.y = car.heading;
    stride += dt*car.speed*4.4;
    const swing = Math.sin(stride)*Math.min(.57,Math.abs(car.speed)*.27);
    limbs.forEach(([leg,arm],i)=>{leg.rotation.x = i ? swing : -swing; arm.rotation.x = -leg.rotation.x*.72;});
  }
  function setInterior(value) {
    interior = value;
    board.hidden = !value || walking || !!car.air || !!car.spec.water;
    getModel().visible = walking || !value;
    avatar.visible = walking && !value;
    byId('snap').hidden = !value;
    byId('switch-view').textContent = value ? '3ª persona · V' : '1ª persona · V';
    resetCamera();
  }
  function toggleView() { if (!photo && !nav.open && !panel.open) setInterior(!interior); }
  byId('switch-view').onclick = toggleView;
  function stopWalking() {
    if (!walking) return;
    walking = false;
    Object.assign(car, previousLocation);
    previousLocation = null;
    setInterior(false);
  }
  function walk() {
    if (walking) { stopWalking(); close(); return; }
    if (car.air || car.spec.water) return;
    const player = { name: 'Peatón', walking: true, half: [0.26, 0.28], camera:[3.8,2.1], top: 2.8, reverse: 1.8, lean: 0 };
    for (const sign of [-1, 1]) {
      const offset = (car.spec.half[0] + 0.65) * sign;
      const x = car.x + offset * Math.cos(car.heading);
      const z = car.z - offset * Math.sin(car.heading);
      if (carBlocked(world, x, z, car.heading, player.half, car.tunnel, car.level)) continue;
      setInterior(false);
      previousLocation = { ...car, speed: 0, vx: 0, vz: 0, turning: 0 };
      getModel().position.set(car.x, world.groundAt(car.x,car.z,car.tunnel,car.level) + 0.22, car.z);
      Object.assign(car, { x, z, spec: player, speed: 0, vx: 0, vz: 0, turning: 0 });
      walking = true;
      auto.stop();
      guide.cancel();
      setInterior(false);
      tours.stop();
      nav.cancel();
      close();
      return;
    }
    feedback.textContent = 'Acércate a una zona con sitio para bajar.';
  }
  byId('walk').onclick = walk;
  byId('cockpit').onclick = () => { setInterior(!interior); close(); };
  function stepWalk(drive, dt) {
    car.heading += drive.steer * 2.25 * dt;
    const speed = drive.throttle * (drive.throttle < 0 ? 1.8 : 2.8);
    const x = car.x + Math.sin(car.heading) * speed * dt;
    const z = car.z + Math.cos(car.heading) * speed * dt;
    const tunnel = world.tunnelAt(car.tunnel, car.x, car.z, x, z);
    const dx = x - previousLocation.x, dz = z - previousLocation.z;
    const fx = Math.sin(previousLocation.heading), fz = Math.cos(previousLocation.heading);
    const touchesCar = Math.abs(dx*fx + dz*fz) < previousLocation.spec.half[1] + 0.2 &&
      Math.abs(dx*fz - dz*fx) < previousLocation.spec.half[0] + 0.2;
    if (touchesCar || carBlocked(world, x, z, car.heading, car.spec.half, tunnel, car.level)) { car.speed = 0; return; }
    Object.assign(car, { x, z, tunnel, speed, level: world.groundAt(x, z, tunnel, car.level) });
  }
  function leaveModes() {
    stopWalking();
    setInterior(false);
  }
  function moveTo(position, id) {
    nav.cancel();
    tours.stop();
    choose(id);
    auto.stop();
    guide.cancel();
    const tunnel = position.tunnel && world.tunnels.find(t => t.n === position.tunnel);
    Object.assign(car, createCar(position, car.spec), { air: null, level: position.level, tunnel: tunnel || null });
    if (car.spec.water) launchBoat(world, car, { x: position.x, z: position.z, heading: position.heading });
    else if (car.spec.fly) {
      takeOff(world, car);
      if (Number.isFinite(position.y) && position.y > car.air.y && !airBlocked(world, car.x, car.z, position.y)) {
        car.air.y = Math.min(position.y, car.air.y + car.spec.ceiling - car.air.agl);
      }
    } else if (carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level, car.spec.bike)) {
      resetCar(world, car);
    }
    resetCamera();
    close();
  }
  byId('travel').onclick = () => {
    const place = places[destination.value];
    const road = nav.graph.nearest(place.x, place.z, { tunnel: false });
    if (!road) { feedback.textContent = 'No hay un acceso próximo por tierra.'; return; }
    const { a, b } = road.edge;
    const heading = Math.atan2(nav.graph.X[b] - nav.graph.X[a], nav.graph.Z[b] - nav.graph.Z[a]);
    const offset = road.edge.road ? driveOffset(road.edge.road) : 0;
    const position = { x: road.x - Math.cos(heading) * offset, z: road.z + Math.sin(heading) * offset, heading };
    moveTo(position, car.air || car.spec.water ? 'coche' : current());
  };
  byId('save-game').onclick = () => {
    try {
      const position = parked(walking ? previousLocation : car);
      localStorage.setItem(slot, JSON.stringify({ position, id: current(), hour: daylight.hour, weather: byId('weather').value }));
      feedback.textContent = walking ? 'Partida guardada junto al vehículo.' : 'Partida guardada en este navegador.';
    } catch { feedback.textContent = 'El navegador ha bloqueado el guardado.'; }
  };
  byId('load-game').onclick = loadGame;
  function loadGame() {
    try {
      const { position, id, hour, weather } = JSON.parse(localStorage.getItem(slot));
      if (![...byId('weather').options].some(option => option.value === weather) ||
          ![position.x, position.z, position.heading, hour].every(Number.isFinite) ||
          !(Object.hasOwn(VEHICLES, id) || id === TURBO_DRONE.id) ||
          !world.data.limits.some(([a,b,c,d]) => position.x >= a && position.x <= b && position.z >= c && position.z <= d)) throw Error();
      daylight.setHour(hour);
      byId('weather').value = weather;
      visual.setWeather(weather);
      moveTo(position, id);
      if (id === 'tuktuk') auto.start(car);
      return true;
    } catch { feedback.textContent = 'No hay una partida válida guardada.'; return false; }
  }

  function setPhoto(value) {
    photo = value;
    keys.clear();
    pointer = null;
    byId('photo-tools').hidden = !value;
    document.body.classList.toggle('photograph', value);
    if (value) {
      previousClean = document.body.classList.contains('clean');
      const angles = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      yaw = angles.y;
      pitch = angles.x;
      byId('lens').value = camera.fov;
      close();
    } else {
      camera.fov = 62;
      camera.updateProjectionMatrix();
      resetCamera();
    }
    document.body.classList.toggle('clean', value || previousClean);
  }
  byId('photo').onclick = () => setPhoto(true);
  byId('exit-photo').onclick = () => setPhoto(false);
  byId('lens').oninput = e => { camera.fov = +e.target.value; camera.updateProjectionMatrix(); };
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => {
    if (photo) { pointer = e; canvas.setPointerCapture(e.pointerId); }
  });
  canvas.addEventListener('pointermove', e => {
    if (pointer?.pointerId !== e.pointerId) return;
    yaw -= (e.clientX - pointer.clientX) * 0.004;
    pitch = THREE.MathUtils.clamp(pitch - (e.clientY - pointer.clientY) * 0.004, -1.55, 1.55);
    pointer = e;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  function capture() {
    if (nav.open || panel.open) return;
    const markers = guide.group.visible;
    guide.group.visible = false;
    renderer.render(scene, camera);
    guide.group.visible = markers;
    canvas.toBlob(blob => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'Cartagena Virtual.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    });
  }
  byId('capture').onclick = byId('snap').onclick = capture;
  function flyCamera(dt) {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    const move = (a,b) => (Number(keys.has(a)) - Number(keys.has(b))) * dt * 13;
    camera.translateX(move('KeyD','KeyA'));
    camera.translateZ(move('KeyS','KeyW'));
    camera.position.y += move('KeyE','KeyQ');
    const p = camera.position;
    p.y = Math.max(p.y, world.heightAt(p.x,p.z) + 0.6);
  }

  function view(y) {
    const dx = Math.sin(car.heading), dz = Math.cos(car.heading);
    const height = walking ? 1.64 : car.air ? 0 : car.spec.water ? 1.65 : 1.32;
    camera.position.set(car.x, y + height, car.z);
    camera.lookAt(car.x + dx * 12, y + height - (car.air ? 4 : 0.65), car.z + dz * 12);
    if (auto.current?.centre) {
      const [x,z] = auto.current.centre;
      camera.lookAt(x,world.heightAt(x,z)+6,z);
    }
    if (board.hidden) return;
    const speed = Math.round(Math.abs(car.speed) * 3.6) + ' km/h';
    if (byId('instruments').textContent !== speed) byId('instruments').textContent = speed;
    board.style.setProperty('--steering', (-car.turning * 0.6) + 'rad');
    if (performance.now() - lastMirror < 120) return;
    lastMirror = performance.now();
    rear.position.copy(camera.position);
    rear.lookAt(car.x - dx * 12, y + height - 1, car.z - dz * 12);
    renderer.setRenderTarget(target);
    renderer.render(scene, rear);
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(target, 0, 0, mirror.width, mirror.height, pixels);
    for (let i = 0; i < pixels.length; i += 4) {
      const j = pixels.length - 4 - i;
      reflected.data[j] = pixels[i];
      reflected.data[j+1] = pixels[i+1];
      reflected.data[j+2] = pixels[i+2];
      reflected.data[j+3] = 255;
    }
    context.putImageData(reflected, 0, 0);
  }
  function check(dt) {
    redTime = Math.max(0, redTime - dt);
    if (traffic.redViolation(car) && realism.checked && !walking) {
      redTime = 2.5;
      violations++;
    }
    nextCheck -= dt;
    if (nextCheck > 0) return;
    nextCheck = 0.3;
    info.hidden = !realism.checked || walking || !!car.air || !!car.spec.water || auto.active;
    if (info.hidden) return;
    const closest = world.nearestRoad(car.x, car.z, 1);
    const near = closest && closest.d <= closest.road.w / 2 + 0.5 ? closest : null;
    const limit = speeds.get(near?.road);
    const wrong = near?.road.o && car.speed * Math.cos(car.heading - near.angle) < -1;
    const reason = wrong ? 'Sentido contrario' :
      limit && car.speed * 3.6 > limit + 1 ? 'Exceso de velocidad' : '';
    if (reason && reason !== warning) violations++;
    warning = reason;
    info.textContent = [limit && limit + ' km/h', redTime ? 'Semáforo en rojo' : reason, 'Infracciones ' + violations].filter(Boolean).join(' · ');
  }
  return { open, loadGame, hasSave() {
      try { return !!localStorage.getItem(slot); } catch { return false; }
    }, leaveModes, stepWalk, walkView, toggleView, capture, check, view, flyCamera, stopWalking,
    get paused() { return panel.open; }, get photo() { return photo; },
    get walking() { return walking; }, get interior() { return interior; },
    exitPhoto: () => setPhoto(false) };
}
