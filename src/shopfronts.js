import { prepareAxisElevations } from './axis-streets.js';

// Interpretaciones low poly sobre las huellas y los nombres del mapa local.
// Los índices son lados del polígono OSM, en el orden de data/cartagena.json.
export function shopfronts(world, ownShells) {
  const fronts = {}, appearances = {};
  function add(id, edges, label, height, wall, trim, base, ink, openings, upper = '') {
    fronts[id] = { edges: edges.map(i => [i, [0, null, id]]) };
    appearances[id] = [upper ? 2 : 1, wall, trim, upper, openings,
      { height, base, sign: [label, ink], bayPitch: 3.8 }];
  }
  add('w49261213', [0, 2], 'CUARENTAYTRÉS', 10, '#f2eee4', '#faf7ea', '#b6b2a7', '#403426', 'xxxpxxx', 'ffff');
  add('w225299448', [2], 'LIDL', 10, '#dfded7', '#a8acaf', '#dedcd6', '#1d4882', 'xxpxx', 'SSS');
  add('w225751916', [3], 'MAXI DIA', 6.5, '#ebe6dd', '#bd473c', '#d2cec6', '#ba302b', 'SSxxpxxSS');
  add('w1351590917', [1, 3], 'BAR PACO', 3.6, '#f4eddd', '#497264', '#c4b197', '#254d43', 'xdx');
  return prepareAxisElevations(world, ownShells, { fronts, appearances, replacedBuildings: [], skipBuildings: ownShells });
}
