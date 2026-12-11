import { CAMPOS_TREE } from './campos-plan.js';

// Ejes del plano de Cartagena y tramos de los que se ha revisado la sección urbana.
const CENTRE = { x: [-552, -31], z: [-621, 110] };
const ALAMEDA = { x: [-930, -505], z: [-1583, -618] };
const EAST = { x: [460, 778], z: [-776, 222] };
const AMERICA = { x: [662, 844], z: [-555, -446] };
const AVENUE = { x: [-531, 650], z: [-803, -695] };
const REAL = { x: [-677, -111], z: [-650, 168] };
const REY = { x: [-326, -170], z: [-202, -18] };
const SPAIN = { x: [-638, -477], z: [-757, -587] };
const HONDA_Y_JARA = { x: [-176, 68], z: [-216, -40] };
const DUQUE = { x: [155, 324], z: [-274, -131] };
const PALAS_Y_SAN_FRANCISCO = { x: [45, 161], z: [-178, -80] };
const AIRE = { x: [-147, 34], z: [-163, 59] };
const CATHEDRAL = { x: [-11, 49], z: [51, 84] };
const SOLEDAD = { x: [14, 78], z: [-19, 32] };
const SAN_ANTONIO = { x: [128, 173], z: [-219, -159] };
const CANON = { x: [-70, 10], z: [13, 69] };
const SANTA_FLORENTINA = { x: [-279, -172], z: [-494, -322] };
const MOLINETE_NORTE = { x: [-183, 166], z: [-515, -263] };
const BATEL_GROVE = { x: [686, 707], z: [-164, 12] };
const RIPOLL_GARDEN = { x: [601, 635], z: [-670, -528] };

// Los anchos son semianchos de pavimento o anchuras de acera, en metros.
const streets = [
  { names: /^Plaza del Rey$/, bounds: REY, finish: 'rey', width: 3.25, axis: 'real', platform: true, soften: true },
  { names: /^Plaza Cuartel del Rey$/, bounds: REY, finish: 'cuartelRey', width: 2.4, axis: 'real', platform: true, soften: true },
  { names: /^(Calle Intendencia|Calle Villamartín)$/, bounds: REY, finish: 'granite', width: 2.35, axis: 'casco', platform: true, soften: true },
  { names: /^Calle del Duque$/, bounds: DUQUE, finish: 'duque', width: 5.2, axis: 'casco', platform: true },
  { names: /^Plaza San Ginés$/, bounds: DUQUE, finish: 'granite', width: 3.6, axis: 'casco', platform: true },
  { names: /^Calle Honda$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 4.0, axis: 'casco', platform: true },
  { names: /^Calle Campos$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 4.2, axis: 'casco', platform: true },
  { names: /^Calle Palas$/, bounds: PALAS_Y_SAN_FRANCISCO, finish: 'palas', width: 5.85, axis: 'casco', platform: true },
  { names: /^Calle San Francisco$/, bounds: PALAS_Y_SAN_FRANCISCO, finish: 'granite', width: 4.8, axis: 'casco', platform: true },
  { names: /^Calle Jara$/, bounds: HONDA_Y_JARA, finish: 'setts', width: 3.8, axis: 'casco', platform: true },
  { names: /^Callejón de Bretau$/, bounds: HONDA_Y_JARA, finish: 'setts', width: 2.5, axis: 'casco', platform: true },
  { names: /^Plaza de los Tres Reyes$/, bounds: HONDA_Y_JARA, finish: 'granite', width: 3.4, axis: 'casco', platform: true },
  { names: /^Calle del Aire$/, bounds: AIRE, finish: 'setts', width: 4.25, axis: 'casco', platform: true, soften: true },
  { names: /^Calle San Miguel$/, bounds: AIRE, finish: 'sanMiguel', width: 4.1, axis: 'casco', platform: true, soften: true },
  { names: /^Cuesta de la Baronesa$/, bounds: AIRE, finish: 'baronesa', width: 3.55, axis: 'casco', platform: true, soften: true },
  { names: /^Callejón de la Soledad$/, bounds: SOLEDAD, finish: 'soledad', width: 2.45, axis: 'casco', platform: true, soften: true },
  { names: /^Calle Soledad$/, bounds: SOLEDAD, finish: 'soledad', width: 1.15, axis: 'casco', platform: true, soften: true },
  { names: /^(Calle del Osario|Calle Portería de las Monjas|Plaza Condesa de Peralta)$/, bounds: CATHEDRAL, finish: 'baronesa', width: 2.6, axis: 'casco', platform: true, soften: true },
  { names: /^Calle del Cañón$/, bounds: CANON, finish: 'granite', width: 3.55, axis: 'casco', platform: true, soften: true },
  { names: /^Calle San Antonio el Pobre$/, bounds: SAN_ANTONIO, finish: 'setts', width: 2.85, axis: 'casco', platform: true, soften: true },
  { names: /^Calle Santa Florentina$/, bounds: SANTA_FLORENTINA, finish: 'baronesa', width: 5.15, axis: 'casco', platform: true, soften: true },
  { names: /^(Calle del Parque|Plaza General Lopez Pinto)$/, bounds: MOLINETE_NORTE, finish: 'tiles', width: 2.35, axis: 'casco' },
  { names: /^(Calle Serreta|Plaza Serreta)$/, bounds: MOLINETE_NORTE, finish: 'serreta', width: 5.1, axis: 'casco', platform: true, soften: true },
  { names: /^Calle Arco de la Caridad$/, bounds: MOLINETE_NORTE, finish: 'granite', width: 3.05, axis: 'casco', platform: true, soften: true },
  { names: /^(Calle Mayor|Plaza del Ayuntamiento|Plaza de San Sebastián)$/, bounds: CENTRE, finish: 'marble', width: 4.0, axis: 'casco' },
  { names: /^(Calle Puerta de Murcia|Calle del Carmen|Plaza de Alcolea)$/, bounds: CENTRE, finish: 'tiles', width: 5.8, axis: 'casco' },
  { names: /^Plaza Madrid$/, bounds: CENTRE, finish: 'tiles', width: 3.2, axis: 'casco' },
  { names: /^Alameda de San Antón$/, bounds: ALAMEDA, finish: 'avenue', width: 3.7, axis: 'alameda' },
  { names: /^Plaza de España$/, bounds: SPAIN, finish: 'avenue', width: 3.1, axis: 'espana' },
  { names: /^(Paseo de Alfonso XII|Plaza de la Isla|Cuesta del Batel|Calle Trovero Marín|Plaza de las Puertas de San José|Calle Capitanes Ripoll)$/, bounds: EAST, finish: 'avenue', width: 2.9, axis: 'este' },
  { names: /^Avenida de América$/, bounds: AMERICA, finish: 'america', width: 12.4, axis: 'este', side: 1 },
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
    const shared = road.k === 'living_street' || (road.k === 'tertiary' && road.n === 'Calle del Duque') ||
      (road.k === 'residential' && road.n === 'Calle Serreta');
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
    [-8.7, -479.5], [2.4, -477.7],
  ],
  date: [[730.4, 105], [724.7, 114], [716.4, 122.8], [678.3, 142.1], [626.6, -428.3], [636.1, -437.7]],
  broad: [[-147.8, -158.6], [-196.2, -210.8], [-260.6, -311.2], [-275.8, -329.9], [-497.1, -580.1]],
  fan: [
    [685.1, -489.9], [708.0, -498.8], [730.4, -509.6], [763.6, -520.6], [778.0, -527.4],
    [792.5, -533.6], [806.1, -538.6], [820.8, -547.8], [723.4, -473.5], [748.3, -483.8],
    [787.0, -497.1], [800.0, -502.0], [811.1, -505.7],
  ],
};
