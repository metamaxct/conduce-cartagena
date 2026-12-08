# Cartagena Driver (prototipo)

Conducción libre por el centro y el puerto de Cartagena, en el navegador, con datos reales.

## Jugar

Desde esta carpeta:

```
python scripts/serve.py 8794
```

y abrir http://127.0.0.1:8794. No funciona abriendo `index.html` con doble clic.

WASD o flechas para conducir, Espacio freno de mano, C cambia la cámara, R recoloca el coche.

Con mando (disposición Xbox/PlayStation): stick izquierdo o cruceta para girar, RT acelera,
LT frena o da marcha atrás, A freno de mano, Y cámara, B o Start recoloca. El navegador solo
detecta el mando después de pulsar un botón.

## Datos y pruebas

- `npm run data`: descarga lo que falte de OpenStreetMap, IGN y Catastro y genera `data/`.
- `npm test`: relieve, colisiones, mando, mobiliario, teatro y fachadas, sin navegador.
- Fotos: `node scripts/photos.mjs` las baja a `raw/photos/`; después, con el servidor en marcha,
  abrir `tools/rectify.html` las endereza según `data/facades.json` y guarda `assets/facades/`.

## Modelos 3D de terceros

Los `.glb` van en `assets/models/` y se declaran en `assets/models/manifest.json`:
`[{"id":"cavite|zulo|marinero|peral","file":"x.glb","title":"…","author":"…","licence":"CC BY 4.0","url":"https://…","turn":0}]`.
El juego los escala, los apoya en el suelo y oculta la versión dibujada. `turn` los gira, en grados.

Hoy hay cuatro, de Sketchfab y CC BY 4.0: Héroes de Cavite, El Zulo, el Marinero de reemplazo y el
submarino Peral. El del submarino es el escaneado de una maqueta con peana, no del casco expuesto.

## Limitaciones de esta versión

- Solo algunos edificios llevan foto real; el resto tiene fachadas dibujadas, no las suyas.
- Cada foto va en un solo frente, elegido automáticamente: puede estar en el lado equivocado
  o estirada, y en algunas salen árboles, farolas o gente.
- Monumentos y Teatro Romano modelados de forma aproximada.
- Sin tráfico, peatones, misiones ni sonido.

Licencias en [CREDITS.md](CREDITS.md).
