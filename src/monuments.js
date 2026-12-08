// Teatro Romano, fuentes y monumentos.
import * as THREE from '../vendor/three.module.js';
import { THEATRE, theatrePoint, theatreLevels, blockTheatre } from './theatre.js';

function builder() {
  const position = [];
  const color = [];
  const c = new THREE.Color();
  return {
    // Cuadrilátero con las esquinas en orden alrededor del perímetro.
    quad(a, b, d, e, tone) {
      c.set(tone);
      for (const p of [a, b, d, a, d, e]) {
        position.push(...p);
        color.push(c.r, c.g, c.b);
      }
    },
    mesh() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    },
  };
}

const at = (radius, angle, y) => {
  const [x, z] = theatrePoint(radius, angle);
  return [x, y, z];
};

function theatre(world) {
  const { floor, rings } = theatreLevels(world);
  const out = builder();
  const SEGMENTS = 36;
  const angle = (k) => THEATRE.facing - Math.PI / 2 + (k / SEGMENTS) * Math.PI;
  let below = floor;
  for (const [i, ring] of rings.entries()) {
    for (let k = 0; k < SEGMENTS; k++) {
      const a = angle(k);
      const b = angle(k + 1);
      const aisle = k % 9 === 0 || k === SEGMENTS - 1;
      const tone = aisle ? '#a8977c' : i % 2 ? '#cdb996' : '#c2ad89';
      out.quad(at(ring.r0, a, ring.y), at(ring.r0, b, ring.y), at(ring.r1, b, ring.y), at(ring.r1, a, ring.y), tone);
      out.quad(at(ring.r0, a, below - 0.4), at(ring.r0, b, below - 0.4), at(ring.r0, b, ring.y), at(ring.r0, a, ring.y), '#a39070');
    }
    below = ring.y;
  }
  // Muro exterior y orquesta.
  const rim = rings.at(-1);
  for (let k = 0; k < SEGMENTS; k++) {
    const a = angle(k);
    const b = angle(k + 1);
    out.quad(at(rim.r1, a, floor - 2), at(rim.r1, b, floor - 2), at(rim.r1, b, rim.y + 0.6), at(rim.r1, a, rim.y + 0.6), '#9c8a6c');
    out.quad(at(0, a, floor), at(0, b, floor), at(THEATRE.inner, b, floor), at(THEATRE.inner, a, floor), '#ddd0b5');
  }
  // Muros laterales que cierran el graderío.
  for (const side of [angle(0), angle(SEGMENTS)]) {
    for (const ring of rings) out.quad(at(ring.r0, side, floor - 2), at(ring.r1, side, floor - 2), at(ring.r1, side, ring.y), at(ring.r0, side, ring.y), '#a39070');
  }

  const group = new THREE.Group();
  group.add(out.mesh());

  // Escena: plataforma y columnata de dos cuerpos frente al graderío.
  const stage = new THREE.Group();
  stage.position.set(...at(0, 0, floor));
  stage.rotation.y = THEATRE.facing;
  const stone = new THREE.MeshLambertMaterial({ color: '#cbb894' });
  const shaft = new THREE.MeshLambertMaterial({ color: '#b97466' });
  const box = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
    mesh.position.set(x, y, z);
    stage.add(mesh);
  };
  box(46, 3.4, 7, 0, -0.5, -6);
  box(46, 4, 1.4, 0, 3, -11);
  const column = (x, y, height) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, height, 10), shaft);
    mesh.position.set(x, y + height / 2, -8.6);
    stage.add(mesh);
    box(1.1, 0.35, 1.1, x, y + height + 0.17, -8.6);
  };
  for (let i = -7; i <= 7; i++) {
    column(i * 3, 1.2, 5);
    if (Math.abs(i) <= 5) column(i * 3, 7.2, 3.6);
  }
  box(46, 0.6, 1.6, 0, 6.85, -8.6);
  box(33, 0.6, 1.6, 0, 11.45, -8.6);
  group.add(stage);
  return group;
}

function fountains(world) {
  const out = builder();
  const water = builder();
  for (const { p } of world.data.extras?.fountains ?? []) {
    const cx = p.reduce((s, v) => s + v[0], 0) / p.length;
    const cz = p.reduce((s, v) => s + v[1], 0) / p.length;
    // Los puntos sueltos se dibujan como una pileta redonda pequeña.
    const ring = p.length > 3 ? p : Array.from({ length: 10 }, (_, i) => [cx + Math.cos(i * 0.628) * 1.4, cz + Math.sin(i * 0.628) * 1.4]);
    const y = world.heightAt(cx, cz);
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[(i + 1) % ring.length];
      out.quad([ax, y - 0.4, az], [bx, y - 0.4, bz], [bx, y + 0.7, bz], [ax, y + 0.7, az], '#d8d2c4');
      water.quad([cx, y + 0.55, cz], [ax, y + 0.55, az], [bx, y + 0.55, bz], [cx, y + 0.55, cz], '#4fa3c7');
    }
    const radius = Math.max(...ring.map(([x, z]) => Math.hypot(x - cx, z - cz)));
    if (radius < 12) world.addObstacle(cx, cz, radius);
  }
  const group = new THREE.Group();
  group.add(out.mesh(), water.mesh());
  return group;
}

const material = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

function put(group, geometry, mat, x, y, z) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

// Figura de pie, muy simplificada.
function statue(group, mat, x, y, z, height) {
  put(group, new THREE.CapsuleGeometry(height * 0.14, height * 0.5, 3, 8), mat, x, y + height * 0.42, z);
  put(group, new THREE.SphereGeometry(height * 0.1, 8, 6), mat, x, y + height * 0.9, z);
}

// Monumento a los Héroes de Cavite, según la foto: gradas, grupo de marinos en bronce,
// pedestal con escudo y obelisco rematado en punta. Medidas aproximadas.
function cavite(world) {
  const group = new THREE.Group();
  const x = -71.2;
  const z = 198.6;
  group.position.set(x, world.heightAt(x, z), z);
  const stone = material('#e8e1cf');
  const bronze = material('#2f4a3c');
  const box = (w, h, d, y, mat = stone) => put(group, new THREE.BoxGeometry(w, h, d), mat, 0, y + h / 2, 0);
  box(9, 0.8, 9, 0);
  box(7.4, 0.8, 6.8, 0.8);
  box(6, 0.8, 5, 1.6);
  box(4.6, 0.8, 3.6, 2.4);
  box(3.2, 1.8, 2.6, 3.2);
  statue(group, bronze, 0.5, 3.3, 1.9, 2);
  const lying = put(group, new THREE.CapsuleGeometry(0.28, 1.4, 3, 8), bronze, -0.4, 3.5, 2.1);
  lying.rotation.z = Math.PI / 2;
  box(2.3, 2.3, 2.1, 5);
  box(2.7, 0.25, 2.5, 7.3);
  put(group, new THREE.TorusGeometry(0.55, 0.12, 8, 18), bronze, 0, 6.1, 1.12);
  for (const side of [-1.5, 1.5]) statue(group, bronze, side, 5, 0.7, 1.9);
  // Obelisco de sección cuadrada, más estrecho arriba.
  const shaft = put(group, new THREE.CylinderGeometry(0.46, 0.7, 3.8, 4), stone, 0, 9.45, 0);
  shaft.rotation.y = Math.PI / 4;
  const tip = put(group, new THREE.ConeGeometry(0.46, 0.45, 4), stone, 0, 11.57, 0);
  tip.rotation.y = Math.PI / 4;
  put(group, new THREE.TorusGeometry(0.28, 0.06, 6, 16), bronze, 0, 8.6, 0.56);
  const iron = material('#16181a');
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    put(group, new THREE.CylinderGeometry(0.09, 0.14, 0.9, 6), iron, Math.cos(a) * 6.6, 0.45, Math.sin(a) * 6.6);
  }
  world.addObstacle(x, z, 6.6);
  return group;
}

// El Zulo: figura colosal sentada, plegada sobre sí misma, sin pedestal.
function zulo(world) {
  const group = new THREE.Group();
  const x = -106.2;
  const z = 271.7;
  group.position.set(x, world.heightAt(x, z), z);
  const bronze = material('#9a7234', { emissive: '#241805' });
  put(group, new THREE.BoxGeometry(4.6, 0.12, 4.6), material('#5a2f28'), 0, 0.2, 0);
  const limb = (from, to, radius) => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const length = a.distanceTo(b);
    const mesh = put(group, new THREE.CapsuleGeometry(radius, length, 4, 10), bronze, 0, 0, 0);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  };
  limb([0, 0.9, -0.9], [0, 2.5, -0.2], 0.72);
  for (const s of [-1, 1]) {
    limb([s * 0.5, 0.75, -0.8], [s * 0.55, 2.2, 0.8], 0.36);
    limb([s * 0.55, 2.2, 0.8], [s * 0.45, 0.45, 0.9], 0.28);
    limb([s * 0.45, 0.4, 0.9], [s * 0.45, 0.35, 1.5], 0.22);
    limb([s * 0.8, 2.5, -0.2], [s * 0.95, 1.7, 0.5], 0.24);
    limb([s * 0.95, 1.7, 0.5], [s * 0.1, 1.35, 1.15], 0.2);
  }
  put(group, new THREE.SphereGeometry(0.55, 14, 12), bronze, 0, 2.55, 0.45);
  world.addObstacle(x, z, 2.4);
  return group;
}

// Submarino Peral en su estanque: casco ahusado azul grisáceo, escotilla, dos hélices
// doradas, timones y cuatro apoyos. El casco mide unos 22 m.
function peral(world) {
  const group = new THREE.Group();
  const x = 629.7;
  const z = -777;
  const road = world.nearestRoad(x, z, 4);
  group.position.set(x, world.heightAt(x, z), z);
  group.rotation.y = road?.angle ?? 0;
  const hull = material('#6f8696');
  const gold = material('#c9a13b');
  const dark = material('#3d4347');
  // El barco va en su propio grupo, separado del estanque.
  const boat = Object.assign(new THREE.Group(), { name: 'hull' });
  group.add(boat);
  put(boat, new THREE.SphereGeometry(1, 24, 18), hull, 0, 2.5, 0).scale.set(1.43, 1.43, 11);
  put(boat, new THREE.CylinderGeometry(0.55, 0.7, 0.7, 14), hull, 0, 4.05, 5);
  for (const s of [-1, 1]) {
    put(boat, new THREE.BoxGeometry(0.1, 1.3, 1), dark, 0, 2.5 + s * 1.2, -10.4);
    for (let blade = 0; blade < 3; blade++) {
      const b = put(boat, new THREE.BoxGeometry(0.22, 0.75, 0.06), gold, s * 1.25, 2.5, -9.9);
      b.rotation.z = (blade * Math.PI * 2) / 3;
      b.translateY(0.38);
    }
  }
  for (const at of [-6, -2, 2, 6]) put(group, new THREE.BoxGeometry(1.7, 1.2, 0.7), dark, 0, 0.7, at);
  put(group, new THREE.BoxGeometry(6, 0.25, 26), material('#4fa3c7'), 0, 0.12, 0);
  for (const s of [-1, 1]) {
    put(group, new THREE.BoxGeometry(0.4, 0.55, 26.4), material('#dcc7b4'), s * 3.2, 0.25, 0);
    put(group, new THREE.BoxGeometry(6.8, 0.55, 0.4), material('#dcc7b4'), 0, 0.25, s * 13);
  }
  for (const at of [-9, -3, 3, 9]) world.addObstacle(x + Math.sin(group.rotation.y) * at, z + Math.cos(group.rotation.y) * at, 3.6);
  return group;
}

export function buildMonuments(world) {
  blockTheatre(world);
  const group = new THREE.Group();
  const named = Object.entries({ cavite, zulo, peral }).map(([name, make]) => Object.assign(make(world), { name }));
  group.add(theatre(world), fountains(world), ...named);
  return group;
}
