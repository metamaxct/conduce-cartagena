// Senda de bici al Roldán: un trazado de pendiente suave sobre el relieve que se dibuja.
// No se copia de OpenStreetMap (los senderos del monte suben de frente, con más del 25 %): se calcula con un A*
// sobre la rejilla lejana (10 m), con límite de pendiente por tramo, y se suaviza después. Es un trazado inventado
// que sigue la ladera, no un camino real del monte.

// 16 vecinos: los ocho de siempre y los saltos de caballo, para que las trazas a poca pendiente no hagan dientes.
const MOVES = [];
for (const dx of [-2, -1, 0, 1, 2]) {
  for (const dz of [-2, -1, 0, 1, 2]) {
    if (!dx && !dz) continue;
    if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
    MOVES.push([dx, dz, Math.hypot(dx, dz)]);
  }
}

class Heap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

// from, to: [x, z] en metros. heightAt(x, z) en metros. blocked(x, z) -> true donde no puede pasar la senda.
// Devuelve la polilínea [[x, z], ...] suavizada, con puntos cada ~6 m, o null si no hay trazado.
export function planSenda({ heightAt, blocked = () => false, from, to, window, step = 10, soft = 0.075, hard = 0.105, cross = 0.34, quiet = () => 0, reach = 150, weight = 0.15 }) {
  const [minX, maxX, minZ, maxZ] = window;
  const nx = Math.floor((maxX - minX) / step) + 1;
  const nz = Math.floor((maxZ - minZ) / step) + 1;
  const H = new Float32Array(nx * nz);
  const bad = new Uint8Array(nx * nz);
  // Una arista de 20 m no puede saltarse una calle estrecha entre sus dos extremos: se mira cada 5 m (con memoria).
  const memo = new Map();
  const blockedNear = (x, z) => {
    const key = Math.round(x / 5) * 100003 + Math.round(z / 5);
    let value = memo.get(key);
    if (value === undefined) memo.set(key, (value = blocked(x, z)));
    return value;
  };
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const x = minX + ix * step;
      const z = minZ + iz * step;
      H[iz * nx + ix] = heightAt(x, z);
      bad[iz * nx + ix] = blocked(x, z) ? 1 : 0;
    }
  }
  // Pendiente de la ladera en cada celda (la mayor de sus cuatro vecinas): una traza que cruza una ladera muy
  // empinada obliga a un desmonte enorme.
  const side = new Float32Array(nx * nz);
  for (let iz = 1; iz < nz - 1; iz++) {
    for (let ix = 1; ix < nx - 1; ix++) {
      const i = iz * nx + ix;
      const gx = (H[i + 1] - H[i - 1]) / (2 * step);
      const gz = (H[i + nx] - H[i - nx]) / (2 * step);
      side[i] = Math.hypot(gx, gz);
    }
  }
  const cell = ([x, z]) => [Math.round((x - minX) / step), Math.round((z - minZ) / step)];
  const [sx, sz] = cell(from);
  const [gx, gz] = cell(to);
  const goal = gz * nx + gx;
  const goalH = H[goal];
  const g = new Float64Array(nx * nz).fill(Infinity);
  const prev = new Int32Array(nx * nz).fill(-1);
  const heap = new Heap();
  const start = sz * nx + sx;
  g[start] = 0;
  // Lo que falta: nunca menos que la recta ni que lo que cuesta subir con la pendiente máxima.
  const h = (i) => {
    const dx = (i % nx) - gx;
    const dz = Math.floor(i / nx) - gz;
    return Math.max(Math.hypot(dx, dz) * step, Math.abs(H[i] - goalH) / hard);
  };
  heap.push([h(start), start]);
  const done = new Uint8Array(nx * nz);
  while (heap.size) {
    const [, i] = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === goal) break;
    const ix = i % nx;
    const iz = (i - ix) / nx;
    for (const [dx, dz, d] of MOVES) {
      const jx = ix + dx;
      const jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      const j = jz * nx + jx;
      if (done[j] || (bad[j] && j !== goal)) continue;
      const len = d * step;
      let crossing = false;
      for (let k = 1; k < Math.ceil(len / 5) && !crossing; k++) {
        const t = (k * 5) / len;
        crossing = blockedNear(minX + (ix + dx * t) * step, minZ + (iz + dz * t) * step);
      }
      if (crossing) continue;
      const grade = Math.abs(H[j] - H[i]) / len;
      if (grade > hard) continue;
      // La pendiente cuenta: por encima de la suave sube deprisa. Y mucho más cruzar laderas empinadas.
      const over = Math.max(0, grade - soft) / (hard - soft);
      let cost = len * (1 + weight * (grade / soft) ** 2 + 2.5 * over * over);
      const slope = Math.max(side[i], side[j]);
      if (slope > cross) cost *= 1 + 6 * (slope - cross);
      cost += quiet(minX + jx * step, minZ + jz * step) * len;
      const next = g[i] + cost;
      if (next < g[j]) {
        g[j] = next;
        prev[j] = i;
        heap.push([next + h(j), j]);
      }
    }
  }
  // Si la cima exacta no se alcanza con esa pendiente (un risco), la senda acaba en lo más alto que sí se alcance
  // a menos de `reach` m: el mirador queda donde llega, no donde se querría.
  let end = goal;
  if (prev[goal] < 0 && start !== goal) {
    end = -1;
    for (let i = 0; i < done.length; i++) {
      if (!done[i]) continue;
      const d = Math.hypot(((i % nx) - gx) * step, (Math.floor(i / nx) - gz) * step);
      if (d <= reach && (end < 0 || H[i] > H[end] + 0.5 || (Math.abs(H[i] - H[end]) <= 0.5 && d < Math.hypot(((end % nx) - gx) * step, (Math.floor(end / nx) - gz) * step)))) end = i;
    }
    if (end < 0) return null;
  }
  const raw = [];
  for (let i = end; i >= 0; i = prev[i]) {
    raw.unshift([minX + (i % nx) * step, minZ + Math.floor(i / nx) * step]);
    if (i === start) break;
  }
  // La senda arranca exactamente donde se pidió (la rejilla de 10 m la habría movido unos metros).
  raw[0] = [from[0], from[1]];
  return smooth(raw);
}

// Chaikin (esquinas redondeadas) y remuestreo cada ~6 m. Las curvas de la rejilla de 10 m quedan suaves, pero la
// pendiente se comprueba después (build.mjs vuelve a perfilar la calzada con su límite).
function smooth(points) {
  let line = points;
  for (let round = 0; round < 3; round++) {
    const next = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(line.at(-1));
    line = next;
  }
  // Remuestreo.
  const out = [line[0]];
  let carry = 0;
  const every = 6;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1];
    const q = line[i];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let at = every - carry;
    while (at <= len) {
      out.push([p[0] + ((q[0] - p[0]) * at) / len, p[1] + ((q[1] - p[1]) * at) / len]);
      at += every;
    }
    carry = len - (at - every);
  }
  if (Math.hypot(out.at(-1)[0] - line.at(-1)[0], out.at(-1)[1] - line.at(-1)[1]) > 1) out.push(line.at(-1));
  return out.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
}
