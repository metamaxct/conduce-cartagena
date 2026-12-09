// Shared settings for fetch.mjs and build.mjs.
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAW = path.join(ROOT, 'raw');
export const OUT = path.join(ROOT, 'data', 'cartagena.json');

// De los faros de la bocana al escudo del final de la Alameda de San Antón. El borde este incluye
// el rodeo por Santa Lucía: sin él no se llega en coche al faro de la Curra. El sur llega a Cala
// Cortina y el oeste al enlace de la carretera de la Algameca con la del Espalmador.
export const BBOX = { south: 37.581, west: -0.9992, north: 37.616, east: -0.967 };
// Origen fijo de las coordenadas locales. Todo lo colocado a mano depende de él.
export const ORIGIN = { lat: 37.6, lon: -0.985 };
// El primer recuadro del mapa. Sus edificios van primero y en el mismo orden, porque fachadas,
// remates y alturas los citan por número; su rejilla de relieve también se conserva.
export const CORE = { south: 37.592, west: -0.996, north: 37.608, east: -0.974 };
export const DEM_PAD = 0.001; // degrees of extra relief around the bbox
export const STEP = 5; // terrain grid step, metres
