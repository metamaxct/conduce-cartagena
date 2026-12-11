// Los vehículos que se pueden conducir: cómo se mueven, cuánto ocupan y cómo se ven.
// Formas propias, sin logotipos. Todos miran hacia +z.
import * as THREE from '../vendor/three.module.js';
import { CAR } from './world.js';
import { mesher, quad } from './landmarks-kit.js';

export const VEHICLES = {
  coche: { name: 'Coche', ...CAR },
  tuktuk: { name: 'Tuk-tuk', top: 12.5, reverse: 4, accel: 4.5, back: 3, brake: 14, turn: 2.3, grip: 8, half: [0.75, 1.45], camera: [7.5, 3.6], lean: 0 },
  // Moto de reparto: ágil y rápida (unos 100 km/h), con la caja trasera en la cola.
  moto: { name: 'Moto de reparto', top: 27, reverse: 2, accel: 12, back: 2.5, brake: 24, turn: 2.6, grip: 12, half: [0.42, 1.08], camera: [5.8, 2.9], lean: 0.05 },
  tesla: { name: 'Tesla', top: 50, reverse: 9, accel: 17, back: 7, brake: 28, turn: 1.9, grip: 11, half: [1, 2.35], camera: [9.5, 4], lean: 0 },
  // Bicicleta eléctrica: la asistencia corta a 25 km/h, como manda la norma europea.
  bici: { name: 'Bici eléctrica', bike: true, top: 25 / 3.6, reverse: 1.2, accel: 2.8, back: 1.2, brake: 9, turn: 2.6, grip: 12, half: [0.32, 0.9], camera: [4.8, 2.6], lean: 0.07 },
  // Furgoneta de reparto urbano: 5,2 x 2 m y 2,75 m de alto; pesada, de arranque lento y giro amplio.
  camioneta: { name: 'Camioneta de reparto', top: 30, reverse: 6, accel: 5.5, back: 5, brake: 15, turn: 1.4, grip: 7, half: [1, 2.6], height: 2.75, camera: [12, 5.6], lean: 0 },
  // Dron: no usa la calzada. Velocidad horizontal máxima 18 m/s, sube a 6 m/s y baja a 5 m/s, entre
  // 1,5 m sobre lo que tenga debajo y 150 m. Lo mueve stepDrone (drone.js).
  dron: { name: 'Dron', fly: true, top: 18, reverse: 9, accel: 9, back: 9, brake: 9, turn: 2, grip: 3, half: [0.65, 0.65], climb: 6, sink: 5, ceiling: 150, floor: 1.5, camera: [10, 3.8], lean: 0 },
  lancha: { name: 'Lancha', water: true, top: 65 / 3.6, reverse: 3, accel: 4.5, brake: 7.5, turn: 1.45, half: [1.22, 3.1], camera: [10, 4.4] },
};

export const TURBO_DRONE = { ...VEHICLES.dron, id: 'dron-turbo', name: 'Dron turbo', top: 300 / 3.6 };

export function createVehicleShortcuts(choose) {
  const ids = Object.keys(VEHICLES);
  let pending;
  function cancel() {
    clearTimeout(pending);
    pending = undefined;
  }
  return {
    cancel,
    keydown({ code, repeat }) {
      if (repeat) return;
      const number = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
      const id = ids[Number(number) - 1];
      if (!id) return;
      if (id !== 'tuktuk' || pending !== undefined) {
        cancel();
        choose(id === 'tuktuk' ? TURBO_DRONE.id : id);
        return;
      }
      // Espera al segundo 2 para que el dron pueda cambiar de modo sin aterrizar.
      pending = setTimeout(() => {
        pending = undefined;
        choose(id);
      }, 450);
    },
  };
}

// Lo que había guardado en localStorage puede ser de una versión anterior (la Vespa pasó a ser la moto).
const RENAMED = { vespa: 'moto' };
export function pickVehicle(saved) {
  const id = Object.hasOwn(RENAMED, saved) ? RENAMED[saved] : saved;
  return typeof id === 'string' && Object.hasOwn(VEHICLES, id) ? id : 'coche';
}

const paint = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

function lens(mesh, front) {
  mesh.userData.lens = front ? 'front' : 'rear';
  mesh.material.emissive.copy(mesh.material.color);
  mesh.material.emissiveIntensity = 0;
}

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
    lens(box(0.42, 0.13, 0.08, '#fff4c2', x, 0.8, 2.1), true);
    lens(box(0.36, 0.2, 0.08, '#ff3b30', x, 0.9, -2.11), false);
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
  lens(ball(0.1, '#fff4c2', 0, 0.95, 1.4), true);
  for (const s of [-0.55, 0.55]) lens(box(0.2, 0.14, 0.06, '#ff3b30', s, 0.75, -1.4), false);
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

// Moto de reparto: escúter con escudo y plataforma, caja trasera naranja con un rótulo genérico,
// mochila térmica y piloto con casco. Sin marcas.
function moto() {
  const { group, box, ball, rod, wheel, side } = kit();
  const body = '#2b3a55';
  const orange = '#f28c1c';
  ball(0.3, body, 0, 0.62, -0.42, 0.78, 0.8, 1.5);
  box(0.36, 0.07, 0.8, body, 0, 0.34, 0.22);
  side([[0.5, 0.34], [0.68, 0.34], [0.8, 1.0], [0.64, 1.02]], 0.44, body, 0.1);
  ball(0.17, body, 0, 0.55, 0.72, 0.8, 0.7, 1.35);
  rod([0, 0.3, 0.7], [0, 1.1, 0.66], 0.042, '#b8bec4');
  rod([-0.34, 1.13, 0.64], [0.34, 1.13, 0.64], 0.025, '#2c3033');
  ball(0.1, body, 0, 1.13, 0.68, 1.2, 1, 1);
  lens(ball(0.065, '#fff4c2', 0, 1.13, 0.78), true);
  side([[-0.62, 0.86], [0.05, 0.86], [0.1, 0.95], [-0.6, 0.99]], 0.3, '#1d2026', 0.05);
  rod([0.16, 0.34, -0.5], [0.2, 0.3, -1.0], 0.04, '#6f757b');
  // Parrilla y caja trasera, con tapa, cinta blanca y rótulo en los lados.
  box(0.34, 0.04, 0.5, '#2c3033', 0, 1.0, -0.88);
  box(0.46, 0.34, 0.5, orange, 0, 1.2, -0.88);
  box(0.48, 0.05, 0.52, '#d97a14', 0, 1.39, -0.88);
  for (const s of [-1, 1]) {
    box(0.02, 0.1, 0.4, '#f4f1ea', s * 0.235, 1.22, -0.88);
    box(0.02, 0.1, 0.1, '#2b3a55', s * 0.237, 1.22, -0.88);
  }
  lens(box(0.4, 0.06, 0.02, '#ff3b30', 0, 1.09, -1.14), false);
  box(0.12, 0.05, 0.02, '#f4f4f0', 0, 0.9, -1.07);
  // Piloto con mochila térmica.
  for (const s of [-0.12, 0.12]) {
    rod([s, 0.98, -0.2], [s * 1.3, 0.95, 0.26], 0.085, '#34405a');
    rod([s * 1.3, 0.95, 0.26], [s * 1.3, 0.42, 0.38], 0.07, '#34405a');
  }
  rod([0, 0.98, -0.2], [0, 1.5, -0.08], 0.17, '#e8e8e4');
  box(0.38, 0.4, 0.22, orange, 0, 1.42, -0.3);
  for (const s of [-0.2, 0.2]) rod([s, 1.43, -0.08], [s * 1.5, 1.14, 0.6], 0.055, '#e8e8e4');
  ball(0.17, '#f1f1f1', 0, 1.68, -0.02);
  box(0.24, 0.08, 0.06, '#2b3844', 0, 1.68, 0.14);
  for (const z of [-0.66, 0.72]) wheel(0.27, 0.13, 0, z);
  return group;
}

// Camioneta de reparto urbano: cabina baja con parabrisas inclinado y caja cerrada blanca con
// puertas traseras, franja azul y un paquete genérico en el lateral. Sin marcas.
function camioneta() {
  const { group, box, ball, wheel, side } = kit();
  const white = '#f2f3f1';
  const dark = '#2a2e33';
  const glass = '#26323c';
  const blue = '#2f6fb0';
  // Caja y cabina (perfil [z, y] extruido a lo ancho).
  side([[-2.58, 0.6], [0.55, 0.6], [0.55, 2.72], [-2.5, 2.74], [-2.6, 2.62]], 1.94, white, 0.08);
  side([[0.45, 0.6], [2.52, 0.6], [2.6, 0.95], [2.46, 1.25], [1.95, 1.4], [1.25, 2.2], [0.45, 2.34]], 1.92, white, 0.1);
  box(1.86, 0.22, 5.1, dark, 0, 0.5, 0);
  // Cristales: parabrisas inclinado y ventanillas.
  box(1.64, 1.04, 0.04, glass, 0, 1.82, 1.62).rotation.x = -0.72;
  for (const s of [-1, 1]) box(0.03, 0.6, 0.78, glass, s * 0.965, 1.85, 0.93);
  // Conductor, a la izquierda según el sentido de la marcha.
  box(0.4, 0.55, 0.24, '#3b6ea5', 0.42, 1.55, 0.7);
  ball(0.15, '#d9a77c', 0.42, 1.98, 0.7);
  box(0.4, 0.06, 0.36, '#2c3033', 0.42, 1.3, 1.05).rotation.x = -0.4;
  // Morro: paragolpes, calandra y faros.
  box(1.94, 0.26, 0.2, dark, 0, 0.62, 2.52);
  box(0.9, 0.22, 0.04, dark, 0, 0.98, 2.6);
  for (const s of [-1, 1]) lens(box(0.3, 0.14, 0.05, '#fff4c2', s * 0.7, 1.08, 2.57), true);
  for (const s of [-1, 1]) box(0.1, 0.3, 0.06, dark, s * 1.06, 1.7, 1.55);
  // Lateral de la caja: franja azul y paquete.
  for (const s of [-1, 1]) {
    box(0.02, 0.32, 3.0, blue, s * 0.975, 1.2, -1.05);
    box(0.02, 0.62, 0.62, '#c9a066', s * 0.975, 2.1, -1.3);
    box(0.022, 0.62, 0.07, '#8d6b3c', s * 0.975, 2.1, -1.3);
    box(0.022, 0.07, 0.62, '#8d6b3c', s * 0.975, 2.1, -1.3);
  }
  // Puertas traseras, manillas, luces y paragolpes.
  box(0.03, 1.9, 0.03, '#b8bcc0', 0, 1.65, -2.6);
  for (const s of [-1, 1]) {
    box(0.05, 0.22, 0.04, dark, s * 0.1, 1.5, -2.62);
    lens(box(0.12, 0.42, 0.05, '#d02a2a', s * 0.86, 0.98, -2.62), false);
  }
  box(1.94, 0.24, 0.2, dark, 0, 0.6, -2.62);
  box(0.5, 0.12, 0.02, '#f4f4f0', 0, 0.86, -2.65);
  for (const z of [-1.45, 1.65]) for (const s of [-1, 1]) wheel(0.4, 0.26, s * 0.86, z);
  return group;
}

// Dron cuadricóptero: cuerpo blanco con cúpula oscura, cuatro brazos con hélices que giran
// (model.userData.rotors), cámara bajo el morro y patines. Mira hacia +z.
function dron() {
  const { group, box, ball, rod, add } = kit();
  const dark = '#2b3038';
  const white = '#e9ecef';
  box(0.34, 0.12, 0.5, white, 0, 0.2, 0);
  ball(0.19, dark, 0, 0.27, 0.02, 1, 0.5, 1.4);
  ball(0.075, '#14171b', 0, 0.1, 0.27);
  ball(0.03, '#4d6a8a', 0, 0.1, 0.33);
  const rotors = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const px = x * 0.36;
    const pz = z * 0.36;
    rod([0, 0.2, 0], [px, 0.2, pz], 0.02, dark);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 10), dark, px, 0.2, pz);
    box(0.04, 0.025, 0.04, z > 0 ? '#f4f4f0' : '#ff3030', px, 0.15, pz);
    const spinner = new THREE.Group();
    spinner.position.set(px, 0.26, pz);
    spinner.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.04), paint('#1b1d20')));
    spinner.userData.dir = x * z > 0 ? 1 : -1;
    group.add(spinner);
    rotors.push(spinner);
    // El borrón de la hélice en movimiento.
    const blur = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.004, 20), new THREE.MeshBasicMaterial({ color: '#cfd6dd', transparent: true, opacity: 0.18, depthWrite: false }));
    blur.position.set(px, 0.265, pz);
    group.add(blur);
  }
  for (const s of [-1, 1]) {
    rod([s * 0.2, 0.03, -0.3], [s * 0.2, 0.03, 0.3], 0.015, dark);
    for (const z of [-1, 1]) rod([s * 0.12, 0.15, z * 0.14], [s * 0.2, 0.03, z * 0.18], 0.012, dark);
  }
  group.userData.rotors = rotors;
  // Más grande que uno real para que se vea desde la cámara de persecución.
  group.scale.setScalar(1.35);
  return group;
}

// Hace girar las hélices de un modelo que las tenga.
export function spinRotors(model, dt, rate = 70) {
  for (const rotor of model.userData.rotors ?? []) rotor.rotation.y += rotor.userData.dir * rate * dt;
}

// Mancha oscura que se pone en el suelo bajo el dron (la escena no usa mapas de sombras).
export function airShadow() {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  );
  mesh.visible = false;
  mesh.renderOrder = 2;
  return mesh;
}

// Berlina eléctrica: perfil bajo y continuo, techo de cristal y piloto trasero corrido.
function tesla() {
  const { group, box, wheel, side } = kit();
  const white = '#e9ecef';
  side([[-2.35, 0.42], [2.2, 0.36], [2.38, 0.62], [2.05, 0.84], [1.1, 0.99], [-1.55, 1.06], [-2.3, 0.98], [-2.4, 0.7]], 1.95, white, 0.16);
  side([[-1.75, 1.0], [-0.85, 1.43], [0.0, 1.5], [0.55, 1.42], [1.35, 0.96]], 1.66, '#1b232b', 0.14);
  side([[-0.8, 1.44], [0.0, 1.51], [0.35, 1.47], [0.35, 1.5], [0.0, 1.55], [-0.8, 1.48]], 1.4, white, 0.02);
  lens(box(1.75, 0.07, 0.05, '#ff2d20', 0, 0.9, -2.4), false);
  for (const x of [-0.68, 0.68]) lens(box(0.42, 0.08, 0.1, '#eaf6ff', x, 0.72, 2.28), true);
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
  lens(box(0.08, 0.07, 0.06, '#fff4c2', 0, 0.9, 0.4), true);
  box(0.24, 0.025, 0.34, dark, 0, 0.72, -0.6);
  lens(box(0.07, 0.05, 0.03, '#ff3b30', 0, 0.68, -0.78), false);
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

function lancha() {
  const { group, box, rod } = kit();
  const hull = mesher();
  const white = '#ebeee8', teal = '#176879', trim = '#204050';
  const stations = [
    [-2.84, 0.99, 0.53, -0.33], [-1.52, 1.17, 0.64, -0.43],
    [0.5, 1.16, 0.69, -0.48], [1.65, 0.95, 0.80, -0.34],
    [2.44, 0.55, 0.93, -0.16], [3.05, 0.03, 1.02, 0.18],
  ];
  const rim = ([z, w, top], side) => [side * w, top, z];
  const seam = ([z, w, top], side) => [side * w * 0.91, top - 0.18, z];
  const chine = ([z, w, , bottom], side) => [side * w * 0.70, bottom * 0.55, z];
  const keel = ([z, , , bottom]) => [0, bottom, z];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    for (const side of [-1, 1]) {
      quad(hull, rim(a,side), rim(b,side), seam(b,side), seam(a,side), white);
      quad(hull, seam(a,side), seam(b,side), chine(b,side), chine(a,side), teal);
      quad(hull, chine(a,side), chine(b,side), keel(b), keel(a), trim);
    }
    if (i >= 3) quad(hull, rim(a,-1), rim(b,-1), rim(b,1), rim(a,1), white);
  }
  const stern = stations[0];
  quad(hull, rim(stern,-1), rim(stern,1), chine(stern,1), chine(stern,-1), teal);
  hull.tri(chine(stern,-1), chine(stern,1), keel(stern), trim);
  group.add(new THREE.Mesh(hull.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  box(1.72, 0.13, 3.34, '#ab9476', 0, 0.45, -1.02);
  for (const side of [-1, 1]) {
    rod([side * 0.97, 0.58, -2.54], [side * 1.10, 0.74, 0.6], 0.045, trim);
    rod([side * 1.01, 0.81, 1.45], [side * 0.15, 1.16, 2.92], 0.031, '#b7c8ce');
    rod([side * 0.9, 0.86, 1.72], [side * 0.9, 0.67, 1.72], 0.025, '#b7c8ce');
    const seat = box(0.52, 0.18, 0.47, white, side * 0.44, 0.74, -0.79);
    box(0.52, 0.48, 0.13, white, seat.position.x, 0.99, -1.02).rotation.x = 0.12;
    lens(box(0.14, 0.09, 0.18, side > 0 ? '#f1423e' : '#3ad27b', side * 0.86, 0.86, 1.71), false);
  }
  box(1.62, 0.29, 0.57, white, 0, 0.65, -2.34);
  box(1.18, 0.55, 0.7, white, 0, 0.84, 0.37);
  box(1.25, 0.47, 0.045, '#587b8c', 0, 1.33, 0.71).rotation.x = -0.31;
  box(0.30, 0.16, 0.27, trim, 0.38, 1.09, 0.04);
  box(0.43, 0.62, 0.44, '#2b3439', 0, 0.28, -2.94);
  rod([0, 0.42, -3.09], [0, -0.4, -3.17], 0.10, '#29393f');
  rod([-0.76, 0.78, -2.36], [-0.76, 1.89, -2.36], 0.025, '#adbfc4');
  lens(box(0.10, 0.09, 0.10, '#fff3d4', -0.76, 1.92, -2.36), false);
  group.name = 'Lancha';
  return group;
}

const MODELS = { coche, tuktuk, moto, tesla, bici, camioneta, dron, lancha };

export function vehicleModel(id) {
  const model = MODELS[id]();
  model.rotation.order = 'YXZ';
  const lamps = model.children.filter((mesh) => mesh.userData.lens);
  const front = lamps.filter((mesh) => mesh.userData.lens === 'front');
  if (front.length) {
    const origin = new THREE.Vector3();
    for (const mesh of front) origin.add(mesh.position);
    origin.divideScalar(front.length);
    origin.z += 0.18;
    model.userData.headlights = origin;
  }
  model.userData.lamps = lamps;
  return model;
}

export function lightVehicle(model, beam, night) {
  const source = model.userData.headlights;
  beam.intensity = source ? night * 180 : 0;
  for (const mesh of model.userData.lamps) {
    mesh.material.emissiveIntensity = night * (mesh.userData.lens === 'front' ? 1.75 : 0.8);
  }
  if (source && night > 0) {
    model.localToWorld(beam.position.copy(source));
    beam.target.position.set(source.x, source.y - 0.98, source.z + 17);
    model.localToWorld(beam.target.position);
  }
}
