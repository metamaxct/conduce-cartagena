// El paso elevado de la calle Gisbert: un cuerpo cerrado de dos plantas (el centro de formación de
// Cruz Roja) que cruza la calle a unos 5 m de la calzada. En las fotos de Wikimedia Commons (calle
// Gisbert, 2014 y 2021) se ve así: un frente beige con una banda de ventanas y, debajo, el cartel,
// y un techo plano a la altura del mercado vecino. Se apoya por el este en el bloque que viene
// de OSM como parte del mismo contorno (w221486829, que conserva su número en la lista) y por el
// oeste en el edificio w225681383. El mapa lo trae como un solo edificio sobre la calzada: aquí va
// aparte porque el coche pasa por debajo. Medidas inventadas salvo el gálibo y el largo (el de la calle).
import * as THREE from '../vendor/three.module.js';
import { mesher, frame, box, quad } from './landmarks-kit.js';

export const GISBERT_ID = 'w221486829';
export const CLEARANCE = 5; // m libres sobre el punto más alto de la calzada
export const DEPTH = 4.2; // grueso del cuerpo, del techo de abajo al de arriba
export const WEST_ID = 'w225681383';
const EAST = -5.4; // t: se mete 0,4 m en el bloque del este (su cara cae en t = -5)
const WEST = 6.5; // t: se mete 0,4 m en el edificio del oeste (su cara cae en t = 6,1)
const KERB = 6.1; // t: hasta aquí llegan calzada y aceras; el gálibo se exige aquí

const index = (world) => world.data.buildings.findIndex((b) => b.id === GISBERT_ID);

// El tramo de calle bajo el paso: el trozo de dos puntos que queda junto al bloque.
function stretch(world) {
  const building = world.data.buildings[index(world)];
  if (!building) return null;
  const road = world.data.roads.find((r) => r.n === 'Calle Gisbert' && !r.t && r.p.length === 2 && Math.hypot(r.p[1][0] - r.p[0][0], r.p[1][1] - r.p[0][1]) < 20
    && building.p.some((q) => Math.hypot((r.p[0][0] + r.p[1][0]) / 2 - q[0], (r.p[0][1] + r.p[1][1]) / 2 - q[1]) < 15));
  return road ? { road, building } : null;
}

// Medidas del paso en el sistema de la calle: s a lo largo, t de lado (t > 0 al oeste), y arriba.
export function gisbertSpan(world) {
  const found = stretch(world);
  if (!found) return null;
  const [a, b] = found.road.p;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const v = [-u[1], u[0]];
  const f = frame(a, u, v);
  const at = (s, t) => [a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t];
  let road = -Infinity;
  for (let s = 0; s <= length; s += 0.5) for (let t = -4; t <= KERB; t += 1) road = Math.max(road, world.groundAt(...at(s, t), null));
  const soffit = road + CLEARANCE;
  return { a, u, v, f, at, length, soffit, roof: soffit + DEPTH, index: index(world), west: world.data.buildings.findIndex((b) => b.id === WEST_ID), east: EAST, wall: WEST, kerb: KERB };
}

const BEIGE = '#d9c9a2';
const SAND = '#c7b48c';
const SOFFIT = '#b8b0a0';
const BEAM = '#9a9388';
const FRAME = '#f1eee6';
const GLASS = '#34414c';
const ROOF = '#5b5e61';
const STONE = '#a7a08f';
const COPING = '#cfc7b3';

export function buildGisbert(world) {
  const group = new THREE.Group();
  group.name = 'gisbert';
  const span = gisbertSpan(world);
  if (!span) return group;
  const { f, length, soffit, roof } = span;
  const m = mesher(1);
  const mid = soffit + DEPTH * 0.5;

  // Cuerpo: dos losas y los dos frentes; por dentro es un cajón hueco que no se ve.
  box(m, f, 0, length, soffit, soffit + 0.45, EAST, WEST, SOFFIT);
  box(m, f, 0.05, length - 0.05, soffit + 0.45, roof - 0.35, EAST, WEST, SAND);
  box(m, f, -0.05, length + 0.05, roof - 0.35, roof, EAST - 0.05, WEST + 0.05, ROOF);
  // Dos vigas de canto bajo la losa, como se adivina en las fotos desde abajo.
  for (const t of [-3.2, 3.2]) box(m, f, 0.05, length - 0.05, soffit - 0.35, soffit, t - 0.3, t + 0.3, BEAM);
  const width = WEST - EAST;
  const signs = [];
  for (const [s, out] of [[0, -1], [length, 1]]) {
    const face = s + out * 0.06;
    // Frente beige con la banda de ventanas y el cartel debajo.
    const wallPanel = (t0, t1, y0, y1, col) => quad(m, f.at(face, y0, t0), f.at(face, y0, t1), f.at(face, y1, t1), f.at(face, y1, t0), col);
    wallPanel(EAST, WEST, soffit + 0.45, roof - 0.35, BEIGE);
    const glassLow = soffit + 1.55;
    const glassHigh = roof - 0.8;
    const from = EAST + 0.9;
    const to = WEST - 0.9;
    wallPanel(from, to, glassLow, glassHigh, GLASS);
    // Montantes y travesaños blancos.
    const cells = Math.round((to - from) / 1.25);
    for (let k = 0; k <= cells; k++) {
      const t = from + ((to - from) * k) / cells;
      box(m, f, face + out * 0.0, face + out * 0.07, glassLow - 0.05, glassHigh + 0.05, t - 0.05, t + 0.05, FRAME);
    }
    for (const y of [glassLow - 0.05, (glassLow + glassHigh) / 2, glassHigh]) box(m, f, face, face + out * 0.07, y, y + 0.08, from, to, FRAME);
    // Placa del cartel y cruz roja.
    const plate = soffit + 0.55;
    box(m, f, face, face + out * 0.05, plate, plate + 0.8, from, to, FRAME);
    const cross = (t, h) => {
      const x = face + out * 0.07;
      box(m, f, x, x + out * 0.02, plate + 0.4 - h, plate + 0.4 + h, t - h * 0.3, t + h * 0.3, '#c8232c');
      box(m, f, x, x + out * 0.02, plate + 0.4 - h * 0.3, plate + 0.4 + h * 0.3, t - h, t + h, '#c8232c');
    };
    cross(to - 0.55, 0.3);
    signs.push({ s: face + out * 0.075, out, t: (from + to - 1.1) / 2, y: plate + 0.4, width: to - from - 1.3 });
  }

  // Pretil del techo en las dos fachadas laterales, bajo: es un tejado plano.
  box(m, f, 0, length, roof, roof + 0.35, EAST, EAST + 0.15, ROOF);

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.add(Object.assign(new THREE.Mesh(m.geometry(), material), { name: 'paso elevado de Gisbert' }));
  group.userData.width = width;
  // El rótulo del centro, en las dos caras. Solo con navegador: el lienzo no existe en las pruebas.
  if (typeof document !== 'undefined') {
    for (const sign of signs) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = Math.round((1024 * 0.55) / sign.width);
      const g = canvas.getContext('2d');
      g.fillStyle = '#f1eee6';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#4a4a48';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `600 ${Math.round(canvas.height * 0.62)}px system-ui, sans-serif`;
      g.fillText('Centro de Formación  Cruz Roja Española', canvas.width / 2, canvas.height / 2, canvas.width - 16);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sign.width, 0.55), new THREE.MeshLambertMaterial({ map: texture }));
      const [x, , z] = f.at(sign.s + sign.out * 0.01, 0, sign.t);
      mesh.position.set(x, sign.y, z);
      mesh.rotation.y = Math.atan2(sign.out * span.u[0], sign.out * span.u[1]);
      mesh.name = 'rótulo del centro de formación';
      group.add(mesh);
    }
  }
  return group;
}
