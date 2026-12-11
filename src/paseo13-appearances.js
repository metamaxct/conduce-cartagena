// Alzados orientativos dibujados a partir de las fotos de fachada del Catastro.
// En los bloques largos se individualizan por parcela el zócalo, las bandas y los balcones.
export const PASEO13_APPEARANCES = {
  7443801: [3, '#c49f76', '#e3d2b4', 'qqq/qqq', 'xdx', { base: '#a18e78' }],
  7542001: [4, '#88583f', '#dfc8a9', 'gggg/gggg/gggg', 'xpx', { base: '#4e4b45' }],
  7543601: [2, '#c9b99b', '#e4d7bf', 'vvv', 'dxd', { base: '#8b806d' }],

  fachadaTresPlantas: [3, '#bcb09d', '#ddd4c5', 'ggg/ggg', 'xdx', { base: '#817c70' }],
  muralJimenez: [2, '#c49b58', '#e8d8ba', 'vvv', 'ddd', {
    height: 6.5, base: '#aa833f', sign: ['SIEMPRE FUERTE', '#f4e9d1'], masonry: 'brick',
  }],
  pabellonJimenez: [1, '#bdae92', '#eee3cc', 'F', 'dxd', {
    height: 6.4, base: '#796f60', sign: ['JIMÉNEZ DE LA ESPADA', '#eee5d3'],
  }],
  portalBajo: [1, '#d2bd8e', '#e8d6ac', 'v', 'p', { height: 3.7, base: '#b29458' }],

  7642802: [4, '#a9987f', '#d2c5ad', 'g/g/g', 'xdx', { base: '#69675f', masonry: 'stone' }],
  7643607: [10, '#c88470', '#e8d5be', 'bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb', 'xxd', { base: '#716a61' }],
  7643608: [10, '#c8b49a', '#e4d6c1', 'qqqqq/qqqqq/qqqqq/qqqqq/qqqqq/qqqqq/qqqqq/qqqqq/wwwww', 'xdx', { base: '#766d63' }],
  7643609: [10, '#b8a382', '#dfd4bf', 'll/ll/ll/ll/ll/ll/ll/ll/ww', 'xxd', { base: '#746c60' }],
  7643610: [10, '#c0b29d', '#e1d8ca', 'qq/qq/qq/qq/qq/qq/qq/qq/ww', 'xdx', { base: '#80786c' }],
  7743609: [10, '#b98f73', '#e0cfb9', 'bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb', 'xxd', { base: '#6f6256' }],
  7743610: [10, '#c68157', '#e5c19d', 'bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb', 'xxd', { base: '#584f47' }],

  7842201: [10, '#635d55', '#c6bba8', 'vvv/vvv/vvv/vvv/vvv/vvv/vvv/vvv/vvv', 'xxd', { base: '#403e3a' }],
  7842202: [10, '#987c61', '#e0cbaa', 'qqq/qqq/qqq/qqq/qqq/qqq/qqq/qqq/ww', 'xxd', { base: '#665d53' }],
  7842203: [10, '#917960', '#d9c6a9', 'gggg/gggg/gggg/gggg/gggg/gggg/gggg/gggg/wwww', 'xdxd', { base: '#645c51' }],
  7942201: [10, '#a88466', '#e2d4bd', 'qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/wwww', 'xxdx', { base: '#65594c' }],
  7942210: [10, '#787b79', '#d7d2c7', 'ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ww', 'xxd', { base: '#504f4a' }],

  7943306: [5, '#d4c6a8', '#eee5d3', 'aaa/aaa/ooo/ww', 'pdp', { base: '#9a8b76', masonry: 'stone' }],
  7943307: [7, '#ac7657', '#dfc4a3', 'ggg/ggg/ggg/ggg/ggg/ww', 'xdx', { base: '#715b49' }],
  7943308: [10, '#b49a7b', '#e4d2b3', 'ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ww', 'xxd', { base: '#6e5f4e' }],
  7943309: [10, '#bd8d69', '#e4d1b3', 'vvv/vvv/vvv/vvv/vvv/vvv/vvv/vvv/ww', 'xxd', {
    base: '#746757', bands: [8, 19, 30, 42, 54, 66, 78, 89],
  }],

  8042901: [10, '#d1d1cb', '#f4f1e9', 'ffff/ffff/ffff/ffff/ffff/ffff/ffff/ffff/ffff', 'xxd', { base: '#34393b' }],
  8042902: [9, '#b4b8b5', '#e1e3dc', 'ffff/ffff/ffff/ffff/ffff/ffff/ffff/ffff', 'xxd', { base: '#53595a' }],
  8042903: [9, '#b7b9b4', '#e0dfd7', 'llll/llll/llll/llll/llll/llll/llll/llll', 'xxd', { base: '#666661' }],
  8042904: [9, '#aaa9a1', '#dedbd1', 'gggg/gggg/gggg/gggg/gggg/gggg/gggg/wwww', 'xxd', { base: '#675f54' }],
  8042905: [10, '#e3dbca', '#f4ecda', 'ooo/ooo/ooo/fff/fff/fff/fff/fff/fff', 'xxd', {
    base: '#857a6b', masonry: 'stone', bands: [8, 20, 32, 43, 54, 65, 77, 89],
  }],
  8043901: [10, '#c0a888', '#e5d7bd', 'qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/wwww', 'xxdx', { base: '#6e6255' }],
  8043902: [13, '#c8a16a', '#e9d7ad', 'ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ggg/ww', 'xxd', { base: '#72604b' }],
  '8043902low': [1, '#d4c39f', '#ead9b5', 'v', 'p', { height: 3.7, base: '#a18a62' }],
  8043903: [3, '#d5c1a8', '#eee2cf', 'bb/gg/gg', 'xxd', { base: '#807363' }],
  8043904: [3, '#c9b7a0', '#e6d9c6', 'gg/gg/gg', 'xxd', { base: '#796b5e' }],
  8043905: [3, '#d9c6aa', '#f0e4d2', 'bb/gg/gg', 'xxd', { base: '#81705d' }],
  8043906: [11, '#b89b78', '#e5d5ba', 'bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb/bbbbb', 'xxd', { base: '#615648' }],

  8143512: [11, '#be7759', '#e8cbb1', 'bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb', 'xxd', { base: '#65574b' }],
  8143520: [10, '#d5d4ce', '#f2eee3', 'qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/wwww', 'xxd', { base: '#64615a' }],
  8242201: [10, '#6d6c67', '#d5d0c4', 'vvv/vvv/vvv/vvv/vvv/vvv/vvv/vvv/ww', 'xxd', { base: '#383b39' }],
  8242202: [10, '#30383c', '#d8d1c5', 'ffff/ffff/ffff/ffff/ffff/ffff/ffff/ffff/ffff', 'xxd', {
    base: '#282e31', sign: ['BEST WESTERN', '#e7dcbe'],
  }],
  8242203: [10, '#a89075', '#e2d1b5', 'gggg/gggg/gggg/gggg/gggg/gggg/gggg/gggg/wwww', 'xxd', { base: '#655d53' }],
  8242204: [10, '#b09979', '#e5d2b0', 'gggg/gggg/gggg/gggg/gggg/gggg/gggg/gggg/wwww', 'xxd', { base: '#665a4a' }],
  8242205: [10, '#a7a49a', '#ddd6c9', 'qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/qqqq/wwww', 'xxd', { base: '#4d4b46' }],
  8242206: [11, '#c59d62', '#eee0c2', 'bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb/bbb', 'xxd', { base: '#665948' }],

  8344705: [2, '#b8b7a6', '#dcd8c8', 'wwww', 'xdx', { height: 6.7, base: '#72746a' }],
  8344706: [3, '#b98c65', '#e5d2b3', 'vvv/vvv/ww', 'xdx', { base: '#78624d', masonry: 'brick' }],
  8442401: [3, '#bd8960', '#eee5d3', 'vvv/vvv/ww', 'xdx', { base: '#8b775f', masonry: 'brick' }],
  8442402: [3, '#c38d63', '#eee3d1', 'vvv/vvv/ww', 'xdx', { base: '#88735b', masonry: 'brick' }],
  8544801: [2, '#c4b695', '#e0d1b1', 'ggg', 'xdx', { height: 6.7, base: '#82785f' }],
  8544802: [4, '#c3a47e', '#e8d8bf', 'gggg/gggg/gggg', 'xxd', { base: '#73604b', masonry: 'brick' }],
  8744403: [2, '#c39a71', '#e2c9a7', 'vvv', 'xdx', { height: 7, base: '#73604f', masonry: 'brick' }],
};
