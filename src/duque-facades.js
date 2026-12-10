import { ashlar, balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { arch, box, disc, opening, slab, wall } from './landmarks-kit.js';

function hornacina(m, f, s, y, stone) {
  const dark = '#5c4d42';
  opening(m, f, s - 0.24, s + 0.24, y, y + 0.75, 0.102, dark, true);
  arch(m, f, s, y + 0.51, 0.23, 0.34, 0.085, 0.18, stone, 9);
  for (const x of [s - 0.28, s + 0.28]) box(m, f, x - 0.055, x + 0.055, y, y + 0.51, 0.089, 0.18, stone);
  box(m, f, s - 0.36, s + 0.36, y - 0.055, y + 0.039, 0.076, 0.21, stone);
  slab(m, f, [[s - 0.12, y + 0.061], [s + 0.11, y + 0.061], [s + 0.08, y + 0.30],
    [s + 0.022, y + 0.40], [s - 0.06, y + 0.40], [s - 0.09, y + 0.29]], 0.117, 0.20, '#c7b698');
  disc(m, f, s - 0.018, y + 0.405, 0.049, 0.207, '#d6c6ab', 8);
}

export function duqueFront(m, { f, len }, y, top, count, floors, [stone, trim, foot], kind, sign, streetLevel) {
  const najera = kind === 'najera' || kind === 'najeracorner';
  const liz = kind === 'lizanasantos' || kind === 'lizanaplaza';
  const brick = liz || kind === 'castello';
  const rail = liz ? '#383f3d' : '#393833';
  const highestGround = Math.max(...Array.from({ length: count }, (_, i) => streetLevel((i + 0.5) * len / count)));
  const base = Math.max(y + (liz ? 3.65 : Math.min(3.43, (top - y) / floors)), highestGround + 2.45);
  const eaves = top - (liz ? 0.96 : 0.28);
  const rise = (eaves - base - 0.27) / (floors - 1);
  const bay = len / count;

  if (brick) ashlar(m, f, len, base, top - base, stone, true, 1.18);
  box(m, f, 0, len, y - 1.2, base, 0, 0.078, foot);
  if (najera) {
    const facing = { ...f, at: (s, h, t) => f.at(s, h, t + 0.072) };
    ashlar(m, facing, len, y - 1.2, base - y + 1.2, foot);
    moulding(m, f, 0, len, y + 0.23, 0.135, foot);
  }
  moulding(m, f, 0, len, base + 0.02, 0.21, trim);
  moulding(m, f, 0, len, eaves, liz ? 0.47 : 0.32, trim);
  if (liz) moulding(m, f, 0, len, top - 0.06, 0.27, trim);
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * bay;
    const ground = streetLevel(s);
    const central = i === Math.floor(count / 2);
    const entrance = (liz || kind === 'bonet') && central;
    const width = Math.min(bay * 0.62, 1.59);
    windowFrame(m, f, s, ground + 0.33, Math.min(bay * 0.78, 2.45), base - ground - 0.69, trim,
      { curved: najera || entrance, depth: 0.089, glass: entrance ? '#684b35' : '#5c615c' });
    if (liz && entrance) {
      for (const offset of [-0.28, 0, 0.28]) {
        wall(m, f, s + offset - 0.027, s + offset + 0.027, ground + 0.40, ground + 1.68, '#8e694e', 0.125);
        disc(m, f, s + offset, ground + 1.12, 0.028, 0.135, '#bd9154', 6);
      }
    }
    for (let j = 0; j < floors - 1; j++) {
      const b = base + j * rise + 0.29;
      const h = rise * 0.68;
      const end = i === 0 || i === count - 1;
      const mirador = (kind === 'bonet' && central && j < 2) ||
        (kind === 'lizanasantos' && end && i === count - 1 && j < 2) ||
        (kind === 'lizanaplaza' && end && j < 2) || (kind === 'najera' && end && j < 3) ||
        (kind === 'castello' && i === 0 && j < 2);
      if (mirador) {
        const wood = liz ? '#494d43' : kind === 'bonet' ? '#eee5d4' : trim;
        const tall = kind === 'bonet' || liz || kind === 'castello';
        gallery(m, f, s, b - 0.12, bay * 0.82, tall && j === 0 ? rise - 0.05 : h + 0.36,
          wood, '#64716d', kind === 'bonet' ? 0.82 : 0.57);
      } else {
        windowFrame(m, f, s, b, width, h, trim, { depth: 0.028 });
        balcony(m, f, s, b - 0.08, Math.min(bay * 0.91, width + 0.49), 0.44, trim, rail);
        if (brick) carvedCrest(m, f, s, b + h + 0.115, width, trim, 0.122);
      }
    }
    if (liz) windowFrame(m, f, s, eaves + 0.17, width * 0.54, 0.45, trim, { depth: 0.026 });
  }
  if (kind === 'najeracorner') {
    hornacina(m, f, 0.52, base - 0.72, trim);
    sign(f, 1.05, base + 0.45, 1.67, 0.24, 0.075, 'CALLE DEL DUQUE', '#364764', '#e7e1d3');
  }
  if (kind === 'najera') {
    sign(f, len - 0.91, base + 0.49, 1.57, 0.25, 0.075, 'PLAZA DE SAN GINÉS', '#364764', '#e7e1d3');
  }
}
