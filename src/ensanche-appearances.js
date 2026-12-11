// Alzados del Ensanche. Cada ficha corresponde a una parcela observada en fotografías de fachada.
// El patrón de vanos se repite por módulo para conservar el ritmo en esquinas y frentes largos.
const housing = (floors, wall, trim, pattern, details) => [
  floors, wall, trim, pattern, 'xxd', { bayPitch: 3.25, shopPitch: 5.2, ...details },
];
const estate = (floors, wall, trim, pattern, details) => [
  floors, wall, trim, pattern, 'dSS', { bayPitch: 3.15, shopPitch: 5, base: '#855747', ...details },
];
const shed = (height, wall, trim, ground, details) => [
  1, wall, trim, '', ground, { height, ...details },
];
const stripes = (a, b, color) => [[a, b, 2, 87, color]];
const cornice = { bands: [3, 91] };

export const ENSANCHE_APPEARANCES = {
  // Reina Victoria, desde la Alameda hasta los parques de Los Juncos y Sauces.
  7346403: housing(8, '#bda68c', '#e1d9cc', 'Lg/Lg/LL/Lg', { base: '#494744', balconyColor: '#aab4ae' }),
  7346402: housing(8, '#a97d62', '#d2cbc0', 'ggc/ggB', { base: '#5d5552' }),
  7345601: housing(8, '#d6d3c7', '#ebe8de', 'L.L/LL.', { base: '#c4bcb0', bayPitch: 4.9 }),
  7345602: housing(8, '#b39379', '#dfcbb1', 'BqB/BqB/Bqg', { base: '#aea197', bayPitch: 3.6 }),
  7345603: housing(6, '#d2c7af', '#e5dac4', 'qqB/gqB', { base: '#b7ab9a' }),
  7345604: housing(5, '#b87e5d', '#ddd8cb', 'qqB/ggB', { base: '#b0a290', panels: stripes(25, 40, '#dedbce') }),
  7345605: housing(5, '#b17a5a', '#dccfb8', 'qBg', { base: '#a89a87', panels: stripes(62, 85, '#d1c5af') }),
  7447818: housing(8, '#b39782', '#d8c8b3', 'qBB/qBB/qgB', { base: '#afa18c' }),
  7447817: housing(11, '#b29378', '#d8c9b0', 'ggw/BLw/ggw', { base: '#a39685', bayPitch: 3.6 }),
  7447816: housing(11, '#b79981', '#dbd0c0', 'Lwq/Lwg', { base: '#ada18d' }),
  7447815: housing(11, '#ab927c', '#dad0be', 'LwL/LgL', { base: '#b0a28e' }),
  7545301: housing(10, '#ab927a', '#d6c6af', 'wwg/wqg', { height: 34.6, base: '#97877c' }),
  7545302: housing(8, '#b08b70', '#e4d7bf', 'LwL/LwL/gwL', { base: '#bdb09d', bayPitch: 4.6 }),
  7545303: housing(8, '#a7846f', '#d8cbb9', 'gww/qww/gww', { base: '#aa9e8d' }),
  7545304: housing(8, '#b49078', '#dbd1c0', 'qwg/qBg', { base: '#a79485' }),
  7545305: housing(10, '#c3b9a2', '#e4ddcb', 'Lgg/LBg', { base: '#a09586', balconyColor: '#bb884d' }),
  7546303: housing(11, '#b4906a', '#d8c8b0', 'wBw/wgw', { base: '#9e896d', ...cornice }),
  7546304: housing(11, '#d2cbb7', '#eeeadf', 'Bwg/BwB', { base: '#bdb8ab', panels: stripes(0, 27, '#e1dcd0') }),
  7646304: housing(4, '#af6e57', '#dcbeb0', 'BwB/wBw', { base: '#9a6353', bayPitch: 3.4 }),
  7645401: housing(8, '#a28467', '#dad0b9', 'wBw/wgw', { base: '#665f57' }),
  7645402: [3, '#b8a78d', '#d6cfba', 'vvv/jvj', 'xxd', {
    height: 9.8, base: '#9c9284', sign: ['MERCADONA', '#659c48'],
  }],
  7645403: housing(8, '#b17c4d', '#eadac0', 'LgB/LLB/LgB', {
    base: '#c7b9a4', balconyColor: '#bb9c56', panels: stripes(48, 57, '#d8b15c'),
  }),
  7646302: housing(8, '#a47e60', '#cfb99f', 'BwB/gwB', { base: '#a99b83', bayPitch: 3.75, ...cornice }),
  7646303: housing(8, '#997d67', '#d3c5af', 'Bwg/gwB', { base: '#665d51', ...cornice }),
  7745502: housing(10, '#c0a184', '#e2d7c6', 'gww/ggw', { base: '#a39280', panels: stripes(12, 31, '#d8cdc0') }),
  7745503: housing(10, '#afaaa1', '#ded8cb', 'wgg/wqg', { base: '#b19b7c', bayPitch: 3.8 }),
  7745504: housing(10, '#b77f69', '#e3d8c8', 'wwg/wBg', { base: '#b2947c', panels: stripes(34, 64, '#d6c8b8') }),
  7846701: housing(8, '#ae9578', '#d4c2a8', 'ggw/gqw', { base: '#907f6f' }),
  7846702: housing(7, '#c4bfae', '#e2dccf', 'gqg/ggg', { base: '#8c7c61' }),
  7846703: housing(7, '#b69277', '#dbcebc', 'qqg/qqB', { base: '#97816e' }),
  7846704: housing(8, '#af8a73', '#dacdbc', 'gLw/gLw/wLw', { base: '#aa9c89' }),
  7846705: housing(10, '#af8b74', '#ddcebf', 'wBg/wLg', { base: '#74695f', panels: stripes(3, 30, '#bfb8ad') }),

  // Frente del antiguo suministro naval y bloques abiertos del entorno de Sauces.
  factoriaBajo: shed(3.75, '#bf9652', '#e0cfac', '.v.d..', { base: '#b08a4d', shopPitch: 5.8, bands: [6, 25] }),
  factoriaNave: [2, '#c2a16b', '#e3d2b1', 'v.v.', '', { height: 6.8, bayPitch: 3.8, base: '#b19158' }],
  8046802: housing(8, '#be8069', '#dec7ae', 'LBw/Lgw', { base: '#a98b71' }),
  8046805: estate(5, '#a56e54', '#d4b8a2', 'wgg/wgw', { bayPitch: 3.35 }),
  8046807: estate(11, '#ad895e', '#d0b592', '.cw/.cg', { height: 34.6, bayPitch: 2.4, ...cornice }),
  8047101: estate(5, '#ba977e', '#dfc9b5', 'wBw/wwg', { base: '#a48c73' }),
  8146301: estate(5, '#aa795f', '#d9c6b4', 'wgg/wgB', { bayPitch: 3.35 }),
  8146302: estate(11, '#a7795b', '#d0ba9e', 'wgw/wBw', { height: 34.6, bayPitch: 2.65 }),
  8147706: estate(5, '#aa7b61', '#d7c7b4', 'wwB/wgg'),
  8245108: estate(10, '#bc856a', '#e0caba', 'wLg/wgg', { height: 30.5, bayPitch: 2.6 }),
  8245109: housing(4, '#b19171', '#d1be9e', 'Lgw/ggw', { base: '#9b826b', bayPitch: 3.8 }),
  8346701: estate(5, '#b48065', '#d8c6b7', 'gww/Bgw', { base: '#8e5647' }),
  8346703: estate(5, '#ad765a', '#d7c0a9', 'wgw/wLg', { base: '#925745', balconyColor: '#9eaf99' }),
  8346704: estate(16, '#ae8a69', '#d3bb9d', 'w.wg', { height: 48.5, bayPitch: 2.55, ...cornice }),

  // De la rotonda del submarino a plaza de Alicante y Juan Muñoz Delgado.
  colegioTapia: [2, '#b78c70', '#d7c8b2', 'jj.v', 'j.d.', { height: 8.15, bayPitch: 2.85, base: '#b5aa99' }],
  casetaColegio: shed(3.45, '#a77e65', '#d6c7ae', 'dj', { base: '#b7a58d' }),
  8744403: [3, '#af795f', '#d9cdb7', 'cwc/cwc', 'j.dj', { height: 9.8, bayPitch: 2.7, shopPitch: 3.2, base: '#bcad96', masonry: 'brick' }],
  rosellAla: [4, '#b08a78', '#d3c6b5', 'wwq/wwq/wwq', 'xddx', { height: 12.9, base: '#a59b90' }],
  carrefourLateral: shed(7.7, '#d8d6cc', '#eee9df', 'S..d', { base: '#a9a798', shopPitch: 7.8, bands: [9, 33] }),
  carrefourFrente: shed(8.15, '#dedbd2', '#f0ebe2', 'x..dxx', {
    base: '#aca496', bands: [10, 34], sign: ['Carrefour', '#315578'],
  }),
  galeriaComercial: shed(5.4, '#d8d4c9', '#efebe0', 'xxdx', { base: '#8b8a80', bands: [9, 24] }),
  8843001: housing(10, '#a97559', '#dacca9', 'ggw/ggB/ggw/Lgw', { base: '#9d8b72', bayPitch: 3.3 }),
  8843002: housing(10, '#ae755a', '#e0cfb7', 'Lgw/gLw/gBw', { base: '#9d8e7c' }),
  8843003: housing(10, '#b6815a', '#decba5', 'LwL/BwB/ggw', { base: '#a6997d', balconyColor: '#b58a54' }),
  8843004: housing(10, '#a57361', '#e0d3bd', 'LgB/gLg/LgB', { base: '#a79985' }),
  8943801: housing(10, '#a97661', '#d9cab4', 'gww/qgw/Lgw', { height: 31.6, base: '#a19987', bayPitch: 3.4 }),
  8943806: housing(7, '#b58167', '#dfc7ac', 'Lgw/ggw', { base: '#ab987f' }),
  8943808: housing(7, '#947a62', '#cbb89c', 'wBw/wgw', { base: '#a0937e', ...cornice }),
  8943802: shed(6.6, '#acadab', '#dcded7', 'xxdx', { base: '#b9b9ae', bands: [8, 41] }),
  8943803: housing(10, '#d7c7a6', '#e6ded1', 'LgL/LgL/ggL', { base: '#b5ab97' }),
  8943804: shed(6.6, '#dad5bc', '#efeadb', 'xdx', { base: '#b4aa95', bands: [12, 36] }),
  portelaBajo: shed(5.4, '#526591', '#aeb8c7', 'xx', { base: '#8d9189', bands: [9, 30] }),
  8944901: shed(5.4, '#576c99', '#a5b3c9', 'xxdx', { base: '#8a8b86', bands: [11, 33] }),
  8944902: housing(10, '#bc927a', '#ddd0ba', 'gLg/gLw', { base: '#667aa1', height: 32.2 }),
  8944903: [2, '#566d98', '#b0b9c9', 'ffff', 'xxdx', { height: 7.4, bayPitch: 4, base: '#7b817f' }],
  8944702: estate(5, '#a8735a', '#d5c6b1', 'wwg/wgw', { base: '#af9681' }),
  8944704: shed(3.7, '#a9614e', '#d6c2a9', 'jS', { base: '#a58167' }),
  8944705: estate(5, '#b0826d', '#d8ccc1', 'ww.', { base: '#aaa091' }),
  8944706: shed(4.05, '#cbc7bb', '#e6e2d7', 'SSd', { base: '#a7a094', sign: ['NEUMÁTICOS', '#414342'] }),
  8944707: shed(4.05, '#c7c2b9', '#e9e3d8', 'xd', { base: '#a8a398' }),

  // Naves, talleres y últimos edificios antes de la rampa.
  navePatio: shed(3.65, '#b59a79', '#cdb996', '..', { base: '#a28c73' }),
  9142003: shed(5.25, '#bd9e75', '#d9c4a4', '.S.', { base: '#9f8c72' }),
  9142004: [3, '#bc8e70', '#debf9f', 'ccc/ccc', 'dSx', { height: 8.25, base: '#ae8c75' }],
  9142005: shed(5.15, '#c2a17a', '#d6bb93', '..S.d..', { base: '#977d5f' }),
  9142006: [2, '#4b4c48', '#8e8576', 'aaa', 'jpj', { height: 7.1, base: '#55504a' }],
  9142007: [3, '#c5c6ad', '#ded8bd', 'ccc/ccc', 'Sxx', { height: 7.1, base: '#a8aa98' }],
  9142008: shed(5.5, '#cdd0c6', '#e8e7dd', 'xxd', { base: '#aba99b' }),
  9142009: shed(6.25, '#535858', '#9c9890', 'xxdx', { base: '#686a64', bands: [11, 29] }),
  9142012: shed(6.5, '#d9d8cf', '#ece7d9', '..S.d', { base: '#bcb6a6', shopPitch: 8.75, bands: [8, 29] }),
  9145428: shed(5.9, '#a67960', '#d1b6a1', 'jSj', { base: '#a38570' }),
  9145429: shed(5.9, '#aeb1b0', '#e2dfd3', 'xxd', { base: '#a5a398', bands: [26, 34] }),
  9145430: [2, '#aa5b4b', '#e5d2b7', 'vvv', 'xxd', { height: 7.4, base: '#969995', sign: ['MERKALENA', '#ece1c7'] }],
  9145450: shed(6.65, '#718294', '#dadbd2', 'xdx', { base: '#b3aa96' }),
  9145451: shed(6.65, '#c6b9a1', '#e9e0ca', 'xxd', { base: '#9b9484', sign: ['MONTYSA', '#435263'] }),
  accesoComercial: shed(4.7, '#d2ccc0', '#e9e6db', 'xxd', { base: '#b1aca0' }),
  9145444: [2, '#b77960', '#caa48c', 'fvvf', 'xddd', {
    height: 7.7, base: '#817c70', bayPitch: 3.5, shopPitch: 6, bands: [7, 26, 65],
  }],
};
