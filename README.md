# Cartagena Driver (prototipo)

Conducción libre por Cartagena, en el navegador, con datos reales: del Faro de Navidad y el de la
Curra y Cala Cortina hasta el escudo del final de la Alameda de San Antón (unos 2,8 x 3,9 km).

## Jugar

En Windows, doble clic en `jugar.cmd`: arranca el servidor y abre el juego. A mano, desde esta carpeta:

```
python scripts/serve.py 8794
```

y abrir http://127.0.0.1:8794. No funciona abriendo `index.html` con doble clic.

WASD o flechas para conducir, Espacio freno de mano, C cambia la cámara, R recoloca el coche.
Con 1-5 (o los botones de abajo) se elige vehículo: coche, tuk-tuk (45 km/h), Vespa (86 km/h),
Tesla (180 km/h) o bici eléctrica (25 km/h). Con mando, X pasa al siguiente. Son formas propias y
sin logotipos.
«Vespa» y «Tesla» son marcas registradas de sus propietarios; este proyecto no tiene relación con ellos.

Con mando (disposición Xbox/PlayStation): stick izquierdo o cruceta para girar, RT acelera,
LT frena o da marcha atrás, A freno de mano, Y cámara, B o Start recoloca. El navegador solo
detecta el mando después de pulsar un botón.

Cada vehículo tiene su sonido, generado por el navegador. M o el botón junto al velocímetro lo
quitan; H (RB en el mando) toca el timbre de la bici. El navegador no deja sonar nada hasta que se
pulsa una tecla o la pantalla: el mando solo no basta.

## Datos y pruebas

- `npm run data`: descarga lo que falte de OpenStreetMap, IGN y Catastro y genera `data/`.
- `npm test`: relieve, colisiones, rutas a los faros, el escudo y Cala Cortina, mando, vehículos, sonido,
  mobiliario, teatro, fachadas, Arsenal, iglesias, remates y monumentos, sin navegador.
- El recuadro del mapa y el origen de coordenadas están en `scripts/config.mjs`. El origen no debe
  cambiar: todo lo colocado a mano depende de él.
- Fotos: `node scripts/photos.mjs` las baja a `raw/photos/`; después, con el servidor en marcha,
  abrir `tools/rectify.html` las endereza según `data/facades.json` y guarda `assets/facades/`.

## Modelos 3D de terceros

Los `.glb` van en `assets/models/` y se declaran en `assets/models/manifest.json`:
`[{"id":"cavite|zulo|marinero|peral","file":"x.glb","title":"…","author":"…","licence":"CC BY 4.0","url":"https://…","turn":0}]`.
El juego los escala, los apoya en el suelo y oculta la versión dibujada. `turn` los gira, en grados.

Hoy hay seis, de Sketchfab y CC BY 4.0: Héroes de Cavite, El Zulo, el Marinero de reemplazo, el
submarino Peral, Carmen Conde y el busto de Álvarez Alonso. El del submarino es el escaneado de una
maqueta con peana, no del casco expuesto.

## Arsenal, murallas y monumentos

`scripts/detail.mjs` baja de OpenStreetMap murallas, recinto militar y monumentos a `data/detail.json`.
`src/arsenal.js` dibuja el Arsenal (naves, muro, muelles, barcos, grúas y puerta) y `src/details.js`
la Muralla de Carlos III fuera de él y los monumentos pequeños. Del Arsenal son inventados o
aproximados los barcos y sus numerales, la posición de grúas, contenedores y garitas, y la altura y el
tejado de cada nave: es zona militar y apenas hay fotos del interior.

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
Leandro, y las siluetas de la Atalaya y San Julián, fuera del mapa. De las fotos salen los frentes; los
interiores de las baterías y las partes traseras son inventados, igual que el monte de la Atalaya.

## Tráfico y peatones

`src/traffic.js` y `src/pedestrians.js`: unos coches y peatones que solo existen cerca de ti. Sin
semáforos ni adelantamientos; un coche atascado mucho rato desaparece. A los peatones no se les atropella.

## Recorridos en tuk-tuk y sonido ambiente

En el tuk-tuk, T (o el botón del panel) empieza los recorridos: recoge a los pasajeros y llévalos al
monumento antes de que acabe el tiempo (`src/tours.js`). `src/ambient.js` añade rumor de calle y, cerca
del puerto, agua y gaviotas, generados por el navegador. El submarino Peral del juego está en un
estanque, no en el Museo Naval, que es adonde lleva ese recorrido.

## Limitaciones de esta versión

- Solo algunos edificios llevan foto real; el resto tiene fachadas dibujadas, no las suyas.
- Cada foto va en un solo frente, elegido automáticamente: puede estar en el lado equivocado
  o estirada, y en algunas salen árboles, farolas o gente.
- Monumentos y Teatro Romano modelados de forma aproximada.
- La zona añadida tiene fachadas dibujadas, sin fotos; los balcones y cornisas solo están en el centro.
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
