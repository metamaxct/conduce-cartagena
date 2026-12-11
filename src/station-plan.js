// Coordenadas locales levantadas sobre la ortofoto PNOA. Los andenes son la estación
// terminal existente, con cuatro vías de viajeros y una única marquesina central.
export const STATION_ORIGIN = [879.8, -576.1];
export const STATION_AXIS = [Math.cos(0.476), -Math.sin(0.476)];
export const PLATFORMS = [
  { number: 1, start: 5.3, end: 215, left: 2.45, right: 7.92 },
  { number: 2, start: 7.4, end: 269, left: 12.52, right: 21.20, canopy: [14.2, 231.5] },
  { number: 3, start: 6.0, end: 122, left: 34.66, right: 39.2 },
];

// [distancia desde la cabecera, desplazamiento lateral]. Las últimas vías son de servicio.
export const PASSENGER_TRACKS = [
  [[5.9, 9.73], [217, 9.73], [251, 9.25], [280, 6.7], [314, 4.9], [374, 4.65]],
  [[7.8, 23.00], [270, 23.00], [294, 21.1], [325, 15.9], [374, 8.18]],
  [[5.9, 28.42], [162, 28.42], [213, 28.25], [267, 25.9], [303, 19.2]],
  [[6.5, 32.77], [137, 32.77], [194, 31.7], [244, 30.1], [280, 29.6], [323, 23.5]],
];
export const SERVICE_TRACKS = [
  [[40, -7.7], [92, -7.5], [135, -4.1], [184, 0.1], [239, 0.1], [280, 3.8], [314, 4.9]],
  [[91, 48], [125, 44.1], [157, 38.1], [190, 34.5], [244, 30.1]],
  [[112, 52.3], [143, 49.8], [177, 42.6], [210, 41.7], [254, 42], [293, 41.3], [334, 32.7], [366, 17.5]],
  [[200, 46.5], [257, 46.7], [295, 46.4], [345, 34], [366, 17.5]],
  [[216, 50.8], [260, 51.1], [298, 50.4], [342, 40.1], [387, 14.5]],
];

export const STATION_MONUMENTS = [
  { id: 'locomovil', name: 'Locomóvil de la plaza de México', x: 850, z: -536.9, turn: Math.atan2(-0.912, 0.410) },
  { id: 'infancia-san-jose', name: 'Fuente y esculturas a la infancia', x: 630.8, z: -429.3, fixed: true },
  { id: 'seat-600', name: 'Monumento al SEAT 600', x: 429.1, z: -1462.8, turn: Math.atan2(-0.27, -0.963) },
];

export const SAN_JOSE_TREES = [[634.6, -438.0], [638.0, -436.6], [639.5, -433.7]];
export const stationIslandsManageTrees = (x, z) => Math.hypot(x - 630.8, z + 429.3) < 15 ||
  Math.hypot(x - 850, z + 536.9) < 11.5 || Math.hypot(x - 429.1, z + 1462.8) < 8;

export function prepareStationMap(data) {
  // La huella antigua del aparcamiento se interpretaba como una torre sobre la acera.
  const obstruction = data.buildings.find(({ id }) => id === 'w1101782181');
  if (obstruction) obstruction.gone = true;
  for (const road of data.roads) {
    // Los dos sentidos de América tienen calzadas separadas por jardineras.
    if (road.k === 'secondary' && road.n === 'Avenida de América') {
      road.w = 6.4;
      road.lanes = 2;
    }
  }
}
