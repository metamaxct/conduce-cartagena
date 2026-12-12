// Recorridos turísticos en tuk-tuk: unos pasajeros esperan, se les recoge parando a su lado y se les
// lleva a un monumento antes de que acabe el tiempo. Ruta, reloj y puntos no necesitan navegador:
// el panel solo se crea si hay documento.
import * as THREE from '../vendor/three.module.js';
import { isDrivable, carBlocked, SEA_LIMIT } from './world.js';
import { VEHICLES } from './vehicles.js';

const VEHICLE = 'tuktuk';
const REACH = 7; // m: a esta distancia del punto se puede recoger o dejar a los pasajeros
const SLOW = 1.5; // m/s: por debajo se considera parado
const NEAR = 25; // m: desde aquí la flecha señala el punto en línea recta
const LIFT = 0.22; // lo mismo que main.js levanta el vehículo del suelo
const CELL = 40;
const SHOW = { arrived: 9, late: 5, notice: 4 };
const TRIP = [250, 2800]; // largo mínimo y máximo de un viaje, en metros

// Monumentos: `mark` es un nombre de data.landmarks, `building` una huella de data.buildings y `at` unas coordenadas.
// Cada frase está comprobada en la página que indica `source`.
export const SIGHTS = [
  { id: 'teatro', name: 'Teatro Romano', mark: 'Teatro Romano',
    fact: 'El Teatro Romano se construyó en tiempos de Augusto, entre los años 5 y 1 antes de Cristo.',
    source: 'https://es.wikipedia.org/wiki/Teatro_romano_de_Cartagena' },
  { id: 'palacio', name: 'Palacio Consistorial', mark: 'Palacio Consistorial',
    fact: 'El Palacio Consistorial, de estilo modernista, se inauguró en 1907.',
    source: 'https://es.wikipedia.org/wiki/Palacio_Consistorial_de_Cartagena' },
  { id: 'cavite', name: 'Monumento a los Héroes de Cavite', mark: 'Monumento a los Héroes de Cavite',
    fact: 'Este monumento, inaugurado en 1923, recuerda a los caídos en Cavite y Santiago de Cuba en 1898.',
    source: 'https://es.wikipedia.org/wiki/H%C3%A9roes_de_Cavite' },
  // El museo ocupa el antiguo cuartel de marinería (CIM), frente a la dársena de Botes: la parada es su nodo de
  // OpenStreetMap (n2126831619), por donde se entra. El Peral original está dentro, en la Sala Isaac Peral.
  { id: 'museonaval', name: 'Museo Naval (submarino Peral original)', at: [-196.6, 241.9],
    fact: 'El submarino original de Isaac Peral, de 1888, se expone en la Sala Isaac Peral del Museo Naval.',
    source: 'https://es.wikipedia.org/wiki/Submarino_Peral' },
  // La réplica de la rotonda de Capitanes Ripoll (OpenStreetMap la llama «Maqueta Submarino Peral»); su centro es PERAL en src/peral.js.
  { id: 'peral', name: 'Submarino Peral (monumento de la rotonda)', at: [630, -776.1],
    fact: 'Esta réplica la construyeron alumnos del Instituto Politécnico de Cartagena y desde 2016 está en esta rotonda.',
    source: 'https://www.upct.es/destacados/cdestacados.php?ubicacion=alumno&id_buscar=6565' },
  { id: 'arqua', name: 'Museo de Arqueología Subacuática', building: 'w226768566',
    fact: 'El museo ARQVA, dedicado a la arqueología bajo el agua, estrenó esta sede en 2008.',
    source: 'https://es.wikipedia.org/wiki/Museo_Nacional_de_Arqueolog%C3%ADa_Subacu%C3%A1tica' },
  { id: 'castillo', name: 'Castillo de la Concepción', mark: 'Castillo de la Concepción',
    fact: 'El Castillo de la Concepción es el que aparece en el escudo de la ciudad.',
    source: 'https://es.wikipedia.org/wiki/Castillo_de_la_Concepci%C3%B3n' },
  { id: 'anfiteatro', name: 'Anfiteatro Romano y plaza de toros', building: 'w1258302849',
    fact: 'La plaza de toros se levantó en 1854 sobre las gradas del anfiteatro romano.',
    source: 'https://es.wikipedia.org/wiki/Anfiteatro_de_Cartagena' },
  { id: 'caridad', name: 'Basílica de la Caridad', building: 'w48683512',
    fact: 'Esta basílica es la sede de la Virgen de la Caridad, patrona de Cartagena.',
    source: 'https://es.wikipedia.org/wiki/Bas%C3%ADlica_de_la_Caridad_(Cartagena)' },
  { id: 'aguirre', name: 'Palacio de Aguirre', building: 'w83250587',
    fact: 'El Palacio de Aguirre es una casa modernista del arquitecto Víctor Beltrí.',
    source: 'https://es.wikipedia.org/wiki/Palacio_de_Aguirre' },
  { id: 'granhotel', name: 'Gran Hotel', building: 'w56061902',
    fact: 'El Gran Hotel muestra la influencia del modernismo vienés y francés.',
    source: 'https://turismo.cartagena.es/itinerario_modernista.asp?idioma=1' },
  { id: 'punica', name: 'Muralla Púnica', building: 'w303811415',
    fact: 'La Muralla Púnica se levantó después de que Asdrúbal fundara la ciudad, llamada Qart Hadast.',
    source: 'https://puertodeculturas.cartagena.es/ficha_muralla_punica.asp?idioma=1' },
  { id: 'ciega', name: 'Torre Ciega', building: 'w56061935',
    fact: 'La Torre Ciega es una tumba romana del siglo I antes de Cristo.',
    source: 'https://es.wikipedia.org/wiki/Torre_Ciega' },
  { id: 'augusteum', cat: 'museo', name: 'Augusteum', at: [162.6,-237.8],
    fact: 'El Augusteum acogía a los sacerdotes que rendían culto al emperador Augusto.',
    source: 'https://puertodeculturas.cartagena.es/ficha_augusteum.asp' },
  { id: 'fortuna', cat: 'museo', name: 'Casa de la Fortuna', at: [250.9,-247.1],
    fact: 'Una inscripción de bienvenida en el suelo dio nombre a esta vivienda romana.',
    source: 'https://puertodeculturas.cartagena.es/ficha_casa_fortuna.asp' },
  { id: 'refugio', cat: 'museo', name: 'Museo-Refugio de la Guerra Civil', at: [370.4,-17.4],
    fact: 'En 1937 empezaron a excavarse los refugios de la calle Gisbert bajo el cerro de la Concepción.',
    source: 'https://puertodeculturas.cartagena.es/ficha_refugios.asp' },
  { id: 'molinete', cat: 'museo', name: 'Museo Foro Romano Molinete', at: [68.5,-310],
    fact: 'El barrio del foro conserva unas termas y un santuario dedicado a la diosa Isis.',
    source: 'https://puertodeculturas.cartagena.es/ficha_barrio_foro.asp' },
];

// Dónde esperan los pasajeros (se ajusta a la calzada libre más cercana).
export const PICKUPS = [
  { id: 'heroes', name: 'la plaza de los Héroes de Cavite', at: [-67, 241] },
  { id: 'paseo', name: 'el paseo de Alfonso XII', at: [153, 234] },
  { id: 'mejico', name: 'la plaza de Méjico', at: [847, -557] },
  { id: 'espana', name: 'la plaza de España', at: [-544, -606] },
  { id: 'merced', name: 'la plaza de la Merced', at: [288, -319] },
  { id: 'rey', name: 'la plaza del Rey', at: [-292, -57] },
];

// ---------- red de calles ----------

// Las mismas calles que se pueden conducir, con los túneles y sin los accesos privados (verjas).
const privateAccess = new Set(['no', 'private', 'destination', 'delivery', 'customers', 'permit']);
export const tourRoad = (road) => (isDrivable(road) || Boolean(road.y))
  && !['service', 'pedestrian'].includes(road.k) && !privateAccess.has(road.access);

// Para elegir camino, las peatonales y pistas «cuestan» el triple: solo se usan si no hay otra cosa.
const weightOf = (road) => (road.k === 'pedestrian' || road.k === 'track' ? 3 : 1);

const cellKey = (ix, iz) => ix * 100000 + iz;

function project(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  const px = a[0] + dx * t;
  const pz = a[1] + dz * t;
  return { t, x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}

function reach(count, seed, list) {
  const seen = new Uint8Array(count);
  seen[seed] = 1;
  const queue = [seed];
  while (queue.length) {
    for (const link of list[queue.pop()]) {
      if (seen[link.to]) continue;
      seen[link.to] = 1;
      queue.push(link.to);
    }
  }
  return seen;
}

// Un nudo por vértice y respetando los sentidos únicos. Solo quedan los tramos desde los que se puede
// ir a cualquier otro y volver (la red que contiene la salida).
export function createRoadNet(world) {
  const ids = new Map();
  const nodes = [];
  const out = [];
  const back = [];
  const node = (p) => {
    const key = `${p[0]},${p[1]}`;
    if (!ids.has(key)) {
      ids.set(key, nodes.length);
      nodes.push(p);
      out.push([]);
      back.push([]);
    }
    return ids.get(key);
  };
  const all = [];
  for (const road of world.data.roads) {
    if (!tourRoad(road)) continue;
    for (let i = 1; i < road.p.length; i++) {
      const a = node(road.p[i - 1]);
      const b = node(road.p[i]);
      if (a === b) continue;
      const len = Math.hypot(nodes[b][0] - nodes[a][0], nodes[b][1] - nodes[a][1]);
      const cost = len * weightOf(road);
      const oneway = Boolean(road.o);
      all.push({ road, a, b, len, cost, oneway });
      const link = (from, to) => {
        out[from].push({ to, len, cost });
        back[to].push({ to: from, len, cost });
      };
      link(a, b);
      if (!oneway) link(b, a);
    }
  }
  const { start } = world.data;
  let seed = 0;
  let best = Infinity;
  nodes.forEach(([x, z], i) => {
    const d = Math.hypot(x - start.x, z - start.z);
    if (d < best && out[i].length && back[i].length) [best, seed] = [d, i];
  });
  const to = reach(nodes.length, seed, out);
  const from = reach(nodes.length, seed, back);
  const segments = all.filter((s) => to[s.a] && from[s.a] && to[s.b] && from[s.b]);
  const grid = new Map();
  for (const s of segments) {
    const [ax, az] = nodes[s.a];
    const [bx, bz] = nodes[s.b];
    for (let ix = Math.floor(Math.min(ax, bx) / CELL); ix <= Math.floor(Math.max(ax, bx) / CELL); ix++) {
      for (let iz = Math.floor(Math.min(az, bz) / CELL); iz <= Math.floor(Math.max(az, bz) / CELL); iz++) {
        const key = cellKey(ix, iz);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(s);
      }
    }
  }
  return { nodes, out, back, segments, grid };
}

// El tramo más cercano que cumpla `accepts`, mirando anillos de celdas cada vez mayores.
function nearestSegment(net, x, z, accepts = () => true) {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let best = null;
  for (let r = 0; r <= 15; r++) {
    for (let ix = cx - r; ix <= cx + r; ix++) {
      for (let iz = cz - r; iz <= cz + r; iz++) {
        if (Math.max(Math.abs(ix - cx), Math.abs(iz - cz)) !== r) continue;
        for (const segment of net.grid.get(cellKey(ix, iz)) ?? []) {
          if (!accepts(segment)) continue;
          const hit = project(x, z, net.nodes[segment.a], net.nodes[segment.b]);
          if (!best || hit.d < best.d) best = { ...hit, segment };
        }
      }
    }
    if (best && best.d <= r * CELL) break;
  }
  return best;
}

// Camino más corto desde cualquier nudo HASTA el punto (x, z): se calcula una vez por destino.
export function routeField(net, x, z) {
  const goal = nearestSegment(net, x, z);
  const n = net.nodes.length;
  const cost = new Float64Array(n).fill(Infinity);
  const length = new Float64Array(n).fill(Infinity);
  const next = new Int32Array(n).fill(-1);
  const heap = [];
  const push = (c, id) => {
    let i = heap.length;
    heap.push([c, id]);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= c) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = [c, id];
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let k = i * 2 + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[k][0] >= last[0]) break;
        heap[i] = heap[k];
        i = k;
      }
      heap[i] = last;
    }
    return top;
  };
  const offer = (id, c, len, via) => {
    if (c >= cost[id]) return;
    cost[id] = c;
    length[id] = len;
    next[id] = via;
    push(c, id);
  };
  if (goal) {
    const { segment, t } = goal;
    offer(segment.a, t * segment.cost, t * segment.len, -1);
    if (!segment.oneway) offer(segment.b, (1 - t) * segment.cost, (1 - t) * segment.len, -1);
  }
  while (heap.length) {
    const [c, v] = pop();
    if (c > cost[v]) continue;
    for (const link of net.back[v]) offer(link.to, c + link.cost, length[v] + link.len, v);
  }
  return { goal, cost, length, next };
}

// Ruta desde (x, z) hasta el destino del campo: metros que faltan y puntos que seguir, o null.
// `tunnel` indica que quien pregunta va por un túnel y no por la calle de encima.
export function routeFrom(net, field, x, z, tunnel = false) {
  const { goal } = field;
  if (!goal) return null;
  const here = nearestSegment(net, x, z, (s) => Boolean(s.road.y) === tunnel) ?? nearestSegment(net, x, z);
  if (!here) return null;
  const { segment, t } = here;
  const target = [goal.x, goal.z];
  const start = [here.x, here.z];
  let best = null;
  // Ya en el mismo tramo, y de cara al destino o en doble sentido.
  if (segment === goal.segment && (!segment.oneway || goal.t >= t - 1e-6)) {
    const direct = Math.abs(goal.t - t) * segment.len;
    best = { cost: Math.abs(goal.t - t) * segment.cost, distance: direct, node: -1 };
  }
  const ends = [[segment.b, 1 - t]];
  if (!segment.oneway) ends.push([segment.a, t]);
  for (const [node, part] of ends) {
    const cost = part * segment.cost + field.cost[node];
    if (cost < (best?.cost ?? Infinity)) best = { cost, distance: part * segment.len + field.length[node], node };
  }
  if (!best) return null;
  const points = [start];
  for (let node = best.node; node >= 0; node = field.next[node]) points.push(net.nodes[node]);
  points.push(target);
  return { distance: best.distance, points };
}

// Punto de la ruta `ahead` metros por delante: hacia ahí apunta la flecha.
export function aimPoint(points, ahead = 18) {
  let left = ahead;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (len >= left) return [ax + ((bx - ax) * left) / len, az + ((bz - az) * left) / len];
    left -= len;
  }
  return points.at(-1);
}

// Giro de la flecha en pantalla, en radianes y en el sentido de CSS (positivo = a la derecha).
// El rumbo del coche crece al girar a la izquierda, de ahí el signo.
export function arrowAngle(car, [x, z]) {
  const turn = Math.atan2(x - car.x, z - car.z) - car.heading;
  return -Math.atan2(Math.sin(turn), Math.cos(turn));
}

// ---------- puntos de parada ----------

// La calzada libre para el tuk-tuk más cercana a (x, z), sin puentes ni túneles.
export function snapStop(net, world, [x, z]) {
  const half = VEHICLES[VEHICLE].half;
  const options = [];
  for (const segment of net.segments) {
    if (segment.road.y || segment.road.span) continue;
    const a = net.nodes[segment.a];
    const b = net.nodes[segment.b];
    if (project(x, z, a, b).d > 140) continue;
    const parts = Math.max(1, Math.ceil(segment.len / 3));
    for (let i = 0; i <= parts; i++) {
      const px = a[0] + ((b[0] - a[0]) * i) / parts;
      const pz = a[1] + ((b[1] - a[1]) * i) / parts;
      const d = Math.hypot(px - x, pz - z);
      options.push({ x: px, z: pz, d, score: segment.road.k === 'pedestrian' || segment.road.k === 'track' ? d * 1.4 : d, angle: Math.atan2(b[0] - a[0], b[1] - a[1]), road: segment.road });
    }
  }
  options.sort((p, q) => p.score - q.score);
  return options.find((p) => !carBlocked(world, p.x, p.z, p.angle, half)) ?? null;
}

// Dónde se ponen los pasajeros: fuera de la calzada, al lado, si hay sitio.
export function kerb(world, stop) {
  let fallback = [stop.x, stop.z];
  for (let off = stop.road.w / 2 + 0.9; off <= stop.road.w / 2 + 4; off += 0.5) {
    for (const side of [1, -1]) {
      const x = stop.x - Math.cos(stop.angle) * off * side;
      const z = stop.z + Math.sin(stop.angle) * off * side;
      if (world.buildingAt(x, z) || world.heightAt(x, z) < SEA_LIMIT) continue;
      if (!world.onRoad(x, z)) return [x, z];
      if (fallback[0] === stop.x && fallback[1] === stop.z) fallback = [x, z];
    }
  }
  return fallback;
}

function centreOf(world, sight) {
  if (sight.at) return sight.at;
  if (sight.mark) {
    const mark = world.data.landmarks.find((m) => m.n === sight.mark);
    return mark && [mark.x, mark.z];
  }
  const ring = world.data.buildings.find((b) => b.id === sight.building)?.p;
  return ring && [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
}

// Paradas de monumentos y de recogida ya ajustadas a la calzada.
export function tourStops(net, world) {
  const place = (item, at) => {
    const stop = at && snapStop(net, world, at);
    return stop ? { ...item, centre: at, x: stop.x, z: stop.z, away: stop.d, angle: stop.angle, road: stop.road } : null;
  };
  return {
    sights: SIGHTS.map((s) => place(s, centreOf(world, s))).filter(Boolean),
    pickups: PICKUPS.map((p) => place(p, p.at)).filter(Boolean),
  };
}

// ---------- reloj y puntos ----------

// Segundos para el viaje: de sobra, a 4 m/s de media (el tuk-tuk llega a 12,5) más medio minuto.
export const timeLimit = (distance) => Math.ceil(30 + distance / 4);

export const fareScore = (distance, left) => 100 + Math.round(distance / 10) + Math.max(0, Math.floor(left));

const clock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---------- figuras ----------

const flat = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });

function person(shirt, seated) {
  const group = new THREE.Group();
  const add = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, flat(color));
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  const hip = seated ? 0.98 : 0.85;
  add(new THREE.BoxGeometry(0.34, 0.55, 0.22), shirt, 0, hip + 0.28, 0);
  add(new THREE.SphereGeometry(0.14, 10, 8), '#d9a77c', 0, hip + 0.72, 0);
  for (const s of [-0.1, 0.1]) {
    if (seated) add(new THREE.BoxGeometry(0.13, 0.13, 0.42), '#34405a', s, hip, 0.2);
    else add(new THREE.BoxGeometry(0.13, hip, 0.15), '#34405a', s, hip / 2, 0);
  }
  return group;
}

function beacon() {
  const group = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd966', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const solid = new THREE.MeshBasicMaterial({ color: '#ffd966' });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 14, 20, 1, true), glow);
  column.position.y = 7;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 8, 36).rotateX(Math.PI / 2), solid);
  ring.position.y = 0.2;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), solid);
  group.add(column, ring, gem);
  return { group, gem, colour(value) { glow.color.set(value); solid.color.set(value); } };
}

// ---------- panel ----------

const STYLE = `
#tours { position: fixed; left: 12px; bottom: 34px; width: 270px; max-width: calc(100% - 52px); padding: 10px 14px; border-radius: 10px; background: rgba(12, 22, 32, .85); color: #fff; font: 14px system-ui, sans-serif; }
#tours[hidden], #tours [hidden] { display: none !important; }
#tours b { display: block; color: #ffd966; }
#tours p { margin: 4px 0; }
#tours .guide { display: flex; align-items: center; gap: 10px; margin: 6px 0; font-size: 18px; font-weight: 700; }
#tours .arrow { display: inline-block; font-size: 30px; line-height: 1; color: #ffd966; }
#tours small { display: block; color: #b8c7d3; margin-bottom: 6px; }
#tours button { border: 1px solid #4a6072; border-radius: 7px; padding: 5px 10px; background: none; color: #b8c7d3; font: 12px system-ui, sans-serif; cursor: pointer; }
@media (max-width: 1060px) { #tours { bottom: 90px; } }
@media (max-width: 640px) { #tours { bottom: 104px; width: 200px; font-size: 12px; } }
/* Táctil: arriba, bajo los vehículos, para no tapar el tuk-tuk ni las flechas. */
@media (pointer: coarse) { #tours { top: 214px; bottom: auto; width: 200px; font-size: 12px; } }
`;

function createPanel(doc, onToggle) {
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(doc.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const title = el('b');
  const text = el('p');
  const arrow = el('span', { className: 'arrow', textContent: '▲' });
  const distance = el('span');
  const time = el('span');
  const guide = el('div', { className: 'guide' }, arrow, distance, time);
  const score = el('small');
  const button = el('button', { type: 'button' });
  const root = el('div', { id: 'tours', hidden: true }, title, text, guide, score, button);
  root.setAttribute('aria-live', 'off');
  button.addEventListener('click', () => { onToggle(); button.blur(); });
  doc.head.append(el('style', { textContent: STYLE }));
  doc.body.append(root);
  // Solo se toca el DOM cuando algo cambia.
  const set = (node, key, value) => { if (node[key] !== value) node[key] = value; };
  return {
    show(view) {
      set(root, 'hidden', !view);
      if (!view) return;
      for (const [node, value] of [[title, view.title], [text, view.text], [score, view.score]]) {
        set(node, 'textContent', value ?? '');
        set(node, 'hidden', !value);
      }
      set(guide, 'hidden', view.distance === undefined);
      if (view.distance !== undefined) {
        arrow.style.transform = `rotate(${view.angle.toFixed(2)}rad)`;
        set(distance, 'textContent', `${Math.round(view.distance)} m`);
        set(time, 'textContent', view.time ?? '');
      }
      set(button, 'textContent', view.button);
    },
  };
}

// ---------- recorridos ----------

// options: random, doc (null en las pruebas: sin panel ni tecla).
export function createTours(world, { random = Math.random, doc = globalThis.document } = {}) {
  const net = createRoadNet(world);
  const { sights, pickups } = tourStops(net, world);
  const fields = new Map();
  const fieldTo = (stop) => {
    if (!fields.has(stop)) fields.set(stop, routeField(net, stop.x, stop.z));
    return fields.get(stop);
  };

  // phase: 'off' apagado, 'idle' encendido sin viaje, 'pickup', 'ride', 'arrived', 'late'.
  let phase = 'off';
  let vehicle = null;
  let pickup = null;
  let sight = null;
  let route = null;
  let tripLength = 0;
  let left = 0;
  let wait = 0;
  let notice = null;
  let score = 0;
  let trips = 0;
  let earned = 0;
  let replan = 0;
  let time = 0;

  const group = new THREE.Group();
  group.name = 'recorridos';
  const mark = beacon();
  const waiting = new THREE.Group();
  const riders = new THREE.Group();
  riders.rotation.order = 'YXZ';
  for (const [i, shirt] of ['#d9663b', '#3b8ec2'].entries()) {
    const stand = person(shirt, false);
    stand.position.x = i * 0.7 - 0.35;
    waiting.add(stand);
    const seat = person(shirt, true);
    seat.position.set(i * 0.56 - 0.28, 0, -0.95);
    riders.add(seat);
  }
  group.add(mark.group, waiting, riders);
  mark.group.visible = waiting.visible = riders.visible = false;

  const ground = (x, z, tunnel = null, level) => Math.max(world.groundAt(x, z, tunnel, level), SEA_LIMIT) + LIFT;

  const target = () => (phase === 'pickup' ? pickup : phase === 'ride' ? sight : null);

  function placeMark() {
    const stop = target();
    mark.group.visible = Boolean(stop);
    waiting.visible = phase === 'pickup';
    riders.visible = phase === 'ride';
    if (!stop) return;
    mark.group.position.set(stop.x, ground(stop.x, stop.z), stop.z);
    mark.colour(phase === 'pickup' ? '#ffd966' : '#5be08a');
    if (phase === 'pickup') {
      const [x, z] = kerb(world, stop);
      waiting.position.set(x, ground(x, z), z);
      // Miran hacia la calzada.
      waiting.rotation.y = Math.atan2(stop.x - x, stop.z - z);
    }
  }

  const pickOne = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

  // El siguiente grupo espera cerca, pero no encima del tuk-tuk.
  function nextFare(car) {
    const away = (p) => Math.hypot(p.x - car.x, p.z - car.z);
    const options = pickups.filter((p) => p !== pickup && away(p) > 40);
    const near = options.filter((p) => away(p) < 900);
    pickup = near.length ? pickOne(near) : [...options].sort((a, b) => away(a) - away(b))[0] ?? pickups[0];
    const others = sights.filter((s) => s !== sight).map((s) => ({ s, d: routeFrom(net, fieldTo(s), pickup.x, pickup.z).distance }));
    const fitting = others.filter((o) => o.d >= TRIP[0] && o.d <= TRIP[1]);
    const choice = pickOne(fitting.length ? fitting : others);
    sight = choice.s;
    tripLength = choice.d;
    phase = 'pickup';
    route = null;
    replan = 0;
    placeMark();
  }

  function end(next) {
    phase = next;
    route = null;
    placeMark();
  }

  function stop() {
    end('off');
    notice = null;
    refresh();
  }

  function start() {
    if (phase !== 'off' || !pickups.length || !sights.length) return;
    if (vehicle !== null && vehicle !== VEHICLE) {
      notice = { text: 'Los recorridos turísticos se hacen en tuk-tuk (tecla 2).', left: SHOW.notice };
    } else {
      notice = null;
      phase = 'idle';
    }
    refresh();
  }

  const toggle = () => (phase === 'off' ? start() : stop());

  const tally = () => (trips ? `Puntos: ${score} · Viajes: ${trips}` : `Puntos: ${score}`);

  function view(car) {
    const off = phase === 'off';
    const button = off ? 'Recorridos turísticos (T)' : 'Terminar los recorridos (T)';
    if (notice) return { title: 'Recorridos turísticos', text: notice.text, button };
    if (vehicle !== VEHICLE) return null;
    if (off) return { button };
    const goal = target();
    const straight = goal && car ? Math.hypot(goal.x - car.x, goal.z - car.z) : Infinity;
    // Ya al lado se señala el punto mismo: quien se pasa un poco en un sentido único da marcha atrás.
    const guide = () => {
      if (straight < NEAR) return { distance: straight, angle: arrowAngle(car, [goal.x, goal.z]) };
      return route && car ? { distance: route.distance, angle: arrowAngle(car, aimPoint(route.points)) } : {};
    };
    const close = straight < REACH + 3;
    if (phase === 'pickup') return { title: 'Recoge a los pasajeros', text: close ? 'Frena a su lado para que suban.' : `Esperan en ${pickup.name}.`, ...guide(), score: tally(), button };
    if (phase === 'ride') return { title: `Destino: ${sight.name}`, text: close ? 'Frena para que bajen.' : 'Llega antes de que acabe el tiempo.', ...guide(), time: clock(left), score: tally(), button };
    if (phase === 'arrived') return { title: `¡Hemos llegado! +${earned} puntos`, text: sight.fact, score: tally(), button };
    if (phase === 'late') return { title: 'Se acabó el tiempo', text: 'Los pasajeros se bajan. Enseguida habrá otro viaje.', score: tally(), button };
    return { title: 'Recorridos turísticos', button };
  }

  let panel = null;
  let last = null;
  function refresh(car = last) {
    last = car;
    panel?.show(view(car));
  }

  if (doc) {
    panel = createPanel(doc, toggle);
    doc.addEventListener('keydown', (event) => {
      if (event.code === 'KeyT' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) toggle();
    });
  }

  function update(dt, car, id) {
    time += dt;
    const changed = id !== vehicle;
    vehicle = id;
    if (notice && (notice.left -= dt) <= 0) notice = null;
    if (id !== VEHICLE) {
      // Dejar el tuk-tuk cancela el viaje en curso; los puntos se guardan.
      if (phase !== 'off' && phase !== 'idle') {
        end('idle');
        notice = { text: 'Viaje cancelado: has dejado el tuk-tuk.', left: SHOW.notice };
      }
      refresh(car);
      return;
    }
    if (changed) notice = null;
    if (phase === 'off') {
      refresh(car);
      return;
    }
    if (phase === 'idle') nextFare(car);
    else if (phase === 'arrived' || phase === 'late') {
      if ((wait -= dt) <= 0) nextFare(car);
    }

    if (phase === 'ride') left -= dt;
    const goal = target();
    if (goal) {
      const here = !car.tunnel && Math.hypot(goal.x - car.x, goal.z - car.z) < REACH && Math.abs(car.speed) < SLOW;
      if (here && phase === 'pickup') {
        tripLength = routeFrom(net, fieldTo(sight), pickup.x, pickup.z).distance;
        left = timeLimit(tripLength);
        replan = 0;
        end('ride');
      } else if (here) {
        earned = fareScore(tripLength, left);
        score += earned;
        trips++;
        wait = SHOW.arrived;
        end('arrived');
      } else if (phase === 'ride' && left <= 0) {
        wait = SHOW.late;
        end('late');
      }
    }

    // La ruta se recalcula unas pocas veces por segundo.
    if (target() && (replan -= dt) <= 0) {
      replan = 0.25;
      route = routeFrom(net, fieldTo(target()), car.x, car.z, Boolean(car.tunnel));
    }

    if (mark.group.visible) {
      mark.gem.position.y = 5 + Math.sin(time * 3) * 0.4;
      mark.gem.rotation.y = time * 1.5;
    }
    if (riders.visible) {
      const fx = Math.sin(car.heading);
      const fz = Math.cos(car.heading);
      const at = (x, z) => ground(x, z, car.tunnel, car.level);
      const front = at(car.x + fx * 1.5, car.z + fz * 1.5);
      const rear = at(car.x - fx * 1.5, car.z - fz * 1.5);
      const side = at(car.x + fz * 0.9, car.z - fx * 0.9) - at(car.x - fz * 0.9, car.z + fx * 0.9);
      riders.position.set(car.x, (front + rear) / 2, car.z);
      riders.rotation.set(-Math.atan2(front - rear, 3), car.heading, Math.atan2(side, 1.8));
    }
    refresh(car);
  }

  // Ruta y punto de destino sobre el minimapa, que tiene el norte arriba y el coche en el centro.
  function drawMinimap(g, car, scale) {
    const goal = target();
    if (!goal) return;
    const { width, height } = g.canvas;
    const colour = phase === 'pickup' ? '#ffd966' : '#5be08a';
    const px = (x) => width / 2 + (x - car.x) * scale;
    const pz = (z) => height / 2 + (z - car.z) * scale;
    g.save();
    if (route) {
      g.strokeStyle = colour;
      g.lineWidth = 3;
      g.beginPath();
      route.points.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
      g.stroke();
    }
    // Si queda fuera, el punto se pega al borde en su dirección.
    const dx = (goal.x - car.x) * scale;
    const dz = (goal.z - car.z) * scale;
    const k = Math.min(1, (width / 2 - 11) / (Math.hypot(dx, dz) || 1));
    g.fillStyle = colour;
    g.strokeStyle = '#0c1620';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(width / 2 + dx * k, height / 2 + dz * k, 6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  return {
    group,
    update,
    start,
    stop,
    toggle,
    drawMinimap,
    net,
    sights,
    pickups,
    get phase() { return phase; },
    get active() { return phase !== 'off'; },
    get score() { return score; },
    get trips() { return trips; },
    get timeLeft() { return left; },
    get route() { return route; },
    get pickup() { return pickup; },
    get sight() { return sight; },
    // Adónde hay que ir ahora ({ x, z, name }), o null.
    get target() { return target(); },
    get message() { return view(last); },
  };
}
