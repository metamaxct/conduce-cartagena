// Los puentes (canto del tablero, pretiles y pilas) y los muros de contención de las calzadas que
// quedan por encima del terreno. La calzada la pinta city.js; por dónde se circula, world.groundAt.
import * as THREE from '../vendor/three.module.js';
import { tunnelFrame } from './world.js';

const THICK = 0.8;
const RAIL = 1.05;

function retainingWalls(world, quad) {
  const inTunnel = (x, z) => world.tunnels.some((tunnel) => {
    const { s, side } = tunnelFrame(tunnel, x, z);
    return s > -2 && s < tunnel.length + 2 && Math.abs(side) < tunnel.half + 1.5;
  });
  for (const [road, pieces] of world.decks.surfaced) {
    if (road.span) continue;
    const half = road.w / 2 + 0.2;
    for (const { a, b, y } of pieces) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.1) continue;
      const ux = (b[0] - a[0]) / length;
      const uz = (b[1] - a[1]) / length;
      for (const sign of [-1, 1]) {
        const at = (t, side, up) => [a[0] + (b[0] - a[0]) * t - uz * sign * side, y[0] + (y[1] - y[0]) * t + up, a[1] + (b[1] - a[1]) * t + ux * sign * side];
        const [x, top, z] = at(0.5, half + 0.7, 0);
        const drop = top - world.heightAt(x, z);
        const beside = world.decks.at(x, z, top, road);
        if (drop < 0.5 || (beside && Math.abs(beside.y - top) < 1) || inTunnel(x, z) || world.buildingAt(x, z)) continue;
        const foot = (t) => {
          const [px, py, pz] = at(t, half, 0);
          return [px, Math.min(py - 0.2, world.heightAt(...[at(t, half + 0.7, 0)].flatMap((p) => [p[0], p[2]])) - 0.4), pz];
        };
        quad('wall', foot(0), at(0, half, 0.05), foot(1), at(1, half, 0.05));
        if (drop > 1.2) quad('stone', at(0, half, 0), at(0, half, 0.7), at(1, half, 0), at(1, half, 0.7));
      }
    }
  }
}

// Las caras de todos los puentes, como lista de triángulos por material. Sin gráficos.
export function bridgeFaces(world) {
  const faces = { deck: [], stone: [], pier: [], wall: [] };
  const quad = (name, p, q, r, s) => faces[name].push(p, q, r, r, q, s);
  retainingWalls(world, quad);
  for (const road of world.decks.bridges) {
    const half = road.w / 2 + 0.4;
    const lengths = road.p.slice(1).map((p, i) => Math.hypot(p[0] - road.p[i][0], p[1] - road.p[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0) || 1;
    const deckY = (s) => road.span[0] + ((road.span[1] - road.span[0]) * s) / total;
    let from = 0;
    lengths.forEach((length, i) => {
      const [ax, az] = road.p[i];
      const [bx, bz] = road.p[i + 1];
      const ux = (bx - ax) / length;
      const uz = (bz - az) / length;
      // Punto a s metros del extremo del tramo, separado side del eje y a up sobre el tablero.
      const at = (s, side, up) => [ax + ux * s - uz * side, deckY(from + s) + up, az + uz * s + ux * side];
      const parts = Math.max(1, Math.ceil(length / 3));
      for (let k = 0; k < parts; k++) {
        const s0 = (length * k) / parts;
        const s1 = (length * (k + 1)) / parts;
        quad('deck', at(s0, -half, 0.04), at(s0, half, 0.04), at(s1, -half, 0.04), at(s1, half, 0.04));
        quad('pier', at(s0, -half, -THICK), at(s0, half, -THICK), at(s1, -half, -THICK), at(s1, half, -THICK));
        for (const sign of [-1, 1]) {
          const edge = sign * half;
          quad('stone', at(s0, edge, -THICK), at(s0, edge, 0.04), at(s1, edge, -THICK), at(s1, edge, 0.04));
          // Pretil solo donde fuera no hay otro tablero ni suelo a su altura.
          const [x, y, z] = at((s0 + s1) / 2, sign * (half + 0.7), 0);
          const beside = world.decks.at(x, z, y, road);
          if ((beside && Math.abs(beside.y - y) < 1.5) || y - world.heightAt(x, z) < 1) continue;
          quad('stone', at(s0, edge, 0), at(s0, edge, RAIL), at(s1, edge, 0), at(s1, edge, RAIL));
          quad('stone', at(s0, edge - sign * 0.3, RAIL), at(s0, edge + sign * 0.05, RAIL), at(s1, edge - sign * 0.3, RAIL), at(s1, edge + sign * 0.05, RAIL));
        }
      }
      // Pilas cada 16 m, donde haya vano bajo el tablero y no pase otra calle.
      for (let s = 8; s < length - 4; s += 16) {
        const [x, y, z] = at(s, 0, -THICK);
        const ground = world.heightAt(x, z);
        if (y - ground < 1.5 || world.onGroundRoad(x, z)) continue;
        const w = Math.max(0.4, road.w / 2 - 0.8);
        const corner = (ds, side, up) => [ax + ux * (s + ds) - uz * side, up, az + uz * (s + ds) + ux * side];
        const ring = [[-0.6, -w], [-0.6, w], [0.6, w], [0.6, -w]];
        ring.forEach(([ds, side], k) => {
          const [es, eside] = ring[(k + 1) % 4];
          quad('pier', corner(ds, side, ground - 0.5), corner(ds, side, y), corner(es, eside, ground - 0.5), corner(es, eside, y));
        });
      }
      from += length;
    });
  }
  return faces;
}

export function buildBridges(world) {
  const group = new THREE.Group();
  group.name = 'bridges';
  const faces = bridgeFaces(world);
  const colors = { deck: '#77736c', stone: '#c9bfa8', pier: '#a29a88', wall: '#a89a7e' };
  for (const [name, points] of Object.entries(faces)) {
    if (!points.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: colors[name], side: THREE.DoubleSide })));
  }
  return group;
}
