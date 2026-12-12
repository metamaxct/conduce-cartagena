# Cartagena Virtual

Conducción libre por Cartagena en el navegador. El mapa incluye los faros de Navidad y La Curra,
Cala Cortina, el escudo del final de la Alameda de San Antón y el Hospital de la Caridad (Los Pinos).

## Jugar

En la versión 2.0 en desarrollo, el menú inicial permite elegir vehículo, idioma
del menú y de la audioguía, hora, clima, calidad gráfica y sonido. Usa las flechas
izquierda y derecha o la cruceta del mando para cambiar de vehículo. Pulsa Intro
con el botón de inicio seleccionado o A en el mando para empezar.

Durante el juego, abre **Explorar → Menú principal** para cambiar los ajustes.
Si eliges **Recuperar partida**, prevalecen el vehículo, la posición, la hora y
el clima guardados en ese navegador. La interfaz de conducción sigue en español.

[Jugar a Cartagena Virtual en el navegador](https://metamaxct.github.io/cartagena-virtual/).

En Windows, doble clic en `jugar.cmd`: arranca el servidor y abre el juego. A mano, desde esta carpeta:

```
python scripts/serve.py 8794
```

y abrir http://127.0.0.1:8794. No funciona abriendo `index.html` con doble clic.

WASD o flechas para conducir, Espacio freno de mano, C cambia la cámara externa, V alterna
primera y tercera persona, R recoloca el vehículo. En primera persona, F captura una foto.

### Explorar la ciudad

Pulsa **P** o toca **Explorar**. Desde un vehículo terrestre puedes bajar a pie, volver al
vehículo aparcado o activar la vista interior con retrovisor. También puedes viajar a un
monumento y guardar la partida en este navegador. Si guardas a pie, volverás al vehículo.

- En **Fotografía libre**, arrastra para orientar la cámara, usa WASD para desplazarte y
  Q/E para bajar y subir. Ajusta el zoom y pulsa **Guardar foto** para descargar un PNG.
- Elige el tiempo atmosférico y la calidad gráfica. **Automática** adapta la resolución,
  la distancia visible y la densidad de tráfico y peatones. **Alta** añade sombras solares.
- Los avisos de conducción cuentan excesos de velocidad, sentidos contrarios y semáforos en rojo.
  Los límites sin datos se estiman por tipo de calle. Las fases de los semáforos son simuladas.
  Los autobuses usan trazados disponibles de las líneas 1 y 12, sin horarios en directo.
- Activa las balizas y el sonido para escuchar la guía. Cada audio se descarga cuando
  se necesita. Los mandos de pantalla completa dependen del dispositivo.

En HTTPS puedes instalar el juego desde el menú de un navegador compatible. Deja terminar
la carga con conexión antes de jugar sin red. Los recursos opcionales que todavía no se hayan
descargado pueden faltar. El navegador puede liberar la caché si se queda sin espacio.

### Vehículos
Con 1–7 (o los botones de abajo) se elige vehículo: coche, tuk-tuk turístico, moto de reparto
(97 km/h), Tesla (180 km/h), bici eléctrica (25 km/h), dron y lancha (65 km/h). La furgoneta
de reparto se ha retirado. El tuk-tuk empieza un circuito turístico automático al seleccionarlo.
Puedes mirar en tercera persona o cambiar a primera persona con V, Y en el mando o el botón de vista.
Durante las paradas se ofrece una locución de unos 20–30 segundos. Elige español, inglés o francés
antes de iniciar la ruta. Los puntos de escucha aparecen señalados en el mapa e incluyen castillos
y fortalezas. Al viajar en coche, moto o dron, acércate a una baliza y detente para oír su historia.
Si te alejas, la narración se interrumpe. Pulsa F o el stick derecho del mando para guardar una foto.
Con mando, X pasa al siguiente vehículo. Son formas propias y sin logotipos.
«Tesla» es una marca registrada de su propietario; este proyecto no tiene relación con ella.

Dron (tecla 6): W/S avanzar y retroceder, A/D girar, Espacio o E subir, Shift o Q bajar, C cámara lejana,
R recoloca. Con mando: stick izquierdo o cruceta, RT sube y LT baja. En pantallas táctiles aparecen los
botones ⇧ y ⇩. Vuela entre 1,5 m sobre el suelo, el mar o la azotea y 150 m, a 18 m/s como máximo; no
atraviesa edificios ni calzadas en alto, y sobrevuela el mar. La altitud se ve junto al velocímetro.
Al volver a otro vehículo, este se posa donde cabe.

Lancha (tecla 7). Sale junto al Puerto Deportivo. W o ↑ acelera, S o ↓ frena y da marcha atrás,
A/D o ←/→ giran, y R o «Volver al puerto» recolocan la lancha. Con mando se usan los mismos
controles de conducción. Al cambiar de vehículo vuelves al punto de tierra donde estabas.

O (o el botón del ojo, arriba) oculta la ayuda, el minimapa, el velocímetro y los botones de vehículo y deja solo la calle y
los créditos; se recuerda entre visitas.

N abre el mapa (arrastrar, zoom con rueda o pellizco): se busca un monumento, museo, parque o calle, o se
toca un punto de una calle, y «Ir» calcula la ruta. Se pinta con flechas cian sobre la calzada, con una
columna de luz en el destino y también en el minimapa; X la cancela. En el mando, Select abre el mapa y LB
cancela la ruta.

Al acercarte en un vehículo de tierra a la Sala Isaac Peral del Museo Naval, aparece el botón
«Ver el submarino Peral». Puedes volver al vehículo con el mismo botón o con Escape.

Con mando (disposición Xbox/PlayStation): stick izquierdo o cruceta para girar, RT acelera,
LT frena o da marcha atrás, A freno de mano, Y cámara, B o Start recoloca. El navegador solo
detecta el mando después de pulsar un botón.

Cada vehículo tiene su sonido, generado por el navegador. M o el botón junto al velocímetro lo
quitan; H (RB en el mando) toca el timbre de la bici. El navegador no deja sonar nada hasta que se
pulsa una tecla o la pantalla: el mando solo no basta.

## Plaza de San Francisco

La plaza conserva los cuatro ficus monumentales, el pino de la esquina de Campos y las
palmeras. Las losas de caliza y las bandas de travertino señalan la huella del Foro y
del Augusteum. Los modelos de Casa Maestre, Casa Gorguera y Almacenes Latorre recogen
sus miradores, balcones y cornisas. El perímetro sigue las huellas y alturas del mapa.

## Calles Honda, Campos y Jara

Las tres calles y el callejón de Bretau tienen pavimento de piedra continuo. Las
fachadas incluyen la Delegación de Hacienda, la Casa de las Flores, la Casa Doggio,
el Palacio de Molina, la Casa Alessón y la sede de los Marrajos. El Gran Hotel conserva
el torreón y tiene modeladas la fachada de Jara, la de la calle del Aire y la marquesina.

Palas enlaza Cuatro Santos con la Casa Tárraga y su reloj en la esquina de Campos.
San Francisco llega hasta San Ginés y recoge el acceso a la Casa Museo Isaac Peral
en Zorrilla. En la explanada de Campos, el toldo verde, las terrazas y las jardineras
se sitúan junto al paso entre Hacienda y los bajos comerciales.

La calle del Duque mantiene la plataforma única desde San Ginés hasta La Merced.
La plaza incluye la Casa de José Lizana, la hornacina de la Casa del Duque de Nájera
y la fuente seca de azulejos al pie de Faquineto. En Duque destacan los miradores
del Edificio Bonet y del Edificio Castelló Gironés.

En San Antonio el Pobre, San Miguel, Aire, Cañón, Santa Florentina, Parque, Serreta
y Arco de la Caridad, las fachadas se dividen por parcelas. En Aire, La Espiga Dorada
tiene escaparates y rótulo propio. En San Miguel se distingue el antiguo colegio y
en Cañón la Casa Galiana. El pavimento de la Cuesta de la Baronesa enlaza con la
plaza Condesa de Peralta y el arranque del Osario. En la Serreta se recrean el
parterre de la plaza y el acceso exterior a la cripta.

## Risueño, plaza del Ayuntamiento y Mandarache

La plaza del Risueño incluye la Inmaculada, la entrada a la Casa de la Fortuna y las fachadas del
entorno. Frente al Palacio Consistorial se han modelado el acceso al Museo del Teatro Romano y
el Gobierno Militar. La rotonda del Mandarache incorpora la vela, el estanque y la plantación de
la plaza Severo Ochoa.

## Datos y pruebas

En Mayor, Puertas de Murcia y Carmen, las fachadas se dividen por parcelas catastrales.
Los portales, miradores, bajos y balcones se trazaron a partir de fotografías. Las manzanas
con edificios de distinta altura tienen azoteas escalonadas. La Casa Llagostera conserva el
alzado modernista y el solar detrás, a la altura del número 23 de la calle Mayor.

La Plaza de España y las dos aceras de la Alameda de San Antón tienen fachadas 3D
basadas en Catastro y fotografías. En la Alameda se han modelado por separado el
antiguo Hospital de la Cruz Roja, la Fábrica de la Luz y El Corte Inglés.

Reina Victoria Eugenia y la salida de Alfonso XIII hacia la A-30 tienen alzados
por parcelas a partir de Catastro y ortofoto. Los modelos del Hospital del Rosell,
Maristas y el Centro Cultural Ramón Alonso Luzzy incluyen sus accesos y fachadas
principales.

- `npm run data`: descarga lo que falte de OpenStreetMap, IGN y Catastro y genera `data/`.
- `npm test`: relieve, colisiones, rutas a los faros, el escudo y Cala Cortina, mando, vehículos, sonido,
  mobiliario, teatro, fachadas, Arsenal, iglesias, remates y monumentos, sin navegador.
- El recuadro del mapa y el origen de coordenadas están en `scripts/config.mjs`. El origen no debe
  cambiar: todo lo colocado a mano depende de él.
- Fachadas: `src/facade-elevations.js` describe los alzados 3D a partir de las fotos de referencia
  de `data/facades.json`. Para comparar un modelo con su referencia, consulta `tools/facade-check.js`.
  `node scripts/photos.mjs` guarda las fotos originales en `raw/photos/` y `tools/rectify.html`
  permite rectificarlas en `assets/facades/` para el trabajo de modelado.

## Editar el mapa

En Windows, abre `editar-mapa.cmd`. Si ya tienes el servidor del juego en marcha, también puedes
abrir `/tools/map-editor.html` en ese servidor. Usa la búsqueda para centrar una calle, un edificio
o un monumento, y la rueda o los botones para acercarte.

- Para modelar varios edificios, pulsa **Área**, arrastra un recuadro y añade un **Encargo** con tus
  indicaciones. Con **Seleccionar**, Mayús + clic permite añadir o quitar un elemento de la selección.
- Para indicar dónde colocar algo nuevo, pulsa **Celdas** y haz clic en las cuadrículas que quieras
  marcar. Puedes añadir un solo encargo para todas ellas, también si están vacías.
- Para girar un monumento compatible, selecciónalo y ajusta el rumbo, o pulsa **Apuntar en el mapa**
  y haz clic en la dirección deseada. Guarda y recarga el juego para ver el giro. Para piezas fijas
  como la rotonda del Peral o los santos en hornacinas, puedes dejar un encargo.
- Selecciona un tramo para editar carriles y sentido. Revisa las flechas antes de aplicar
  un cambio a toda la calle, especialmente si tiene calzadas separadas.
- Puedes resaltar edificios genéricos, cambiar colores y colocar bancos, jardineras, farolas
  y árboles. Comprueba el entorno en la vista 3D simplificada o con la ortofoto PNOA.
  Usa **Deshacer** y **Rehacer** para revisar los cambios.
- Con el servidor local, **Guardar cambios** escribe `data/map-edits.json`. Ahí quedan los giros y los encargos agrupados
  con sus identificadores y coordenadas. En Codex, pide que procese los encargos del editor.
  **Copiar para Codex** también permite pegarlos directamente en el chat.
- En GitHub Pages el guardado queda en el navegador. Recarga el juego en ese mismo sitio
  para ver los cambios. Para llevarlos al proyecto, exporta el JSON, impórtalo en el editor
  local y guarda. La publicación en GitHub es un paso separado.

## Modelos 3D de terceros

Los `.glb` van en `assets/models/` y se declaran en `assets/models/manifest.json`:
`[{"id":"cavite|zulo|marinero|conde|alonso","file":"x.glb","title":"…","author":"…","licence":"CC BY 4.0","url":"https://…","turn":0}]`.
El juego los escala, los apoya en el suelo y oculta la versión dibujada. `turn` los gira, en grados.

Los cinco GLB son adaptaciones de baja poligonización y con color por vértice: Héroes de Cavite,
El Zulo, el Marinero de reemplazo, Carmen Conde y el busto de Álvarez Alonso. Conservan la atribución
a los modelos de Sketchfab (CC BY 4.0). La rotonda del submarino Peral se dibuja en `src/peral.js`.

## Arsenal, murallas y monumentos

`scripts/detail.mjs` baja de OpenStreetMap murallas, recinto militar y monumentos a `data/detail.json`.
`src/arsenal.js` dibuja el Arsenal (naves, muro, muelles, barcos, grúas y puerta) y `src/details.js`
la Muralla de Carlos III fuera de él y los monumentos pequeños. Del Arsenal son inventados o
aproximados los barcos y sus numerales, la posición de grúas, contenedores y garitas, y la altura y el
tejado de cada nave: es zona militar y apenas hay fotos del interior.

`src/harbour.js` coloca veleros, lanchas y yates amarrados a los pantalanes del puerto deportivo y
un transatlántico en el muelle de cruceros Juan Sebastián Elcano. En la cara interior del muelle de
La Curra están amarrados el **Ysabel (A-06)** y **El Camino Español (A-07)**.

`src/port-plaza.js` reconstruye la explanada de El Zulo con su pavimento de piedra, la
Escalinata Real, los obeliscos de Cartago y Roma, las palmeras y el mástil con la bandera
animada frente a la Cervecería de Levante.
La Columna Rostral se apoya en el nuevo pavimento del lado del Arsenal.

`src/waterfront-plan.js` sitúa los pavimentos y el arbolado del frente marítimo con referencias
de PNOA y OpenStreetMap. La piedra enlaza el Ayuntamiento, Héroes de Cavite, El Zulo y el
paseo del muelle. El tramo del ARQUA usa un acabado gris y el de El Batel, tarima.

Las pérgolas de lamas de Cartagenas del Mundo y las velas del Paseo de Alfonso XII están modeladas
en `src/street-objects.js`. El mobiliario cartografiado, incluidos los bancos del ARQUA y de El Batel,
se carga desde `data/street-objects.json`. Las jardineras y los bancos que completan el paseo se han
situado con referencias visuales.

`src/street-plan.js` define los tramos tratados por Mayor, Puertas de Murcia y Carmen hasta
la Alameda de San Antón, por la Cuesta del Batel, Puertas de San José, Capitanes Ripoll y Alfonso XIII
hasta Plaza de España, y por Calle Real y sus enlaces a la misma plaza. El pavimento y el arbolado se
apoyan en la ortofoto y en los datos públicos del mapa.

## Mar y ciclo de luz

El oleaje, la espuma junto a la costa y los reflejos del sol y de la luna se dibujan en una única
malla. Un día de juego dura 16 minutos. Pulsa el reloj del marcador para pasar al amanecer, al
mediodía, al atardecer o a la noche.
Las farolas y las luces de los vehículos se encienden al anochecer. Los faros de la bocana siguen
sus ritmos de destellos, con dos rojos en Navidad y tres verdes en La Curra.

## Capitanes Ripoll

`src/nostromo.js` reconstruye la manzana de Nostromo y cuatro bloques hacia la plaza de Bastarreche.
Las huellas, los patios y las alturas proceden de Catastro INSPIRE. Los balcones, bajos, persianas y
toldos están dibujados a partir de las fachadas de la calle.

## Iglesias y Palacio Consistorial

`src/landmarks.js` modela el Consistorial, la Basílica de la Caridad, Santa María de Gracia, el Carmen,
la catedral vieja en ruinas y San Antonio María Claret, siguiendo las fotos donde las hay. Está sin
comprobar o es inventado: a qué lado da la entrada del Consistorial; la nave y cúpula de Santa María de
Gracia y la nave del Carmen; el sitio del Carmen (no tiene huella en el mapa); los arcos interiores de
la catedral; y Claret entera (no hay foto).

## Carreteras, túneles y sitios de fuera del centro

`scripts/build.mjs` no deja que las calzadas copien el monte: calcula un perfil suave para cada una,
lo guarda (`road.e`) y por él se circula y se pinta la calle, plana a lo ancho. El terreno se rebaja
donde asomaría; donde la calle queda en alto, porque la malla de 5 m no puede dar dos alturas tan
juntas, lleva muro de contención y pretil (`src/bridges.js`). Fuera del casco antiguo, además, se
allana el terreno a su alrededor.

Los puentes (el del Cartagonova sobre la rambla de Benipila, Pío XII, Mompeán y otros) van rectos de un
apoyo a otro, con el cauce debajo, pretiles y pilas. El viaducto de la autovía pasa en alto sobre la
calle Juan Muñoz Delgado, con una altura puesta a mano. Son genéricos: no copian el aspecto de cada puente.
Al faro de Navidad se
va por la Algameca y la carretera del Espalmador, que en OpenStreetMap figura en obras. A Cala Cortina
se va por su túnel (`src/tunnels.js`).

El túnel de la calle Gisbert, junto al puerto, pasa bajo la Muralla del Mar. El relieve del IGN es el
suelo desnudo y no ve ese paso elevado, así que `build.mjs` lo levanta a mano: la calzada baja unos
70 m encajada entre muros, entra por una boca en arco y las calles altas cruzan por encima. La boca
norte queda unos 7 m antes de donde la sitúa OpenStreetMap, para que quepa la calle de arriba. Los
muros y las alturas son aproximados.

Cuatro piezas de OpenStreetMap que caían fuera de lo descargado van copiadas a mano en `build.mjs`:
el puente del Espalmador, las dos calles de bajada a la cala y la playa.

`src/sites.js` modela el estadio Cartagonova y el Fuerte y la Torre de Navidad.

## Fortificaciones

`src/forts.js` dibuja el Castillo de los Moros, Despeñaperros, la Fortaleza de San José, Galeras y la
Torre Ciega. Las alturas son estimadas de fotos. De la Fortaleza de San José no hay foto: es inventada.
También lo son el cierre oeste de Despeñaperros y en qué lado va la puerta de Galeras.

## Iglesias, mercados y otros edificios

`src/civic.js` dibuja Santo Domingo, San Diego, los mercados de Santa Florentina y Gisbert, las casas
Zapata y Llagostera (de esta solo se conserva la fachada) y el CIM. Son inventados el alzado del
mercado de Gisbert (sin foto) y las partes traseras y laterales que no se ven en las fotos.

## Foro, Molinete, Muralla Púnica y Castillo de la Concepción

`src/ancient.js`. Son inventados el exterior del centro de la Muralla Púnica (sin foto) y la planta de
las ruinas bajo la cubierta del Foro; las alturas del castillo y de los muros están puestas a ojo.

## Capitanía, baterías y castillos lejanos

`src/outer.js`: Capitanía General, Gobierno Militar, las baterías de San Fulgencio, General Fajardo y San
Leandro, y las siluetas de la Atalaya y San Julián, fuera del mapa. En Capitanía, Catastro y la ortofoto
definen el ala baja hacia la calle Real y los volúmenes retranqueados. Los interiores de las baterías
y el perfil del monte de la Atalaya son aproximados.

`src/plaza-rey.js` y `src/rey-plan.js` reconstruyen la plaza del Rey con las trece pérgolas y la
araucaria, la plaza del Cuartel del Rey remodelada en 2026 y el jardín que da a la calle Real.

## Tráfico y peatones

`src/traffic.js` y `src/pedestrians.js`: unos coches y peatones que solo existen cerca de ti. Sin
semáforos ni adelantamientos; un coche atascado mucho rato desaparece. A los peatones no se les atropella.

## Recorridos en tuk-tuk y sonido ambiente

Selecciona el tuk-tuk con 2 o pulsa T. La ruta automática hace seis paradas panorámicas
en unos cinco minutos. Pulsa T para pasar a conducción manual o retomar el circuito.
Puedes cambiar de idioma en Explorar o con el selector de la baliza. La guía incluye
31 lugares. Para San Julián se usa un mirador de la carretera de acceso.

Las voces se generaron localmente con Piper a partir de [SHARVARD](https://datashare.ed.ac.uk/handle/10283/574)
(español, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)),
[LJ Speech](https://keithito.com/LJ-Speech-Dataset/) (inglés) y
[SIWIS](https://datashare.ed.ac.uk/handle/10283/2353) (francés,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). El audio sintetizado
se ha normalizado y ajustado a la duración de las paradas.

`src/ambient.js` añade rumor de calle y, cerca
del puerto, agua y gaviotas, generados por el navegador. Hay dos paradas del Peral: el Museo Naval (el
original está dentro, en la Sala Isaac Peral) y el monumento de la rotonda de Capitanes Ripoll, donde está
la réplica dibujada en 3D (`src/peral.js`): unos 10 m, gris claro, sobre cuatro pilares en un estanque
rectangular, con las letras CARTAGENA en arco al este. No hay fotos libres de esa réplica: las medidas,
el estanque, los surtidores, las letras (altura y tipografía) y los parterres salen de fotos de prensa del
Ayuntamiento miradas sin descargar, de fotos del original de 2012 y de la ortofoto, y son aproximados.

## Mapa, destinos y ruta

`src/navigation.js` y `src/navmap.js`: unos 180 destinos, grafo de calzadas con sentidos únicos y A*, con
recálculo si te sales de la ruta. Las marcas de la ruta son una sola malla de chevrones recortada a los
próximos 600 m (`setDrawRange`).

## Tejados

Color real de cada azotea y forma de dos y cuatro aguas (solo en 68 edificios con señal clara, casi todos en barrios
de casas bajas) sacados de la ortofoto PNOA del IGN con `node scripts/ortho.mjs core|rest` y `node scripts/roofs.mjs`
(`data/roofs.json`; las imágenes se guardan en `raw/ortho/`, que no se publica). El resto son azoteas con su color
real. `src/roofs.js` dibuja el tejado sobre la cornisa existente (alero de 0,4 m, pendiente del 28 %, cumbrera hasta
3,2 m; constantes elegidas, no medidas). En el casco antiguo los edificios de OpenStreetMap son manzanas enteras con
tejados mezclados, así que quedan planos. Acierto estimado de los de dos aguas: unos 13 de 20 claros, 4 dudosos y 3 falsos.

## Marcas viales y señales

`src/markings.js` y `src/signs.js`: líneas blancas al estilo español (central discontinua en doble sentido,
bordes en vías grandes, flechas en los sentidos únicos y rotondas, cebras, líneas de stop) y unas 255
señales con poste cerca del centro (stop, ceda, dirección prohibida y obligatoria, límites, peatones). Los
datos de OpenStreetMap descargados no traen pasos de peatones ni stops: cebras, stops y señales se colocan
por reglas según el tipo de cruce (`scripts/marks.mjs --download` puede mejorarlo). El tráfico de la IA
circula por su derecha en las calles de doble sentido.

## Edificios históricos y monumentos pequeños

`src/historic.js`: 12 edificios con modelo propio hecho mirando fotos de Commons (Antiguones, Autopsias,
Obras del Puerto, Parque de Artillería, Estación, Guardiamarinas, Portada de Aranguren, Asamblea Regional,
Capitanía Marítima, Cofradía de Pescadores, Real Club de Regatas, Cuartel de la Guardia Civil). Huecos,
alturas y lados sin foto son aproximados o inventados. `src/memorials.js`: 28 estatuas, fuentes, memoriales
y el castillete minero (dibujado según castilletes de la Sierra Minera; no hay foto del de este sitio).
`src/gisbert.js`: el paso elevado de la calle Gisbert (cuerpo cerrado de dos plantas, 5 m de gálibo; medidas
inventadas) y `src/lift-area.js`: el pabellón, la escalera y el muro del ascensor.

## Ampliación: la Ronda, Cabezo Beaza, Tentegorra y el Roldán

El mapa jugable llega ahora por el oeste al parque de los Canales y el monte Roldán, y por el este a Cabezo
Beaza y al Parque Mediterráneo (`data.limits`), con relieve lejano de 10 m (`data.far`). Se puede circular
desde el Paseo de Alfonso XIII por la plaza de Alicante y la A-30 hasta la salida a Cabezo Beaza y
la avenida de Luxemburgo. Busca **Acceso A-30 a Cabezo Beaza** en el mapa del juego o en el editor 2D.
También se puede circular
por la Ronda de La Unión y Jorge Juan hasta el escudo y dar la vuelta a Cartagena. `src/sports.js`: el
polideportivo y el parque de Tentegorra (pabellón, pistas y piscinas de OpenStreetMap; líneas, redes y
gradas inventadas). Desde su portillo, la bici (tecla 5) sube por la Senda del Roldán (4,9 km, pendiente
máxima del 10 %, solo bici) hasta el mirador; su trazado es inventado, no un camino real. Los edificios de la
zona nueva tienen alturas del Catastro pero fachadas dibujadas. «Parque de los Canales» se interpretó como el
parque Rafael de la Cerda, en Tentegorra.

## Limitaciones de esta versión

- En los edificios reconstruidos a partir de fotos, el modelo reproduce el tramo visible en la
  referencia. Los acabados y detalles ocultos son aproximados. El resto usa fachadas genéricas
  salvo donde hay un modelo de edificio completo.
- Monumentos y Teatro Romano modelados de forma aproximada.
- En la zona añadida predominan las fachadas genéricas. Los balcones y cornisas genéricos solo están en el centro
  (probados fuera del centro, subían un 40-57 % los triángulos).
- El tráfico y los semáforos están simulados. Las voces y los sonidos se sintetizan en el navegador.
- Los faros, el escudo, el estadio y el fuerte son aproximados.
- En la bajada a Cala Cortina el cruce bajo la carretera está hecho a nivel.
- La carretera del Espalmador puede estar cerrada al tráfico en la realidad.

## Licencias

El código propio no tiene licencia de uso libre: todos los derechos reservados. Los datos, las
fotografías, los modelos 3D y Three.js son de terceros y conservan su licencia, detallada en
[CREDITS.md](CREDITS.md).

## Estatuas y sitios grandes

`src/statues.js` dibuja las estatuas y monumentos con figura propia (por su identificador de OpenStreetMap,
porque hay nombres repetidos) y `src/places.js` la plaza de toros con el anfiteatro, el ascensor panorámico,
ARQUA y El Batel. Las formas salen de fotos públicas miradas como referencia; medidas, alturas, partes
traseras y buena parte de las ruinas son aproximadas o inventadas.
