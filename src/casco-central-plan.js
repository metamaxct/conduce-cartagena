// Frentes medidos en la ortofoto y divididos por parcelas de Catastro.
// Cada sección usa [arista, inicio, fin, vanos, acabado, plantas, modelo opcional].
export const CENTRAL_BUILDINGS = {
  w258765750: { name: 'Edificio Real', street: 'Plaza del Rey', tone: 'real', height: 22.2, sections: [
    [0, 0, null, 6, 'real', 7, 'realWindows'], [1, 0, null, 5, 'real', 7, 'realWindows'],
    [2, 0, null, 4, 'real', 7, 'realWindows'], [3, 0, 4.0, 1, 'real', 7, 'realEntrance'],
    [3, 4.0, null, 3, 'real', 7, 'realGlazing'], [4, 0, 6.7, 2, 'real', 7, 'realGlazing'],
    [4, 6.7, 9.0, 1, 'real', 7, 'realStair'], [4, 9.0, null, 4, 'real', 7, 'realWindows'],
  ] },
  w258765744: { street: 'Plaza del Rey', tone: 'arena', height: 16.3, sections: [
    [0, 0, 6.1, 2, 'claro', 5], [0, 6.1, null, 3, 'ladrillo', 5], [1, 0, null, 3, 'rosa', 5],
    [2, 0, 7.8, 3, 'arena', 5], [2, 7.8, 12.3, 2, 'ocre', 5], [2, 12.3, null, 3, 'crema', 6],
    [3, 0, null, 2, 'ladrillo', 5], [4, 0, 9.1, 3, 'crema', 5], [4, 9.1, null, 3, 'claro', 5],
    [5, 0, null, 2, 'claro', 5], [6, 0, null, 8, 'arena', 5],
  ] },
  w226853354: { street: 'San Antonio el Pobre', tone: 'arena', floors: 5, fronts: [[0, 3]] },
  w226853363: { street: 'San Antonio el Pobre', tone: 'claro', floors: 7, fronts: [[0, 6]] },

  r399404: { street: 'San Miguel', tone: 'arena', overlay: true, sections: [
    [0, 0, null, 11, 'arena', 4, 'sanMiguel'],
  ] },
  w236048700: { street: 'Aire', tone: 'ladrillo', floors: 5, fronts: [[2, 2], [3, 5]] },
  w236048707: { street: 'Aire', tone: 'crema', floors: 4, fronts: [[3, 3]] },
  w236048711: { street: 'Aire', tone: 'claro', floors: 7, fronts: [[1, 3]] },
  w273735365: { street: 'Aire', tone: 'arena', overlay: true, sections: [
    [4, 0, 15.5, 5, 'crema', 4], [4, 15.5, 19.5, 1, 'ladrillo', 4],
    [4, 19.5, 30.1, 3, 'arena', 4], [4, 30.1, 41.7, 3, 'claro', 5],
    [4, 41.7, 48.8, 2, 'rosa', 4], [4, 48.8, null, 3, 'ocre', 4],
  ] },
  w273735373: { street: 'Aire', tone: 'ocre', overlay: true, floors: 4, fronts: [[0, 6]] },
  w273601674: { name: 'La Espiga Dorada · Cofradía California', street: 'Aire', tone: 'arena', height: 13.5, sections: [
    [1, 0, 18.9, 6, 'arena', 4], [1, 18.9, 26.6, 2, 'claro', 4], [1, 26.6, null, 3, 'ocre', 4],
    [13, 0, 4, 1, 'claro', 4], [13, 4, 7.5, 1, 'crema', 4], [13, 7.5, 17.1, 3, 'rosa', 4],
    [13, 17.1, null, 2, 'ocre', 3], [14, 0, 8.1, 2, 'ocre', 3],
    [15, 0, null, 2, 'arena', 4], [16, 0, 7.2, 2, 'crema', 4],
    [16, 7.2, 16.4, 3, 'rosa', 4, 'espiga'], [16, 16.4, null, 3, 'crema', 4], [17, 0, null, 3, 'arena', 4],
  ] },
  // Se conservan las fotografías de Bonmatí y de la Sociedad Económica.
  w273601668: { street: 'Aire y Cañón', tone: 'crema', overlay: true, sections: [
    [3, 0, null, 5, 'arena', 4], [4, 0, 7.7, 2, 'ladrillo', 4], [4, 7.7, 12.2, 1, 'ocre', 4],
    [4, 12.2, null, 3, 'crema', 4], [5, 0, 4.5, 1, 'rosa', 4], [5, 4.5, null, 5, 'claro', 4],
    [6, 0, 11.6, 4, 'arena', 4], [6, 11.6, 15.8, 1, 'ocre', 4], [6, 15.8, 29, 4, 'rosa', 4],
    [6, 29, 33.6, 1, 'crema', 4], [6, 33.6, null, 4, 'ladrillo', 4],
    [7, 0, 8.8, 3, 'ladrillo', 4], [7, 8.8, 16.1, 2, 'crema', 5], [7, 16.1, null, 1, 'arena', 4],
    [8, 0, null, 1, 'arena', 4], [9, 0, null, 2, 'arena', 4],
  ] },
  w273601678: { street: 'Aire', tone: 'crema', floors: 4, fronts: [[0, 5], [1, 4]] },

  w269396615: { street: 'Baronesa', tone: 'ladrillo', floors: 3, fronts: [[0, 3]], walls: { 7: '#bd8a7a' }, soledadSide: 7 },
  w269396616: { street: 'Baronesa', tone: 'crema', floors: 4, fronts: [[2, 2]] },
  w269396619: { street: 'Baronesa', tone: 'arena', floors: 3, fronts: [[0, 3], [4, 3]] },
  w275233987: { street: 'Baronesa', tone: 'arena', height: 11.1, walls: { 4: '#dad5c6' }, soledadSide: 4, sections: [
    [3, 0, 10.1, 3, 'claro', 3], [3, 10.1, 17.4, 2, 'rosa', 3], [3, 17.4, null, 3, 'arena', 3],
    [2, 0, null, 1, 'claro', 3], [1, 0, null, 5, 'arena', 3],
  ] },
  w275389772: { street: 'Baronesa y Cañón', tone: 'ladrillo', floors: 4, fronts: [[2, 4], [3, 2], [4, 3]] },
  w273735374: { street: 'Cañón', tone: 'arena', sections: [
    [1, 0, 16.6, 5, 'arena', 4], [1, 16.6, null, 5, 'crema', 4],
    [0, 0, null, 1, 'arena', 4], [2, 0, null, 1, 'crema', 4],
  ] },
  w273735368: { street: 'Cañón', tone: 'crema', overlay: true, sections: [
    [6, 0, null, 2, 'crema', 4], [7, 0, null, 2, 'crema', 4], [8, 0, null, 1, 'ocre', 4],
    [9, 0, 5.8, 2, 'arena', 4], [9, 5.8, null, 1, 'rosa', 4],
    [10, 0, 5.7, 2, 'rosa', 4], [10, 5.7, null, 4, 'galiana', 4, 'galiana'],
    [11, 0, 4.2, 1, 'galiana', 4, 'galiana'], [11, 4.2, null, 2, 'ocre', 4],
  ] },

  w273618867: { street: 'Santa Florentina y Parque', tone: 'crema', sections: [
    [0, 0, null, 6, 'crema', 5], [4, 0, null, 1, 'crema', 5],
    [1, 0, 18.1, 5, 'crema', 5], [1, 18.1, 26.6, 2, 'rosa', 4], [1, 26.6, 39.3, 4, 'claro', 5],
    [1, 39.3, 43.3, 1, 'arena', 4], [1, 43.3, 56, 4, 'ocre', 4], [1, 56, null, 2, 'ladrillo', 4],
  ] },
  w273618868: { street: 'Santa Florentina', tone: 'crema', overlay: true, sections: [
    [0, 14.6, 31.1, 5, 'claro', 4],
    [0, 31.1, 35.9, 1, 'rosa', 4], [0, 35.9, 46.4, 3, 'ocre', 4],
    [0, 46.4, 53.4, 2, 'arena', 4], [0, 53.4, 67.5, 4, 'crema', 4],
    [0, 67.5, null, 1, 'ladrillo', 4], [1, 0, null, 2, 'ladrillo', 4],
    [2, 0, null, 2, 'claro', 4], [3, 0, null, 2, 'ocre', 4], [4, 0, null, 3, 'ocre', 4],
  ] },
  w273619161: { street: 'Santa Florentina', tone: 'arena', height: 13.3, sections: [
    [4, 0, 4.7, 1, 'crema', 4], [4, 4.7, 13.5, 3, 'ladrillo', 5], [4, 13.5, 22, 3, 'ocre', 4],
    [4, 22, 39.1, 5, 'arena', 4], [4, 39.1, 56.1, 5, 'claro', 5],
    [4, 56.1, 64.6, 3, 'ocre', 4], [4, 64.6, null, 2, 'crema', 4],
  ] },
  w273713782: { street: 'Santa Florentina', tone: 'ocre', overlay: true, sections: [
    [8, 0, null, 1, 'crema', 4], [9, 0, null, 7, 'crema', 4], [10, 0, null, 2, 'ocre', 5],
    [17, 0, 13.8, 5, 'rosa', 5], [17, 13.8, null, 4, 'arena', 4],
  ] },
  w273733199: { street: 'Santa Florentina', tone: 'arena', overlay: true, sections: [
    [5, 13.6, 27.6, 4, 'ocre', 4], [5, 27.6, null, 5, 'claro', 4],
  ] },
  w84541105: { street: 'Parque', tone: 'ocre', floors: 3, fronts: [[1, 1], [2, 16], [3, 3]] },
  w273618690: { street: 'Parque', tone: 'crema', sections: [
    [1, 0, 4.9, 2, 'rosa', 4], [1, 4.9, 9.0, 1, 'arena', 4], [1, 9.0, 13.1, 1, 'claro', 4],
    [1, 13.1, 17.5, 1, 'ocre', 4], [1, 17.5, 26.9, 3, 'crema', 4], [1, 26.9, 34.8, 2, 'rosa', 4],
    [1, 34.8, 43.4, 3, 'claro', 4], [1, 43.4, null, 3, 'arena', 4],
  ] },
  w273618687: { street: 'Parque', tone: 'arena', sections: [
    [7, 0, 24.8, 7, 'ocre', 4], [7, 24.8, 45.9, 6, 'claro', 4], [7, 45.9, null, 3, 'crema', 4],
  ] },

  w273618051: { street: 'Serreta', tone: 'crema', floors: 4, fronts: [[3, 3]] },
  w273618058: { street: 'Serreta', tone: 'claro', floors: 8, fronts: [[3, 2]] },
  w273618060: { street: 'Serreta', tone: 'rosa', floors: 3, fronts: [[3, 4]] },
  w273618065: { street: 'Serreta', tone: 'crema', sections: [
    [5, 0, 4.4, 1, 'ladrillo', 4], [5, 4.4, 8.1, 1, 'crema', 4], [5, 8.1, 15.2, 2, 'ocre', 3],
    [5, 15.2, 37.5, 7, 'claro', 5], [5, 37.5, 41, 1, 'rosa', 4], [5, 41, null, 4, 'arena', 4],
  ] },
  w273618402: { street: 'Serreta', tone: 'arena', sections: [
    [3, 0, 11.3, 3, 'crema', 4], [3, 11.3, 20.2, 3, 'ladrillo', 4], [3, 20.2, 25.3, 2, 'rosa', 4],
    [3, 25.3, 29.3, 1, 'ocre', 4], [3, 29.3, 34.3, 2, 'arena', 4], [3, 34.3, 39.9, 2, 'claro', 4],
    [3, 39.9, 43.6, 1, 'rosa', 4], [3, 43.6, 51.8, 3, 'crema', 5],
    [3, 51.8, 56, 1, 'ladrillo', 4], [3, 56, 60, 1, 'ocre', 4], [3, 60, null, 4, 'arena', 5],
  ] },
  w273618403: { street: 'Plaza Serreta', tone: 'arena', height: 13.3, sections: [
    [1, 0, 6.8, 2, 'arena', 4, 'cripta'], [1, 6.8, 36.2, 8, 'crema', 4], [1, 36.2, null, 3, 'ocre', 4],
    [2, 0, null, 4, 'ocre', 4],
  ] },
  w273616195: { street: 'Plaza Serreta', tone: 'ladrillo', height: 10.2, sections: [
    [1, 0, 4.4, 1, 'ladrillo', 3], [1, 4.4, 8.5, 1, 'rosa', 3],
    [1, 8.5, 12.6, 1, 'crema', 3], [1, 12.6, null, 1, 'arena', 3],
  ] },
  w49261233: { street: 'Arco de la Caridad', tone: 'ladrillo', sections: [
    [2, 0, null, 11, 'ladrillo', 5, 'caridad'],
  ] },
  w226853368: { street: 'Arco de la Caridad', tone: 'crema', floors: 5, fronts: [[0, 6], [1, 1]] },
};

// Parterres en los encuentros con el Parque de Artillería y la plaza Serreta.
export const PUERTA_SERRETA_GARDEN = [
  [-14.8, -477.7], [-8.7, -487.6], [1.1, -487.1], [10.8, -478.8],
  [15.2, -471.6], [9.5, -466.6], [0.2, -464.2], [-10.2, -464.8],
];

export const CENTRAL_STREET_OBJECTS = [
  // Maceteros delante del antiguo colegio de San Miguel y descansos en las plazas.
  ['pot', -11.9, -107.2], ['pot', -16.3, -104.3], ['pot', -20.8, -101.4],
  ['bench', -10.6, -469.0, null, { direction: 12, seats: 4, material: 'concrete', backrest: false }],
  ['bench', 4.7, -469.5, null, { direction: 152, seats: 3, material: 'concrete', backrest: false }],
  ['bench', -191.0, -477.7, null, { seats: 3, material: 'concrete', backrest: false }],
  ['stonePlanter', 122.8, -382.4], ['bench', 126.2, -378.4, null, { seats: 3 }],
  ['bollard', 5.75, 20.45], ['bollard', 10.77, 14.93],
];
