import { pointInRing } from './world.js';

// Coordenadas locales contrastadas con la ortofoto PNOA y la planta de la plaza.
export const PLAZA = [
  [13.5, -207], [29.5, -213.1], [61.6, -238], [96, -264.5], [103.2, -263.1],
  [119.2, -241.7], [128.3, -229.2], [135.2, -214.9], [119.3, -205.3], [88.4, -188.3],
  [67.8, -176.9], [46.3, -167.1], [36.5, -184.3], [29.6, -180.1], [20.2, -196.9],
];
export const inSanFrancisco = (x, z) => x >= 13 && x <= 136 && z >= -265 && z <= -167 && pointInRing(x, z, PLAZA);

// Tronco, altura, radio de copa y orientación de las ramas principales.
export const FICUS = [
  { x: 42.6, z: -202.5, height: 17.4, radius: 11.7, turn: 0.3 },
  { x: 53.2, z: -187.5, height: 15.3, radius: 10.1, turn: 1.8 },
  { x: 63.2, z: -228.7, height: 16.8, radius: 11.3, turn: 3.2 },
  { x: 76.9, z: -228.4, height: 17.9, radius: 11.5, turn: 4.7 },
];

export const PINO_CAMPOS = { x: 47.8, z: -181.9, height: 18.4, radius: 4.1 };
export const PALMAS = [
  [33.5, -192.3, 10.5], [59.3, -181.6, 8.5], [68.1, -189.0, 9.2],
  [82.9, -198.4, 10.2], [95.3, -206.5, 10.8], [111.4, -214.0, 10.7],
  [116.8, -231.4, 9.9], [103.6, -242.6, 10.3], [96.7, -251.4, 8.6],
];

// Trazado de las bandas de travertino donde la plaza hace legible el foro.
export const FORO = [
  [[47.6, -212.2], [96.8, -246.8]], [[59.3, -195.5], [108.5, -230.1]],
  [[67.7, -184.1], [116.5, -218.4]], [[50.2, -217.1], [72.6, -185.5]],
  [[69.4, -230.6], [91.4, -199.0]], [[88.8, -244.3], [109.5, -215.3]],
  [[101.4, -252.2], [122.5, -222.6]], [[116.5, -234.5], [126.0, -221.0]],
  [[109.8, -229.5], [123.8, -239.3]],
];

// Las fachadas se asocian a las aristas de las huellas OSM, en sentido del anillo.
// Cada frente indica la arista y el número de ejes.
export const FACADES = {
  w56061901: { name: 'Casa Maestre', fronts: [[9, 7]], material: 'ashlar', floors: 4, special: 'maestre' },
  w226853347: { name: 'Casa Gorguera', fronts: [[1, 5], [0, 3]], material: 'sand', floors: 4, special: 'gorguera' },
  w226853357: { name: 'Almacenes Latorre', fronts: [[0, 4], [4, 3], [5, 2]], material: 'brick', floors: 4, special: 'latorre' },
  w226853338: { fronts: [[2, 4]], material: 'ivory', floors: 5, gallery: 'ends' },
  w226853360: { fronts: [[2, 4]], material: 'cream', floors: 6, gallery: 'middle' },
  w226853336: { fronts: [[2, 2], [1, 3]], material: 'ashlar', floors: 5, gallery: 'middle' },
  w226853351: { fronts: [[1, 3], [0, 5]], material: 'rose', floors: 3, gallery: 'ends' },
  w49261239: { fronts: [[6, 2], [5, 5], [7, 5]], material: 'cream', floors: 5 },
  w226853361: { fronts: [[1, 5], [2, 4]], material: 'cream', floors: 4, gallery: 'middle' },
  w226853372: { fronts: [[5, 6], [4, 3]], material: 'ivory', floors: 4, gallery: 'ends' },
  w226853341: { fronts: [[3, 3], [0, 1]], material: 'rose', floors: 3 },
  w226853359: { fronts: [[1, 3], [0, 4]], material: 'rose', floors: 4, gallery: 'ends' },
  w226853344: { fronts: [[3, 4], [2, 3]], material: 'sand', floors: 4, gallery: 'middle' },
  w226853343: { fronts: [[3, 3]], material: 'ivory', floors: 4 },
  w226853353: { fronts: [[9, 6]], material: 'sand', floors: 5, gallery: 'middle' },
  w226853367: { fronts: [[0, 6]], material: 'ivory', floors: 7, special: 'modern' },
  w226853349: { fronts: [[5, 5], [0, 3]], material: 'cream', floors: 3 },
  w226853350: { fronts: [[1, 3], [0, 2]], material: 'ashlar', floors: 5 },
  w226853371: { fronts: [[7, 2], [8, 3]], material: 'sand', floors: 3 },
  w226755140: { name: 'Quiosco de la plaza de San Francisco', special: 'kiosk' },
};

export const BENCHES = [
  [33.6, -197.1, -0.55], [47.9, -207.2, -0.55], [55.6, -218.1, -0.62],
  [71, -240.7, -0.62], [84.9, -243.9, -0.59], [95.0, -252.0, -0.59],
  [67.7, -190.6, -0.54], [82.8, -201.0, -0.54], [95.9, -208.8, -0.54],
  [109.4, -217.1, -0.54], [115.6, -231.9, 0.97], [105.0, -247, 0.97],
];
