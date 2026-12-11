// Carga los dos extremos añadidos sin cambiar los índices de los edificios antiguos.
export function extendMap(map, extension) {
  const { buildings, roads, relief, limits, landmarks } = extension;
  for (const [key, values] of Object.entries({ buildings, roads, limits, landmarks })) map[key].push(...values);
  const grid = map.far;
  const rows = Math.max(grid.nz, ...relief.map(([, z]) => z + 1));
  if (rows > grid.nz) {
    grid.h.push(...Array((rows - grid.nz) * grid.nx).fill(-40));
    grid.nz = rows;
  }
  for (const [x, z, y] of relief) grid.h[z * grid.nx + x] = y;
  map.bounds.minZ = Math.min(map.bounds.minZ, ...limits.map((limit) => limit[2]));
  map.bounds.maxZ = Math.max(map.bounds.maxZ, ...limits.map((limit) => limit[3]));
  return map;
}
