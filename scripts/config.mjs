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

// ---------- Ampliación (2026-12-09): ronda norte, Cabezo Beaza, Parque Mediterráneo, Tentegorra y el Roldán ----------
// Recuadros nuevos que se suman al BBOX original (que sigue siendo el «centro» con relieve de 5 m). Van en metros
// locales (x este, z sur) porque así se razona sobre el mapa; salen alineados con la rejilla de 10 m del relieve
// lejano (ver build.mjs). El mapa jugable es la unión de BBOX y estos recuadros.
const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KZ = 110574;
const box = (minX, maxX, minZ, maxZ) => ({
  minX, maxX, minZ, maxZ,
  south: ORIGIN.lat - maxZ / KZ, north: ORIGIN.lat - minZ / KZ, west: ORIGIN.lon + minX / KX, east: ORIGIN.lon + maxX / KX,
});
export const OUTER = {
  // Ronda Ciudad de La Unión / calle Jorge Juan por encima del borde norte del mapa original.
  norte: box(-1252.4, 1000, -2400, -1769.2),
  // Polígono de Cabezo Beaza, Parque Mediterráneo (Espacio Mediterráneo) y el enlace con la autovía.
  noreste: box(1000, 3600, -3300, -1769.2),
  // Carretera del Portús, Canteras, Tentegorra (Parque Rafael de la Cerda: «parque de los Canales») hasta el Roldán.
  // Cuatro trozos para que Overpass no se atragante; no se solapan entre sí ni con el mapa original.
  oeste1a: box(-5600, -3400, -2400, -700),
  oeste1b: box(-3400, -1252.4, -2400, -700),
  oeste2a: box(-5600, -3400, -700, 1500),
  oeste2b: box(-3400, -1252.4, -700, 1500),
  // Tramo de la A-30 entre el viaducto de Alfonso XIII y la salida a Cabezo Beaza.
  enlace: box(1587.6, 2880, -1769.2, -735),
};
// El recuadro que lo abarca todo (para bajar el relieve de una vez y para la rejilla lejana).
export const WIDE = box(
  Math.min(...Object.values(OUTER).map((b) => b.minX)), Math.max(...Object.values(OUTER).map((b) => b.maxX)),
  Math.min(...Object.values(OUTER).map((b) => b.minZ)), 2105,
);
// El Parque de los Canales (Tentegorra): de ahí salen el polideportivo y la senda al Roldán.
export const PARK = box(-4700, -3600, -800, 300);
export const FAR_STEP = 10; // rejilla de relieve fuera del centro, m
