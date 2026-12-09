// Los vehículos que se pueden conducir: cómo se mueven, cuánto ocupan y cómo se ven.
// Formas propias y aproximadas, sin logotipos. Todos miran hacia +z con las ruedas en y = 0.
import * as THREE from '../vendor/three.module.js';
import { CAR } from './world.js';

export const VEHICLES = {
  coche: { name: 'Coche', ...CAR },
  tuktuk: { name: 'Tuk-tuk', top: 12.5, reverse: 4, accel: 4.5, back: 3, brake: 14, turn: 2.3, grip: 8, half: [0.75, 1.45], camera: [7.5, 3.6], lean: 0 },
  vespa: { name: 'Vespa', top: 24, reverse: 2, accel: 8, back: 2, brake: 18, turn: 2.4, grip: 11, half: [0.4, 0.95], camera: [5.5, 2.8], lean: 0.04 },
  tesla: { name: 'Tesla', top: 50, reverse: 9, accel: 17, back: 7, brake: 28, turn: 1.9, grip: 11, half: [1, 2.35], camera: [9.5, 4], lean: 0 },
  // Bicicleta eléctrica: la asistencia corta a 25 km/h, como manda la norma europea.
  bici: { name: 'Bici eléctrica', top: 25 / 3.6, reverse: 1.2, accel: 2.8, back: 1.2, brake: 9, turn: 2.6, grip: 12, half: [0.32, 0.9], camera: [4.8, 2.6], lean: 0.07 },
};

const paint = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

function kit() {
  const group = new THREE.Group();
  const add = (geometry, color, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, paint(color));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  return {
    group,
    add,
    box: (w, h, d, color, x, y, z) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z),
    ball: (r, color, x, y, z, sx = 1, sy = 1, sz = 1) => add(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), color, x, y, z),
    // Barra entre dos puntos.
    rod(from, to, r, color) {
      const a = new THREE.Vector3(...from);
      const b = new THREE.Vector3(...to);
      const mesh = add(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), color);
      mesh.position.copy(a).lerp(b, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    },
    wheel(r, width, x, z) {
      add(new THREE.CylinderGeometry(r, r, width, 20).rotateZ(Math.PI / 2), '#17181a', x, r, z);
      add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, width + 0.02, 14).rotateZ(Math.PI / 2), '#b8bec4', x, r, z);
    },
    // Perfil lateral [z, y] extruido a lo ancho.
    side(points, width, color, round = 0.08) {
      const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: width - round * 2, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 2 });
      geometry.translate(0, 0, -(width - round * 2) / 2).rotateY(-Math.PI / 2);
      return add(geometry, color);
    },
  };
}

// Utilitario de cinco puertas: morro bajo, parabrisas tendido y portón.
function coche() {
  const { group, box, wheel, side } = kit();
  const red = '#c8232c';
  const dark = '#23282d';
  side([[-2.08, 0.42], [2.02, 0.42], [2.14, 0.72], [1.96, 0.9], [1.02, 1.06], [-1.9, 1.12], [-2.1, 0.96]], 1.9, red, 0.16);
  side([[-1.86, 1.08], [-1.42, 1.58], [0.18, 1.62], [1.04, 1.04]], 1.68, '#2b3844', 0.12);
  side([[-1.46, 1.56], [0.22, 1.6], [0.02, 1.7], [-1.34, 1.67]], 1.6, red, 0.05);
  box(1.71, 0.52, 0.09, red, 0, 1.34, -0.42); // pilar central
  for (const z of [-2.06, 2.07]) box(1.86, 0.2, 0.16, dark, 0, 0.52, z);
  box(0.8, 0.16, 0.06, dark, 0, 0.74, 2.14); // calandra
  for (const z of [-2.15, 2.16]) box(0.52, 0.12, 0.02, '#f4f4f0', 0, 0.55, z); // matrículas
  for (const x of [-0.65, 0.65]) {
    box(0.42, 0.13, 0.08, '#fff4c2', x, 0.8, 2.1);
    box(0.36, 0.2, 0.08, '#ff3b30', x, 0.9, -2.11);
  }
  for (const x of [-1, 1]) box(0.2, 0.13, 0.22, red, x, 1.14, 0.82);
  for (const x of [-0.9, 0.9]) for (const z of [-1.38, 1.38]) wheel(0.38, 0.3, x, z);
  return group;
}

// Triciclo turístico: morro redondo, capota sobre cuatro barras, banco trasero y conductor.
function tuktuk() {
  const { group, box, ball, rod, wheel, side } = kit();
  const body = '#1f8a5f';
  const cream = '#f2e6c4';
  side([[0.55, 0.45], [1.35, 0.5], [1.4, 0.95], [1.05, 1.35], [0.75, 1.35]], 1.0, body);
  box(1.35, 0.18, 1.9, body, 0, 0.45, -0.35);
  box(1.4, 0.75, 0.2, body, 0, 0.95, -1.28);
  for (const s of [-0.68, 0.68]) box(0.12, 0.4, 1.1, body, s, 0.75, -0.75);
  box(1.2, 0.18, 0.5, '#7a3b2a', 0, 0.85, -0.95);
  box(1.2, 0.55, 0.14, '#7a3b2a', 0, 1.2, -1.15);
  for (const s of [-0.62, 0.62]) {
    rod([s, 0.5, -1.25], [s, 2.05, -1.2], 0.035, '#d5d9dd');
    rod([s * 0.75, 1.3, 0.85], [s, 2.05, 0.65], 0.035, '#d5d9dd');
  }
  side([[-1.4, 2.0], [0.85, 2.0], [0.75, 2.14], [-0.4, 2.22], [-1.35, 2.12]], 1.45, cream);
  box(1.1, 0.5, 0.04, '#9fc3cf', 0, 1.62, 0.86).rotation.x = -0.35;
  ball(0.1, '#fff4c2', 0, 0.95, 1.4);
  for (const s of [-0.55, 0.55]) box(0.2, 0.14, 0.06, '#ff3b30', s, 0.75, -1.4);
  rod([-0.32, 1.28, 0.62], [0.32, 1.28, 0.62], 0.025, '#2c3033');
  // Conductor.
  box(0.3, 0.12, 0.32, '#2c3033', 0, 0.88, 0.05);
  box(0.4, 0.6, 0.26, '#3b6ea5', 0, 1.25, 0.1);
  ball(0.16, '#d9a77c', 0, 1.74, 0.12);
  for (const s of [-0.2, 0.2]) rod([s, 1.45, 0.15], [s, 1.28, 0.6], 0.05, '#3b6ea5');
  wheel(0.3, 0.16, 0, 1.2);
  for (const s of [-0.66, 0.66]) wheel(0.32, 0.18, s, -0.85);
  return group;
}

// Escúter clásico: escudo delantero, plataforma, culo redondeado y piloto con casco.
function vespa() {
  const { group, box, ball, rod, wheel, side } = kit();
  const body = '#7fcfc0';
  ball(0.34, body, 0, 0.6, -0.5, 0.75, 0.82, 1.45);
  box(0.36, 0.07, 0.75, body, 0, 0.36, 0.2);
  side([[0.5, 0.36], [0.68, 0.36], [0.78, 1.0], [0.62, 1.02]], 0.46, body, 0.1);
  ball(0.18, body, 0, 0.55, 0.72, 0.8, 0.7, 1.35);
  rod([0, 0.35, 0.74], [0, 1.1, 0.64], 0.045, '#b8bec4');
  rod([-0.33, 1.13, 0.63], [0.33, 1.13, 0.63], 0.025, '#2c3033');
  ball(0.1, body, 0, 1.12, 0.66, 1.2, 1, 1);
  ball(0.065, '#fff4c2', 0, 1.12, 0.76);
  side([[-0.75, 0.84], [0.0, 0.84], [0.05, 0.93], [-0.72, 0.97]], 0.3, '#6b3d28', 0.05);
  ball(0.05, '#ff3b30', 0, 0.62, -1.0);
  // Piloto.
  for (const s of [-0.12, 0.12]) {
    rod([s, 0.98, -0.3], [s * 1.3, 0.95, 0.18], 0.085, '#34405a');
    rod([s * 1.3, 0.95, 0.18], [s * 1.3, 0.42, 0.34], 0.07, '#34405a');
  }
  rod([0, 0.98, -0.3], [0, 1.52, -0.16], 0.17, '#d9663b');
  for (const s of [-0.2, 0.2]) rod([s, 1.45, -0.15], [s * 1.5, 1.14, 0.58], 0.055, '#d9663b');
  ball(0.17, '#f1f1f1', 0, 1.7, -0.11);
  box(0.24, 0.08, 0.06, '#2b3844', 0, 1.7, 0.05);
  for (const z of [-0.68, 0.74]) wheel(0.25, 0.12, 0, z);
  return group;
}

// Berlina eléctrica: perfil bajo y continuo, techo de cristal y piloto trasero corrido.
function tesla() {
  const { group, box, wheel, side } = kit();
  const white = '#e9ecef';
  side([[-2.35, 0.42], [2.2, 0.36], [2.38, 0.62], [2.05, 0.84], [1.1, 0.99], [-1.55, 1.06], [-2.3, 0.98], [-2.4, 0.7]], 1.95, white, 0.16);
  side([[-1.75, 1.0], [-0.85, 1.43], [0.0, 1.5], [0.55, 1.42], [1.35, 0.96]], 1.66, '#1b232b', 0.14);
  side([[-0.8, 1.44], [0.0, 1.51], [0.35, 1.47], [0.35, 1.5], [0.0, 1.55], [-0.8, 1.48]], 1.4, white, 0.02);
  box(1.75, 0.07, 0.05, '#ff2d20', 0, 0.9, -2.4);
  for (const x of [-0.68, 0.68]) box(0.42, 0.08, 0.1, '#eaf6ff', x, 0.72, 2.28);
  for (const x of [-1.03, 1.03]) box(0.18, 0.12, 0.24, white, x, 1.08, 0.95);
  box(1.9, 0.16, 4.1, '#20262c', 0, 0.36, 0);
  for (const x of [-0.92, 0.92]) for (const z of [-1.5, 1.48]) wheel(0.39, 0.28, x, z);
  return group;
}

// Bicicleta de paseo con motor en el pedalier, batería en el cuadro, transportín y ciclista.
function bici() {
  const { group, box, ball, rod, add } = kit();
  const frame = '#e0a31c';
  const dark = '#2c3033';
  for (const z of [-0.56, 0.56]) {
    add(new THREE.TorusGeometry(0.305, 0.035, 8, 28).rotateY(Math.PI / 2), '#17181a', 0, 0.34, z);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10).rotateZ(Math.PI / 2), '#b8bec4', 0, 0.34, z);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      const dy = Math.cos(a) * 0.29;
      const dz = Math.sin(a) * 0.29;
      rod([0, 0.34 - dy, z - dz], [0, 0.34 + dy, z + dz], 0.006, '#b8bec4');
    }
  }
  // Cuadro: pedalier, sillín y dirección.
  const crank = [0, 0.33, -0.06];
  const seat = [0, 0.82, -0.22];
  const head = [0, 0.84, 0.34];
  rod(crank, seat, 0.026, frame);
  rod(crank, head, 0.032, frame);
  rod(seat, head, 0.024, frame);
  rod(crank, [0, 0.34, -0.56], 0.02, frame);
  rod(seat, [0, 0.34, -0.56], 0.018, frame);
  rod([0, 1.04, 0.3], [0, 0.34, 0.56], 0.024, frame);
  box(0.09, 0.14, 0.3, dark, 0, 0.55, 0.12).rotation.x = -0.9; // batería
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.13, 14).rotateZ(Math.PI / 2), dark, 0, 0.33, -0.06); // motor
  box(0.11, 0.045, 0.28, '#6b3d28', 0, 0.89, -0.25);
  rod([-0.27, 1.06, 0.29], [0.27, 1.06, 0.29], 0.018, dark);
  box(0.08, 0.07, 0.06, '#fff4c2', 0, 0.9, 0.4);
  box(0.24, 0.025, 0.34, dark, 0, 0.72, -0.6);
  box(0.07, 0.05, 0.03, '#ff3b30', 0, 0.68, -0.78);
  for (const s of [-1, 1]) box(0.09, 0.025, 0.07, dark, s * 0.13, 0.33 - s * 0.12, -0.06);
  // Ciclista.
  for (const s of [-1, 1]) {
    const knee = [s * 0.13, 0.68 - s * 0.07, 0.08];
    rod([s * 0.09, 0.96, -0.24], knee, 0.07, '#34405a');
    rod(knee, [s * 0.13, 0.36 - s * 0.12, -0.05], 0.055, '#34405a');
  }
  rod([0, 0.96, -0.24], [0, 1.46, -0.02], 0.14, '#2f8f5b');
  for (const s of [-0.17, 0.17]) rod([s, 1.39, -0.03], [s * 1.35, 1.08, 0.28], 0.045, '#2f8f5b');
  ball(0.13, '#d9a77c', 0, 1.65, 0.05);
  ball(0.15, '#f1f1f1', 0, 1.72, 0.04, 1, 0.65, 1.2);
  return group;
}

const MODELS = { coche, tuktuk, vespa, tesla, bici };

export function vehicleModel(id) {
  const model = MODELS[id]();
  model.rotation.order = 'YXZ';
  return model;
}
