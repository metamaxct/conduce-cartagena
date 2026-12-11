import * as THREE from '../vendor/three.module.js';
import { beam, box, centroid, edgesOf, frame, mesher, noise, pitched, quad, shade, wall } from './landmarks-kit.js';
import { portStoneTexture } from './port-plaza.js';
import { PASSENGER_TRACKS, PLATFORMS, SERVICE_TRACKS, STATION_AXIS, STATION_ORIGIN } from './station-plan.js';

const STONE = '#a8a398';
const RAIL = '#857e72';
const IRON = '#3a4141';
const f = frame(STATION_ORIGIN, STATION_AXIS, [-STATION_AXIS[1], STATION_AXIS[0]]);
const stoneMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const FACILITIES = {
  w256169810: { name: 'Dependencias ferroviarias', eave: 5.4, rise: 1.05, wall: '#bc9f81', roof: '#988476' },
  w1362016455: { name: 'Taller Renfe Cartagena', eave: 6.0, rise: 1.56, wall: '#b8af9b', roof: '#cecac0', shed: true },
};

export function railwayBuildings(world) {
  return world.data.buildings.flatMap(({ id, gone }, i) => !gone && Object.hasOwn(FACILITIES, id) ? [i] : []);
}

function facility(m, world, building) {
  const { p, id } = building;
  const style = FACILITIES[id];
  const base = Math.min(...p.map(([x, z]) => world.heightAt(x, z)));
  const top = base + style.eave;
  const [x, z] = centroid(p);
  const edges = edgesOf(p);
  const { along } = edges.reduce((a, b) => a.len > b.len ? a : b);
  pitched(m, m, p, [x, z], [x + along[0], z + along[1]], base, top, top + style.rise, style.roof, style.wall);
  for (const { f, len, out } of edges) {
    wall(m, f, 0, len, base - 0.4, base + 0.49, '#817b71', 0.035);
    box(m, f, 0, len, top - 0.36, top - 0.07, -0.02, 0.12, '#a29989');
    const bayCount = Math.max(1, Math.round(len / (style.shed ? 6.6 : 4.65)));
    const bay = len / bayCount;
    for (let i = 0; i < bayCount && len > 4; i++) {
      const s = bay * (i + 0.5);
      if (style.shed && out[0] < -0.55) {
        wall(m, f, s - 1.61, s + 1.61, base + 0.08, base + 3.85, '#8e8d85', 0.042);
        for (let y = base + 0.35; y < base + 3.83; y += 0.31) {
          wall(m, f, s - 1.61, s + 1.61, y, y + 0.026, '#747670', 0.045);
        }
      } else {
        const height = base + (style.shed ? 3.5 : 1.7);
        wall(m, f, s - 0.76, s + 0.76, height, height + 1.42, '#aaa291', 0.047);
        wall(m, f, s - 0.65, s + 0.65, height + 0.10, height + 1.31, '#55605d', 0.051);
      }
    }
  }
  building.roofAt = () => top + style.rise;
}

function strip(m, top, start, end, left, right, color) {
  quad(m, top(start, left), top(start, right), top(end, right), top(end, left), color);
}

function platform(m, furniture, world, { start, end, left, right, canopy }) {
  const level = (s, t) => {
    const [x, , z] = f.at(s, 0, t);
    return world.heightAt(x, z);
  };
  const at = (s, t, offset = 0.62) => f.at(s, level(s, t) + offset, t);
  for (let s = start; s < end; s += 3) {
    const b = Math.min(end, s + 3);
    const tone = shade(STONE, 0.91 + 0.12 * noise(s, left));
    strip(m, at, s, b, left, right, tone);
    for (const [t, inward] of [[left, 1], [right, -1]]) {
      quad(m, at(s, t, -0.07), at(b, t, -0.07), at(b, t), at(s, t), '#777570');
      strip(m, (x, z) => at(x, z, 0.632), s, b, t, t + inward * 0.18, '#c6bfb0');
      strip(m, (x, z) => at(x, z, 0.639), s, b, t + inward * 0.43, t + inward * 0.52, '#cba75a');
    }
  }
  quad(m, at(start, left, -0.06), at(start, right, -0.06), at(start, right), at(start, left), '#8e897e');
  quad(m, at(end, left), at(end, right), at(end, right, -0.06), at(end, left, -0.06), '#8e897e');
  if (!canopy) return;

  const centre = (left + right) / 2;
  const half = (right - left) / 2 - 0.37;
  const [a, b] = canopy;
  const roof = (s, t) => at(s, centre + t, 4.65 - Math.abs(t) * 0.064);
  for (let s = a; s < b; s += 5.75) {
    const next = Math.min(b, s + 5.75);
    strip(furniture, roof, s, next, -half, 0, '#9a9890');
    strip(furniture, roof, s, next, 0, half, '#aeaba2');
    const lower = at(s, centre);
    const head = at(s, centre, 4.30);
    beam(furniture, lower, head, 0.069, IRON);
    beam(furniture, roof(s, -half), roof(s, half), 0.046, IRON);
    for (const t of [-half, half]) {
      beam(furniture, head, roof(s, t), 0.026, IRON);
      beam(furniture, roof(s, t), roof(next, t), 0.043, IRON);
    }
  }
  for (const s of [22, 38, 58, 84, 112, 165]) {
    const y = level(s, centre) + 0.62;
    box(furniture, f, s - 1.24, s + 1.24, y + 0.42, y + 0.52, centre - 1.24, centre - 0.68, '#838b8d');
    box(furniture, f, s - 1.24, s + 1.24, y + 0.52, y + 0.91, centre - 0.76, centre - 0.68, '#adb3b1');
    for (const offset of [-0.90, 0.90]) box(furniture, f, s + offset - 0.04, s + offset + 0.04, y, y + 0.45, centre - 1.2, centre - 0.74, IRON);
  }
}

function groundPatch(m, world, start, end, left, right, color) {
  const at = (s, t) => {
    const [x, , z] = f.at(s, 0, t);
    return [x, world.heightAt(x, z) + 0.105, z];
  };
  for (let s = start; s < end; s += 4) {
    for (let t = left; t < right; t += 3.8) {
      strip(m, at, s, Math.min(end, s + 4), t, Math.min(right, t + 3.8), shade(color, 0.88 + noise(s, t) * 0.23));
    }
  }
}

function track(m, world, points, passenger) {
  for (const [i, [s0, t0]] of points.slice(0, -1).entries()) {
    const [s1, t1] = points[i + 1];
    const [ax, , az] = f.at(s0, 0, t0);
    const [bx, , bz] = f.at(s1, 0, t1);
    const length = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
    const section = frame([ax, az], [ux, uz], [-uz, ux]);
    const y = (s) => world.heightAt(ax + ux * s, az + uz * s);
    const at = (s, t, lift = 0.145) => section.at(s, y(s) + lift, t);
    for (let s = 0; s < length; s += 2.4) {
      const end = Math.min(length, s + 2.4);
      strip(m, at, s, end, -1.60, 1.60, shade('#535254', 0.86 + 0.30 * noise(s + ax, az)));
      for (const t of [-0.834, 0.834]) {
        strip(m, (s, t) => at(s, t, 0.34), s, end, t - 0.038, t + 0.038, RAIL);
        for (const edge of [t - 0.038, t + 0.038]) {
          quad(m, at(s, edge, 0.21), at(end, edge, 0.21), at(end, edge, 0.34), at(s, edge, 0.34), '#554b44');
        }
      }
    }
    const interval = passenger && s0 < 200 ? 0.68 : 1.24;
    for (let s = 0.28; s < length - 0.10; s += interval) {
      strip(m, (s, t) => at(s, t, 0.225), s - 0.11, s + 0.11, -1.22, 1.22, '#706158');
    }
    if (i !== 0 || !passenger) continue;
    box(m, section, -0.40, 0.12, y(0) + 0.44, y(0) + 0.86, -1.18, 1.18, '#8a4c40');
    for (const side of [-0.82, 0.82]) beam(m, at(0, side, 0.79), at(1.34, side, 0.19), 0.071, IRON);
  }
}

export function buildRailStation(world) {
  const group = new THREE.Group();
  group.name = 'Vías y andenes de la estación de Cartagena';
  const paving = mesher(2.55), hardware = mesher(), tracks = mesher();
  groundPatch(paving, world, 5, 37, 1.0, 39.2, '#a7a097');
  for (const p of PLATFORMS) platform(paving, hardware, world, p);
  for (const path of PASSENGER_TRACKS) track(tracks, world, path, true);
  for (const path of SERVICE_TRACKS) track(tracks, world, path, false);
  const pavingMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true, map: portStoneTexture(), side: THREE.DoubleSide,
  });
  for (const [m, material, name] of [
    [paving, pavingMaterial, 'Tres andenes y cabecera'],
    [hardware, stoneMaterial, 'Marquesina central y bancos'],
    [tracks, stoneMaterial, 'Vías de ancho ibérico, traviesas y toperas'],
  ]) {
    const mesh = new THREE.Mesh(m.geometry(), material);
    mesh.name = name;
    group.add(mesh);
  }
  for (const index of railwayBuildings(world)) {
    const building = world.data.buildings[index], m = mesher();
    facility(m, world, building);
    const annex = new THREE.Mesh(m.geometry().deleteAttribute('uv'), stoneMaterial);
    annex.name = FACILITIES[building.id].name;
    group.add(annex);
  }
  return group;
}
