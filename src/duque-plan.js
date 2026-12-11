// Frentes medidos en metros desde el primer vértice de cada arista OSM.
// Las divisiones proceden de Catastro y los encuentros de la plaza, de la ortofoto PNOA.
export const SAN_GINES = [
  [153.6, -162.4], [151.7, -168.6], [162.3, -169.4], [170.9, -170.1],
  [175.8, -163.2], [181.0, -167.0], [186.6, -162.0], [176.1, -153.4],
  [195.4, -134.0], [195.3, -131.9], [190.4, -126.0], [185.4, -123.5],
  [183.5, -125.9], [167.0, -144.5], [162.4, -140.2], [157.2, -145.7], [161.5, -150.9],
];

// [arista, inicio, fin (null usa el largo de la arista), vanos, acabado, plantas, modelo].
export const DUQUE_BUILDINGS = {
  w273604008: { name: 'Casa de José Lizana', street: 'San Ginés', tone: 'ladrillo', sections: [
    [0, 0, 14.5, 4, 'crema', 4], [0, 14.5, null, 7, 'lizana', 4, 'lizanasantos'],
    [1, 0, 10.1, 3, 'lizana', 4, 'lizanaplaza'], [1, 10.1, null, 1, 'arena', 4],
    [2, 0, null, 4, 'arena', 4],
  ] },
  w273604012: { street: 'San Ginés', tone: 'crema', sections: [
    [0, 0, 11.9, 3, 'ocre', 4], [0, 11.9, 21, 3, 'arena', 4], [0, 21, null, 2, 'claro', 4],
    [6, 0, 9.4, 3, 'arena', 3], [6, 9.4, null, 5, 'ocre', 4],
  ] },
  w275106989: { street: 'San Ginés', tone: 'arena', sections: [
    [7, 0, null, 5, 'arena', 4], [6, 0, null, 4, 'arena', 4],
  ] },
  w226853362: { street: 'San Ginés', tone: 'crema', sections: [
    [3, 0, 11.5, 3, 'crema', 4], [3, 11.5, null, 3, 'claro', 4], [4, 0, null, 1, 'claro', 4],
    [5, 0, 8.7, 3, 'claro', 4], [5, 8.7, null, 3, 'ocre', 4],
  ] },
  w273610282: { name: 'Casa del Duque de Nájera · Edificio Bonet', street: 'San Ginés', tone: 'rosa', sections: [
    [0, 0, 11.5, 4, 'najera', 5, 'najeracorner'], [0, 11.5, null, 3, 'crema', 5, 'bonet'],
    [3, 0, 8, 2, 'crema', 4], [3, 8, null, 8, 'najera', 5, 'najera'],
    [1, 0, null, 8, 'crema', 4], [2, 0, null, 7, 'arena', 4],
  ] },
  w273610285: { street: 'Duque', tone: 'arena', sections: [
    [0, 0, 11, 3, 'ladrillo', 4], [0, 11, 18, 2, 'claro', 5], [0, 18, 22.6, 1, 'ocre', 4],
    [0, 22.6, 31.7, 3, 'crema', 4], [0, 31.7, 36, 1, 'arena', 4],
    [0, 36, null, 2, 'rosa', 4], [1, 0, null, 6, 'rosa', 4],
    [7, 0, 12.2, 4, 'crema', 4], [7, 12.2, 16.2, 1, 'rosa', 4], [7, 16.2, 21.9, 2, 'ocre', 4],
    [7, 21.9, 33, 3, 'claro', 4], [7, 33, null, 3, 'ladrillo', 4],
  ] },
  w273610284: { street: 'Duque', tone: 'crema', sections: [
    [0, 0, 13.4, 4, 'ocre', 4], [0, 13.4, 25.3, 4, 'arena', 5], [0, 25.3, 29.8, 1, 'rosa', 4],
    [0, 29.8, 33.9, 1, 'claro', 4], [0, 33.9, null, 2, 'crema', 5], [1, 0, null, 7, 'crema', 5],
    [3, 0, null, 7, 'ocre', 4],
  ] },
  w224102554: { street: 'Duque', tone: 'rosa', sections: [
    [0, 0, 13.5, 4, 'rosa', 4], [0, 13.5, null, 4, 'crema', 5], [5, 0, null, 4, 'rosa', 4],
  ] },
  w273610924: { name: 'Edificio Castelló Gironés · Casa Ganga Ruiz', street: 'Duque', tone: 'arena', sections: [
    [0, 0, 5.3, 2, 'crema', 4], [0, 5.3, 13.9, 2, 'castello', 4, 'castello'],
    [0, 13.9, 25, 4, 'ocre', 4], [0, 25, 38, 4, 'claro', 4],
    [0, 38, null, 3, 'arena', 3], [8, 0, 12.7, 4, 'arena', 5],
    [8, 12.7, null, 6, 'crema', 5],
  ] },
  w273611255: { street: 'Duque', tone: 'ocre', sections: [
    [0, 0, 21.7, 5, 'ocre', 5], [0, 21.7, null, 3, 'crema', 5],
    [5, 0, 4.8, 1, 'rosa', 4], [5, 4.8, null, 5, 'ocre', 5],
  ] },
  w273611258: { street: 'Duque', tone: 'crema', sections: [
    [0, 0, 13.8, 4, 'rosa', 4], [0, 13.8, 21.5, 2, 'ocre', 4], [0, 21.5, null, 3, 'crema', 4],
    [3, 40, null, 4, 'rosa', 4], [1, 0, 18, 4, 'crema', 4],
  ] },
  w273611256: { street: 'Duque', tone: 'arena', sections: [
    [0, 0, 17.8, 5, 'ocre', 3], [0, 17.8, 28.7, 3, 'crema', 3], [0, 28.7, null, 4, 'claro', 3],
    [1, 0, 19.4, 6, 'rosa', 3], [1, 19.4, null, 2, 'rosa', 2],
  ] },
};
