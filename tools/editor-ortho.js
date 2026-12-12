// Teselas de la ortofoto actual PNOA, alineadas con los ejes locales del mapa.
export function createOrthophoto(origin, invalidate, report, localServer) {
  const { lat, lon } = origin;
  const kx = Math.cos(lat * Math.PI / 180) * 111320;
  const kz = 110574;
  const endpoint = 'https://www.ign.es/wms-inspire/pnoa-ma';
  const cache = new Map();
  let localTiles;
  let localTilesLoading = false;
  let activeRequests = 0;
  const loadLocal = async (resolution) => {
    try {
      const response = await fetch('../raw/ortho/index-' + resolution + '.json');
      if (!response.ok) return [];
      const index = await response.json();
      return Object.entries(index).filter(([filename, info]) => /^\w+_-?\d+_-?\d+\.png$/.test(filename) &&
        [info.x0, info.z0, info.size].every(Number.isFinite) && info.size > 0)
        .map(([filename, info]) => ({ filename, ...info }));
    } catch { return []; }
  };
  function drawLocal(ctx, { k, x, z }, width, height) {
    let displayed = false;
    for (const tile of localTiles ?? []) {
      const side = tile.size * k;
      const left = width / 2 + (tile.x0 - x) * k, top = height / 2 + (tile.z0 - z) * k;
      if (side < 75 || left > width || left + side < 0 || top > height || top + side < 0) {
        if (tile.ready) {
          tile.image = undefined;
          tile.ready = false;
        }
        continue;
      }
      if (!tile.image && activeRequests < 12) {
        tile.image = new Image();
        activeRequests++;
        tile.image.onload = tile.image.onerror = ({ type }) => {
          tile.ready = type === 'load';
          activeRequests--;
          invalidate();
        };
        tile.image.src = '../raw/ortho/' + tile.filename;
      }
      if (tile.ready) {
        ctx.drawImage(tile.image, left, top, side + 0.5, side + 0.5);
        displayed = true;
      }
    }
    return displayed;
  }
  return (ctx, view, width, height) => {
    if (localServer && !localTilesLoading) {
      localTilesLoading = true;
      Promise.all(['rest', 'core'].map(loadLocal)).then((parts) => { localTiles = parts.flat(); invalidate(); });
    }
    const local = drawLocal(ctx, view, width, height);
    const { k, x, z } = view;
    const span = 2 ** Math.max(8, Math.ceil(Math.log2(520 / k)));
    const left = Math.floor((x - width / (2 * k)) / span);
    const top = Math.floor((z - height / (2 * k)) / span);
    const right = Math.floor((x + width / (2 * k)) / span);
    const bottom = Math.floor((z + height / (2 * k)) / span);
    let failed = false, loading = false;
    for (let iz = top; iz <= bottom; iz++) {
      for (let ix = left; ix <= right; ix++) {
        const key = [span, ix, iz].join('/');
        const x0 = ix * span, z0 = iz * span;
        if (!cache.has(key) && activeRequests < 12) {
          const image = new Image();
          const tile = { image, state: 'loading' };
          cache.set(key, tile);
          activeRequests++;
          image.onload = image.onerror = ({ type }) => {
            tile.state = type === 'load' ? 'ready' : 'error';
            activeRequests--;
            invalidate();
          };
          const box = [lat - (z0 + span) / kz, lon + x0 / kx, lat - z0 / kz, lon + (x0 + span) / kx];
          const query = new URLSearchParams({
            SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: 'OI.OrthoimageCoverage', STYLES: '',
            CRS: 'EPSG:4326', BBOX: box.join(','), WIDTH: '512', HEIGHT: '512', FORMAT: 'image/jpeg',
          });
          image.src = endpoint + '?' + query;
        }
        const tile = cache.get(key);
        if (tile?.state === 'ready') {
          ctx.drawImage(tile.image, width / 2 + (x0 - x) * k, height / 2 + (z0 - z) * k, span * k + 0.5, span * k + 0.5);
        } else if (tile?.state === 'error') failed = true;
        else loading = true;
      }
    }
    if (cache.size > 200) {
      for (const [key, tile] of cache) {
        const [size, ix, iz] = key.split('/').map(Number);
        if (tile.state !== 'loading' && (size !== span || ix < left || ix > right || iz < top || iz > bottom)) cache.delete(key);
        if (cache.size <= 150) break;
      }
    }
    let message = 'Ortofoto PNOA · © IGN · CC BY 4.0';
    if (loading && !local) message = 'Cargando ortofoto…';
    if (!loading && failed) message = local ? 'Ortofoto PNOA en disco · © IGN · CC BY 4.0' : 'Ortofoto parcialmente no disponible · IGN/PNOA';
    report(message);
  };
}
