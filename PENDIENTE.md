# Cosas por hacer

Lista apuntada el 2026-12-08. Marcado lo que ya está hecho.

## Pedido nuevo

- [x] **Bicicleta eléctrica** como quinto vehículo (tecla 5), a unos 25 km/h de asistencia.
- [x] **Sonido propio de cada vehículo**: coche, tuk-tuk, Vespa, Tesla (zumbido eléctrico) y bici
  (motor suave y timbre). Generado por el navegador, sin archivos de audio, con botón para silenciar.
- [x] **Ampliar el mapa**: de faro a faro y hasta el escudo del final de la Alameda de San Antón.
  Quedó en unos 2,8 x 3,9 km (el borde este se estiró para llegar en coche al faro de la Curra).
- [x] Carretera del monte hasta el faro de Navidad, con las calzadas niveladas.
- [x] Túnel de Cala Cortina dibujado y transitable.
- [x] Túnel de la calle Gisbert bajo la Muralla del Mar, con su bajada entre muros.
- [x] Túnel de Gisbert: acera con bolardos, balaustrada y pintadas (manchas de color, no las reales).
- [x] Estadio Cartagonova y Fuerte y Torre de Navidad modelados.
- [x] Calzadas lisas en las cuestas (2026-12-09), con muro donde quedan en alto.
- [x] Puente sobre la rambla de Benipila antes del Cartagonova.
- [x] Quitado el edificio que cortaba la calle Gisbert y el bloque falso junto al ascensor.
- [ ] Los muros y puentes son genéricos; revisar a la vista las calles en alto del casco antiguo.
- [x] El viaducto de la autovía pasa en alto.
- [ ] La zona nueva no tiene fotos de fachada ni balcones.
- [ ] Oír los sonidos y ajustarlos: solo se han medido sin reproducirlos.

## Mejoras

- [x] **Recorridos turísticos en tuk-tuk**: recoger pasajeros y llevarlos a los monumentos contra el
  reloj, con una frase sobre cada sitio.
- [x] El coche se mete unos 2,5 m en las paredes cerca del Consistorial y la catedral.
- [x] Casa de Fabián Méndez con cristales claros, y Aduanas con su foto y su ático en la esquina curva.
- [x] Tráfico y peatones (sin semáforos ni adelantamientos).
- [x] Sonido ambiente (puerto, calle). Falta oírlo y ajustar el volumen.
- [x] Coche menos cuadrado, y algo más de variación de color en suelo y edificios sin foto.
- [ ] Revisar lo inventado o sin comprobar del Arsenal y las iglesias (ver README).
- [ ] Probar en un móvil y con un mando físico.

## Monumentos que se pueden modelar

Serían modelos aproximados, dibujados a partir de fotos públicas. No he comprobado que haya fotos
buenas de todos. Posiciones según OpenStreetMap.

### Estatuas y piezas pequeñas

- [x] Icue
- [x] Cristóbal Colón
- [x] Carlos III
- [x] Isidoro Máiquez
- [x] Los Cuatro Santos (San Leandro, San Fulgencio, San Isidoro y Santa Florentina)
- [x] Monumento al Procesionista
- [x] Monumento al Soldado de Reemplazo
- [x] Capitán Alatriste
- [x] Cola de Ballena
- [x] Columna Rostral
- [x] Ancla
- [x] Avión C-101 de la Patrulla Águila
- [x] Castillete minero (según castilletes de la Sierra Minera)
- [x] Memorial a la Artillería

### Edificios y sitios sin modelo propio

- [x] Anfiteatro Romano y antigua plaza de toros
- [x] Barrio del Foro Romano y Parque del Molinete (el edificio del museo sigue genérico)
- [x] Muralla Púnica (el exterior del centro, sin foto: inventado)
- [x] Castillo de la Concepción completo (alturas a ojo)
- [x] Castillo de Despeñaperros y Fortaleza de San José (la fortaleza, sin ninguna foto: inventada)
- [x] Castillo de los Moros
- [x] Torre Ciega
- [x] Ascensor panorámico
- [x] Museo de Arqueología Subacuática (ARQUA) y auditorio El Batel
- [x] Palacio de Capitanía General y Gobierno Militar (partes traseras inventadas)
- [x] Iglesias de Santo Domingo y San Diego
- [x] Mercados de Santa Florentina y Gisbert (el de Gisbert, sin foto: alzado inventado)
- [x] Casa Llagostera (solo queda la fachada) y Casa Zapata
- [x] CIM (Universidad Politécnica)

### Entran con la ampliación del mapa

- [x] Faro de Navidad
- [x] Faro de la Curra
- [x] Fuerte y Torre de Navidad
- [x] Estadio Cartagonova
- [x] Castillo de Galeras (sin foso, puente levadizo ni las defensas exteriores del oeste)
- [x] Baterías de San Fulgencio, General Fajardo y San Leandro (interiores inventados)
- [x] Escudo de Cartagena
- [x] Antonio Ramos Carratalá, Enrique Cano Gavira y El Flautista de Hamelín

### De fondo, fuera del mapa (solo la silueta a lo lejos)

- [x] Castillo de la Atalaya
- [x] Castillo de San Julián

## Tanda del 2026-12-09 (segunda)

- [x] Paso elevado de la calle Gisbert (cuerpo cerrado de dos plantas) y entorno del ascensor.
- [x] Museo Naval y submarino Peral: dos paradas del recorrido.
- [x] Mapa con destinos y ruta pintada en la calzada; [ ] probarlo en un móvil real y con mando físico.
- [x] Marcas viales y señales; [ ] afinar cebras, stops y cedas con datos reales (`node scripts/marks.mjs --download`).
- [x] 28 monumentos pequeños (castillete minero incluido) y 12 edificios históricos.
- [x] 11 fachadas nuevas con foto (65 en total); [ ] revisar a ojo las antiguas (sospechosas: 304, 28, 36, 319, 274, 918, 315, 409, 12, 422, 423, 386, 419, 402, 415, 393, 403, 301, 256).
- [x] Moto de reparto (en lugar de la Vespa), camioneta de reparto y dron (teclas 3, 6, 7).
- [ ] Oír el zumbido del dron, la moto y la camioneta; probar el dron con mando y en móvil real.
- [ ] El dron mide los modelos propios al elegirlo por primera vez (~0,6 s); calcularlo al cargar si se nota en móvil.
- [ ] El cartel del Consistorial flota a 28 m y tapa al dron desde la azotea; la cámara lejana (C) atraviesa el paso de Gisbert.
- [ ] Pasarela peatonal sobre la Avenida del Cantón (-870, -949) con solo 1,75 m de hueco.
- [x] Mapa ampliado: Ronda de La Unión y Jorge Juan hasta el escudo, Cabezo Beaza, Parque Mediterráneo.
- [x] Polideportivo y parque de Tentegorra («parque de los Canales») y Senda del Roldán para la bici (trazado inventado).
- [ ] La zona nueva no tiene fotos de fachada ni balcones; faltan la Batería de Roldán y el pabellón real, y el terreno lejano es liso.
- [ ] El puente de la carretera del Espalmador (way 277617800) ya no llega en las descargas de OSM: está copiado a mano en `build.mjs`.
- [ ] Revisar la excepción de gálibo de puentes añadida a `tests/vehicles.test.mjs`.
- [ ] Sin modelar: cañones del Arsenal, Augusto, dos estatuas junto al Parque Torres, Carnaval, fuente de la Alameda; muros de contención de OSM y la muralla curva del ascensor.
- [x] Carga más rápida: dibujar las calles tardaba 11 s y ahora 4 s (`own()` en `world.js`).
- [ ] Peso: los datos pasan de 3 a 6,5 MB; si hace falta, redondear `road.e` a 0,1 m fuera del centro (~40 KB).

## Fachadas y tejados (2026-12-09, tercera)

- [x] Color real de los tejados desde la ortofoto del IGN (5726 edificios; 308 sin dato conservan el color al azar).
- [ ] Tejados inclinados: solo 68 de 5726 (3 en el centro). Habría que partir las manzanas por parcela con el Catastro o usar un modelo de alturas. Sin hacer: una vertiente, buhardillas, lucernarios. Las teselas lejanas son de 0,5 m (se pueden bajar a 0,25 m).
- [x] Revisadas con capturas las 65 fachadas con foto: unas 40 corregidas (estiradas, recorte fuera de la foto, frente equivocado) y un arreglo de `at` para solares en cuesta.
- [ ] Fachadas dudosas: 403 (la foto cae en San Roque y debería ir en la del Carmen), 409, 485, 301; la 36 es nocturna; hay farola, parasol, árbol o persona en 414, 917, 386, 301 y 423.
- [x] Dos fachadas nuevas con foto (145 Los Habaneros y 31 Asilo): 67 en total. Commons no da más fotos de frente identificables sin tomar fotos propias.
- [ ] Fotos propias: con fotos frontales hechas por ti de las fachadas del centro (una por edificio, de frente), se rectifican y se colocan con `tools/rectify.html`.

## Peral de la rotonda y ocultar la interfaz (2026-12-09, cuarta)

- [x] Submarino Peral de la rotonda de Capitanes Ripoll rehecho (`src/peral.js`) con las letras CARTAGENA; el modelo de Sketchfab ya no se usa y se retiró (`peral.glb`, 9 MB).
- [ ] Sin fotos libres de la réplica: medidas, letras (altura y tipografía), estanque, surtidores y parterres son aproximados; si alguien aporta fotos propias de la rotonda se ajusta.
- [x] Tecla O y botón del ojo para ocultar la interfaz; el juego se llama Cartagena Ciudad.
