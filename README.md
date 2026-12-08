# Cartagena Driver (prototipo)

Conducción libre por el centro y el puerto de Cartagena, en el navegador, con datos reales.

## Jugar

En Windows, doble clic en `jugar.cmd`: arranca el servidor y abre el juego. A mano, desde esta carpeta:

```
python scripts/serve.py 8794
```

y abrir http://127.0.0.1:8794. No funciona abriendo `index.html` con doble clic.

WASD o flechas para conducir, Espacio freno de mano, C cambia la cámara, R recoloca el coche.
Con 1-4 (o los botones de abajo) se elige vehículo: coche, tuk-tuk (45 km/h), Vespa (86 km/h)
o Tesla (180 km/h). Con mando, X pasa al siguiente. Son formas propias y sin logotipos.
«Vespa» y «Tesla» son marcas registradas de sus propietarios; este proyecto no tiene relación con ellos.

Con mando (disposición Xbox/PlayStation): stick izquierdo o cruceta para girar, RT acelera,
LT frena o da marcha atrás, A freno de mano, Y cámara, B o Start recoloca. El navegador solo
detecta el mando después de pulsar un botón.

## Datos y pruebas

- `npm run data`: descarga lo que falte de OpenStreetMap, IGN y Catastro y genera `data/`.
- `npm test`: relieve, colisiones, mando, vehículos, mobiliario, teatro, fachadas, Arsenal, iglesias,
  remates y monumentos, sin navegador.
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

## Limitaciones de esta versión

- Solo algunos edificios llevan foto real; el resto tiene fachadas dibujadas, no las suyas.
- Cada foto va en un solo frente, elegido automáticamente: puede estar en el lado equivocado
  o estirada, y en algunas salen árboles, farolas o gente.
- Monumentos y Teatro Romano modelados de forma aproximada.
- Sin tráfico, peatones, misiones ni sonido.

## Licencias

El código propio no tiene licencia de uso libre: todos los derechos reservados. Los datos, las
fotografías, los modelos 3D y Three.js son de terceros y conservan su licencia, detallada en
[CREDITS.md](CREDITS.md).
