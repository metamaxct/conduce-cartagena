// La huella de cada manzana se corta en secciones perpendiculares a la calle.
// Los cortes se aplican también a medianeras, patios y azoteas.
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function parcelShell(parts, axis = [0, 1]) {
  const project = ([x, z]) => x * axis[0] + z * axis[1];
  const ends = parts.flatMap(({ a, b }) => [a, b]).sort((a, b) => project(a) - project(b));
  const a = ends[0], b = ends.at(-1), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 0.4) return null;
  const x = (b[0] - a[0]) / length, z = (b[1] - a[1]) / length;
  const along = ([px, pz]) => (px - a[0]) * x + (pz - a[1]) * z;
  const parcels = new Map();
  for (const { ref, top, a, b } of parts) {
    const from = Math.min(along(a), along(b)), to = Math.max(along(a), along(b));
    if (to - from < 0.22) continue;
    const old = parcels.get(ref);
    if (old) {
      old.from = Math.min(from, old.from);
      old.to = Math.max(to, old.to);
    } else parcels.set(ref, { from, to, top });
  }
  const ordered = [...parcels.values()].sort((a, b) => a.from + a.to - b.from - b.to);
  if (!ordered.length) return null;
  const slices = ordered.map(({ top, to }, i) => ({
    top,
    end: i < ordered.length - 1 ? (to + ordered[i + 1].from) / 2 : Infinity,
  }));
  for (let i = slices.length - 2; i > 0; i--) {
    if (slices[i].end < slices[i - 1].end + 0.12) slices.splice(i, 1);
  }
  const topAt = (p) => slices.find(({ end }) => along(p) <= end).top;
  return { along, slices, topAt };
}

export function shellEdge(shell, a, b) {
  const s0 = shell.along(a), s1 = shell.along(b);
  const breaks = [0, ...shell.slices
    .map(({ end }) => (end - s0) / (s1 - s0))
    .filter((t) => t > 0.002 && t < 0.998).sort((a, b) => a - b), 1];
  return breaks.slice(0, -1).map((lo, i) => {
    const hi = breaks[i + 1];
    return { lo, hi, top: shell.topAt(lerp(a, b, (lo + hi) / 2)) };
  });
}

function clip(poly, measure, end, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[i];
    const da = (measure(a) - end) * keep, db = (measure(b) - end) * keep;
    if (da * db < -1e-10) out.push(lerp(a, b, da / (da - db)));
    if (db >= -1e-7) out.push(b);
  }
  return out;
}

export function shellRoof(out, shell, triangle, roof, wall) {
  const { along, slices } = shell;
  let lower = -Infinity;
  const levels = triangle.map(along);
  const min = Math.min(...levels), max = Math.max(...levels);
  const vertex = (p, y, color) => out.vertex(p[0], y, p[1], color);
  for (const [i, { top, end }] of slices.entries()) {
    if (end > min && lower < max) {
      const after = lower > min ? clip(triangle, along, lower, 1) : triangle;
      const piece = end < max ? clip(after, along, end, -1) : after;
      for (let j = 1; j < piece.length - 1; j++) for (const p of [piece[0], piece[j], piece[j + 1]]) vertex(p, top, roof);
      if (end < max && top !== slices[i + 1].top) {
        const [a, b] = piece.filter((p) => Math.abs(along(p) - end) < 1e-5);
        const nextTop = slices[i + 1].top;
        if (a && b && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) {
          for (const [p, y] of [[a, top], [b, top], [a, nextTop], [a, nextTop], [b, top], [b, nextTop]]) vertex(p, y, wall);
        }
      }
    }
    lower = end;
  }
}
