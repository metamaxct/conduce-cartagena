// Reparte la ciudad en cuadros para que el navegador solo dibuje los que están a la vista.
export const TILE = 400;

export const tileKey = (x, z) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;

// Un valor por cuadro, creado la primera vez que se pide.
export function byTile(make) {
  const tiles = new Map();
  return {
    at(x, z) {
      const key = tileKey(x, z);
      if (!tiles.has(key)) tiles.set(key, make());
      return tiles.get(key);
    },
    values: () => [...tiles.values()],
  };
}
