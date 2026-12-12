import * as THREE from '../vendor/three.module.js';
import { boatBlocked } from './boat.js';

// Itinerarios preparados en aguas abiertas del puerto y la dársena. Se vuelven a
// comprobar con el relieve y los barcos amarrados al construir, por si cambia el mapa.
export const MARINE_ROUTES = [
  [[-100, 600], [350, 610], [700, 650], [860, 800], [820, 1000], [600, 1120], [320, 1110], [80, 1000], [-100, 850]],
  [[150, 1280], [350, 1300], [600, 1320], [750, 1400], [650, 1480], [400, 1460], [150, 1400]],
];

const SPECIES = [
  { length: 10, beam: 3.2, speed: 2.4, hull: '#e8e4d7', cabin: '#fbf7e9' },
  { length: 14, beam: 4.1, speed: 2.8, hull: '#355f71', cabin: '#e9e3ce' },
  { length: 8.5, beam: 2.7, speed: 2.1, hull: '#a94e45', cabin: '#f0e2d0' },
];
const HALF = (spec) => [spec.beam / 2 + 0.3, spec.length / 2 + 1.5];

function safeRoute(world, points, half) {
  const lengths = [];
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const heading = Math.atan2(dx, dz);
    // Sample at 4 m spacing so hull and shoreline clearances are verified between marks.
    for (let n = 0; n <= Math.ceil(length / 4); n++) {
      const t = n / Math.ceil(length / 4 || 1);
      if (boatBlocked(world, a[0] + dx * t, a[1] + dz * t, heading, half)) return null;
    }
    lengths.push(length);
    total += length;
  }
  return { points, lengths, total };
}

function locate(route, distance) {
  let offset = ((distance % route.total) + route.total) % route.total;
  for (let i = 0; i < route.lengths.length; i++) {
    const length = route.lengths[i];
    if (offset <= length) {
      const a = route.points[i], b = route.points[(i + 1) % route.points.length];
      const t = offset / length;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    offset -= length;
  }
  return { x: route.points[0][0], z: route.points[0][1], heading: 0 };
}

function makeBoat(spec, sea) {
  const group = new THREE.Group();
  group.name = 'Barco de tráfico marítimo';
  const points = [
    [-spec.beam * 0.5, -spec.length * 0.5], [spec.beam * 0.5, -spec.length * 0.5],
    [spec.beam * 0.5, spec.length * 0.12], [spec.beam * 0.31, spec.length * 0.39],
    [0, spec.length * 0.5], [-spec.beam * 0.31, spec.length * 0.39], [-spec.beam * 0.5, spec.length * 0.12],
  ];
  const vertices = [];
  const faces = [];
  for (const [x, z] of points) vertices.push(x, -0.22, z);
  vertices.push(0, 0.08, 0);
  const center = points.length;
  for (let i = 0; i < points.length; i++) faces.push(center, i, (i + 1) % points.length);
  const hullGeometry = new THREE.BufferGeometry();
  hullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  hullGeometry.setIndex(faces);
  hullGeometry.computeVertexNormals();
  group.add(new THREE.Mesh(hullGeometry, new THREE.MeshLambertMaterial({ color: spec.hull, side: THREE.DoubleSide })));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.65, 0.12, spec.length * 0.47), new THREE.MeshLambertMaterial({ color: '#b7a481' }));
  deck.position.set(0, -0.015, -spec.length * 0.04);
  group.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.52, 0.55, spec.length * 0.28), new THREE.MeshLambertMaterial({ color: spec.cabin }));
  cabin.position.set(0, 0.3, -spec.length * 0.12);
  group.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.48, 0.22, 0.055), new THREE.MeshBasicMaterial({ color: '#294554' }));
  glass.position.set(0, 0.34, spec.length * 0.025);
  group.add(glass);

  const capacity = 24;
  const position = new THREE.BufferAttribute(new Float32Array(capacity * 12 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(new Float32Array(capacity * 12 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  const wake = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  wake.name = 'Estela de tráfico marítimo';
  wake.frustumCulled = false;
  wake.renderOrder = 21;
  group.add(wake);
  const trail = [];
  let age = 0;
  let last = null;
  return {
    group,
    wake,
    place(pose, dt) {
      age += dt;
      group.position.set(pose.x, sea.heightAt(pose.x, pose.z) + 0.08, pose.z);
      group.rotation.y = pose.heading;
      if (last == null || Math.hypot(pose.x - last.x, pose.z - last.z) > 2.5) {
        trail.push({ x: pose.x, z: pose.z, heading: pose.heading, time: age });
        last = pose;
      }
      while (trail.length > capacity || (trail.length && age - trail[0].time > 8)) trail.shift();
      let n = 0;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        for (const side of [-1, 1]) {
          const point = (sample, outer) => {
            const t = age - sample.time;
            const width = side * (0.28 + t * (outer ? 0.52 : 0.11));
            const x = sample.x + Math.cos(sample.heading) * width - Math.sin(sample.heading) * 2.4;
            const z = sample.z - Math.sin(sample.heading) * width - Math.cos(sample.heading) * 2.4;
            return { x, z, alpha: 0.36 * Math.max(0, 1 - t / 8) * (outer ? 0.14 : 1) };
          };
          const put = (p) => {
            position.setXYZ(n, p.x, sea.heightAt(p.x, p.z) + 0.04, p.z);
            color.setXYZW(n++, 0.72, 0.9, 0.94, p.alpha);
          };
          const ai = point(a, false), bi = point(b, false), bo = point(b, true), ao = point(a, true);
          put(ai); put(bi); put(bo); put(ai); put(bo); put(ao);
        }
      }
      geometry.setDrawRange(0, n);
      wake.visible = n > 0;
      if (wake.visible) { position.needsUpdate = true; color.needsUpdate = true; }
    },
  };
}

/** Small moving vessels on checked harbour routes, with lightweight animated wakes. */
export function createMarine(world, sea) {
  const group = new THREE.Group();
  group.name = 'Tráfico marítimo';
  const boats = [];
  for (let i = 0; i < MARINE_ROUTES.length; i++) {
    const spec = SPECIES[i % SPECIES.length];
    const route = safeRoute(world, MARINE_ROUTES[i], HALF(spec));
    if (!route) continue;
    const model = makeBoat(spec, sea);
    group.add(model.group);
    group.add(model.wake);
    boats.push({ model, route, speed: spec.speed, distance: i * route.total / 2.7 });
  }
  return {
    group,
    routes: boats.map(({ route }) => route.points),
    update(dt) {
      const step = Math.max(0, Math.min(0.1, dt));
      for (const boat of boats) {
        boat.distance += boat.speed * step;
        boat.model.place(locate(boat.route, boat.distance), step);
      }
    },
  };
}
