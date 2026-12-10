// Contorno de la explanada de Campos entre las fachadas de Hacienda y la plaza.
export const CAMPOS = [
  [-5.3, -133.2], [-2.7, -135.7], [0.3, -135.1], [5.6, -138.9], [18.8, -146.6],
  [25.8, -151.1], [32.2, -155.2], [45.8, -163.8], [46.3, -167.1], [67.8, -176.9],
  [76.3, -160.7], [74.9, -156.0], [62.8, -152.4], [59.3, -144.3], [53.7, -139.8],
  [48.5, -141.0], [16.2, -119.8], [13.7, -116.3], [5.9, -116.9], [1.0, -117.9],
];

export const ZORRILLA = [
  [95.3, -162.1], [101.4, -162.5], [100.5, -157.9], [112.0, -136.5],
  [108.6, -135.7], [96.8, -157.5],
];

// [arista, inicio, fin (null usa el largo de la arista), vanos, acabado, plantas, modelo].
export const PALAS_BUILDINGS = {
  w273604010: { name: 'Casa Dorda Bofarull (Casa Tárraga)', street: 'Palas', tone: 'arena', sections: [
    [0, 0, null, 2, 'dorda', 4, 'dorda'],
    [1, 0, 3.3, 1, 'dorda', 4, 'dorda'], [1, 3.3, 17.4, 4, 'claro', 5],
    [1, 17.4, null, 4, 'ladrillo', 4], [2, 0, 11.6, 3, 'ladrillo', 4],
    [7, 0, 17.4, 5, 'arena', 4], [7, 17.4, 24.8, 2, 'rosa', 4],
    [7, 24.8, 34.8, 3, 'ocre', 4], [7, 34.8, null, 3, 'claro', 4],
    [8, 0, 17.6, 5, 'claro', 4], [8, 17.6, 33.3, 4, 'crema', 4], [8, 33.3, 40.4, 2, 'rosa', 4],
    [8, 40.4, 54.1, 4, 'arena', 4], [8, 54.1, null, 5, 'dorda', 4, 'dorda'],
    [9, 0, null, 1, 'dorda', 4, 'dorda'],
  ] },
  w273604003: { street: 'Palas', tone: 'ocre', sections: [
    [2, 0, null, 2, 'ocre', 8], [3, 0, null, 7, 'ocre', 8], [4, 0, null, 3, 'ocre', 8],
  ] },
  w273604015: { street: 'Palas', tone: 'claro', sections: [
    [0, 0, 6.7, 2, 'claro', 4], [0, 6.7, 12.4, 2, 'rosa', 4], [0, 12.4, null, 2, 'arena', 4],
    [7, 0, 11.5, 3, 'claro', 4],
  ] },
  w273604013: { street: 'San Francisco', tone: 'crema', sections: [
    [0, 0, 11.9, 3, 'ocre', 4], [0, 11.9, 16.3, 1, 'crema', 4],
    [0, 16.3, null, 2, 'crema', 4],
    [1, 0, 4.1, 1, 'crema', 4], [1, 4.1, 12.1, 2, 'arena', 4], [1, 12.1, null, 2, 'claro', 4],
    [2, 0, null, 3, 'claro', 4],
  ] },
  w226853335: { street: 'San Francisco', tone: 'claro', sections: [
    [0, 0, null, 3, 'claro', 5],
  ] },
  w226853370: { street: 'San Francisco', tone: 'rosa', sections: [
    [0, 0, null, 3, 'rosa', 4],
  ] },
};

// Borde exterior del toldo verde, alcorque y jardineras de Campos según la ortofoto PNOA.
export const FENIX = { from: [19.9, -139.4], to: [35.5, -149.4], depth: 6.3 };
export const CAMPOS_TREE = [46.1, -158.7];
export const CAMPOS_PLANTERS = [
  { at: [3.8, -131.7], kind: 'palm' }, { at: [11.9, -135.8], kind: 'palm' },
  { at: [16.8, -138.5], kind: 'palm' }, { at: [35.1, -152.8], kind: 'low', length: 3.40 },
  { at: [39.2, -154.1], kind: 'low', length: 3.65 }, { at: [51.5, -165.5], kind: 'low', length: 2.70 },
];
