// Monumentos pequeños y piezas de calle con forma propia: busto, estelas, fuentes, cruces, memoriales.
// Cada pieza se dibuja mirando una o varias fotos de Wikimedia Commons (raw/photos/memorials/, autor y
// licencia en CREDITS de cada foto); las medidas son estimaciones a ojo a partir de ellas. Las que no
// tienen foto propia llevan `approx: true`. Se identifican por su nodo de OpenStreetMap (data/detail.json)
// o, si OSM no las tiene, por un punto fijo sacado de la geoetiqueta de la foto.
// Cada pieza se modela con los pies en el origen, mirando a +z (su derecha es -x), y luego se gira.
import * as THREE from '../vendor/three.module.js';
import { SEA_LIMIT } from './world.js';
import { sculptor } from './statues.js';

// Miembro de dos tramos con la articulación redondeada.
function limb(k, a, b, c, [r0, r1, r2], tone) {
  k.rod(a, b, r0, r1, tone);
  k.rod(b, c, r1, r2, tone);
  k.ball(r1, b, tone, [1, 1, 1], 6);
}

function head(k, x, y, z, r, skin, hair) {
  k.rod([x, y - r * 1.6, z - r * 0.15], [x, y - r * 0.5, z], r * 0.5, r * 0.46, skin);
  k.ball(r, [x, y, z], skin, [0.9, 1.1, 0.95], 10);
  k.box(r * 0.25, r * 0.4, r * 0.35, x, y - r * 0.1, z + r * 0.95, skin);
  if (hair) k.ball(r * 1.08, [x, y + r * 0.22, z - r * 0.2], hair, [0.98, 1, 0.98]);
}

// Busto desde y hacia arriba: hombros, cuello, cabeza y, si se pide, barba, bigote, gafas y tocado.
function bust(k, y, { r = 0.17, skin, cloth = skin, hair, beard, stache, glasses, hat, hatTone, z = 0, wide = 1 }) {
  const w = r * wide;
  k.turned([[2.2 * w, y], [2.3 * w, y + 0.5 * r], [1.9 * w, y + 1.4 * r], [1.05 * w, y + 2.1 * r], [0.5 * r, y + 2.4 * r]], cloth, { sz: 0.5, z, seg: 10 });
  const hy = y + 3.5 * r;
  head(k, 0, hy, z, r, skin, hair);
  for (const s of [-1, 1]) k.ball(r * 0.2, [s * r * 0.9, hy, z - r * 0.05], skin, [0.5, 1.2, 0.8], 5);
  if (beard) k.ball(r * 0.78, [0, hy - r * 0.8, z + r * 0.45], beard, [0.95, 1.35, 0.75], 8);
  if (stache) k.box(r * 0.75, r * 0.15, r * 0.3, 0, hy - r * 0.42, z + r * 0.95, stache);
  if (glasses) for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(r * 0.3, 0.011, 4, 10).translate(s * r * 0.4, hy + r * 0.1, z + r * 0.88), glasses);
  const tone = hatTone ?? '#444';
  if (hat === 'beret') k.ball(r * 1.3, [0, hy + r * 0.95, z - r * 0.05], tone, [1, 0.42, 1.05], 10);
  if (hat === 'crown') {
    k.rod([0, hy + r * 0.8, z], [0, hy + r * 1.7, z], r * 1.05, r * 1.18, tone, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.box(r * 0.34, r * 0.34, r * 0.3, Math.sin(a) * r * 1.12, hy + r * 1.88, z + Math.cos(a) * r * 1.12, tone, [0, a, 0]);
    }
  }
  if (hat === 'helmet') {
    k.rod([0, hy + r * 0.55, z], [0, hy + r * 0.75, z], r * 1.1, r * 1.1, tone, 10);
    k.ball(r * 1.05, [0, hy + r * 0.62, z - r * 0.05], tone, [1, 0.8, 1.02], 9);
  }
  return hy + r * 1.2;
}

// Línea de texto sugerida: tacos oscuros de ancho variable, sin letras reales.
function lettering(k, x, y, z, width, tone, rows = 1, height = 0.07, gap = 0.17) {
  for (let row = 0; row < rows; row++) {
    const n = Math.max(3, Math.round(width / 0.11));
    for (let i = 0; i < n; i++) {
      const w = (width / n) * (0.55 + 0.35 * ((i * 7 + row * 3) % 3) / 2);
      k.box(w, height, 0.012, x - width / 2 + (i + 0.5) * (width / n), y - row * gap, z, tone);
    }
  }
}

// Alfonso Torres: tres lienzos de azulejo gris azulado al pie de la roca, con medallón y relieve de bronce.
function alfonsoTorres(k) {
  const tile = '#aeb8c6';
  const tileDark = '#97a2b3';
  const patina = '#6d8f72';
  const stone = '#b8aa8d';
  k.block(15.4, 1.7, -0.5, 0.55, stone, 0, 0.45);
  k.block(15.4, 0.9, -0.5, 0.37, '#c0b293', 0, 2);
  k.block(15.4, 0.9, -0.5, 0.18, '#c6b99b', 0, 2.9);
  // Roca de detrás.
  k.block(17, 2.2, -0.5, 3.4, '#c6a981', 0, -1.6);
  k.box(6, 1.8, 1.6, -4.5, 3.6, -1.6, '#b99b73', [0, 0.2, 0.05]);
  k.box(5, 1.4, 1.6, 5, 3.4, -1.5, '#d1b58d', [0, -0.15, -0.05]);
  const y0 = 0.55;
  // Lienzo izquierdo (el más alto), central y derecho, con una junta hueca entre ellos.
  k.block(2.7, 0.8, y0, y0 + 2.85, tile, -4.2, 0);
  k.block(4.6, 0.8, y0, y0 + 2.6, tile, 0, 0);
  k.block(3.1, 0.8, y0, y0 + 2.3, tileDark, 4.1, 0);
  k.block(0.7, 0.5, y0, y0 + 2.5, '#8b96a8', -2.5, 0.12);
  // Medallón del alcalde y su placa.
  k.turned([[0.01, 2.1], [0.5, 2.08], [0.55, 2.2], [0.5, 2.3], [0.01, 2.34]].map(([r, y]) => [r, y + 0.7]), patina, { x: -4.2, z: 0.4, sz: 0.2, seg: 10 });
  k.add(new THREE.CircleGeometry(0.52, 10).translate(-4.2, 2.85, 0.43), patina);
  k.ball(0.2, [-4.25, 2.85, 0.47], '#86a58a', [1, 1.2, 0.5], 6);
  k.box(0.6, 0.4, 0.03, -4.2, 1.75, 0.42, '#7b5d38');
  // «CARTAGENA A SU ILUSTRE ALCALDE / ALFONSO TORRES» en bronce dorado.
  lettering(k, 0, y0 + 1.95, 0.42, 3.4, '#a58a4a', 2, 0.08, 0.26);
  // Relieve de la derecha: edificios y cuatro figuras en bronce verde.
  k.box(2.4, 1.2, 0.05, 4.1, y0 + 1.0, 0.42, patina);
  k.box(0.5, 0.9, 0.1, 3.05, y0 + 0.9, 0.46, '#58795e');
  for (const [x, h] of [[3.9, 1.0], [4.3, 1.05], [4.75, 0.55]]) {
    k.rod([x, y0 + 0.45, 0.5], [x, y0 + 0.45 + h, 0.5], 0.09, 0.07, '#58795e', 6);
    k.ball(0.09, [x, y0 + 0.5 + h, 0.5], '#58795e', [1, 1.1, 1], 6);
  }
  // Bancadas de hierro oxidado al pie del lienzo.
  for (const x of [-4, -1, 2]) k.box(1.2, 0.07, 0.35, x, y0 + 0.04, 0.55, '#6e3f22');
  return [[-5, 1.3, 2.4], [-1.7, 1.3, 2.4], [1.7, 1.3, 2.4], [5, 1.3, 2.4]];
}

// Asdrúbal el Bello: busto de piedra blanca sobre pilar de sillares, con un pórtico bajo que lleva la placa.
function asdrubal(k) {
  const ashlar = '#d1a96f';
  const joint = '#b88f58';
  const pale = '#d9d4c6';
  k.block(5.2, 4.3, -0.5, 0.12, '#cdbf9d');
  k.block(4.4, 3.5, 0.12, 0.3, '#d3c6a5', 0, -0.1);
  k.taper(1.05, 0.9, 0.9, 0.8, 0.3, 2.45, ashlar);
  // Juntas a la vista en el pilar.
  for (const y of [0.9, 1.5, 2.1]) k.box(0.95, 0.025, 0.015, 0, y, 0.42, joint);
  for (const x of [-0.17, 0.17]) k.box(0.025, 2.1, 0.015, x, 1.4, 0.43, joint);
  // Dos rampas de sillar en el pie.
  for (const x of [-0.7, 0.7]) k.box(0.35, 0.3, 1.3, x, 0.55, 0.95, '#d4b27a', [-0.55, 0, 0]);
  // Pórtico con la placa clara.
  k.block(0.38, 0.6, 0.3, 1.75, ashlar, 1.0, -0.1);
  k.block(0.38, 0.6, 0.3, 1.75, ashlar, 2.6, -0.1);
  k.block(2.0, 0.6, 1.75, 2.05, '#cfa56a', 1.8, -0.1);
  k.block(1.2, 0.4, 0.3, 1.55, '#c79a62', 1.8, -0.15);
  k.box(1.25, 0.6, 0.03, 1.8, 1.25, 0.07, pale);
  lettering(k, 1.8, 1.4, 0.09, 1.0, '#6f6a5c', 3, 0.05, 0.1);
  bust(k, 2.45, { r: 0.2, skin: '#e4ded0', cloth: '#dcd5c3', beard: '#d5cfbf', hat: 'helmet', hatTone: '#d9d2c1', z: 0.0 });
  return [[0, 0, 1.2], [1.8, 0, 1.5]];
}

// Alfonso X el Sabio: busto verde con corona almenada sobre un bloque de mármol blanco con vetas ocres.
function alfonsoX(k) {
  const marble = '#e6e4dc';
  k.block(1.15, 0.65, -0.3, 1.3, marble);
  k.box(0.32, 1.2, 0.5, 0.7, 0.5, -0.05, '#dcc9a1', [0, 0.25, 0.08]);
  k.box(0.9, 0.04, 0.012, 0, 0.45, 0.33, '#d9a95c', [0, 0, -0.18]);
  k.box(0.75, 0.04, 0.012, 0.15, 0.85, 0.33, '#d9a95c', [0, 0, 0.5]);
  k.box(0.8, 0.6, 0.03, 0, 0.85, 0.335, '#3d6f66');
  for (const [x, y] of [[-0.28, 1.12], [0, 1.12], [0.28, 1.12]]) k.box(0.1, 0.1, 0.012, x, y, 0.352, '#7fa398');
  lettering(k, 0, 0.9, 0.355, 0.62, '#9db8ae', 4, 0.025, 0.07);
  bust(k, 1.3, { r: 0.17, skin: '#4f8f84', cloth: '#487f76', hair: '#41766d', beard: '#438176', hat: 'crown', hatTone: '#4a867b' });
  return 0.85;
}

// Vicente Ros: busto de bronce con boina y capa sobre un pedestal de granito con la dedicatoria.
function vicenteRos(k) {
  const granite = '#a79e92';
  k.block(0.62, 0.52, -0.4, 1.12, granite);
  k.block(0.92, 0.68, 1.12, 1.24, '#b2a99d');
  k.block(0.82, 0.58, 1.24, 1.36, '#aba296');
  lettering(k, 0, 1.0, 0.27, 0.46, '#2d2a28', 1, 0.09);
  lettering(k, 0, 0.82, 0.27, 0.5, '#2d2a28', 1, 0.09);
  lettering(k, 0, 0.64, 0.27, 0.5, '#2d2a28', 1, 0.09);
  lettering(k, 0, 0.45, 0.27, 0.3, '#2d2a28', 1, 0.06);
  bust(k, 1.36, { r: 0.15, skin: '#5d4b42', cloth: '#574540', hat: 'beret', hatTone: '#4f3f38', wide: 1.1 });
  k.plate([[-0.34, 1.52], [0.34, 1.52], [0.4, 1.38], [-0.4, 1.38]], 0.28, 0.02, '#5a4741');
  return 0.65;
}

// Juan Jorquera del Valle: busto de bronce verdoso con gafas sobre un pedestal de mármol blanco.
function jorquera(k) {
  const marble = '#e9e5d9';
  k.block(0.85, 0.52, -0.4, 1.0, marble);
  k.block(1.0, 0.66, 1.0, 1.1, '#efebe0');
  k.block(0.78, 0.46, 1.1, 1.16, '#e6e1d4');
  lettering(k, 0, 0.78, 0.265, 0.62, '#a28b4f', 1, 0.07);
  lettering(k, 0, 0.58, 0.265, 0.38, '#a28b4f', 1, 0.05);
  lettering(k, 0, 0.4, 0.265, 0.6, '#a28b4f', 1, 0.07);
  bust(k, 1.16, { r: 0.15, skin: '#697f75', cloth: '#657b71', stache: '#5c7268', glasses: '#4a5a54', hair: '#667c72', wide: 1.05 });
  return 0.6;
}

// Marcos Jiménez de la Espada: busto de mármol blanco con barba y pajarita sobre pedestal escalonado.
function espada(k) {
  const marble = '#e8e5dc';
  k.block(1.0, 0.8, -0.4, 0.4, '#e3e0d6');
  k.block(0.78, 0.6, 0.4, 1.55, marble);
  k.block(0.9, 0.68, 1.55, 1.64, '#efece4');
  k.box(0.52, 0.52, 0.03, 0, 1.0, 0.31, '#4c4743');
  lettering(k, 0.03, 1.1, 0.33, 0.34, '#d6d0c4', 3, 0.05, 0.09);
  bust(k, 1.64, { r: 0.17, skin: '#ebe8df', cloth: '#e3e0d6', beard: '#e5e2d9', hair: '#e8e5dc', stache: '#e5e2d9', wide: 1.0 });
  k.box(0.14, 0.05, 0.04, 0, 1.64 + 0.5, 0.15, '#cfcbc0');
  return 0.65;
}

// Comandante Villamartín: cabeza de bronce sobre un busto de piedra gris y un pilar con la dedicatoria.
function villamartin(k) {
  const stone = '#b0b1a8';
  k.block(1.02, 0.78, -0.4, 0.6, '#a6a79f');
  k.taper(0.74, 0.58, 0.68, 0.52, 0.6, 2.35, stone);
  k.block(0.82, 0.66, 2.35, 2.43, '#b8b9b1');
  lettering(k, 0, 1.95, 0.3, 0.52, '#40413d', 1, 0.07);
  lettering(k, 0, 1.74, 0.3, 0.34, '#40413d', 1, 0.07);
  lettering(k, 0, 1.5, 0.3, 0.5, '#40413d', 1, 0.08);
  lettering(k, 0, 1.25, 0.3, 0.42, '#40413d', 1, 0.07);
  k.turned([[0.36, 2.43], [0.34, 2.62], [0.2, 2.86], [0.06, 2.93]], '#b8b9b1', { sz: 0.6, seg: 8 });
  head(k, 0, 3.13, 0.03, 0.15, '#35302d', '#2f2a27');
  k.box(0.14, 0.04, 0.1, 0, 3.0, 0.15, '#2f2a27');
  return 0.68;
}

// Cronista Isidoro Valverde: busto verdoso en un pedestal de sillar sobre un macizo escalonado de piedra
// dorada (plaza que lleva su nombre). La foto solo enseña la mitad del macizo: forma aproximada.
function valverde(k) {
  const sand = '#cfa971';
  const light = '#d8b57d';
  k.taper(5.4, 1.5, 4.6, 1.2, -0.5, 1.0, sand);
  k.box(4.6, 0.05, 0.02, 0, 0.7, 0.62, '#4e3f2c');
  k.block(4.0, 1.0, 1.0, 1.35, light, 0, -0.1);
  k.block(1.1, 0.9, 1.35, 2.3, '#d5b17b', 0.4, -0.1);
  k.box(0.4, 0.4, 0.03, 0.4, 1.9, 0.37, '#4b4741');
  bust(k, 2.3, { r: 0.17, skin: '#8da58f', cloth: '#87a089', hair: '#7c9680', x: 0 });
  return [[-1.9, 0, 1.4], [0, 0, 1.4], [1.9, 0, 1.4]];
}

// San Isidoro: estela de caliza crema con el obispo y su mitra asomando de un hueco tallado.
function sanIsidoro(k) {
  const lime = '#e3d9c2';
  const rough = '#cfc3a8';
  k.block(1.25, 0.6, -0.3, 3.2, lime);
  // Costado derecho picado con la gradina.
  for (let i = 0; i < 11; i++) k.box(0.2, 0.1, 0.62, 0.64, 0.25 + i * 0.26, 0, rough, [0, 0, -0.35]);
  // Tallado alto: nicho en el que se ve la cabeza, barba y mitra.
  k.block(0.75, 0.3, 2.35, 3.25, '#d6c9ac', -0.25, 0.22);
  k.ball(0.19, [-0.18, 2.95, 0.38], '#ebe3d0', [0.9, 1.1, 0.8], 8);
  k.ball(0.17, [-0.2, 2.75, 0.4], '#ebe3d0', [0.9, 1.4, 0.6], 7);
  k.add(new THREE.ConeGeometry(0.17, 0.55, 5).scale(1, 1, 0.5).rotateZ(-0.35).translate(0.02, 3.3, 0.4), '#ebe3d0');
  k.ball(0.28, [0.12, 2.65, 0.3], '#ece5d4', [1, 0.85, 0.5], 8);
  // Hueco medio con la segunda figura.
  k.ball(0.24, [-0.3, 1.95, 0.3], '#d3c7ab', [1, 1.3, 0.4], 7);
  k.box(0.52, 0.04, 0.02, -0.18, 1.75, 0.31, '#bfb398');
  lettering(k, 0, 1.3, 0.31, 0.78, '#8e8472', 6, 0.04, 0.11);
  k.block(0.9, 0.5, -0.5, -0.3, '#7d7a72');
  return 0.9;
}

// Miliario romano: cilindro de acero corten sobre un disco adoquinado con anillo rojo y rosa de rumbos.
function miliario(k) {
  const corten = '#8a4a2c';
  k.add(new THREE.CylinderGeometry(3.3, 3.3, 0.06, 24).translate(0, 0.03, 0), '#b9524a');
  k.add(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 24).translate(0, 0.07, 0), '#b9ae98');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    k.box(0.16, 0.025, 1.7, Math.sin(a) * 1.7, 0.13, Math.cos(a) * 1.7, '#9a6f3c', [0, a, 0]);
  }
  k.turned([[0.46, 0.12], [0.46, 3.6], [0.44, 3.62], [0, 3.62]], corten, { seg: 18 });
  for (const y of [3.25, 2.95, 2.4]) k.add(new THREE.TorusGeometry(0.46, 0.01, 3, 18, Math.PI * 1.2).rotateX(Math.PI / 2).rotateZ(1.6).translate(0, y, 0), '#3c2619');
  k.box(0.46, 0.4, 0.03, 0.1, 1.5, 0.47, '#a28b55');
  return 0.6;
}

// Pilón de los Burros: fuente de piedra con pilastras de bolas, remate de arco, escudo, placa y pilón.
function pilon(k) {
  const stone = '#c8c3b6';
  const pale = '#d9d6cc';
  const blue = '#2b5aa6';
  k.block(2.9, 1.0, -0.5, 1.28, '#cfcac0', 0, 0.0);
  k.block(2.75, 0.6, 1.28, 1.55, '#bdb8ac', 0, 0.12);
  k.box(0.1, 0.06, 0.1, -0.4, 1.34, 0.45, '#b69b52');
  // Pilón: artesa ancha y baja que sale hacia delante.
  k.turned([[0.01, 0.1], [0.9, 0.18], [1.0, 0.45], [1.06, 0.95], [0.95, 0.95], [0.88, 0.75], [0.01, 0.72]], stone, { z: 0.65, sx: 1.55, sz: 0.55, seg: 14 });
  // Lienzo con arco de ola y filete azul.
  k.plate([[-1.0, 1.28], [1.0, 1.28], [1.0, 3.0], [0.55, 3.05], [0, 3.42], [-0.55, 3.05], [-1.0, 3.0]], 0.4, 0, pale);
  k.plate([[-1.0, 3.0], [-0.55, 3.05], [0, 3.42], [0.55, 3.05], [1.0, 3.0], [1.0, 3.08], [0.55, 3.14], [0, 3.5], [-0.55, 3.14], [-1.0, 3.08]], 0.44, 0, blue);
  // Escudo ovalado con torre, placa oscura y chorro.
  k.ball(0.38, [0, 2.55, 0.22], '#dcd8cd', [0.82, 1.1, 0.25], 10);
  k.box(0.24, 0.4, 0.05, 0, 2.55, 0.34, '#bdb7a6');
  k.box(1.55, 0.8, 0.03, 0, 1.95, 0.215, '#4d5358');
  lettering(k, 0, 2.15, 0.235, 1.2, '#c5c8c3', 4, 0.04, 0.11);
  // Pilastras de sillar con tapa de azulejo azul y bola.
  for (const s of [-1, 1]) {
    k.block(0.72, 0.62, -0.5, 3.6, '#bfbaae', s * 1.38, 0.0);
    for (const y of [0.4, 1.1, 1.8, 2.5]) k.box(0.74, 0.025, 0.64, s * 1.38, y, 0, '#a39e92');
    k.block(0.82, 0.72, 3.6, 3.7, blue, s * 1.38, 0);
    k.ball(0.25, [s * 1.38, 3.98, 0], '#cfcdc5', [1, 1, 1], 10);
  }
  return [[-1.2, 0.2, 1.1], [1.2, 0.2, 1.1], [0, 0.9, 1.1]];
}

// Santiago Apóstol: bronce de túnica ancha que señala hacia delante, con bordón en cruz, sobre una roca.
function santiago(k) {
  const bronze = '#3d4a40';
  const rock = '#cfa772';
  k.block(2.4, 1.7, -0.6, 0.15, '#b78e5d', 0, 0);
  k.box(2.2, 1.5, 1.7, 0, 0.55, 0, rock, [0.12, 0.5, 0.08]);
  k.box(1.5, 0.9, 1.3, 0.55, 1.0, 0.2, '#d8b682', [-0.1, -0.4, 0.2]);
  k.box(1.1, 0.8, 1.0, -0.6, 0.95, -0.2, '#c49b66', [0.2, 0.3, -0.1]);
  const y = 1.3;
  // Túnica en campana y manto que se abre por los lados.
  k.turned([[0.62, y], [0.55, y + 0.5], [0.38, y + 1.1], [0.36, y + 1.5], [0.24, y + 1.9], [0.1, y + 2.05]], bronze, { sz: 0.65, seg: 10 });
  k.plate([[-0.7, y + 0.05], [-0.4, y + 1.7], [0.45, y + 1.72], [0.75, y + 0.05]], 0.12, -0.24, '#344138');
  k.plate([[-0.78, y + 0.15], [-0.55, y + 1.15], [-0.4, y + 1.7], [-0.2, y + 1.7], [-0.3, y + 0.3]], 0.3, 0.1, '#36433a');
  k.plate([[0.78, y + 0.15], [0.55, y + 1.15], [0.4, y + 1.7], [0.2, y + 1.7], [0.3, y + 0.3]], 0.3, 0.1, '#36433a');
  head(k, 0.02, y + 2.3, 0.04, 0.17, '#4b5a4e', '#3a463d');
  k.ball(0.14, [0.02, y + 2.12, 0.18], '#3f4c42', [1, 1.5, 0.8], 7);
  // Brazo izquierdo extendido señalando; derecho con el bordón.
  limb(k, [-0.3, y + 1.75, 0], [-0.62, y + 1.9, 0.18], [-0.9, y + 2.2, 0.42], [0.11, 0.09, 0.055], bronze);
  limb(k, [0.3, y + 1.75, 0], [0.6, y + 1.4, 0.15], [0.62, y + 1.1, 0.38], [0.11, 0.09, 0.055], bronze);
  k.rod([0.62, y + 0.0, 0.38], [0.58, y + 3.2, 0.2], 0.03, 0.027, '#3a3a38');
  k.box(0.6, 0.045, 0.045, 0.58, y + 3.0, 0.2, '#3a3a38');
  k.box(0.045, 0.45, 0.045, 0.58, y + 3.03, 0.2, '#3a3a38');
  return 1.4;
}

// Juan Sebastián Elcano: globo de varillas de acero oxidado con los continentes, y el marino arriba.
function elcano(k) {
  const rust = '#9b5532';
  k.block(1.15, 1.15, -0.4, 1.35, '#b9b4a8');
  const cy = 2.25;
  for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.9, 0.018, 4, 18).rotateY((i / 6) * Math.PI).translate(0, cy, 0), rust);
  for (const [lat, s] of [[0, 1], [0.45, 0.89], [-0.45, 0.89], [0.8, 0.62], [-0.8, 0.62]]) k.add(new THREE.TorusGeometry(0.9 * s, 0.018, 4, 18).rotateX(Math.PI / 2).translate(0, cy + Math.sin(lat) * 0.9 * (lat ? 1 : 0), 0), rust);
  // Manchas de tierra: placas curvas de chapa a un lado.
  for (const [x, y, z, w, h] of [[0.1, cy + 0.2, 0.86, 0.5, 0.55], [-0.35, cy - 0.15, 0.8, 0.4, 0.3], [0.45, cy - 0.35, 0.74, 0.35, 0.3], [0.0, cy + 0.65, 0.55, 0.45, 0.25]]) k.box(w, h, 0.02, x, y, z, '#7a4125', [0, 0, x * 0.5]);
  // Marino de pie en lo alto, con tricornio y timón.
  const top = cy + 0.9;
  k.rod([0, top, 0], [0, top + 0.28, 0.02], 0.07, 0.06, '#4b3a30');
  k.rod([0, top + 0.25, 0], [0, top + 0.44, 0.02], 0.08, 0.06, '#4b3a30');
  k.ball(0.045, [0, top + 0.5, 0.02], '#4b3a30');
  k.box(0.14, 0.025, 0.12, 0, top + 0.55, 0.02, '#3a2c24');
  k.add(new THREE.TorusGeometry(0.15, 0.012, 4, 10).translate(0.12, top + 0.3, 0.05), '#3d2d25');
  return 0.9;
}

// Infante de Marina: bronce de uniforme marcha con fusil al hombro, sobre una losa de mármol blanco a ras.
function infante(k) {
  const bronze = '#6a4635';
  const dark = '#573828';
  const slab = '#d8d7d1';
  k.add(new THREE.BoxGeometry(1.5, 0.1, 1.5).rotateY(0.35).translate(0, 0.0, 0.1), slab);
  // Pierna derecha firme y la izquierda adelantada.
  k.rod([0.12, 0.98, 0], [0.12, 0.1, 0.04], 0.12, 0.09, bronze, 8);
  k.box(0.14, 0.09, 0.3, 0.12, 0.05, 0.12, dark);
  limb(k, [-0.12, 0.98, 0], [-0.28, 0.5, 0.28], [-0.5, 0.18, 0.6], [0.12, 0.1, 0.085], bronze);
  k.box(0.14, 0.09, 0.3, -0.5, 0.17, 0.72, dark, [0.45, 0, 0]);
  // Casaca con cinturón, solapas y bolsillos.
  k.turned([[0.2, 0.92], [0.25, 1.1], [0.2, 1.3], [0.27, 1.55], [0.28, 1.65], [0.12, 1.75], [0.09, 1.8]], bronze, { sz: 0.7, seg: 9 });
  k.box(0.46, 0.07, 0.3, 0, 1.12, 0.0, dark);
  k.box(0.08, 0.1, 0.04, 0, 1.12, 0.17, '#8d7352');
  for (const s of [-1, 1]) {
    k.box(0.1, 0.1, 0.04, s * 0.14, 1.45, 0.18, dark);
    k.ball(0.11, [s * 0.3, 1.64, 0], bronze, [1.1, 0.7, 1], 6);
  }
  head(k, 0, 1.95, 0.04, 0.13, '#76503d', null);
  // Gorra de plato con visera.
  k.rod([0, 2.05, 0.03], [0, 2.14, 0.03], 0.14, 0.17, bronze, 10);
  k.box(0.22, 0.03, 0.15, 0, 2.05, 0.19, dark, [0.15, 0, 0]);
  // Brazo derecho a la cadera sujetando el fusil; el izquierdo, colgado.
  limb(k, [0.29, 1.6, 0], [0.38, 1.25, 0.04], [0.28, 1.0, 0.14], [0.09, 0.075, 0.05], bronze);
  limb(k, [-0.28, 1.6, 0], [-0.36, 1.28, 0.05], [-0.2, 1.1, 0.16], [0.09, 0.075, 0.05], bronze);
  // Fusil al hombro, con el cañón por encima de la cabeza.
  k.rod([0.28, 0.98, 0.14], [0.2, 2.45, 0.02], 0.028, 0.02, '#4b3a2f', 5);
  k.rod([0.2, 2.4, 0.02], [0.18, 2.62, 0.01], 0.012, 0.01, '#3d3d3b', 4);
  return 0.9;
}

// El Viajero: bronce sentado en una maleta, con sombrero y barba, sobre bloques de arenisca sin desbastar.
function viajero(k) {
  const sand = '#d3b073';
  const bronze = '#3e5648';
  k.box(1.4, 0.8, 1.0, -0.5, 0.35, -0.1, '#c9a76c', [0, 0.25, 0]);
  k.box(1.5, 0.85, 1.05, 0.75, 0.35, 0.1, '#d6b57a', [0, -0.15, 0]);
  k.box(1.9, 0.85, 1.25, 0.1, 1.15, 0, sand, [0, 0.05, 0]);
  k.box(0.5, 0.03, 0.4, 0.15, 1.18, 0.64, '#496450');
  const y = 1.58;
  // Maleta con herrajes y el abrigo cayendo.
  k.box(0.5, 0.42, 0.34, -0.38, y + 0.2, 0.0, '#3b4f42');
  k.box(0.52, 0.04, 0.36, -0.38, y + 0.2, 0.0, '#2f4036');
  // Piernas cruzadas, una al frente.
  limb(k, [-0.15, y + 0.5, 0.05], [0.12, y + 0.46, 0.28], [0.34, y + 0.02, 0.4], [0.11, 0.09, 0.06], bronze);
  limb(k, [-0.12, y + 0.5, -0.05], [0.0, y + 0.18, 0.18], [0.2, y + 0.04, 0.3], [0.11, 0.09, 0.06], bronze);
  k.box(0.2, 0.09, 0.14, 0.36, y + 0.04, 0.4, '#2b3b32');
  // Torso reclinado, abrigo largo.
  k.rod([-0.28, y + 0.5, 0], [-0.2, y + 1.15, 0.12], 0.21, 0.2, bronze, 8);
  k.plate([[-0.55, y + 0.4], [-0.1, y + 0.45], [0.05, y + 0.0], [-0.4, y - 0.05]], 0.35, 0, '#37493e');
  head(k, -0.14, y + 1.38, 0.18, 0.12, '#4a6556', '#3a4e42');
  k.ball(0.1, [-0.12, y + 1.25, 0.28], '#3a4e42', [1, 1.5, 0.8], 6);
  k.add(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 10).translate(-0.14, y + 1.53, 0.17), '#35493e');
  k.add(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 12).translate(-0.14, y + 1.5, 0.17), '#35493e');
  // Brazo apoyado en la rodilla y otro sobre el muslo.
  limb(k, [-0.1, y + 1.05, 0.28], [0.12, y + 0.82, 0.4], [0.22, y + 0.64, 0.32], [0.08, 0.065, 0.045], bronze);
  limb(k, [-0.28, y + 1.05, -0.08], [-0.2, y + 0.62, -0.08], [-0.05, y + 0.52, 0.2], [0.08, 0.065, 0.045], bronze);
  k.box(0.4, 0.28, 0.03, 0.05, 1.0, 0.64, '#7a6c4a');
  return [[-0.6, -0.1, 1.2], [0.8, 0.1, 1.2]];
}

// Crucero de Cartagena: cruz de granito sobre fuste octogonal con capitel de hojas y Cristo, en tres gradas.
function crucero(k) {
  const granite = '#8f8b81';
  const light = '#9c978b';
  k.block(3.3, 3.3, -0.5, 0.18, '#a5a29a');
  k.block(2.4, 2.4, 0.18, 0.5, light);
  k.block(1.85, 1.85, 0.5, 0.8, granite);
  k.turned([[0.75, 0.8], [0.7, 0.95], [0.46, 1.25], [0.4, 1.3]], granite, { seg: 8, turn: Math.PI / 8 });
  k.turned([[0.26, 1.3], [0.24, 3.4]], granite, { seg: 8, turn: Math.PI / 8 });
  k.box(0.28, 0.5, 0.06, 0, 1.75, 0.22, '#7e7a70');
  // Escudo en el fuste y figurita de la Virgen más arriba.
  k.ball(0.1, [0, 2.4, 0.24], '#8a867c', [0.8, 1.1, 0.4], 6);
  k.turned([[0.28, 3.4], [0.34, 3.5], [0.4, 3.7], [0.38, 3.95]], '#868278', { seg: 8 });
  for (const s of [-1, 1]) k.ball(0.14, [s * 0.35, 3.75, 0], '#868278', [0.9, 1.3, 0.9], 6);
  // Cruz con Cristo.
  k.box(0.2, 1.4, 0.18, 0, 4.7, 0, granite);
  k.box(1.0, 0.2, 0.18, 0, 4.95, 0, granite);
  k.box(0.2, 0.2, 0.1, 0, 5.5, 0.01, '#7e7a70');
  k.rod([0, 4.72, 0.13], [0, 5.12, 0.14], 0.045, 0.06, '#77736a');
  k.ball(0.05, [0, 5.18, 0.14], '#77736a');
  for (const s of [-1, 1]) k.rod([s * 0.06, 5.1, 0.14], [s * 0.35, 5.0, 0.14], 0.025, 0.02, '#77736a', 4);
  return 1.6;
}

// Los Ángeles Custodios: ángel alado de pie con un niño sentado en el borde de un bloque de mármol rosado.
function angeles(k) {
  const marble = '#a98a8d';
  const bronze = '#493c35';
  const dark = '#3b312b';
  k.block(1.25, 1.2, -0.5, 1.22, marble);
  k.block(1.35, 1.3, 1.22, 1.3, '#b79a9b');
  k.box(0.9, 0.55, 0.03, -0.05, 0.62, 0.62, '#3a3a3d');
  k.box(0.35, 0.55, 0.03, 0.82, 0.78, 0.62, '#c9c1ad');
  const y = 1.3;
  // Túnica larga con mangas anchas.
  k.turned([[0.5, y], [0.4, y + 0.6], [0.33, y + 1.3], [0.28, y + 1.5], [0.24, y + 1.7], [0.1, y + 1.8]], bronze, { sz: 0.7, seg: 10 });
  head(k, 0, y + 2.0, 0.06, 0.13, '#55463e', '#3f342e');
  k.ball(0.15, [0, y + 1.9, -0.06], '#3f342e', [1, 1.3, 0.9], 7);
  // Alas: dos placas en abanico detrás.
  for (const s of [-1, 1]) {
    k.plate([[s * 0.1, y + 0.7], [s * 0.9, y + 1.0], [s * 1.0, y + 2.3], [s * 0.7, y + 2.8], [s * 0.2, y + 1.9]], 0.06, -0.3, bronze);
    for (let i = 0; i < 4; i++) k.box(0.06, 0.6, 0.05, s * (0.45 + i * 0.12), y + 1.6 + i * 0.1, -0.26, dark, [0, 0, -s * 0.35]);
  }
  // Brazo izquierdo levantado y derecho extendido hacia el niño.
  limb(k, [-0.25, y + 1.65, 0], [-0.55, y + 1.8, 0.1], [-0.72, y + 2.1, 0.2], [0.1, 0.075, 0.045], bronze);
  limb(k, [0.25, y + 1.65, 0], [0.5, y + 1.45, 0.15], [0.4, y + 1.1, 0.35], [0.1, 0.075, 0.045], bronze);
  // Niño sentado en la arista, con gorra en las manos.
  k.rod([0.62, y + 0.1, 0.28], [0.58, y + 0.75, 0.3], 0.14, 0.15, bronze, 8);
  k.rod([0.62, y + 0.1, 0.28], [0.7, y - 0.35, 0.52], 0.07, 0.06, bronze, 6);
  k.rod([0.5, y + 0.1, 0.3], [0.5, y - 0.4, 0.62], 0.07, 0.06, bronze, 6);
  k.box(0.1, 0.07, 0.2, 0.7, y - 0.42, 0.62, dark);
  k.box(0.1, 0.07, 0.2, 0.5, y - 0.45, 0.72, dark);
  head(k, 0.58, y + 1.0, 0.35, 0.1, '#55463e', '#3f342e');
  k.add(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10).translate(0.4, y + 0.38, 0.55), '#3a3029');
  return [[0.1, 0.1, 1.0]];
}

// José Martínez Monroy: busto de bronce oscuro con gafas redondas y moño, sobre un pedestal de granito rosado.
function monroy(k) {
  const granite = '#aaa49a';
  k.block(0.95, 0.7, -0.4, 1.05, granite);
  k.block(1.08, 0.82, 1.05, 1.15, '#b4aea4');
  k.box(0.28, 0.12, 0.012, -0.1, 0.35, 0.355, '#6f675c');
  bust(k, 1.15, { r: 0.16, skin: '#4c584f', cloth: '#505d54', glasses: '#38423c', hair: '#455149', wide: 1.1 });
  for (const s of [-1, 1]) k.ball(0.075, [s * 0.15, 1.15 + 0.16 * 3.5, -0.02], '#455149', [1, 1.3, 1], 6);
  return 0.7;
}

// Fuente de la calle Real: abanico de azulejos azules con pilastras de urna y un chorro de piedra con escudo.
// En la calle está empotrada en un muro; aquí lleva su propio lienzo blanco detrás.
function fuenteCalleReal(k) {
  const blue = '#2d5aa8';
  const pale = '#d5dbea';
  k.block(6.2, 0.5, -0.3, 3.6, '#f0ede4', 0, -0.35);
  k.block(6.2, 0.9, -0.5, 0.45, '#c9b99c', 0, -0.1);
  // Abanico: ocho cuñas alternas de azulejo azul y claro.
  const cx = 0.3;
  const cy = 1.35;
  const R = 2.1;
  for (let i = 0; i < 8; i++) {
    const a0 = Math.PI * (i / 8);
    const a1 = Math.PI * ((i + 1) / 8);
    k.plate([[cx, cy], [cx + Math.cos(a0) * R, cy + Math.sin(a0) * R], [cx + Math.cos((a0 + a1) / 2) * R * 1.02, cy + Math.sin((a0 + a1) / 2) * R * 1.02], [cx + Math.cos(a1) * R, cy + Math.sin(a1) * R]], 0.05, -0.05, i % 2 ? pale : blue);
  }
  k.add(new THREE.TorusGeometry(R, 0.05, 4, 20, Math.PI).translate(cx, cy, -0.02), '#e1c35b');
  // Zócalo de azulejos con greca y pilastras con urna.
  k.box(4.6, 0.9, 0.05, 0.3, 0.9, -0.05, '#e3e6ee');
  k.box(4.6, 0.12, 0.06, 0.3, 1.38, -0.04, blue);
  for (const x of [-0.5, 0.0, 0.5, 1.0, 1.5, 2.0, -1.0, -1.5, -2.0]) k.box(0.3, 0.3, 0.01, x + 0.3, 0.85, -0.015, '#7f9bd0', [0, 0, Math.PI / 4]);
  for (const s of [-1, 1]) {
    k.block(0.62, 0.45, 0, 2.3, '#e0e4ee', s * 2.95, -0.1);
    k.box(0.4, 1.6, 0.03, s * 2.95, 1.2, 0.14, blue);
    k.block(0.7, 0.52, 2.3, 2.42, blue, s * 2.95, -0.1);
    k.turned([[0.06, 2.42], [0.18, 2.55], [0.22, 2.7], [0.16, 2.8], [0.2, 2.9]], '#6a6f84', { x: s * 2.95, z: -0.1, seg: 8 });
  }
  // Chorro de piedra con capucha, escudo y tres caños sobre la artesa.
  k.block(1.3, 0.8, 0.0, 1.5, '#b9ae97', 0.3, 0.15);
  k.taper(1.5, 0.95, 1.1, 0.7, 1.5, 2.15, '#b9ae97');
  k.box(0.5, 0.65, 0.04, 0.3, 1.0, 0.57, '#a79d86');
  k.ball(0.15, [0.3, 1.0, 0.6], '#c8bc9f', [1, 1.2, 0.4], 6);
  for (const x of [-0.25, 0.3, 0.85]) k.rod([x, 0.5, 0.57], [x, 0.3, 0.8], 0.03, 0.025, '#9a9486', 4);
  k.turned([[0.3, 0.12], [0.95, 0.2], [1.0, 0.45], [0.88, 0.5], [0.8, 0.34], [0.01, 0.3]], '#b9ae97', { x: 0.3, z: 1.0, sx: 1.2, sz: 0.55, seg: 12 });
  return [[-2.2, 0.5, 1.3], [0, 0.6, 1.4], [2.4, 0.5, 1.3]];
}

// Fuente de la plaza de San Ginés: rincón de azulejos blanquiazules con león dorado y artesa curva.
function fuenteSanGines(k) {
  const tile = '#e9ecf3';
  const blue = '#1f3f93';
  const stone = '#e1ddd0';
  // Dos cachetes de piedra clara con la curva de la moldura, y el lienzo de azulejos entre ellos.
  for (const s of [-1, 1]) {
    k.block(0.55, 0.9, 0, 1.3, stone, s * 1.45, 0);
    k.plate(s > 0 ? [[0.95, 0.7], [1.7, 0.7], [1.7, 1.6], [1.5, 1.7], [1.1, 1.5]] : [[-1.7, 0.7], [-0.95, 0.7], [-1.1, 1.5], [-1.5, 1.7], [-1.7, 1.6]], 0.4, 0, stone);
  }
  k.block(2.4, 0.35, 0.3, 1.5, tile, 0, -0.2);
  k.block(0.9, 0.5, 0.3, 2.45, tile, 0, -0.1);
  for (const x of [-0.45, 0.45]) k.box(0.05, 2.1, 0.52, x, 1.35, -0.1, blue);
  k.block(1.0, 0.55, 2.45, 2.55, blue, 0, -0.1);
  // Escudo de la ciudad y mascarón de león.
  k.box(0.3, 0.4, 0.03, 0, 2.05, 0.18, '#a97a3d');
  k.ball(0.27, [0, 1.52, 0.18], '#c9b178', [1, 1.05, 0.28], 10);
  k.rod([0, 1.15, 0.2], [0, 0.95, 0.3], 0.04, 0.035, '#9a9486', 4);
  k.turned([[0.01, 0.0], [1.2, 0.1], [1.25, 0.55], [1.15, 0.6], [1.1, 0.4], [0.01, 0.35]], tile, { x: 0, z: 0.9, sz: 0.62, seg: 14 });
  k.turned([[1.28, 0.5], [1.28, 0.6], [1.18, 0.6]], blue, { x: 0, z: 0.9, sz: 0.62, seg: 14 });
  return [[-1, 0.5, 1.5], [1, 0.5, 1.5]];
}

// Pérgolas de la plaza de España: cuatro pilares blancos de resaltos con vigas de madera sobre un zócalo bajo.
function pergolas(k) {
  const white = '#ebe8e0';
  const wood = '#b79a76';
  k.block(6.6, 1.5, -0.5, 0.5, '#e6e3da', 0, 0);
  k.block(6.0, 0.8, 0.5, 0.95, '#ece9e1', 0.0, -0.3);
  for (const x of [-2.5, -0.85, 0.85, 2.5]) {
    k.block(0.5, 0.45, 0.5, 4.3, white, x, 0);
    k.block(0.62, 0.3, 4.3, 4.45, '#dedbd2', x, 0);
    for (const s of [-1, 1]) k.block(0.4, 0.1, 3.4, 4.0, '#d2cdc0', x + s * 0.0, 0.27 * s);
  }
  for (const [a, b] of [[-2.5, -0.85], [0.85, 2.5]]) for (const y of [3.7, 4.0]) k.box(b - a, 0.14, 0.2, (a + b) / 2, y, 0, wood);
  k.box(3.2, 0.14, 0.2, 0, 3.85, 0.0, wood);
  // Relieve de querubín en el pretil y asientos.
  k.box(0.7, 0.55, 0.05, -1.65, 1.15, -0.1, '#e4dfd0');
  k.ball(0.17, [-1.65, 1.2, -0.05], '#d9d3c1', [1, 1, 0.5], 7);
  k.box(1.4, 0.12, 0.5, -2.5, 0.55, 0.65, '#e1ded5');
  k.box(1.4, 0.12, 0.5, 2.5, 0.55, 0.65, '#e1ded5');
  return [[-2.5, 0, 0.8], [0, 0, 1.4], [2.5, 0, 0.8]];
}

// Pinacho de Santa Lucía: pilar octogonal de sillares con base moldurada, cornisa, pirámide y bola.
function pinacho(k) {
  const stone = '#c3b49a';
  const dark = '#b3a58b';
  const oct = (r0, r1, y0, y1, tone) => k.turned([[r0, y0], [r1, y1]], tone, { seg: 8, turn: Math.PI / 8 });
  oct(1.9, 1.9, -0.4, 0.15, '#bfb399');
  oct(1.6, 1.6, 0.15, 0.4, '#c4b79d');
  oct(1.25, 1.12, 0.4, 3.9, stone);
  for (const y of [0.9, 1.5, 2.1, 2.7, 3.3]) oct(1.2 - y * 0.03, 1.2 - y * 0.03 + 0.02, y, y + 0.03, dark);
  k.box(0.3, 0.3, 0.05, 0, 2.5, 1.14, '#9a8e78');
  oct(1.28, 1.28, 3.9, 4.15, '#cbbfa5');
  oct(1.0, 0.45, 4.15, 6.3, stone);
  k.box(0.35, 0.4, 0.05, 0, 5.3, 0.67, '#2f2b27');
  oct(0.4, 0.4, 6.3, 6.45, '#cbbfa5');
  k.ball(0.22, [0, 6.65, 0], '#c4b79d', [1, 1.1, 1], 8);
  return 1.7;
}

// Castillete minero: dos pares de patas de celosía de acero que se estrechan, vigas de arriostramiento, plataforma
// con las dos poleas, escalera lateral y anillo de hormigón al pie. Medidas a partir de fotos de castilletes de la Sierra
// Minera (La Unión), de Commons; el de aquí es de OSM y no tiene foto propia.
function castillete(k) {
  const steel = '#4a423d';
  const dark = '#3a3532';
  const H = 12.3;
  const base = [4.1, 1.8];
  const top = [2.4, 1.15];
  const lerp = (a, b, t) => a + (b - a) * t;
  const at = (sx, sz, t, off = 0) => [sx * lerp(base[0], top[0], t) + off, t * H, sz * lerp(base[1], top[1], t)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = (i + 1) / n;
        for (const o of [-0.22, 0.22]) k.rod(at(sx, sz, t0, 0), at(sx, sz, t1, 0), 0.07, 0.06, steel, 4);
        const a = at(sx, sz, t0, -0.2);
        const b = at(sx, sz, t1, 0.2);
        const c = at(sx, sz, t0, 0.2);
        const d = at(sx, sz, t1, -0.2);
        k.rod(a, b, 0.03, 0.03, dark, 3);
        k.rod(c, d, 0.03, 0.03, dark, 3);
      }
    }
  }
  // Rails reales: dos varillas gruesas por pata (separadas en x).
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const o of [-0.22, 0.22]) k.rod(at(sx, sz, 0, o), at(sx, sz, 1, o), 0.085, 0.07, steel, 5);
  // Travesaños en las alturas de los pisos y aspas entre patas del mismo lado.
  for (const t of [0.0, 0.28, 0.56, 0.84]) {
    for (const sz of [-1, 1]) k.rod(at(-1, sz, t), at(1, sz, t), 0.07, 0.07, steel, 4);
    for (const sx of [-1, 1]) k.rod(at(sx, -1, t), at(sx, 1, t), 0.07, 0.07, steel, 4);
  }
  for (const sz of [-1, 1]) for (const [t0, t1] of [[0, 0.28], [0.28, 0.56], [0.56, 0.84]]) {
    k.rod(at(-1, sz, t0), at(1, sz, t1), 0.05, 0.05, dark, 4);
    k.rod(at(1, sz, t0), at(-1, sz, t1), 0.05, 0.05, dark, 4);
  }
  // Escalera de gato por un testero.
  for (const z of [-0.3, 0.3]) k.rod([-base[0] - 0.5, 0.1, z], [-top[0] - 0.4, H, z], 0.035, 0.035, dark, 3);
  for (let i = 1; i < 18; i++) {
    const t = i / 18;
    k.rod([lerp(-base[0] - 0.5, -top[0] - 0.4, t), t * H, -0.3], [lerp(-base[0] - 0.5, -top[0] - 0.4, t), t * H, 0.3], 0.02, 0.02, dark, 3);
  }
  // Plataforma de chapa y las dos poleas.
  k.box(top[0] * 2 + 0.5, 1.1, top[1] * 2 + 0.5, 0, H + 0.55, 0, steel);
  k.box(top[0] * 2 + 0.7, 0.12, top[1] * 2 + 0.7, 0, H + 1.15, 0, dark);
  for (const z of [-0.65, 0.65]) {
    k.add(new THREE.TorusGeometry(1.55, 0.09, 4, 20).translate(0, H + 3.0, z), dark);
    for (let i = 0; i < 6; i++) k.rod([0, H + 3.0, z], [Math.cos((i / 6) * Math.PI * 2 + 0.3) * 1.55, H + 3.0 + Math.sin((i / 6) * Math.PI * 2 + 0.3) * 1.55, z], 0.035, 0.03, dark, 3);
    k.ball(0.2, [0, H + 3.0, z], steel, [1, 1, 1], 6);
  }
  k.rod([-0.8, H + 1.2, -0.65], [-0.8, H + 3.0, -0.65], 0.05, 0.05, dark, 3);
  // Anillo de hormigón al pie (tolva del pozo).
  k.turned([[2.3, -0.4], [2.3, 1.3], [2.1, 1.3], [2.1, 1.0]], '#5a4a3f', { seg: 14 });
  return [[-3.4, 0, 1.7], [3.4, 0, 1.7], [0, -1.3, 1.5], [0, 1.3, 1.5]];
}

// Esculturas blancas de Plaza Héroes de Cavite («Kopf» y «Eier»): bultos de piedra blanca lisa sobre el césped.
function eier(k) {
  const white = '#ecebe5';
  for (const [x, z, r, sy] of [[-0.6, 0, 0.27, 1.05], [-0.1, 0.05, 0.29, 1.1], [0.42, 0, 0.26, 1.0], [0.85, 0.1, 0.22, 0.95]]) k.ball(r, [x, r * 0.8, z], white, [1, sy, 1.15], 9);
  return 0.9;
}

function kopf(k) {
  const white = '#efede7';
  k.ball(0.55, [0, 0.5, 0], white, [0.95, 1.0, 0.8], 11);
  k.ball(0.32, [0.2, 0.72, 0.18], '#e6e4dc', [1, 0.85, 0.9], 8);
  k.ball(0.18, [-0.25, 0.2, 0.3], '#e2e0d8', [1.4, 0.8, 1], 7);
  return 0.8;
}

// Los otros dos bultos del conjunto, sin foto propia: óvalos de piedra blanca tumbados.
function bultos(k) {
  const white = '#ebe9e2';
  k.ball(0.42, [0, 0.33, 0], white, [1.35, 0.8, 0.95], 9);
  k.ball(0.28, [0.65, 0.2, 0.15], white, [1.2, 0.85, 1.05], 8);
  return 0.9;
}

// Avión C-101 de la Patrulla Águila: fuselaje gris con el lomo y las alas rojas, morro negro, sobre un mástil blanco inclinado.
function c101(k) {
  const white = '#d9dbdd';
  const red = '#c5282c';
  const yellow = '#e5b52b';
  const tilt = (g) => g.rotateX(-0.28).rotateZ(0.2).translate(0, 6.1, 0);
  k.rod([0, -0.4, 0.1], [0.45, 5.4, -0.15], 0.28, 0.2, '#cfd1d3', 6);
  k.add(tilt(new THREE.SphereGeometry(1, 14, 10).scale(0.8, 0.78, 6.0)), white);
  k.add(tilt(new THREE.SphereGeometry(1, 12, 8).scale(0.6, 0.45, 4.6).translate(0, 0.42, -0.4)), red);
  k.add(tilt(new THREE.SphereGeometry(0.42, 8, 6).scale(1, 1, 1.5).translate(0, 0, 5.5)), '#222');
  k.add(tilt(new THREE.SphereGeometry(1, 10, 8).scale(0.5, 0.45, 1.5).translate(0, 0.75, 2.1)), '#2c3a46');
  k.add(tilt(new THREE.BoxGeometry(10.6, 0.14, 2.1).translate(0, -0.1, 0.4)), red);
  k.add(tilt(new THREE.BoxGeometry(10.6, 0.05, 0.1).translate(0, -0.1, 1.45)), yellow);
  k.add(tilt(new THREE.BoxGeometry(4.2, 0.1, 1.1).translate(0, 0.1, -5.0)), red);
  k.add(tilt(new THREE.BoxGeometry(0.12, 1.9, 1.4).translate(0, 1.1, -4.9)), red);
  for (const s of [-1, 1]) k.add(tilt(new THREE.SphereGeometry(1, 8, 6).scale(0.3, 0.3, 1.1).translate(s * 1.1, 0.1, 2.2)), '#c9cacc');
  return 1.1;
}

// Una entrada por pieza: make, name, foto de referencia y, si va, `approx`. at = punto fijo cuando OSM no la tiene;
// face = hacia dónde mira (0 = sur) si no es a la calle más cercana; r = radio libre que se exige.
const PIECES = {
  n2797855136: { make: alfonsoTorres, name: 'Monumento a Alfonso Torres', photo: 'alfonso-torres-1' },
  n13299518116: { make: asdrubal, name: 'Busto de Asdrúbal el Bello', photo: 'asdrubal-1' },
  n13299457177: { make: alfonsoX, name: 'Busto de Alfonso X el Sabio', photo: 'alfonso-x-1' },
  n9869940398: { make: vicenteRos, name: 'Busto del pintor Vicente Ros', photo: 'vicente-ros-1' },
  n5444011928: { make: jorquera, name: 'Busto de Juan Jorquera del Valle', photo: 'jorquera-1' },
  n9869999605: { make: espada, name: 'Busto de Marcos Jiménez de la Espada', photo: 'espada-1' },
  n2800219736: { make: villamartin, name: 'Busto del Comandante Villamartín', photo: 'villamartin-1' },
  n2797855140: { make: valverde, name: 'Busto del cronista Isidoro Valverde', photo: 'valverde-1', approx: true },
  n2797855145: { make: sanIsidoro, name: 'Monumento a San Isidoro', photo: 'sanisidoro-1' },
  n3073689991: { make: miliario, name: 'Miliario romano', photo: 'miliario-1', r: 3.4 },
  n2778112445: { make: pilon, name: 'Pilón de los Burros', photo: 'pilon-1' },
  n2797897192: { make: santiago, name: 'Escultura de Santiago', photo: 'santiago-1', r: 1.8 },
  n9742114200: { make: infante, name: 'Monumento al Infante de Marina', photo: 'infante-1' },
  n9173324893: { make: viajero, name: 'Monumento al Viajero', photo: 'viajero-1' },
  n2797855137: { make: crucero, name: 'Crucero de Cartagena', photo: 'crucero-1', r: 1.8 },
  n9870116623: { make: angeles, name: 'Monumento a los Ángeles Custodios', photo: 'angeles-1' },
  n2800144835: { make: monroy, name: 'Busto de José Martínez Monroy', photo: 'monroy-1' },
  n3498037675: { make: castillete, name: 'Castillete minero', photo: 'castillete-2', r: 4.5 },
  n9869955612: { make: kopf, name: 'Escultura «Kopf»', photo: 'series-097' },
  n9869955613: { make: eier, name: 'Escultura «Eier»', photo: 'series-097' },
  n9869955611: { make: bultos, name: 'Escultura blanca (Héroes de Cavite)', photo: 'series-097', approx: true },
  n9869955614: { make: bultos, name: 'Escultura blanca (Héroes de Cavite) 2', photo: 'series-097', approx: true },
  n2797855143: { make: c101, name: 'Avión C-101 de la Patrulla Águila', photo: 'c101-1', r: 1.5 },
  calleReal: { make: fuenteCalleReal, name: 'Fuente de la calle Real', photo: 'fuente-calle-real-1', at: [-424.3, -305.2] },
  sanGines: { make: fuenteSanGines, name: 'Fuente de la plaza de San Ginés', photo: 'fuente-sangines-1', at: [190.5, -132.8] },
  pergolas: { make: pergolas, name: 'Pérgolas de la plaza de España', photo: 'plazaespana-pergolas-1', at: [-578.9, -692.1] },
  pinacho: { make: pinacho, name: 'Pinacho de Santa Lucía', photo: 'pinacho-1', at: [959.6, 90.2] },
  elcano: { make: elcano, name: 'Monumento a Juan Sebastián Elcano', photo: 'elcano-1', at: [294.8, 484.9], r: 1 },
};

export const MEMORIAL_IDS = new Set(Object.keys(PIECES).filter((id) => /^n\d+$/.test(id)));

// Un disco de radio r sin calzada ni edificio debajo.
function clear(world, x, z, r) {
  for (const f of [0, 0.5, 1]) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const px = x + Math.cos(a) * r * f;
      const pz = z + Math.sin(a) * r * f;
      if (world.onRoad(px, pz) || world.buildingAt(px, pz)) return false;
    }
  }
  return true;
}

// Discos [x, z, r] que la pieza ocupa en sus coordenadas (el radio simple es un disco en el origen).
function footprint(piece) {
  const made = piece.make(sculptor());
  return Array.isArray(made) ? made : [[0, 0, made]];
}

const hurl = (x, z, lx, lz, turn) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)];

// El sitio libre más cercano al punto: devuelve { x, z, turn } con todos los discos fuera de calzada y edificio.
function findSpot(world, piece, [x0, z0]) {
  const discs = footprint(piece);
  const extra = piece.r ?? 1.2;
  const turnAt = (x, z) => {
    const road = world.nearestRoad(x, z, 4);
    return piece.face ?? (road ? Math.atan2(road.x - x, road.z - z) : 0);
  };
  const fits = (x, z) => {
    const turn = turnAt(x, z);
    return clear(world, x, z, extra) && discs.every(([lx, lz, r]) => clear(world, ...hurl(x, z, lx, lz, turn), r)) ? turn : null;
  };
  for (let d = 0; d <= 12; d += 0.25) {
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const x = x0 + Math.cos(a) * d;
      const z = z0 + Math.sin(a) * d;
      const turn = fits(x, z);
      if (turn !== null) return { x, z, turn };
    }
  }
  return null;
}

// Dónde va cada pieza: { id, x, z, from, turn, y, name, photo, approx }.
export function memorialSites(world, detail) {
  const points = new Map((detail?.features ?? []).filter((f) => PIECES[f.id]).map((f) => [f.id, f.p[0]]));
  const sites = [];
  for (const [id, piece] of Object.entries(PIECES)) {
    const from = piece.at ?? points.get(id);
    if (!from) continue;
    const spot = findSpot(world, piece, from);
    if (!spot) continue;
    sites.push({ id, ...spot, from, y: Math.max(world.heightAt(spot.x, spot.z), SEA_LIMIT), name: piece.name, photo: piece.photo, approx: !!piece.approx });
  }
  return sites;
}

export function buildMemorials(world, detail) {
  const group = Object.assign(new THREE.Group(), { name: 'memorials' });
  const k = sculptor();
  const parts = [];
  for (const site of memorialSites(world, detail)) {
    const { id, x, y, z, turn } = site;
    const start = k.count();
    k.place(x, y, z, turn);
    const made = PIECES[id].make(k);
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    // Un radio, o varios discos [x, z, r] en coordenadas de la pieza (piezas largas).
    for (const [lx, lz, r] of Array.isArray(made) ? made : [[0, 0, made]]) world.addObstacle(x + lx * cos + lz * sin, z - lx * sin + lz * cos, r);
    parts.push({ ...site, start, count: k.count() - start, obstacles: Array.isArray(made) ? made.length : 1 });
  }
  group.userData.parts = parts;
  // furniture.js no planta árboles ni farolas encima; statues.js ya fijó la lista.
  world.statueSpots = [...(world.statueSpots ?? []), ...parts];
  if (parts.length) group.add(k.mesh());
  return group;
}
