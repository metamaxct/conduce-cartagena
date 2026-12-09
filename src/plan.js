// El plano del minimapa, dibujado por losetas cuando hacen falta. Con el mapa ampliado (el centro más las zonas de fuera)
// un solo lienzo con todo el mapa pasaría de los 100 Mpx; así solo se pinta lo que está a la vista, una vez cada loseta.
import { SEA_LIMIT } from './world.js';

export const PLAN_TILE = 256; // m por lado

const key = (tx, tz) => `${tx},${tz}`;

// Qué edificios y calles toca cada loseta: un solo recorrido por los datos, sin dibujar nada (se prueba sin navegador).
export function planIndex(data, tile = PLAN_TILE) {
  const tiles = new Map();
  const add = (kind, item, points, pad) => {
    let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of points) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    for (let tz = Math.floor((minZ - pad) / tile); tz <= Math.floor((maxZ + pad) / tile); tz++) {
      for (let tx = Math.floor((minX - pad) / tile); tx <= Math.floor((maxX + pad) / tile); tx++) {
        const k = key(tx, tz);
        if (!tiles.has(k)) tiles.set(k, { buildings: [], roads: [] });
        tiles.get(k)[kind].push(item);
      }
    }
  };
  for (const b of data.buildings) if (!b.gone) add('buildings', b, b.p, 0);
  for (const r of data.roads) if (!(r.t && !r.y)) add('roads', r, r.p, r.w / 2 + 2);
  return tiles;
}

const inside = (limits, x, z) => limits.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d);

export function createPlan(world, scale, doc = document) {
  const { terrain, far } = world.data;
  const limits = world.data.limits ?? [[world.data.bounds.minX, world.data.bounds.maxX, world.data.bounds.minZ, world.data.bounds.maxZ]];
  const index = planIndex(world.data);
  const cache = new Map();
  const side = Math.ceil(PLAN_TILE * scale);

  function paint(tx, tz) {
    const canvas = doc.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const g = canvas.getContext('2d');
    g.fillStyle = '#1f6f8b';
    g.fillRect(0, 0, side, side);
    const x0 = tx * PLAN_TILE;
    const z0 = tz * PLAN_TILE;
    g.setTransform(scale, 0, 0, scale, -x0 * scale, -z0 * scale);
    g.fillStyle = '#cbbd9d';
    // La rejilla lejana primero (sus vértices sin uso valen 0), la fina de 5 m encima.
    for (const grid of [far, terrain]) {
      if (!grid) continue;
      const { step, nx, nz, h } = grid;
      for (let iz = Math.max(0, Math.floor((z0 - grid.z0) / step) - 1); iz <= Math.min(nz - 1, Math.ceil((z0 + PLAN_TILE - grid.z0) / step) + 1); iz++) {
        for (let ix = Math.max(0, Math.floor((x0 - grid.x0) / step) - 1); ix <= Math.min(nx - 1, Math.ceil((x0 + PLAN_TILE - grid.x0) / step) + 1); ix++) {
          if (h[iz * nx + ix] / 10 < SEA_LIMIT) continue;
          const [x, z] = [grid.x0 + ix * step, grid.z0 + iz * step];
          if (grid === far && far.fine && x > far.fine[0] + step && x < far.fine[1] - step && z > far.fine[2] + step && z < far.fine[3] - step) continue;
          if (!inside(limits, x, z)) continue;
          g.fillRect(x - step / 2, z - step / 2, step + 0.6, step + 0.6);
        }
      }
    }
    const here = index.get(key(tx, tz));
    if (here) {
      g.fillStyle = '#8d7b66';
      for (const b of here.buildings) {
        g.beginPath();
        b.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.fill();
      }
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      for (const road of here.roads) {
        g.setLineDash(road.y ? [6, 5] : []);
        // La senda de bici, más fina y de otro color.
        g.strokeStyle = road.bike ? '#ffd84a' : '#fff';
        g.lineWidth = road.bike ? 2.4 : Math.max(road.w, 3);
        g.beginPath();
        road.p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
        g.stroke();
      }
    }
    return canvas;
  }

  return {
    side,
    // g ya está trasladado al centro del minimapa; (x, z) es el coche; w x h, el tamaño del minimapa.
    draw(g, x, z, w, h) {
      const halfX = w / 2 / scale;
      const halfZ = h / 2 / scale;
      for (let tz = Math.floor((z - halfZ) / PLAN_TILE); tz <= Math.floor((z + halfZ) / PLAN_TILE); tz++) {
        for (let tx = Math.floor((x - halfX) / PLAN_TILE); tx <= Math.floor((x + halfX) / PLAN_TILE); tx++) {
          const k = key(tx, tz);
          if (!cache.has(k)) {
            // Se guardan las últimas 64 losetas (unos 13 MB de lienzo).
            if (cache.size >= 64) cache.delete(cache.keys().next().value);
            cache.set(k, paint(tx, tz));
          }
          g.drawImage(cache.get(k), (tx * PLAN_TILE - x) * scale, (tz * PLAN_TILE - z) * scale);
        }
      }
    },
  };
}
