import * as THREE from '../vendor/three.module.js';
import { buildElevations } from './elevations.js';

// Las fachadas detalladas se superponen a los volúmenes base de city.js.
export function facadeDistricts(world, plans) {
  const tiles = new Map();
  const group = new THREE.Group();
  group.name = 'Fachadas por barrios';
  for (const plan of plans) {
    for (const entry of plan) {
      const [x,z] = entry.building.p[0];
      const ix = Math.floor(x / 160), iz = Math.floor(z / 160);
      const key = ix + ',' + iz;
      if (!tiles.has(key)) tiles.set(key, { x: ix * 160 + 80, z: iz * 160 + 80, entries: [] });
      tiles.get(key).entries.push(entry);
    }
  }
  function update(position, radius, initial = false) {
    const queue = [];
    for (const tile of tiles.values()) {
      tile.distance = Math.hypot(tile.x - position.x, tile.z - position.z);
      if (tile.mesh) tile.mesh.visible = tile.distance < radius + 160;
      else if (tile.distance < radius + 120) queue.push(tile);
    }
    queue.sort((a,b) => a.distance - b.distance);
    for (const tile of queue) {
      tile.mesh = buildElevations(world, tile.entries, { tileSize: 112 });
      group.add(tile.mesh);
      if (!initial) break;
    }
  }
  update(world.data.start, 180, true);
  return { group, update };
}

function rainfall() {
  const points = new Float32Array(900 * 6);
  for (let i = 0; i < points.length; i += 6) {
    const x = Math.random() * 42 - 21, y = Math.random() * 24 - 8, z = Math.random() * 42 - 21;
    points.set([x,y,z, x+0.07,y-0.6,z], i);
  }
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: '#b2d8e6', transparent: true, opacity: 0.42, depthWrite: false,
  }));
  mesh.visible = false;
  mesh.frustumCulled = false;
  function fall(dt, position) {
    mesh.position.copy(position);
    for (let i = 1; i < points.length; i += 6) {
      points[i] -= dt * 19;
      if (points[i] < -8) points[i] += 24;
      points[i+3] = points[i] - 0.6;
    }
    attribute.needsUpdate = true;
  }
  return { mesh, fall };
}

export function createVisual({ renderer, scene, camera, daylight, city, furniture, traffic, people, districts }) {
  const rain = rainfall();
  scene.add(rain.mesh);
  const sun = scene.children.find(obj => obj.isDirectionalLight);
  scene.add(sun.target);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 1, far: 650 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.22;
  const vegetation = furniture.children.filter(m => m.isInstancedMesh && !m.name);
  for (const tree of vegetation) {
    tree.computeBoundingSphere();
    tree.castShadow = true;
  }
  const fogColor = new THREE.Color('#a2afb5');
  const seaSky = scene.getObjectByName('Cielo, sol y luna');
  const roads = city.userData.roads;
  const windows = city.userData.windows;
  let quality = 'auto', weather = 'clear', time = 0, count = 0, level, distance, slow = 0;
  const mobile = matchMedia('(pointer:coarse)').matches;
  function apply(value) {
    level = value;
    distance = [700, 1100, 1500][level];
    const ratio = Math.min(devicePixelRatio, [0.8, 1.15, 1.5][level]);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    camera.far = distance + 100;
    camera.updateProjectionMatrix();
    traffic.setDensity([0.48, 0.78, 1][level]);
    people.setDensity([0.55, 0.82, 1][level]);
    renderer.shadowMap.enabled = level === 2;
    sun.castShadow = level === 2;
    if (!sun.castShadow) sun.target.position.set(0,0,0);
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    rain.mesh.geometry.setDrawRange(0, [500, 1100, 1800][level]);
  }
  const initial = mobile || navigator.deviceMemory <= 4 ? 0 : 1;
  apply(initial);
  function setQuality(value) {
    quality = value;
    apply(value === 'auto' ? initial : ['low','medium','high'].indexOf(value));
    time = count = 0;
  }
  function setWeather(value) {
    weather = value;
    roads.color.set(value === 'rain' ? '#889ab0' : '#ffffff');
    roads.shininess = value === 'rain' ? 42 : 0;
    roads.specular.set(value === 'rain' ? '#728091' : '#000000');
  }
  function update(dt, car) {
    const pos = camera.position;
    if (quality === 'auto' && dt > 0 && dt < 0.45) {
      time += dt;
      count++;
      if (time >= 5) {
        const rate = count / time;
        if (rate < 26 && level > 0) apply(level - 1);
        else if (rate > 52 && level === 0) apply(1);
        count = time = 0;
      }
    }
    slow -= dt;
    if (slow <= 0) {
      slow = 0.16;
      for (const mesh of vegetation) {
        const sphere = mesh.boundingSphere;
        mesh.visible = pos.distanceTo(sphere.center) < sphere.radius + distance * 0.6;
      }
      if (level === 2) renderer.shadowMap.needsUpdate = true;
    }
    districts.update(pos, [250, 410, 620][level]);
    if (level === 2) {
      sun.target.position.copy(pos);
      sun.position.copy(daylight.state.sunDirection).multiplyScalar(400).add(pos);
    }
    windows.emissiveIntensity = 0.8 * (1 - daylight.state.day);
    const cloudy = weather !== 'clear';
    scene.fog.near = weather === 'fog' ? 12 : cloudy ? 90 : distance * 0.23;
    scene.fog.far = weather === 'fog' ? 205 : cloudy ? distance * 0.65 : distance;
    seaSky.material.uniforms.cloudCover.value = cloudy ? (weather === 'cloud' ? 0.64 : 0.91) : 0;
    seaSky.material.uniforms.cloudTime.value += dt;
    if (cloudy) {
      sun.intensity *= 0.42;
      daylight.state.horizon.lerp(fogColor, 0.48 * daylight.state.day);
      daylight.state.zenith.lerp(fogColor, 0.58 * daylight.state.day);
      scene.fog.color.copy(daylight.state.horizon);
    }
    rain.mesh.visible = weather === 'rain' && !car.tunnel;
    if (rain.mesh.visible) rain.fall(dt, pos);
  }
  return { update, setQuality, setWeather, get quality() { return quality; } };
}
