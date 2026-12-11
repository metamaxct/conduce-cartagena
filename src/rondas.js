import { prepareAxisElevations } from './axis-streets.js';
import { edgesOf } from './landmarks-kit.js';

const STREETS = {
  jorge: 'Calle Jorge Juan',
  ronda: 'Ronda Ciudad de La Unión',
  ramon: 'Calle Ramón y Cajal y acceso a Los Pinos',
  santa: 'Barrio de Santa Lucía',
};

// Parcelas de referencia comparadas con fotos de calle. En los tramos sin vista
// frontal, los huecos siguen la tipología del bloque y la altura de Catastro.
const OBSERVED = {
  6958702: ['#b2a183', '#c5b89d', 'c.c', 'jdj', '#827565'],
  6958703: ['#b9a887', '#d2c3a9', 'cwc', 'jdj', '#928374'],
  7056401: ['#b5a68c', '#d7c8ac', 'cwc', 'jdj', '#8e8170'],
  7056802: ['#ab8c6f', '#dfded2', 'wBw', 'xSx', '#c1beb1'],
  7057202: ['#b8a382', '#d5c9ad', 'cwc', 'jdj', '#7f7467'],
  7057501: ['#926b54', '#dedcd1', 'Bgc', 'xdx', '#8d877d'],
  7057701: ['#8c6654', '#d9d3c4', 'BwB/gwB', 'xdx', '#938b7f'],
  7152609: ['#a58566', '#e3d6c1', 'cgc', 'xdx', '#624e3f'],
  7152610: ['#96806a', '#d4c3a9', 'Lcg', 'xSd', '#696156'],
  7152108: ['#968d7e', '#cfc6b4', 'LL/gL', 'xxd', '#655c53'],
  7153901: ['#b17f68', '#ddc9ae', 'cqc', 'xdx', '#a0988b'],
  7154101: ['#ded3b6', '#ede4cd', 'LBw', 'xpx', '#b6a48e'],
  7154601: ['#bb8b6c', '#dfc7a6', 'cwc', 'jdx', '#a69883'],
  7156201: ['#a9967e', '#e0cfb3', 'qcB/ggB', 'xxd', '#83746a'],
  7247506: ['#b7a084', '#d7c8ae', 'qgg', 'Sxd', '#a2917d'],
  7248403: ['#a99987', '#d8d1c0', 'BcB', 'jdj', '#a69d88'],
  7249302: ['#ad926d', '#d4bd9c', 'qcf', 'xxd', '#a18e77'],
  7345608: ['#b48358', '#e0c596', 'gcg/Lcg', 'xdx', '#aa9578'],
  7351902: ['#d3bd9e', '#ece1cf', 'mcm', 'djd', '#b6a48d'],
  7444102: ['#b47a61', '#e6d1b3', 'LqL/ggL', 'xSd', '#a08e79'],
  7447801: ['#a88867', '#e1d3bb', 'cqg', 'xxd', '#aa7361'],
  7453803: ['#be8f57', '#dcc4a1', '', 'cpc', '#ac8152'],
  7543601: ['#ad9476', '#dcd0b5', 'cw', 'jdj', '#a28f78'],
  7544214: ['#b98265', '#e1cbb0', 'LqL/Lgg', 'xSd', '#b29e88'],
  7544201: ['#b79378', '#d9c8b3', 'cwg', 'xxd', '#a59581'],
  7545313: ['#a47c69', '#e5cdb2', 'LgL', 'xxd', '#a08b77'],
  7552001: ['#b19978', '#e6dbc9', 'wgg', 'xSd', '#a59481'],
  7552002: ['#bba181', '#e1d5bc', 'qgw/ggw', 'xdx', '#a18c77'],
  7652701: ['#b08065', '#d2b99f', 'Bww/ggw', 'xxd', '#9d8b7b'],
  7852201: ['#c5b59b', '#e4dac4', 'wcg', 'jdj', '#a59987'],
  7852202: ['#cfc2a8', '#e4dbc9', 'Bgc', 'jdj', '#b4a694'],
  7852203: ['#c7b89c', '#e8d9bf', 'Bwc', 'jdj', '#aaa090'],
  8052704: ['#b68c64', '#ccc3b2', 'ffff', 'jdj', '#a09586'],
  8053501: ['#837461', '#c0b9a7', '', 'xxd', '#a48c6a'],
  8254102: ['#b6b5b0', '#e3e1d7', '', '.S..xd.', '#ae7e68', 'ESPACIO MEDITERRÁNEO'],
  8448703: ['#bba47a', '#d4c4a4', 'w.w', 'jdj', '#9c8260'],
  8451001: ['#ad7458', '#d7c3ac', 'c.c', 'jSd', '#9b7662'],
  8451004: ['#b17f60', '#dec7ad', 'Bg', 'Sd', '#a16b59'],
  8451007: ['#c18762', '#e6d2b4', 'gB', 'Sj', '#a97863'],
  8451008: ['#b9845a', '#e6d1b3', 'Bg', 'Sj', '#a97c64'],
  8451010: ['#c49350', '#e7cc99', 'Bg', 'Sd', '#a47751'],
  8451011: ['#b78755', '#dbcaac', 'Bc', 'jd', '#a18267'],
  8550806: ['#ccaa68', '#e3d8ba', 'gc', 'dp', '#b6a47d'],
  8550807: ['#d2c4a6', '#e9dfc9', 'wBg', 'xxd', '#b8a98e'],
  8550808: ['#c2a989', '#e5d7bd', 'mm', 'Sd', '#a79275'],
  8648201: ['#c2a286', '#e2cfb0', 'Bc', 'jdS', '#a58a72'],
  8746101: ['#ba885a', '#d9c8a9', 'qqq', 'jdx', '#9a8065'],
  8747909: ['#c7bf9c', '#e5ddc3', 'f.f', 'xpx', '#ada790'],
  8935910: ['#94765d', '#c7b395', 'cwc', 'SSx', '#8b7664'],
  8935922: ['#a3765d', '#dacbb6', 'cBc', 'xxd', '#9f8c7c'],
  9034816: ['#c2b5a0', '#e4d7bd', 'wBw', 'jjd', '#a09888'],
  9034818: ['#b5a575', '#dedbcc', 'gcg', 'dSd', '#a39e8f'],
  9132501: ['#c0c6af', '#e2e4d7', 'ccL', 'Sdd', '#979485'],
  9132521: ['#c8c8be', '#deded4', 'jjc', 'djj', '#a5a59c'],
  9133506: ['#b59a79', '#dfc9ac', 'cgq', 'xdx', '#998976'],
  9134712: ['#9a735b', '#c8ad94', '', 'dSj', '#9f7657'],
  9135231: ['#b6a18a', '#ddd1be', 'mcc', 'SjS', '#a69380'],
  9233311: ['#c0b9a9', '#ddd7c8', 'Lc', 'xSd', '#655e55'],
  9233511: ['#aa927b', '#dcd1bf', 'ccc', 'xjj', '#b7ab96'],
  9233810: ['#c1c6c7', '#dedfdc', '.LL', 'djd', '#8a7b6e'],
  9234908: ['#bca181', '#dfc9ac', '', 'jdj', '#b19b7d'],
  9234909: ['#c8b89b', '#e1d2b3', '', '.Sj', '#b9a48d'],
  9234916: ['#d1c3ac', '#e6dbca', 'mcc', 'jdj', '#b7a994'],
  9235215: ['#ac9275', '#d6c1a6', '', 'jjd', '#98836a'],
  9334301: ['#baae9b', '#d9ceb7', 'ccw', 'Sdd', '#a99981'],
};

const LOW = [
  ['#cfbc9d', '#e5d6b9', 'cc', 'djj', '#a99b84'],
  ['#bd9e80', '#dbc6aa', 'bw', 'jdS', '#a18c76'],
  ['#c3b5a4', '#e8ded0', 'wg', 'djS', '#a39a8b'],
  ['#b2866e', '#d8bd9f', 'cq', 'dSj', '#997b67'],
  ['#d5c6a8', '#e9dbc0', 'wc', 'jdj', '#aa9981'],
];
const BLOCK = [
  ['#bfa788', '#decfb6', 'wgg/Lgw', 'xdx', '#a69883'],
  ['#a98168', '#deccb1', 'wBw/wgg', 'xSd', '#a3917c'],
  ['#ad987e', '#d8c8ae', 'wLg/ggw', 'xdx', '#998976'],
  ['#bb8d71', '#dad0bd', 'cwB/wgg', 'Sxx', '#a39585'],
  ['#b2a99c', '#e2d9c8', 'wqB/ggw', 'xdx', '#958c80'],
];

function appearance(floors, ref, building, narrow) {
  const palette = floors <= 3 ? LOW : BLOCK;
  const seed = Number(ref) || Number(building.id.replace(/\D/g, '')) || 1;
  const [wall, trim, pattern, shops, base, sign] = OBSERVED[ref] ?? palette[seed % palette.length];
  const options = {
    base,
    bayPitch: floors <= 3 ? 2.45 : 3.35,
    shopPitch: floors <= 3 ? 2.85 : 5.2,
    bands: floors <= 3 ? [3, 38] : undefined,
  };
  if (sign) options.sign = [sign, '#4c4b50'];
  if (ref === '8254102') options.height = 9.2;
  const ground = floors === 1 && narrow ? 'd' : shops;
  return [floors, wall, trim, pattern, ground, options];
}

export function prepareRondas(world, plan, skipBuildings, previous) {
  const built = new Map(world.data.buildings.map((b, i) => [b.id, [b, i]]));
  const owned = new Set(previous.flatMap(({ shells }) => [...shells.keys()]));
  const covered = new Set([...world.modelledEdges, ...previous.flatMap(({ edgeKeys }) => [...edgeKeys])]);
  const fronts = {}, appearances = {};
  const perimeters = new Map();
  for (const [axis, rows] of Object.entries(plan)) {
    for (const [id, edge, runs] of rows) {
      const match = built.get(id);
      if (!match) continue;
      const [building, index] = match;
      const key = `${index}:${edge}`;
      if (skipBuildings.has(index) || covered.has(key) || world.photoEdges.has(key)) continue;
      if (!perimeters.has(id)) perimeters.set(id, edgesOf(building.p));
      const perimeter = perimeters.get(id), side = perimeter[edge];
      if (!side) continue;
      const front = (fronts[id] ??= { street: STREETS[axis], keepShell: owned.has(index), edges: [], shellAxis: side.along });
      const sections = runs.map(([start, end, ref, floors]) => {
        const parcel = `${ref || id}:${floors}`;
        appearances[parcel] ??= appearance(floors, ref, building, side.len < 4.1);
        return [start, end, parcel];
      });
      front.edges.push([edge, ...sections]);
    }
  }
  return prepareAxisElevations(world, skipBuildings, { fronts, appearances, replacedBuildings: [], skipBuildings });
}
