// Alzados leídos de los recortes de assets/facades, de izquierda a derecha desde la calle.
// Cada fila usa [borde superior, borde inferior, ancho, tipo, centros]. Las medidas son
// porcentajes del recorte, contados desde arriba. [centro, ancho, tipo] personaliza un vano.
export const ELEVATIONS = {
  // Mancomunidad de los Canales del Taibilla.
  13: {
    wall: '#ccbea4', trim: '#b7a58a', ground: [60, '#bda68a'], bands: [10, 59, 76, 96],
    piers: [17, 81], masonry: 'stone',
    rows: [
      [3, 10, 5, 'window', [7, 30, 47, 64, 87]], [17, 26, 6, 'window', [7, 30, 47, 65, 92]],
      [31, 40, 6, 'window', [7, 30, 47, 65, 92]], [46, 55, 7, 'balcony', [6, 30, 47, 65, 93]],
      [62, 73, 7, 'balcony', [6, 30, 47, 66, 94]], [78, 91, 8, 'grille', [7, 30, 48, 65, [94, 8, 'portal']]],
    ],
  },
  // Palacio Pascual de Riquelme.
  23: {
    wall: '#c87f64', trim: '#d3bd9e', ground: [72, '#c4825f'], bands: [3, 72, 89],
    panels: [[0, 100, 89, 100, '#aaa39b']], quoins: [31, 94],
    rows: [[14, 35, 17, 'balcony', [16, [63, 26, 'bay']]], [41, 70, 13, 'balcony', [16, 63]],
      [79, 100, 19, 'door', [16]]],
  },
  410: {
    wall: '#ccb99c', trim: '#ded3bf', ground: [76, '#a39987'], bands: [3, 19, 38, 57, 75],
    panels: [[75, 98, 3, 75, '#9d624c']], piers: [21, 49, 74],
    rows: [[5, 15, 13, 'shutter', [8, 24, 40, 56, 70, [86, 10, 'window']]],
      [24, 34, 13, 'shutter', [8, 24, 40, 56, 70, [86, 10, 'window']]],
      [43, 53, 13, 'shutter', [8, 24, 40, 56, 70, [86, 10, 'window']]],
      [61, 71, 13, 'shutter', [8, 24, 40, 56, 70, [86, 10, 'window']]],
      [83, 100, 21, 'shop', [[44, 49, 'shop'], [90, 12, 'door']]]],
  },
  412: {
    wall: '#a28b77', trim: '#c6b7a9', ground: [78, '#beb3a7'], masonry: 'brick', bands: [4, 25, 49, 74],
    rows: [[8, 25, 8, 'ornate', [8, 24, 40, 55, 71, 85]], [29, 47, 8, 'ornate', [8, 24, 40, 55, 71, 85]],
      [53, 73, 8, 'balcony', [8, 24, [51, 24, 'gallery'], 73, 91]],
      [80, 100, 11, 'shop', [9, 25, 42, 59, [77, 12, 'portal'], [91, 12, 'portal']]]],
  },
  // Casa Barthe, con el mirador axial ornamentado.
  415: {
    wall: '#ba624d', trim: '#dcc39e', ground: [83, '#ae8f72'], bands: [3, 34, 57, 78],
    rows: [[8, 16, 26, 'bay', [19, [52, 18, 'arch'], 81]],
      [23, 33, 27, 'shutter', [19, 82]], [37, 55, 16, 'ironArc', [10, 28, [52, 27, 'oriel'], 75, 91]],
      [60, 75, 16, 'ironArc', [10, 28, [52, 27, 'oriel'], 75, 91]],
      [86, 100, 18, 'shop', [16, 39, 62, 84]]],
  },
  417: {
    wall: '#a69675', trim: '#d7c6a0', ground: [76, '#ae977a'], masonry: 'brick',
    bands: [4, 21, 48, 74], quoins: [2, 32, 63, 98],
    rows: [[8, 21, 7, 'ornate', [9, 23, 39, 52, 66, 80, 92]], [31, 48, 7, 'ornate', [9, 23, 39, 52, 66, 80, 92]],
      [56, 73, 7, 'ornate', [9, 23, 39, 52, 66, 80, 92]], [84, 100, 12, 'shop', [9, 23, 40, 59, 75, 91]]],
  },
  422: {
    wall: '#b6a394', trim: '#cbb4a0', ground: [63, '#807d72'], bands: [3, 59, 66],
    rows: [[4, 25, 11, 'ornate', [[6, 6, 'arch'], 16, 31, 45, 59, [78, 10, 'arch'], 91]],
      [34, 56, 10, 'ironArc', [5, 17, 31, [52, 23, 'oriel'], 75, 92]],
      [70, 100, 15, 'shop', [[8, 11, 'door'], 29, 53, 76, [93, 10, 'door']]]],
  },
  423: {
    wall: '#c8b99d', trim: '#dbceb2', ground: [70, '#a5937d'], bands: [3, 44, 68, 73],
    rows: [[4, 18, 12, 'ironArc', [11, 29, 47, 65, 85]],
      [20, 42, 10, 'ironArc', [7, 27, [53, 43, 'gallery'], 86]],
      [46, 66, 11, 'ironArc', [[8, 15, 'gallery'], 28, [55, 43, 'gallery'], 87]],
      [76, 100, 14, 'shop', [[9, 11, 'door'], 26, 43, 61, 78, 94]]],
  },
  401: {
    wall: '#d1c6a9', trim: '#e1ded1', ground: [69, '#a38a65'], bands: [3, 39, 68, 73],
    rows: [[5, 36, 16, 'ornate', [[12, 21, 'gallery'], 36, 62, [90, 19, 'gallery']]],
      [40, 66, 16, 'ornate', [[12, 21, 'gallery'], 36, 62, [90, 19, 'gallery']]],
      [77, 100, 14, 'shop', [12, 39, 61, 84]]],
  },
  393: {
    wall: '#a46c58', trim: '#d7c5ad', ground: [75, '#b29a7d'], bands: [2, 24, 45, 72, 77],
    rows: [[5, 23, 21, 'ornate', [[18, 29, 'gallery'], 50, 79]], [28, 46, 21, 'ornate', [[18, 29, 'gallery'], 50, 79]],
      [51, 70, 21, 'ornate', [[18, 29, 'gallery'], 50, 79]], [82, 100, 19, 'shop', [[12, 15, 'door'], 43, 65, 87]]],
  },
  403: {
    wall: '#a45441', trim: '#dfddd6', ground: [75, '#ad9a81'], bands: [9, 32, 55, 76], masonry: 'brick',
    rows: [[3, 9, 10, 'window', [13, 37, 60, 83]], [13, 31, 15, 'stoneArc', [[15, 23, 'archBay'], 38, 60, [85, 23, 'archBay']]],
      [35, 53, 15, 'stoneArc', [[15, 23, 'archBay'], 38, 60, [85, 23, 'archBay']]],
      [58, 75, 15, 'stoneArc', [[15, 23, 'archBay'], 38, 60, [85, 23, 'archBay']]],
      [80, 100, 13, 'portal', [15, 38, [60, 13, 'door'], 85]]],
  },
  // Palacio de Aguirre.
  34: {
    wall: '#985247', trim: '#ddc69b', ground: [61, '#c8b390'], bands: [3, 14, 31, 60, 90],
    panels: [[1, 99, 5, 14, '#4e4b54']], quoins: [3, 97], crests: [[50, 8, 12]],
    medallions: [[8, 8], [16, 8], [25, 8], [34, 8], [67, 8], [75, 8], [84, 8], [92, 8]],
    continuous: [[59, 3, 97]],
    rows: [[18, 32, 9.5, 'stoneBalcony', [13, 32, [50, 12, 'ornate'], 69, 87]],
      [38, 56, 10.5, 'window', [12, 31, 50, 69, 87]],
      [67, 87, 11, 'archGrille', [12, 30, [50, 17, 'portal'], 69, 88]],
      [92, 99, 7, 'grille', [8, 25, 65, 81, 93]]],
  },
  319: {
    wall: '#b5a185', trim: '#cbbba2', ground: [68, '#a89375'], bands: [4, 33, 66], piers: [25, 64, 97],
    rows: [[12, 28, 16, 'stoneArc', [15, 45, 77]], [41, 62, 17, 'stoneArc', [15, 46, 78]],
      [73, 98, 16, 'archGrille', [16, 47, 80]]],
  },
  315: {
    wall: '#baa183', trim: '#d3b99a', ground: [76, '#a88d6c'], bands: [5, 30, 51, 76],
    rows: [[15, 27, 55, 'shutter', [48]], [35, 47, 57, 'balcony', [48]], [55, 74, 64, 'bay', [48]],
      [83, 100, 44, 'shop', [46]]],
  },
  348: {
    wall: '#a45e50', trim: '#d7bda0', ground: [76, '#915444'], masonry: 'brick', bands: [4, 27, 50, 74, 84, 92],
    rows: [[9, 25, 15, 'ornate', [13, 45, 78]], [31, 49, 15, 'ornate', [13, 45, 78]],
      [57, 74, 15, 'ornate', [[13, 20, 'gallery'], 45, 78]], [81, 100, 16, 'portal', [12, [45, 15, 'door'], 78]]],
  },
  146: {
    wall: '#cdb395', trim: '#d9c2a4', ground: [69, '#bca185'], bands: [5, 34, 68], masonry: 'stone',
    rows: [[14, 34, 8, 'balcony', [12, 33, 49, 66, 85]], [42, 65, 9, 'ornate', [12, 33, 49, 66, 85]],
      [73, 100, 9, 'door', [12, 33, 49, 66, 85]]],
  },
  30: {
    wall: '#959aa0', trim: '#b5a38d', ground: [53, '#a09b90'], bands: [3, 49, 96], quoins: [16, 47, 91],
    rows: [[4, 42, 5, 'archGrille', [5, 12, 24, [33, 10, 'stoneArc'], 43, 59, 66, 74, 81, 88]],
      [52, 94, 6, 'archGrille', [5, 12, 22, [33, 14, 'portal'], 45, 60, 68, 76, 85]]],
  },
  // Casino de Cartagena, con su portada y el balcón curvo central.
  36: {
    wall: '#984c49', trim: '#d4af7e', ground: [50, '#ab846d'], bands: [4, 45, 75],
    rows: [[4, 13, 8, 'window', [12, 27, 42, 58, 72, 88]],
      [16, 43, 15, 'ornate', [11, 30, [51, 16, 'stoneArc'], 72, 90]],
      [49, 72, 14, 'balcony', [11, 30, [51, 18, 'portal'], 72, 90]],
      [78, 100, 10, 'shop', [9, 27, [51, 19, 'portal'], 73, 92]]],
  },
  29: {
    wall: '#bbb5a7', trim: '#d3ccba', ground: [59, '#aea28e'], bands: [4, 29, 57, 82], piers: [5, 34, 63, 95],
    rows: [[10, 28, 17, 'stoneBalcony', [20, 49, 79]], [36, 55, 17, 'ornate', [20, [49, 21, 'stoneBalcony'], 79]],
      [66, 79, 17, 'archGrille', [20, 49, 79]], [82, 100, 15, 'portal', [20, [49, 18, 'door'], 79]]],
  },
  304: {
    wall: '#c4beb0', trim: '#ddd6c9', ground: [89, '#b7a892'], masonry: 'stone', bands: [2, 33, 60, 91],
    rows: [[9, 28, 13, 'stoneArc', [17, 40, 64, 86]], [38, 57, 13, 'stoneArc', [14, 38, [64, 19, 'oriel'], 87]],
      [64, 84, 15, 'stoneArc', [12, 37, 64, 89]], [94, 100, 14, 'shop', [12, 37, 64, 89]]],
  },
  900: {
    wall: '#b5a698', trim: '#baa99a', bands: [5, 49, 87], masonry: 'stone',
    rows: [[12, 39, 2.2, 'arch', [8, 20, 31, 40, 49, 57, 64, 71, 77, 83, 89, 95]],
      [56, 87, 2.2, 'arch', [8, 20, 31, 40, 49, 57, 64, 71, 77, 83, 89, 95]]],
  },
  12: {
    wall: '#e0ded1', trim: '#eeeade', bands: [4, 19, 52], crests: [[53, 57, 12]],
    rows: [[6, 12, 14, 'stoneBalcony', [26, 76]], [29, 49, 16, 'arch', [31, 55, 81]],
      [67, 100, 43, 'portal', [50]]],
  },
  14: {
    wall: '#d0ccbd', trim: '#dfd6bf', ground: [55, '#b3997d'], bands: [5, 53, 95], piers: [9, 34, 64, 91],
    rows: [[17, 47, 14, 'arch', [20, [49, 20, 'arch'], 79]],
      [63, 93, 14, 'archGrille', [20, [49, 23, 'portal'], 82]]],
  },
  258: {
    wall: '#978779', trim: '#c4b8a4', ground: [87, '#a99d87'], masonry: 'stone', bands: [6, 20, 86],
    panels: [[0, 100, 0, 19, '#bca77f']], piers: [7, 45, 94],
    rows: [[43, 96, 22, 'portal', [28, 72]]],
  },
  256: {
    wall: '#d9d3c8', trim: '#e7dfd1', ground: [66, '#c8c0af'], bands: [4, 38, 66], masonry: 'stone',
    rows: [[11, 35, 6, 'arch', [7, 18, 30, 43, 55, 69, 82, 93]], [44, 65, 7, 'ornate', [7, 18, 30, 43, 55, 69, 82, 93]],
      [73, 96, 8, 'archGrille', [7, 18, 30, 43, 55, 69, 82, 93]]],
  },
  485: {
    wall: '#9e9387', trim: '#b59480', masonry: 'rubble', crests: [[56, 29, 13]],
    rows: [[57, 100, 46, 'portal', [52]]],
  },
  // Si faltan los datos del Arsenal se conserva la portada de tres arcos.
  120: {
    wall: '#d8a041', trim: '#e1ded1', ground: [86, '#b8af98'], bands: [4, 17, 25], piers: [2, 34, 66, 98],
    rows: [[32, 100, 25, 'portal', [18, 50, 82]]],
  },
  282: {
    wall: '#b6a38c', trim: '#e0d1b9', ground: [77, '#b79e84'], bands: [4, 38, 76],
    rows: [[6, 34, 6, 'ironArc', [5, 13, 22, [31, 9, 'gallery'], 39, 48, 57, [66, 9, 'gallery'], 75, 83, 92]],
      [42, 73, 6, 'ironArc', [5, 13, 22, [31, 9, 'gallery'], 39, 48, 57, [66, 9, 'gallery'], 75, 83, 92]],
      [81, 100, 5, 'portal', [5, 13, 22, 31, 40, 48, 56, 65, 74, 82, 92]]],
  },
  386: {
    wall: '#bba181', trim: '#d6bb9a', ground: [76, '#a99070'], bands: [4, 14, 29, 53, 75], quoins: [3, 98],
    rows: [[17, 29, 9, 'ornate', [16, 35, 54, 72, 91]], [36, 51, 9, 'ornate', [16, 35, 54, 72, 91]],
      [57, 73, 10, 'ironArc', [16, 35, 54, 72, 91]], [82, 100, 17, 'shop', [16, [31, 11, 'door'], [84, 27, 'shop']]]],
  },
  300: {
    wall: '#e1d3ac', trim: '#a26450', ground: [83, '#ccba99'], bands: [3, 19, 41, 82], piers: [7, 23, 79, 94],
    panels: [[3, 28, 2, 97, '#b46f57'], [79, 97, 2, 97, '#b46f57'], [28, 79, 2, 16, '#b8a48c']],
    rows: [[8, 19, 4, 'arch', [9, 15, 21, 85, 90, 95]],
      [24, 38, 10, 'archBay', [[14, 13, 'window'], 36, 51, 66, [87, 11, 'window']]],
      [51, 62, 9, 'window', [14, 36, 51, 66, 87]], [70, 79, 9, 'window', [14, 36, 51, 66, 87]],
      [88, 98, 9, 'grille', [[13, 13, 'door'], 34, 50, 63, 86]]],
    medallions: [[14, 44], [36, 44], [51, 44], [66, 44], [87, 44], [14, 66], [87, 66]],
  },
  409: {
    wall: '#ac927a', trim: '#c6ac8b', ground: [77, '#8a8072'], masonry: 'stone', bands: [5, 48, 77],
    rows: [[17, 39, 15, 'casement', [37, 73]],
      [58, 96, 10, 'timber', [28, 71, [89, 7, 'window']]]],
  },
  419: {
    wall: '#a45e52', trim: '#dfceb0', ground: [76, '#a9967b'], bands: [4, 24, 50, 75],
    rows: [[7, 24, 10, 'ornate', [14, [35, 22, 'gallery'], [59, 22, 'gallery'], 88]],
      [31, 49, 10, 'ornate', [14, [35, 22, 'gallery'], [61, 24, 'gallery'], 88]],
      [56, 73, 10, 'ornate', [[12, 16, 'gallery'], [35, 23, 'gallery'], [61, 24, 'gallery'], 88]],
      [83, 100, 14, 'shop', [13, 35, [60, 12, 'door'], 83]]],
  },
  918: {
    wall: '#b2a08d', trim: '#cfc0a7', ground: [82, '#a19588'], bands: [4, 45, 85],
    rows: [[9, 43, 10, 'shutter', [[11, 18, 'bay'], 28, [47, 22, 'bay'], 66, [85, 23, 'bay']]],
      [49, 81, 10, 'shutter', [[11, 18, 'bay'], 28, [47, 22, 'bay'], 66, [85, 23, 'bay']]],
      [88, 100, 17, 'shop', [12, 32, 51, 72, 89]]],
  },
  // Casa Cervantes, con balcones continuos, miradores en los extremos y sillería blanca.
  226: {
    wall: '#c9c4b8', trim: '#e4dfd1', ground: [69, '#b7b2a8'], bands: [3, 24, 47, 70], masonry: 'stone',
    quoins: [3, 40, 62, 96], continuous: [[48, 3, 97], [70, 3, 97]],
    rows: [[7, 23, 7, 'ornate', [7, 17, 27, 36, 49, 61, 72, 82, 93]],
      [27, 46, 7, 'ornate', [[12, 16, 'gallery'], 27, 36, 49, 60, 71, 82, [93, 11, 'archBay']]],
      [50, 68, 7, 'ornate', [[12, 16, 'gallery'], 27, 36, 49, 60, 71, 82, [93, 11, 'archBay']]],
      [77, 99, 6, 'archGrille', [6, 14, 23, 35, [49, 13, 'portal'], 64, 75, 87, 95]]],
  },
  553: {
    wall: '#d0c8b5', trim: '#ddd3bf', ground: [86, '#ab9985'], bands: [3, 86],
    rows: [[8, 22, 10, 'shutter', [15, 32, [57, 30, 'bay'], 80, 95]],
      [27, 43, 10, 'shutter', [15, 32, [57, 30, 'bay'], 80, 95]],
      [48, 63, 10, 'shutter', [15, 32, [57, 30, 'bay'], 80, 95]],
      [69, 85, 10, 'shutter', [15, 32, [57, 30, 'bay'], 80, 95]], [91, 100, 13, 'shop', [12, 29, 49, 69, 89]]],
  },
  5: {
    wall: '#c8c4ba', trim: '#dedad0', bands: [5, 15, 91], piers: [2, 28, 57, 98], crests: [[45, 9, 8]],
    rows: [[27, 76, 4, 'louver', [5, 12, 19, 25, 32, 58, 65, 72, 79, 86, 93]], [22, 100, 13, 'portal', [45]]],
  },
  7: {
    wall: '#bdab92', trim: '#d5c1a6', ground: [82, '#a08d79'], bands: [4, 21, 81], piers: [5, 24, 49, 73, 97],
    rows: [[2, 14, 18, 'screen', [63]], [25, 77, 17, 'screen', [35, 64, 89, [10, 7, 'arch']]],
      [86, 100, 14, 'shop', [11, 30, 48, 66, 85]]],
  },
  363: {
    wall: '#bda989', trim: '#dbc7a8', ground: [78, '#a1907f'], bands: [5, 44, 77],
    rows: [[7, 38, 56, 'oriel', [51]], [45, 59, 39, 'ornate', [50]], [63, 77, 41, 'ironArc', [50]],
      [82, 100, 24, 'shop', [22, 74]]],
  },
  364: {
    wall: '#bcb09d', trim: '#d8c9b0', ground: [87, '#b8a78d'], bands: [4, 45, 83], masonry: 'stone',
    rows: [[16, 43, 8, 'ornate', [14, 32, 50, 75, 93]], [51, 79, 8, 'ornate', [14, 32, 50, 75, 93]],
      [92, 100, 8, 'portal', [14, 32, 50, 65, 77, 93]]],
    crests: [[63, 67, 8]],
  },
  345: {
    wall: '#c09f91', trim: '#d2b7a5', ground: [78, '#b69988'], bands: [3, 16, 77],
    panels: [[24, 79, 4, 17, '#a76f5b']], piers: [25, 75],
    rows: [[11, 16, 13, 'shutter', [16, 42, 61, 86]], [25, 36, 13, 'shutter', [16, [40, 15, 'balcony'], 62, 87]],
      [45, 55, 13, 'shutter', [16, 41, 62, 87]], [63, 73, 13, 'shutter', [16, 41, 62, 87]],
      [84, 98, 14, 'grille', [15, 34, [50, 12, 'portal'], 70, 86]]],
  },
  125: {
    wall: '#bfa17e', trim: '#d6b895', ground: [73, '#a29987'], bands: [17, 73], masonry: 'stone',
    rows: [[1, 17, 96, 'louver', [50]], [26, 43, 15, 'arch', [22, 51, 81]],
      [48, 70, 15, 'arch', [22, 51, 81]], [77, 100, 17, 'screen', [11, 28, [49, 17, 'door'], 70, 87]]],
    sign: ['MURAM', 50, 73, 27, '#e8e4da'],
  },
  242: {
    wall: '#bdbbb5', trim: '#ded8cb', ground: [82, '#b4afa4'], bands: [2, 24, 45, 63, 81],
    rows: [[4, 11, 13, 'window', [17, 39, 61, 83]], [14, 23, 13, 'window', [17, 39, 61, 83]],
      [28, 43, 13, 'ornate', [13, [50, 32, 'stoneBalcony'], 86]], [48, 61, 13, 'ornate', [13, [50, 32, 'stoneBalcony'], 86]],
      [66, 80, 13, 'ornate', [13, [50, 32, 'stoneBalcony'], 86]], [86, 100, 14, 'shop', [13, [50, 31, 'door'], 86]]],
  },
  459: {
    wall: '#b9b3a5', trim: '#d8d1c1', ground: [75, '#afa89a'], bands: [8, 38, 70, 77],
    piers: [21, 41, 64, 79], continuous: [[40, 19, 80], [69, 19, 80]], crests: [[12, 10, 10], [92, 9, 9]],
    rows: [[17, 36, 11, 'shutter', [10, 31, 52, 71, 92]], [46, 67, 11, 'shutter', [10, 31, 52, 71, 92]],
      [83, 99, 11, 'grille', [11, 29, 49, 67, 90]]],
  },
  917: {
    wall: '#b7a58e', trim: '#c9b69b', ground: [85, '#a59786'], bands: [3, 48, 86], piers: [5, 24, 43, 63, 80, 96],
    rows: [[14, 41, 8, 'stoneArc', [12, 24, 36, 47, 58, 69, 80, 91]],
      [44, 64, 8, 'shutter', [12, 24, 36, 47, 58, 69, 80, 91]],
      [68, 84, 7, 'shutter', [12, 24, 36, 47, 58, 69, 80, 91]],
      [90, 100, 8, 'shop', [12, 24, 36, 47, 58, 69, 80, 91]]],
  },
  145: {
    wall: '#b58866', trim: '#e3ceb5', ground: [79, '#a58a76'], bands: [4, 29, 56, 79],
    rows: [[12, 27, 7, 'ornate', [10, 26, 40, 53, 67, 80, 93]],
      [36, 54, 7, 'ironArc', [10, 26, 40, 53, 67, 80, 93]],
      [62, 77, 7, 'ornate', [10, 26, 40, 53, 67, 80, 93]], [86, 100, 9, 'shop', [10, 26, 40, 53, 67, 80, 93]]],
    sign: ['LOS HABANEROS', 81, 81, 33, '#e8e4da'],
  },
  31: {
    wall: '#a29383', trim: '#c1a78f', ground: [72, '#a19180'], masonry: 'rubble', bands: [5, 16, 47, 72],
    piers: [28, 93], crests: [[60, 5, 11]],
    rows: [[7, 14, 9, 'window', [7, 19]], [20, 37, 9, 'archGrille', [4, 19, 42, [61, 9, 'niche'], 81]],
      [49, 65, 10, 'archGrille', [4, 19, 42, 61, 81]],
      [78, 97, 10, 'archGrille', [4, 19, 42, [61, 19, 'portal'], 81]]],
    sign: ['CASA DE ANCIANOS', 61, 71, 43],
  },
};
