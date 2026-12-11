// Alzados del eje comercial. La clave es el prefijo de la parcela del Catastro.
// Cada fila indica plantas vistas, tonos de fachada y molduras, vanos de abajo
// arriba (se repite la última planta) y distribución del bajo. Los vanos se
// leen desde la izquierda del peatón. Los índices remiten a alzados ya dibujados.
export const AXIS_APPEARANCES = {
  // Calle Mayor, acera este.
  7935110: 423, // Gómez Ros
  7935111: [5, '#bca583', '#eee2c9', 'gog/gog/gog/bbb', 'dxd', { base: '#ab9b88' }],
  7935112: [6, '#a68f78', '#d2cac1', 'qq/qw/qs/qs/ww', 'dxd', { base: '#867f79' }],
  7935113: [4, '#a99d8d', '#e3ded0', 'gg/gg/gg', 'xd'],
  7935114: [5, '#c5b8a2', '#ddd6c9', 'qq/bb/bb/ww', 'xd', { base: '#b7afa2' }],
  7935101: [5, '#bd9c7d', '#d7c6ad', 'qbb/qbb/qbb/qbb', 'xdx', { base: '#948b7d' }],
  7935309: [4, '#ad8d72', '#d0bfa2', 'gob/gob/bbb', 'xxd', { base: '#766f65' }],
  7935311: [5, '#d7c5a5', '#e0cfb2', 'qb/bb/bb/bb', 'xd', { base: '#c4b8aa' }],
  7935312: [5, '#d1bc9f', '#ded0b7', 'bbbbb/bbbbb/bbbbb/bbbbb', 'xdxd', { base: '#aaa6a0' }],
  7935301: [5, '#d3c3a9', '#ddd5c7', 'bv/bq/bq/bq', 'xdx', { base: '#ae9b89' }],
  7836615: [5, '#b5a080', '#cebd9c', 'qbb/qbb/qbb/qbb', 'xxd', { base: '#918c83' }],
  7836616: [7, '#acb1b2', '#c4c6c4', 'qq/qq/qq/qq/qq/ww', 'xx', { base: '#7f8583' }],
  7836617: [4, '#d5c1a6', '#e3d4bd', 'bb/bb/ww', 'xd', { base: '#575957' }],
  7836606: [7, '#bc9b72', '#dbc09a', 'q/ll/ll/bb/bb/ww', 'xd', { base: '#aa9373' }],
  7836605: [4, '#c1a67b', '#e0ccac', 'qqq/qqq/bbb', 'dxx', { base: '#aa987c' }],
  7836604: [6, '#aa9176', '#c5ad8b', 'aao/aao/bbb/bbb/www', 'xd', { base: '#ae9c86', masonry: 'stone' }],
  7836603: [5, '#c5a380', '#e2cdb0', 'gbbg/gbbg/gbbg/bbbb', 'xdxx', { base: '#b8a99a' }],
  7836618: [5, '#a46649', '#d8d9cf', 'g/g/g/b', 'x', { base: '#8b6552' }],
  7836601: [5, '#c1ad91', '#e2d4b8', 'qbb/gob/bbb/www', 'xdx', { base: '#a79681' }],
  // Calle Mayor, acera oeste.
  7835610: [6, '#cec1a8', '#cdc0a9', 'jjj/www/www/www/www', 'xpx', { base: '#b5a182', masonry: 'stone' }],
  taibillaPortada: 13,
  7835609: 422, // Serrat
  7835608: [4, '#ba9690', '#d3b9ab', 'vv/vv/vv', 'd', { base: '#b6a899' }],
  7835606: [5, '#bcb1a6', '#e8e0d1', 'aoooa/gmbmg/gmbmg/ooooo', 'ppppp', { base: '#a99c91', masonry: 'stone' }],
  7835605: [5, '#baa899', '#dcd0c1', 'bbb/bbb/bbb/bbb', 'xd', { base: '#716d67' }],
  7835604: 226, // Cervantes
  7835603: 36, // Casino de Cartagena
  7835602: [5, '#c2b5a3', '#e3d8c6', 'gg/gg/gg/bb', 'ppp', { base: '#b7ab98' }],
  7835601: [5, '#b8ab96', '#d9cdb7', 'gbbb/gbbb/gbbb/bbbb', 'xddx', { base: '#a19481' }],
  7836212: [5, '#b2a08a', '#d7cfbf', 'gg/gg/bb/ww', 'xdx', { base: '#a69784' }],
  7836213: [5, '#bfb6a4', '#d9cdb8', 'oob/oob/oob/bbb', 'ddxd', { base: '#a59b8c', masonry: 'stone' }],
  7836209: [6, '#b0a097', '#c8bdb1', 'qbbb/qbbb/qbbb/bbbb/bbbb', 'xdxx', { base: '#625a55' }],
  7836208: [6, '#8a8078', '#b9ada1', 'll/bb/bb/bb/bb', 'xd', { base: '#756860' }],
  7836206: [4, '#ac967d', '#d7c7ac', 'gg/gg/bb', 'xd', { base: '#8c7c67' }],
  7836207: [6, '#a3a9a7', '#bfc1b6', 'fff/fff/fff/fff/fff', 'xdx', { base: '#605b54' }],
  // Puertas de Murcia, acera este.
  7938317: [4, '#cfc2a8', '#e0d0b3', 'ooogg/ooobb/vvvvv', 'xddxx', { base: '#c5b6a4', masonry: 'stone' }],
  7938318: [4, '#c1aa84', '#e0cbaa', 'gobb/gobb/obbb', 'ddxx', { base: '#a99375' }],
  7938325: [5, '#c6b59b', '#ebe0cc', 'gggg/gggg/gggg/gggg', 'xdxx', { base: '#aa9e8d' }],
  7938326: [5, '#bb9558', '#cab68f', 'q/q/q/s', 'xd', { base: '#a1875d' }],
  7938327: [6, '#c89973', '#dcc0a4', 'v/v/v/v/v', 'xd', { base: '#aa8c72' }],
  7938328: 415, // Barthe
  7738801: [5, '#b5a38c', '#d5c9b6', 'vvv/vvv/vvv/vvv', 'xddx', { base: '#a29685' }],
  7738802: [4, '#a08c73', '#d3c4ac', 'gbb/gbb/www', 'ddd', { base: '#b1a48e', masonry: 'brick' }],
  7738803: [3, '#b9ab96', '#cfc3b0', 'ww/ww', 'xd'],
  7738804: [6, '#c3a487', '#d5baa5', 'lvb/lvb/lvb/lvb/lvb', 'xxd', { base: '#a29c95' }],
  7738419: 412, // nº 28, chaflán a Carmen
  7738426: [1, '#a99f89', '#cabea4', '', 'd', { base: '#9e927c' }],
  // Puertas de Murcia, acera oeste.
  7737207: [6, '#b4a08c', '#cdbdab', 'qq/bb/bb/bb/bb', 'xdx', { base: '#7e817e' }],
  7737206: [5, '#c6a37f', '#e9d8bd', 'obg/obg/obg/vvv', 'xdx', { base: '#a9947a', masonry: 'brick' }], // Barceló
  7737205: [7, '#b9a489', '#e3d2b4', 'qq/gg/gg/gg/gg/ww', 'xdp', { base: '#a99a85' }],
  7737204: [5, '#a36a57', '#e6d5bd', 'gg/gg/oo/bb', 'xxd', { base: '#a39686' }],
  7737203: [8, '#bcb4a7', '#d4c8b8', 'qqqq/bbbb/bbbb/bbbb/bbbb/bbbb/vvvv', 'xdxx', { base: '#9a9892' }],
  7737308: 410,
  7737306: [5, '#c2aa81', '#e2ceaa', 'ggo/gbo/gbo/vvv', 'xddx', { base: '#a89178' }],
  7638704: 417, // Marqués de Fuente el Sol
  7638417: [8, '#b8ad9d', '#d4ccbe', 'qqq/lll/lll/lll/lll/lll/lll', 'xddd', { base: '#878780' }],
  // Calle del Carmen, acera este.
  7740026: [5, '#aa9170', '#dfd1b3', 'gbb/gob/gob/gbb', 'xdx', { base: '#9c947f' }],
  7740018: [5, '#b38464', '#ddd3bc', 'g/g/g/g', 'xd', { base: '#c9baa5' }],
  7740024: [4, '#b68769', '#e1caae', 'b/b/w', 'd', { base: '#c6b5a2' }],
  7740023: [4, '#a79a81', '#d0c0a3', 'g/g/g', 'x'],
  7740022: [5, '#bda68a', '#ded0b7', 'ogo/ogo/ogo/bbb', 'xdx', { base: '#9e8873' }],
  7740016: [4, '#a89378', '#e2d4bb', 'gbbg/gbbg/oggo', 'xddx', { base: '#897e6c' }],
  7740027: [3, '#d3bda1', '#ded1b6', 'a/b', 'p', { base: '#b4a387' }],
  7740028: [5, '#a9a297', '#d9d3c3', 'gggg/oggo/oggo/oooo', 'ddxdd', { base: '#beab86' }],
  7740029: [4, '#ad957a', '#d9c4a4', 'ogo/ogo/oog', 'xpx', { base: '#a5957f' }],
  7740030: [5, '#b99477', '#e5d7c2', 'gbg/gbg/gbg/gbg', 'xpd', { base: '#a48773' }],
  7740032: [5, '#bc9c78', '#dcc6a6', 'b/b/b/w', 'xd'],
  7740033: [7, '#bda887', '#d4c3a3', 'll/ll/ll/ll/ll/ll', 'xdx', { base: '#a08d77' }],
  7740035: [6, '#b28870', '#e0cdad', 'qbb/qbb/qbb/qbb/www', 'xddd', { base: '#a5927c' }],
  7540537: [5, '#a88971', '#dcd0bc', 'gbb/gbb/gbb/gbb', 'pdx', { base: '#967d6b' }],
  7540538: [6, '#b5846c', '#d5c7b1', 'gq/gq/gq/gq/ww', 'xx', { base: '#a38976' }],
  7540539: [5, '#bc9b80', '#dbc6ab', 'qg/qg/qg/qg', 'xdx', { base: '#977e6d' }],
  7540542: [4, '#a4816c', '#c6b6a2', 'g/b/b', 'xd'],
  7540543: [5, '#837770', '#aaa9a1', 'qq/qq/qq/qq', 'xxx', { base: '#72675e' }],
  7540524: [5, '#b8a181', '#d8cbb8', 'gqggb/gqggb/gqggb/gqggb', 'dxxxxd', { base: '#908475' }],
  7540548: [6, '#ad8069', '#cfc4b7', 'bqb/bqb/bqb/bqb/qqq', 'xxx', { base: '#a97e61' }],
  7540521: 393, // Serón, calle del Carmen 54
  7540549: [4, '#a98574', '#ddc3a7', 'go/oo/oo', 'xd', { base: '#ac9987' }],
  7540512: [5, '#b19077', '#d2bca6', 'qb/qb/qb/qb', 'xdx', { base: '#ada18e' }],
  7540551: [5, '#b48f74', '#d9c6ad', 'gog/gog/gog/bbb', 'xdx', { base: '#a4907e' }],
  7540553: [5, '#a98261', '#d4b38a', 'qqqq/qqqq/qqqq/qqqq', 'xddx', { base: '#a57b57' }],
  7540507: [4, '#ad9c84', '#e0d3bd', 'gg/og/og', 'xd', { base: '#aa9b89' }],
  7540506: [5, '#ae806e', '#e2cbb0', 'g/g/o/o', 'xd'],
  7540505: [6, '#b2846b', '#dcc6ad', 'q/q/q/q/w', 'xd'],
  7540504: [4, '#a67b64', '#ddc9ae', 'gooog/gooog/gooog', 'xdpdx', { base: '#a19588', masonry: 'stone' }],
  7540503: [5, '#b5a590', '#d5cdba', 'g/g/g/w', 'xd'],
  7540501: [5, '#b4a284', '#cfc7b3', 'qg/qg/qg/qq', 'xdx', { base: '#a28f71' }],
  // Calle del Carmen, acera oeste.
  7638416: [6, '#b39b82', '#d1c3ac', 'gb/gb/gb/gb/gb', 'xdx', { base: '#a89a87' }],
  7639227: 29, // Pedreño
  pedrenoLateral: [4, '#beb8ac', '#d5cdbb', 'ajaja/momom/momom', 'pxpxp', { base: '#aaa091' }],
  7639224: [5, '#ba9583', '#d8c4b3', 'bl/bl/bl/bl', 'xd', { base: '#996b5f' }],
  7639240: [4, '#d5c5af', '#ded6c5', 'bb/bb/ww', 'dx', { base: '#b8ab97' }],
  7639225: [3, '#ab9c87', '#d5caba', 'g/g', 'x'],
  7639223: [3, '#c9bdab', '#dfd4c4', 'bb/bb', 'xxd', { base: '#a68f81' }],
  7639222: [4, '#c7b49b', '#ddd3c2', 'bb/bb/ww', 'xd', { base: '#8d7f72' }],
  7639221: [3, '#b6a38f', '#d7c4ab', 'b/o', 'x'],
  7639220: [4, '#b9ac92', '#d8cdbb', 'q/q/w', 'x'],
  7639219: [4, '#bcb6af', '#dfd9cf', 'ggg/ggg/ogo', 'xdd', { base: '#a59889' }],
  7639218: [7, '#d5bea1', '#e0c9a9', 'qbl/lll/lll/lll/lll/lll', 'xdx', { base: '#b09b85' }],
  7639217: [7, '#d0bc9d', '#e4ccb0', 'qbl/lll/lll/lll/lll/lll', 'xdx', { base: '#ab9985' }],
  7639216: [5, '#b8977f', '#dfd2be', 'g/g/g/g', 'xd'],
  7639241: [5, '#b59782', '#ded1c1', 'g/g/g/g', 'dx'],
  7639213: [6, '#858480', '#b8b4ab', 'lq/lq/lq/lq/ww', 'xd', { base: '#686865' }],
  7639212: [5, '#b8a48b', '#d5c9b8', 'g/g/b/b', 'xd'],
  7639210: [5, '#b5a38c', '#dfd2bd', 'gb/gb/gb/gb', 'xdx', {
    base: '#a99a87', sign: ['FERRETERÍA SÁNCHEZ CASADO', '#efe4c5'],
  }],
  7639209: 403, // Carmen Torres
  7639208: [4, '#bcaa8f', '#e0d3bd', 'ooo/ooo/ooo', 'xdx', { base: '#b19186', masonry: 'stone' }],
  7639207: [4, '#9b8c7e', '#d0c2ae', 'g/g/v', 'x'],
  7639205: [5, '#b5afa2', '#dfd8cc', 'qqq/qqq/qqq/qqq', 'xdx', { base: '#949389' }],
  7540206: [4, '#a9937a', '#d6c6ad', 'oo/oo/oo', 'xdx', { base: '#ac9980' }],
  7540207: 401, // Fabián Méndez
  7540205: [5, '#b6a089', '#e1cfb1', 'ammma/ooooo/ooooo/bbbbb', 'ppxpp', { base: '#a39380', masonry: 'stone' }],
  7540204: [7, '#ac9683', '#d7c6b2', 'q/ll/ll/ll/s/w', 'xd', { base: '#8c7a6f' }],
  7540203: [4, '#d6cdc0', '#eee5d9', 'gooog/mooom/mooom', 'xjpjx', { base: '#c2b9ae', masonry: 'stone' }],
  7540202: [19, '#ae927a', '#ddd2bf', 'qq/ll', 'xxd', { base: '#8d8278' }],
  // Solares observados entre medianeras. El de Llagostera conserva el alzado de civic.js.
  obraMayor: [1, '#a3998b', '#a8a196', '', 'S', { base: '#92938b' }],
  pasaje: [1, '#a99579', '#baab90', '', 'Sx', { base: '#9e927c' }],
  solarCarmen: [1, '#8a857a', '#aca397', '', 'S'],
  solarPedreno: [1, '#8b8b79', '#a3a190', '', 'S'],
};
