// El hueco de cada túnel: calzada, paredes, techo, luces y el frontal de piedra de las dos bocas.
import * as THREE from '../vendor/three.module.js';
import { TUNNEL_HEIGHT, tunnelFloor } from './world.js';

const WING = 5; // lo que el frontal y la losa sobresalen a cada lado

// El de Gisbert: acera con bolardos a un lado, pintadas en el tramo cubierto y balaustrada de
// piedra sobre los muros de la bajada. Las pintadas son manchas de color, no copian las reales.
function gisbertDetails(quad, { half, open, length, kerb }, crown) {
  const strip = (name, s0, s1, from, to, low, high) => quad(name, [s0, from, low], [s0, to, high], [s1, from, low], [s1, to, high]);
  if (kerb) {
    const edge = half - kerb;
    for (let s0 = 0; s0 < length; s0 += 2.5) {
      const s1 = Math.min(length, s0 + 2.5);
      strip('paving', s0, s1, edge, half, 0.4, 0.4);
      strip('coping', s0, s1, edge, edge, 0.2, 0.4);
    }
    for (let s = 1.5; s < length - 1; s += 3) {
      const side = edge + 0.2;
      quad('bollard', [s - 0.08, side, 0.4], [s + 0.08, side, 0.4], [s - 0.08, side, 1.25], [s + 0.08, side, 1.25]);
      quad('bollard', [s, side - 0.08, 0.4], [s, side + 0.08, 0.4], [s, side - 0.08, 1.25], [s, side + 0.08, 1.25]);
    }
  }
  const colours = ['paintRed', 'paintBlue', 'paintYellow', 'paintGreen', 'paintViolet'];
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const sign of [-1, 1]) {
    for (let s = open + 3; s < length - 6; s += 4 + random() * 5) {
      for (let k = 0; k < 4; k++) {
        const face = sign * (half - 0.03 - k * 0.006);
        const from = s + random() * 2.5;
        const to = from + 0.8 + random() * 1.8;
        const low = 0.6 + random() * 0.9;
        const high = low + 0.35 + random() * 0.8;
        quad(colours[Math.floor(random() * colours.length)], [from, face, low + random() * 0.3], [to, face, low], [from + 0.3, face, high], [to - 0.2, face, high + random() * 0.3]);
      }
    }
    for (let s0 = 0; s0 < open - 0.5; s0 += 1) {
      const side = sign * (half + 0.18);
      const base = (s) => crown(s, sign) + 0.15;
      const post = s0 % 8 ? 0.07 : 0.2;
      quad('coping', [s0 - post, side, base(s0)], [s0 + post, side, base(s0)], [s0 - post, side, base(s0) + 0.75], [s0 + post, side, base(s0) + 0.75]);
      const s1 = Math.min(open, s0 + 1);
      quad('coping', [s0, side, base(s0) + 0.75], [s1, side, base(s1) + 0.75], [s0, side, base(s0) + 0.95], [s1, side, base(s1) + 0.95]);
      quad('coping', [s0, side - 0.12, base(s0) + 0.95], [s1, side - 0.12, base(s1) + 0.95], [s0, side + 0.12, base(s0) + 0.95], [s1, side + 0.12, base(s1) + 0.95]);
    }
  }
}

export function buildTunnels(world) {
  const group = new THREE.Group();
  group.name = 'tunnels';
  const lit = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const materials = {
    road: lit('#3c3e41'), wall: lit('#8d877b'), roof: lit('#5d5952'), stone: lit('#b3a68c'), hill: lit('#9a8e63'),
    // El de la calle Gisbert: enlucido claro por dentro y losa de piedra por fuera.
    plaster: lit('#d9d0b8'), vault: lit('#c6bda5'), paving: lit('#a8a092'), coping: lit('#e0d6bd'),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffdf8a', side: THREE.DoubleSide }),
    bollard: lit('#4a4d52'),
    paintRed: lit('#c4453c'), paintBlue: lit('#3a6fae'), paintYellow: lit('#e0b23a'), paintGreen: lit('#4d9a62'), paintViolet: lit('#7d57a0'),
  };
  for (const tunnel of world.tunnels) {
    const { a, u, length, half, deck, open } = tunnel;
    const faces = new Map();
    // Punto a s metros de la boca, separado side del eje y a up sobre la calzada.
    const at = (s, side, up) => [a[0] + u[0] * s - u[1] * side, tunnelFloor(tunnel, s) + up, a[1] + u[1] * s + u[0] * side];
    const quad = (name, p, q, r, t) => {
      if (!faces.has(name)) faces.set(name, []);
      for (const corner of [p, q, r, r, q, t]) faces.get(name).push(...at(...corner));
    };
    // Trinchera de entrada: muro de piedra a cada lado y, desde su coronación, el terreno
    // repuesto hasta donde sigue entero (se le quitaron los triángulos que invadían el paso).
    const height = (s, side) => {
      const [x, floor, z] = at(s, side, 0);
      return world.heightAt(x, z) - floor;
    };
    // La coronación se promedia a lo largo, o el muro saldría dentado.
    const crown = (s, sign) => {
      const samples = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10].map((d) => height(Math.max(0, Math.min(open, s + d)), sign * (half + 3.5)));
      return Math.max(0.8, Math.min(TUNNEL_HEIGHT + 1.2, samples.reduce((sum, v) => sum + v) / samples.length));
    };
    const REACH = [0, 2.5, 5, 8]; // desde el muro; una celda del relieve mide 5 m
    for (let i = 0; i < Math.ceil(open / 2.5); i++) {
      const s0 = i * 2.5;
      const s1 = Math.min(open, s0 + 2.5);
      quad('road', [s0, -half, 0.22], [s0, half, 0.22], [s1, -half, 0.22], [s1, half, 0.22]);
      for (const sign of [-1, 1]) {
        const side = sign * half;
        const top = (s, off) => (off ? Math.max(0.1, height(s, sign * (half + off))) : crown(s, sign));
        quad('stone', [s0, side, -0.3], [s1, side, -0.3], [s0, side, top(s0, 0)], [s1, side, top(s1, 0)]);
        // Albardilla clara y zócalo: sin ellos el muro parece un talud liso.
        const face = side - sign * 0.06;
        quad('coping', [s0, face, top(s0, 0) - 0.3], [s1, face, top(s1, 0) - 0.3], [s0, face, top(s0, 0) + 0.15], [s1, face, top(s1, 0) + 0.15]);
        quad('roof', [s0, face, 0.2], [s1, face, 0.2], [s0, face, 0.75], [s1, face, 0.75]);
        for (let k = 1; k < REACH.length; k++) {
          const [near, far] = [REACH[k - 1], REACH[k]];
          quad('paving', [s0, sign * (half + near), top(s0, near)], [s1, sign * (half + near), top(s1, near)], [s0, sign * (half + far), top(s0, far)], [s1, sign * (half + far), top(s1, far)]);
        }
      }
    }
    // Donde se quitaron al terreno los triángulos que se metían en la trinchera quedan cuñas por las
    // que se vería el mar: debajo de todo va un fondo del color del suelo.
    for (let s0 = -10; open && s0 < open; s0 += 5) {
      const s1 = Math.min(open, s0 + 5);
      const wide = half + 14;
      quad('hill', [s0, -wide, -0.45], [s0, wide, -0.45], [s1, -wide, -0.45], [s1, wide, -0.45]);
    }
    if (deck) {
      gisbertDetails(quad, tunnel, (s, sign) => crown(Math.min(open, s), sign));
    }
    // Los muros se ven, así que frenan también a quien llegue de lado. Dentro no estorban.
    for (let s = 0; s < open; s += 1) {
      for (const sign of [-1, 1]) {
        const [x, , z] = at(s, sign * (half + 1), 0);
        const near = world.nearestRoad(x, z, 1);
        if (!near || near.d >= near.road.w / 2 + 1) world.addObstacle(x, z, 0.7);
      }
    }
    const covered = length - open;
    const parts = Math.max(1, Math.ceil(covered / 5));
    for (let i = 0; i < parts; i++) {
      const s0 = open + (covered * i) / parts;
      const s1 = open + (covered * (i + 1)) / parts;
      quad('road', [s0, -half, 0.22], [s0, half, 0.22], [s1, -half, 0.22], [s1, half, 0.22]);
      for (const side of [-half, half]) quad(deck ? 'plaster' : 'wall', [s0, side, -0.3], [s1, side, -0.3], [s0, side, TUNNEL_HEIGHT], [s1, side, TUNNEL_HEIGHT]);
      quad(deck ? 'vault' : 'roof', [s0, -half, TUNNEL_HEIGHT], [s0, half, TUNNEL_HEIGHT], [s1, -half, TUNNEL_HEIGHT], [s1, half, TUNNEL_HEIGHT]);
      // Losa por fuera: tapa lo que se le quitó al terreno.
      const wide = half + (deck ? WING + 3 : WING);
      quad(deck ? 'paving' : 'hill', [s0, -wide, TUNNEL_HEIGHT + 0.8], [s0, wide, TUNNEL_HEIGHT + 0.8], [s1, -wide, TUNNEL_HEIGHT + 0.8], [s1, wide, TUNNEL_HEIGHT + 0.8]);
    }
    for (let s = open + 4; s < length - 2; s += 8) {
      for (const side of [-half + 0.5, half - 0.9]) {
        quad('lamp', [s, side, TUNNEL_HEIGHT - 0.04], [s, side + 0.4, TUNNEL_HEIGHT - 0.04], [s + 1.8, side, TUNNEL_HEIGHT - 0.04], [s + 1.8, side + 0.4, TUNNEL_HEIGHT - 0.04]);
      }
    }
    for (const [s, outwards] of [[open, -1], [length, 1]]) {
      const face = s + outwards * 0.15;
      const panel = (from, to, low, high, name = 'stone') => quad(name, [face, from, low], [face, to, low], [face, from, high], [face, to, high]);
      panel(-half - WING, -half, -1, TUNNEL_HEIGHT + 2);
      panel(half, half + WING, -1, TUNNEL_HEIGHT + 2);
      panel(-half, half, TUNNEL_HEIGHT, TUNNEL_HEIGHT + 2);
      // Dintel y remate, algo salientes.
      for (const [low, high] of [[TUNNEL_HEIGHT, TUNNEL_HEIGHT + 0.35], [TUNNEL_HEIGHT + 2, TUNNEL_HEIGHT + 2.35]]) {
        const front = s + outwards * 0.45;
        quad('roof', [front, -half - WING, low], [front, half + WING, low], [front, -half - WING, high], [front, half + WING, high]);
        quad('roof', [front, -half - WING, high], [front, half + WING, high], [face, -half - WING, high], [face, half + WING, high]);
      }
      // El de Gisbert tiene la boca en arco rebajado.
      if (deck) {
        const arch = (side) => TUNNEL_HEIGHT - 1.3 * (side / half) ** 2;
        for (let i = 0; i < 10; i++) {
          const [p, q] = [i, i + 1].map((k) => -half + (2 * half * k) / 10);
          quad('stone', [face, p, arch(p)], [face, q, arch(q)], [face, p, TUNNEL_HEIGHT], [face, q, TUNNEL_HEIGHT]);
        }
      }
      // Talud sobre la boca: del remate del frontal hasta donde el monte sigue entero.
      // Donde pasa una calle por encima no lo hay: la taparía.
      const above = (inward, side) => {
        const [x, floor, z] = at(s - outwards * inward, side, 0);
        return world.heightAt(x, z) - floor;
      };
      let reach = 0;
      while (reach < length / 2 && [-half, 0, half].some((side) => above(reach, side) < TUNNEL_HEIGHT + 1)) reach += 1;
      // Una celda más del relieve: ahí ya no se ha quitado ningún triángulo.
      const back = s - outwards * Math.min(reach + 6, length / 2);
      const crest = (side) => {
        const [x, floor, z] = at(back, side, 0);
        return Math.max(TUNNEL_HEIGHT + 0.8, world.heightAt(x, z) - floor);
      };
      const strips = 8;
      for (let i = 0; i < strips && !deck; i++) {
        const [p, q] = [i, i + 1].map((k) => -half - WING + ((2 * half + 2 * WING) * k) / strips);
        quad('hill', [face, p, TUNNEL_HEIGHT + 2], [face, q, TUNNEL_HEIGHT + 2], [back, p, crest(p)], [back, q, crest(q)]);
      }
      // El frontal frena a quien llegue por los lados de la calzada.
      for (const side of [-1, 1]) {
        for (let off = half + 0.8; off <= half + WING; off += 1.4) {
          const [x, , z] = at(s, side * off, 0);
          // Los círculos no entienden de alturas: no deben frenar a quien circula por arriba.
          const near = deck && world.nearestRoad(x, z, 1);
          if (near && near.d < near.road.w / 2 + 1) continue;
          world.addObstacle(x, z, 0.8);
        }
      }
    }
    for (const [name, position] of faces) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, materials[name]);
      mesh.name = `${tunnel.n}: ${name}`;
      group.add(mesh);
    }
  }
  return group;
}
