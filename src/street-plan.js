import { CAMPOS_TREE } from './campos-plan.js';

// Ejes del plano de Cartagena y tramos de los que se ha revisado la sección urbana.
const CENTRE = { x: [-552, -31], z: [-621, 110] };
const ALAMEDA = { x: [-930, -505], z: [-1583, -618] };
const EAST = { x: [460, 778], z: [-776, 222] };
const AVENUE = { x: [-531, 650], z: [-803, -695] };
const REAL = { x: [-677, -111], z: [-650, 168] };
const SPAIN = { x: [-638, -477], z: [-757, -587] };
const HONDA_Y_JARA = { x: [-176, 68], z: [-216, -40] };
const DUQUE = { x: [155, 324], z: [-274, -131] };
const PALAS_Y_SAN_FRANCISCO = { x: [45, 161], z: [-178, -80] };
const HOTEL_CORNER = { x: [-146, -130], z: [-170, -148] };
const CLARES_CORNER = { x: [-14, 2], z: [-15, 8] };
const BATEL_GROVE = { x: [686, 707], z: [-164, 12] };
const RIPOLL_GARDEN = { x: [601, 635], z: [-670, -528] };

// Los anchos son semianchos de pavimento o anchuras de acera, en metros.
const streets = [
  { names: /^Calle del Duque$/, bounds: DUQUE, finish: 'duque', width: 5.2, axis: 'casco', platform: true },
  { names: /^Plaza San Ginés$/, bounds: DUQUE, finish: 'granite', width: 3.6, axis: 'casco', platform: true },
  { names: /^Calle Honda$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 4.0, axis: 'casco', platform: true },
  { names: /^Calle Campos$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 4.2, axis: 'casco', platform: true },
  { names: /^Calle Palas$/, bounds: PALAS_Y_SAN_FRANCISCO, finish: 'palas', width: 5.85, axis: 'casco', platform: true },
  { names: /^Calle San Francisco$/, bounds: PALAS_Y_SAN_FRANCISCO, finish: 'granite', width: 4.8, axis: 'casco', platform: true },
  { names: /^Calle Jara$/, bounds: HONDA_Y_JARA, finish: 'setts', width: 3.8, axis: 'casco', platform: true },
  { names: /^Callejón de Bretau$/, bounds: HONDA_Y_JARA, finish: 'setts', width: 2.5, axis: 'casco', platform: true },
  { names: /^Plaza de los Tres Reyes$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 3.4, axis: 'casco', platform: true },
  { names: /^Calle del Aire$/, bounds: HOTEL_CORNER, finish: 'setts', width: 3.6, axis: 'casco', platform: true },
  { names: /^Calle del Aire$/, bounds: CLARES_CORNER, finish: 'setts', width: 3.6, axis: 'casco', platform: true },
  { names: /^(Calle Mayor|Plaza del Ayuntamiento|Plaza de San Sebastián)$/, bounds: CENTRE, finish: 'marble', width: 4.0, axis: 'casco' },
  { names: /^(Calle Puerta de Murcia|Calle del Carmen|Plaza de Alcolea)$/, bounds: CENTRE, finish: 'tiles', width: 5.8, axis: 'casco' },
  { names: /^Plaza Madrid$/, bounds: CENTRE, finish: 'tiles', width: 3.2, axis: 'casco' },
  { names: /^Alameda de San Antón$/, bounds: ALAMEDA, finish: 'avenue', width: 3.7, axis: 'alameda' },
  { names: /^Plaza de España$/, bounds: SPAIN, finish: 'avenue', width: 3.1, axis: 'espana' },
  { names: /^(Paseo de Alfonso XII|Plaza de la Isla|Cuesta del Batel|Calle Trovero Marín|Plaza de las Puertas de San José|Calle Capitanes Ripoll)$/, bounds: EAST, finish: 'avenue', width: 2.9, axis: 'este' },
  { names: /^Paseo de Alfonso XIII$/, bounds: AVENUE, finish: 'avenue', width: 3.4, axis: 'xiii' },
  { names: /^(Calle Real|Calle Joaquín Navarro Coromina|Calle Licenciado Cascales|Calle Tolosa Latour)$/, bounds: REAL, finish: 'real', width: 3.1, axis: 'real' },
];

const isFoot = (k) => ['pedestrian', 'footway', 'path', 'steps'].includes(k);
export const isTrafficStreet = (road) => !isFoot(road.k) && road.k !== 'cycleway';
const inBounds = ({ x, z }, a, b) => a >= x[0] && a <= x[1] && b >= z[0] && b <= z[1];

const halfLane = (road) => {
  if (road.n === 'Calle Capitanes Ripoll' && road.k === 'primary') return 3.55;
  return road.w / 2;
};

const CELL = 35;
const key = (x, z) => `${x}/${z}`;

function crossSection(before, after, normal) {
  if (!before || !after) return normal;
  const len = Math.hypot(after[0] - before[0], after[1] - before[1]);
  if (len < 0.1) return normal;
  const x = (before[1] - after[1]) / len, z = (after[0] - before[0]) / len;
  const factor = Math.max(0.73, x * normal[0] + z * normal[1]);
  return [x / factor, z / factor];
}

export function planStreets(data) {
  const runs = [];
  const grid = new Map();
  for (const road of data.roads) {
    if (!road.n || road.t || road.span || road.k === 'cycleway' || road.k === 'steps') continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = road.p[i - 1], b = road.p[i];
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      const profile = streets.find(({ names, bounds }) => names.test(road.n) && inBounds(bounds, x, z));
      if (!profile) continue;
      const historic = profile.platform || ((profile.axis === 'casco' || profile.axis === 'real') && road.k === 'pedestrian');
      if (!historic && isFoot(road.k)) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.25) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      const half = halfLane(road);
      const run = { a, b, ux, uz, len, road, ...profile, historic, half };
      if (profile.platform) {
        const normal = [-uz, ux];
        run.startSection = crossSection(road.p[i - 2], b, normal);
        run.endSection = crossSection(a, road.p[i + 1], normal);
      }
      runs.push(run);
      run.reach = historic ? profile.width + 0.5
        : half + profile.width + (run.axis === 'alameda' ? 4 : 0);
      const pad = run.reach + 8;
      for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / CELL); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / CELL); ix++) {
        for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / CELL); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / CELL); iz++) {
          const cell = key(ix, iz);
          if (!grid.has(cell)) grid.set(cell, []);
          grid.get(cell).push(run);
        }
      }
    }
  }

  function at(x, z, maxExtra = 0) {
    let best;
    for (const run of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const { a, ux, uz, len } = run;
      const along = (x - a[0]) * ux + (z - a[1]) * uz;
      const side = (z - a[1]) * ux - (x - a[0]) * uz;
      const distance = Math.hypot(side, along - Math.max(0, Math.min(len, along)));
      if (distance <= run.reach + maxExtra && (!best || distance < best.distance)) best = { run, distance, side };
    }
    return best;
  }

  const replacesRoad = (road, x, z) => {
    const shared = road.k === 'living_street' || (road.k === 'tertiary' && road.n === 'Calle del Duque');
    if (!isFoot(road.k) && !shared) return false;
    const hit = at(x, z);
    if (shared) return Boolean(hit?.run.platform && hit.run.road.n === road.n);
    return Boolean(hit?.run.historic);
  };
  const managesTrees = (x, z) => Boolean(at(x, z, 5)) ||
    inBounds(BATEL_GROVE, x, z) || inBounds(RIPOLL_GARDEN, x, z);
  return { runs, at, replacesRoad, halfLane, managesTrees };
}

// Cortes de las medianas en los pasos transversales levantados en la ortofoto.
export const ALAMEDA_MEDIAN = [
  [[-601, -793.2], [-638.1, -887.8]],
  [[-642.3, -898.5], [-685.3, -1008.1]],
  [[-696.2, -1037], [-736.9, -1139.7]],
  [[-739.7, -1146.8], [-778.7, -1246.1]],
  [[-781.9, -1254.3], [-813.2, -1334.1]],
  [[-831.7, -1381.3], [-862.4, -1459.8]],
  [[-867.1, -1471.7], [-899.6, -1553.5]],
];

export const ALFONSO_XIII_PLANTING = [
  [[-418, -724.5], [-368, -726.3]], [[-359, -726.7], [-245, -730.7]],
  [[-217, -732], [-185, -733.1]], [[-171, -733.7], [-114, -736]],
  [[-105, -736.2], [-49, -738.5]], [[77, -743.6], [149, -746.4]],
];

export const RIPOLL_MEDIAN = [
  [[659.3, -493.6], [653.5, -549.4]], [[652.4, -561], [640.7, -675]],
  [[639.1, -692], [634.1, -738]],
];

// El centro de cada alcorque se ha situado en la ortofoto en los tramos sin nodos de árbol.
export const STREET_TREES = {
  laurel: [
    [704.3, 5], [700.6, -19.2], [698.9, -38.8], [697.6, -61.9], [696.6, -88.6],
    [695.4, -108.1], [693.9, -133.2], [691.6, -156.6], [740.4, -157.5],
    [741.1, -168], [738.2, -181.9], [735.7, -193.6], [682.3, -268.6],
    [677.8, -282.2], [672.6, -296.3], [665.6, -309.7],
    [-541, -683.2], [-574.2, -673.9], [-590.1, -699.8], [-545, -713.2], CAMPOS_TREE,
  ],
  date: [[730.4, 105], [724.7, 114], [716.4, 122.8], [678.3, 142.1], [626.6, -428.3], [636.1, -437.7]],
  broad: [[-147.8, -158.6], [-196.2, -210.8], [-260.6, -311.2], [-275.8, -329.9], [-497.1, -580.1]],
};
