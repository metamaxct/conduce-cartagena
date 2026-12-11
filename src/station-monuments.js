import * as THREE from '../vendor/three.module.js';
import { arch, beam, box, cap, disc, fan, frame, lathe, mesher, noise, quad, shade, slab, wall } from './landmarks-kit.js';
import { monumentTurn } from './map-edits.js';
import { STATION_MONUMENTS } from './station-plan.js';

const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const BRONZE = '#687467';
const DARK = '#252729';
const BRASS = '#be9a51';
const STONE = '#d1c5ad';

const mesh = (m, material = MATERIAL) => new THREE.Mesh(m.geometry().deleteAttribute('uv'), material);
const ellipse = (x, z, rx, rz, segments = 48) => Array.from({ length: segments }, (_, i) => {
  const a = i * Math.PI * 2 / segments;
  return [x + rx * Math.cos(a), z + rz * Math.sin(a)];
});

function drum(m, f, s0, s1, y, radius, color, segments = 14) {
  const ring = (s) => Array.from({ length: segments }, (_, i) => {
    const a = i * Math.PI * 2 / segments;
    return f.at(s, y + Math.sin(a) * radius, Math.cos(a) * radius);
  });
  const a = ring(s0), b = ring(s1);
  for (let i = 0; i < segments; i++) quad(m, a[i], b[i], b[(i + 1) % segments], a[(i + 1) % segments], color);
  fan(m, a, color);
  fan(m, b, color);
}

function wheel(m, f, s, y, side, radius, spoked) {
  const t = Math.abs(side);
  const f2 = side > 0 ? f : frame([0, 0], f.along, f.out.map((v) => -v));
  const width = spoked ? 0.075 : 0.15;
  arch(m, f2, s, y, radius * (spoked ? 0.86 : 0.61), radius, t - width, t + width, DARK, spoked ? 18 : 14, true);
  if (spoked) {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      beam(m, f2.at(s, y, t), f2.at(s + radius * 0.92 * Math.cos(a), y + radius * 0.92 * Math.sin(a), t), 0.022, BRASS);
    }
    disc(m, f2, s, y, 0.16, t + width + 0.004, '#99423b', 12);
  } else {
    disc(m, f2, s, y, radius * 0.65, t + width + 0.004, '#adb3b1', 14);
    disc(m, f2, s, y, radius * 0.38, t + width + 0.008, '#d0d2c8', 12);
  }
}

function locomovil(world, site) {
  const group = new THREE.Group();
  const base = mesher(), engine = mesher();
  const f = frame([0, 0], [0, 1], [-1, 0]);
  const y = world.heightAt(site.x, site.z) + 0.23;
  const gravel = (r) => ellipse(site.x, site.z, 11.0 * r, 13.95 * r)
    .map(([x, z]) => [x, world.heightAt(x, z) + 0.19, z]);
  let inner = gravel(0);
  for (let r = 1; r <= 7; r++) {
    const outer = gravel(r / 7);
    for (let i = 0; i < outer.length; i++) {
      const next = (i + 1) % outer.length;
      const color = shade('#92948a', 0.97 + 0.065 * noise(i, r));
      if (r === 1) base.tri(inner[i], outer[i], outer[next], color);
      else quad(base, inner[i], outer[i], outer[next], inner[next], color);
    }
    inner = outer;
  }
  for (let s = -3.1; s <= 3.2; s += 0.69) box(engine, f, s - 0.12, s + 0.12, -0.08, 0.06, -1.32, 1.32, '#6d5744');
  for (const t of [-0.92, 0.92]) box(engine, f, -3.27, 3.30, 0.02, 0.17, t - 0.055, t + 0.055, '#81868a');
  box(engine, f, -1.95, 1.72, 0.31, 0.58, -0.65, 0.65, '#303235');
  drum(engine, f, -1.68, 1.31, 1.22, 0.62, '#26282a');
  for (const s of [-1.57, -0.63, 0.12, 0.93]) drum(engine, f, s - 0.047, s + 0.047, 1.22, 0.642, '#3c3b39');
  drum(engine, f, 1.32, 1.55, 1.21, 0.59, DARK);
  drum(engine, f, 1.55, 1.58, 1.20, 0.34, '#3c3a36');
  box(engine, f, -1.88, -1.13, 0.45, 1.82, -0.60, 0.60, '#27292a');
  for (const [s, r, h] of [[-1.42, 0.16, 2.67], [0.14, 0.14, 2.10], [0.73, 0.095, 2.15]]) {
    const [x, , z] = f.at(s, 0, 0);
    lathe(engine, x, z, [[r * 1.30, 1.73], [r, 1.81], [r * 0.85, h - 0.12], [r * 1.3, h - 0.07], [r * 1.3, h]], 14, s < 0 ? DARK : BRASS);
  }
  for (const side of [-1, 1]) {
    wheel(engine, f, -1.20, 0.94, side * 0.92, 0.77, true);
    wheel(engine, f, 1.09, 0.72, side * 0.92, 0.55, true);
    beam(engine, f.at(-1.18, 0.91, side * 0.61), f.at(1.09, 0.72, side * 0.61), 0.047, '#a34739');
    beam(engine, f.at(-1.23, 1.68, side * 0.43), f.at(0.94, 1.68, side * 0.43), 0.028, BRASS);
  }
  wheel(engine, f, -1.20, 1.79, 0.54, 0.58, true);
  const engineMesh = mesh(engine);
  engineMesh.position.set(site.x, y, site.z);
  engineMesh.rotation.y = monumentTurn(world, site.id, site.turn);
  group.add(mesh(base), engineMesh);
  world.addObstacle(site.x, site.z, 2.65);
  return group;
}

function seat600(world, site) {
  const group = new THREE.Group();
  const isle = mesher(), car = mesher();
  const y = world.heightAt(site.x, site.z) + 0.22;
  const [x, z] = [site.x, site.z];
  const f = frame([0, 0], [0, 1], [-1, 0]);
  cap(isle, ellipse(x, z, 10.1, 10.5), y, '#a69d87');
  cap(isle, ellipse(x, z, 6.72, 7.19), y + 0.055, '#777953');
  for (const [s, t] of [[-1.23, -0.43], [-1.2, 0.43], [1.22, -0.43], [1.22, 0.43]]) {
    box(car, f, s - 0.26, s + 0.26, -0.55, 0.0, t - 0.22, t + 0.22, '#77736b');
  }
  const red = '#a3423e';
  const chrome = '#c4c6bf';
  const glass = '#67777c';
  const contour = [[-1.62, 0.40], [-1.65, 0.72], [-1.46, 0.95], [-1.18, 1.14], [-0.83, 1.39],
    [-0.56, 1.50], [0.30, 1.50], [0.62, 1.35], [0.86, 1.02], [1.29, 0.91],
    [1.56, 0.77], [1.64, 0.52], [1.56, 0.38], [1.23, 0.40], [1.07, 0.62],
    [0.83, 0.63], [0.65, 0.39], [-0.66, 0.39], [-0.83, 0.62], [-1.12, 0.63], [-1.31, 0.39]];
  slab(car, f, contour, -0.65, 0.65, red);
  for (const dir of [-1, 1]) {
    const side = frame([0, 0], f.along, f.out.map((v) => v * dir));
    const windows = [
      [[-1.10, 0.98], [-0.81, 1.28], [-0.66, 1.38], [-0.35, 1.40], [-0.35, 0.98]],
      [[-0.26, 0.98], [-0.26, 1.40], [0.24, 1.40], [0.50, 1.28], [0.71, 0.98]],
    ];
    for (const ring of windows) {
      slab(car, side, ring, 0.650, 0.659, chrome);
      const centre = ring.reduce(([x, y], [a, b]) => [x + a / ring.length, y + b / ring.length], [0, 0]);
      slab(car, side, ring.map(([x, y]) => [centre[0] + (x - centre[0]) * 0.91, centre[1] + (y - centre[1]) * 0.88]), 0.658, 0.662, glass);
    }
    for (const s of [-0.99, 0.95]) wheel(car, f, s, 0.29, dir * 0.575, 0.283, false);
    wall(car, side, -1.51, 1.43, 0.888, 0.916, '#bdafa3', 0.656);
    wall(car, side, -0.18, -0.015, 0.815, 0.849, chrome, 0.667);
    const lamp = frame([0, 0], f.out, f.along);
    disc(car, lamp, dir * 0.47, 0.75, 0.15, 1.535, chrome, 12);
    disc(car, lamp, dir * 0.47, 0.75, 0.113, 1.541, '#e8d7af', 12);
  }
  for (const profile of [[[0.38, 1.476], [0.62, 1.365], [0.82, 1.093]], [[-0.68, 1.465], [-0.83, 1.405], [-1.17, 1.168]]]) {
    for (let i = 1; i < profile.length; i++) {
      const [a, b] = [profile[i - 1], profile[i]];
      quad(car, f.at(...a, -0.54), f.at(...a, 0.54), f.at(...b, 0.54), f.at(...b, -0.54), glass);
    }
  }
  for (const s of [-1.63, 1.63]) box(car, f, s - 0.055, s + 0.055, 0.43, 0.50, -0.65, 0.65, chrome);
  box(car, f, 1.642, 1.655, 0.54, 0.66, -0.23, 0.23, '#d3c9b5');
  const body = mesh(car);
  body.position.set(x, y + 0.47, z);
  body.rotation.y = monumentTurn(world, site.id, site.turn);
  group.add(mesh(isle), body);
  world.addObstacle(x, z, 2.0);
  return group;
}

function stoneRim(m, ring, y, top, color) {
  ring.forEach(([x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    quad(m, [x, y, z], [a, y, b], [a, top, b], [x, top, z], color);
  });
}

function modelFigure(m, f, y, pose, height, color = BRONZE) {
  const at = ([s, h, t]) => new THREE.Vector3(...f.at(s * height, y + h * height, t * height));
  const connect = (a, b, r0, r1) => {
    const axis = new THREE.Vector3().subVectors(b, a).normalize();
    const u = new THREE.Vector3(f.along[0], 0, f.along[1]).cross(axis).normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const sides = 8;
    const ring = (centre, radius) => Array.from({ length: sides }, (_, i) => {
      const angle = i * Math.PI * 2 / sides;
      return centre.clone().addScaledVector(u, Math.cos(angle) * radius * height)
        .addScaledVector(v, Math.sin(angle) * radius * height).toArray();
    });
    const start = ring(a, r0), end = ring(b, r1);
    for (let i = 0; i < sides; i++) quad(m, start[i], start[(i + 1) % sides], end[(i + 1) % sides], end[i], color);
    fan(m, start, color);
    fan(m, end, color);
  };
  const [hip, neck, head, ...limbs] = pose.map(at);
  connect(hip, neck, 0.114, 0.087);
  connect(neck, head, 0.041, 0.053);
  lathe(m, head.x, head.z, [[0, -0.084], [0.062, -0.045], [0.077, 0.014], [0.060, 0.066], [0, 0.086]]
    .map(([r, h]) => [r * height, head.y + h * height]), 9, color);
  for (let i = 0; i < limbs.length; i += 3) {
    const start = limbs[i], elbow = limbs[i + 1], end = limbs[i + 2], leg = i < 6;
    connect(start, elbow, leg ? 0.056 : 0.035, leg ? 0.044 : 0.029);
    connect(elbow, end, leg ? 0.045 : 0.030, leg ? 0.027 : 0.019);
  }
}

const SWIMMERS = [
  // Cadera, cuello, cabeza. Cada extremidad va del hombro o la cadera a la mano o al pie.
  [[0,.51,0],[0,.84,.025],[0,.94,.03], [-.08,.51,0],[-.10,.26,.02],[-.12,.025,0], [.08,.51,0],[.10,.24,-.07],[.12,.025,-.13],
    [-.14,.80,.015],[-.18,.67,.15],[-.06,.80,.16], [.14,.80,.015],[.16,.65,.14],[.04,.77,.15]],
  [[0,.46,0],[0,.79,0],[.011,.89,.02], [-.081,.46,0],[-.12,.39,.30],[-.18,.18,.45], [.085,.46,0],[.12,.37,.31],[.22,.13,.42],
    [-.15,.77,0],[-.18,.63,.03],[-.135,.49,.09], [.15,.77,0],[.24,.61,-.04],[.22,.48,.13]],
  [[0,.50,0],[0,.76,.25],[0,.85,.39], [-.08,.51,0],[-.14,.24,.055],[-.22,.06,-.03], [.08,.51,0],[.12,.21,-.055],[.14,.05,-.17],
    [-.13,.74,.24],[-.23,.62,.18],[-.27,.68,.39], [.14,.74,.25],[.205,.59,.22],[.15,.65,.44]],
  [[0,.21,-.18],[0,.38,.22],[.03,.50,.30], [-.08,.21,-.14],[-.08,.18,-.34],[-.10,.10,-.53], [.10,.21,-.18],[.16,.15,-.34],[.17,.08,-.57],
    [-.15,.36,.19],[-.18,.25,.34],[-.12,.11,.48], [.15,.36,.21],[.20,.26,.35],[.18,.10,.53]],
];

function fountain(world, site) {
  const group = new THREE.Group();
  const walls = mesher(), water = mesher(), jets = mesher();
  const y = world.heightAt(site.x, site.z) + 0.27;
  const rim = ellipse(site.x, site.z, 13.95, 13.8);
  cap(walls, rim, y, '#c7bdab');
  stoneRim(walls, rim, y - 0.42, y + 0.07, '#8e8170');
  const ponds = [[623.5, -431.4, 5.2, 6.0], [630.1, -420.6, 7.0, 4.1], [639.3, -428.3, 3.8, 4.4]];
  for (const [x, z, rx, rz] of ponds) {
    const outer = ellipse(x, z, rx, rz, 32);
    const inside = ellipse(x, z, rx - 0.28, rz - 0.28, 32);
    stoneRim(walls, outer, y, y + 0.32, '#978b77');
    stoneRim(walls, inside, y + 0.11, y + 0.32, '#8d8c7c');
    outer.forEach(([a, b], i) => {
      const j = (i + 1) % outer.length;
      quad(walls, [a, y + 0.32, b], [outer[j][0], y + 0.32, outer[j][1]],
        [inside[j][0], y + 0.32, inside[j][1]], [inside[i][0], y + 0.32, inside[i][1]], STONE);
    });
    cap(water, inside, y + 0.165, '#639398');
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * i / 3;
      const dx = Math.cos(a) * rx * 0.66, dz = Math.sin(a) * rz * 0.66;
      for (let j = 0; j < 5; j++) {
        const point = (t) => [x + dx * (1 - 0.62 * t), y + 0.175 + 2.7 * t * (1 - t), z + dz * (1 - 0.62 * t)];
        beam(jets, point(j / 5), point((j + 1) / 5), 0.028, '#def3ef');
      }
    }
  }
  for (const [i, [x, z, heading]] of [[625.9, -436.3, 0.81], [628.5, -430.5, 2.2],
    [631.4, -424.9, -0.25], [631.9, -422.0, 2.95]].entries()) {
    const f = frame([x, z], [Math.cos(heading), -Math.sin(heading)], [Math.sin(heading), Math.cos(heading)]);
    if (i < 3) box(walls, f, -0.51, 0.51, y, y + (i === 1 ? 0.46 : 0.15), -0.40, 0.43, STONE);
    modelFigure(walls, f, y + (i === 1 ? 0.38 : 0.14), SWIMMERS[i], 1.65, i % 2 ? '#717b6a' : BRONZE);
  }
  group.add(mesh(walls), mesh(water), mesh(jets, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false,
  })));
  world.addObstacle(site.x, site.z, 13.1);
  return group;
}

const BUILD = { locomovil, 'infancia-san-jose': fountain, 'seat-600': seat600 };

export function buildStationMonuments(world) {
  return STATION_MONUMENTS.map((site) => {
    const group = BUILD[site.id](world, site);
    group.name = site.name;
    return group;
  });
}
