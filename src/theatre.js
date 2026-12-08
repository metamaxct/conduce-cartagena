// Geometría del graderío del Teatro Romano, sin gráficos. Centro, radio y orientación
// ajustados al arco del contorno de OpenStreetMap (way 1456893434); los peldaños son
// aproximados y siguen el relieve.
export const THEATRE = {
  x: 74.5,
  z: 53,
  inner: 13,
  step: 2.8,
  rings: 11,
  facing: Math.atan2(0.61, 0.79), // del centro hacia lo alto del graderío
};

export const theatrePoint = (radius, angle) => [THEATRE.x + Math.sin(angle) * radius, THEATRE.z + Math.cos(angle) * radius];

// Cota de la orquesta y de cada peldaño: por encima del terreno y siempre creciente.
export function theatreLevels(world) {
  const highest = (r0, r1) => {
    let top = -Infinity;
    for (let r = r0; r <= r1; r += (r1 - r0) / 3) {
      for (let k = 0; k <= 36; k++) top = Math.max(top, world.heightAt(...theatrePoint(r, THEATRE.facing - Math.PI / 2 + (k / 36) * Math.PI)));
    }
    return top;
  };
  const floor = highest(1, THEATRE.inner) + 0.25;
  const rings = [];
  let previous = floor;
  for (let i = 0; i < THEATRE.rings; i++) {
    const r0 = THEATRE.inner + i * THEATRE.step;
    previous = Math.max(previous + 0.55, highest(r0, r0 + THEATRE.step) + 0.35);
    rings.push({ r0, r1: r0 + THEATRE.step, y: previous });
  }
  return { floor, rings };
}

export function blockTheatre(world) {
  const outer = THEATRE.inner + THEATRE.rings * THEATRE.step;
  for (let r = THEATRE.inner + 2; r <= outer; r += 4) {
    for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 3.5 / r) world.addObstacle(...theatrePoint(r, THEATRE.facing + a), 2.4);
  }
}
