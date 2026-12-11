import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyHeights, createWorld, createCar, tunnelFrame, tunnelFloor } from '../src/world.js';
import { planMarkings, laneLayout, driveOffset, matchMarks, ROAD_LIFT, PAINT_LIFT } from '../src/markings.js';
import { createTraffic, lanePoint } from '../src/traffic.js';
import { SIGN_CELLS, SPEEDS, speedType, cellOffset, signGeometry } from '../src/signs.js';

const data = JSON.parse(readFileSync(new URL('../data/cartagena.json', import.meta.url), 'utf8'));
const marks = JSON.parse(readFileSync(new URL('../data/marks.json', import.meta.url), 'utf8'));
applyHeights(data.buildings);
const world = createWorld(data);
const plan = planMarkings(world, marks, { record: true });
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// Distancia de un punto a una polilínea y desplazamiento firmado (positivo a la derecha del sentido de p).
function toAxis(x, z, pts) {
  let best = { d: Infinity, side: 0 };
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const dx = pts[i][0] - ax;
    const dz = pts[i][1] - az;
    const len = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (len * len)));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, side: ((x - px) * -dz + (z - pz) * dx) / len, dir: [dx / len, dz / len] };
  }
  return best;
}

test('el plan cabe en el presupuesto: pocas celdas y menos de 150 000 triángulos', () => {
  console.log(`marcas: ${plan.stats.tris} triángulos de pintura en ${plan.cells.size} celdas (${JSON.stringify(plan.byKind)}), ${plan.signs.length} señales, ${plan.triangles} en total`);
  assert.ok(plan.triangles < 150000, `${plan.triangles} triángulos`);
  assert.ok(plan.cells.size <= 120, `${plan.cells.size} celdas`); // el mapa ampliado suma celdas de fuera del centro (solo vías principales); se dibujan por distancia
  assert.ok(plan.stats.tris > 20000, 'casi no hay pintura');
  assert.ok(plan.signs.length > 100);
  for (const kind of ['edge', 'centre', 'lane', 'arrow', 'zebra', 'stop']) assert.ok(plan.byKind[kind] > 100, `sin ${kind}`);
  // Cada celda solo guarda posiciones, relativas a su centro: nada pesado ni por fotograma.
  for (const cell of plan.cells.values()) assert.equal(cell.pos.length % 9, 0);
});

test('toda la pintura queda dentro de su calzada', () => {
  let outside = 0;
  let worst = 0;
  let checked = 0;
  for (const quad of plan.record) {
    for (const [x, , z] of quad.v) {
      checked++;
      if (quad.path.tunnel) {
        const { s, side } = tunnelFrame(quad.path.tunnel, x, z);
        assert.ok(s > -0.01 && s < quad.path.tunnel.length + 0.01, 'pintura fuera del túnel');
        assert.ok(side > -quad.path.tunnel.half && side < quad.path.tunnel.half - quad.path.tunnel.kerb + 0.01, `pintura sobre la acera o la pared (${side})`);
        continue;
      }
      const over = toAxis(x, z, quad.path.pts).d - quad.path.road.w / 2;
      worst = Math.max(worst, over);
      if (over > 0.01) outside++;
    }
  }
  console.log(`vértices: ${checked}, fuera del ancho ${outside}, el que más ${worst.toFixed(2)} m`);
  // En una curva muy cerrada la línea a inglete sobresale unos centímetros; nunca más de 0,3 m.
  assert.ok(worst < 0.3, `pintura ${worst} m fuera de la calzada`);
  assert.ok(outside / checked < 0.001);
});

test('la pintura sigue la superficie: encima de la calzada y de nada más', () => {
  let bad = 0;
  let checked = 0;
  for (const cell of plan.cells.values()) {
    for (let i = 0; i < cell.pos.length; i += 3) {
      const x = cell.pos[i] + cell.cx;
      const y = cell.pos[i + 1];
      const z = cell.pos[i + 2] + cell.cz;
      if (world.tunnels.some((t) => { const f = tunnelFrame(t, x, z); return f.s > -0.5 && f.s < t.length + 0.5 && Math.abs(f.side) < t.half + 0.1; })) continue;
      checked++;
      const expected = world.groundAt(x, z, null, y - 0.3) + ROAD_LIFT + PAINT_LIFT;
      if (Math.abs(y - expected) > 0.06) bad++;
    }
  }
  console.log(`alturas comprobadas: ${checked}, desviadas ${bad}`);
  assert.ok(checked > 100000);
  assert.ok(bad / checked < 0.001, `${bad} vértices no siguen la superficie`);
});

test('en los túneles la pintura va a la altura de su suelo y la de Gisbert no pisa la acera', () => {
  const gisbert = plan.tunnels.find((p) => p.road.n === 'Calle Gisbert');
  const cala = plan.tunnels.find((p) => p.road.n === 'Túnel de Cala Cortina');
  assert.ok(gisbert && cala, 'faltan los túneles');
  for (const path of [gisbert, cala]) {
    const quads = plan.record.filter((q) => q.path === path);
    assert.ok(quads.length > 10, `${path.road.n}: ${quads.length} cuadriláteros`);
    for (const q of quads) {
      for (const [x, y, z] of q.v) {
        const { s } = tunnelFrame(path.tunnel, x, z);
        assert.ok(Math.abs(y - tunnelFloor(path.tunnel, s)) < 0.01, `${path.road.n}: y ${y} frente a ${tunnelFloor(path.tunnel, s)}`);
      }
    }
    assert.ok(plan.lines.some((l) => l.kind === 'centre' && l.road.n === path.road.n) || quads.some((q) => q.kind === 'centre'), `${path.road.n} sin línea central`);
  }
});

test('carriles: un solo cálculo para la pintura y el tráfico', () => {
  const two = laneLayout({ w: 6, k: 'residential' });
  assert.equal(two.centre, true);
  assert.equal(two.oneWay, false);
  assert.equal(two.drive, 1.5);
  const narrow = laneLayout({ w: 4, k: 'living_street' });
  assert.equal(narrow.centre, false);
  assert.equal(narrow.drive, 1);
  const calle = laneLayout({ w: 6, k: 'residential', o: 1 });
  assert.equal(calle.n, 1);
  assert.equal(calle.centre, false);
  assert.equal(calle.drive, 0.75);
  const avenue = laneLayout({ w: 10, k: 'primary', o: 1 });
  assert.equal(avenue.n, 3);
  assert.equal(avenue.dividers.length, 2);
  assert.ok(avenue.centres.every((c) => avenue.dividers.every((d) => Math.abs(c - d) > 1.4)), 'un carril pisa su raya');
  assert.equal(avenue.drive, avenue.centres[1]);
  const big = laneLayout({ w: 12, k: 'trunk' });
  assert.equal(big.double, true);
  assert.ok(big.drive > 3 && big.drive < 6);
  assert.equal(driveOffset({ w: 8, k: 'tertiary', o: 1 }), laneLayout({ w: 8, k: 'tertiary', o: 1 }).centres[1]);
});

test('el número de carriles señalizado tiene prioridad sobre la anchura', () => {
  const one = laneLayout({ w: 8.4, k: 'secondary', o: 1, lanes: 1 });
  assert.deepEqual(one.centres, [0]);
  assert.equal(one.dividers.length, 0);
  const two = laneLayout({ w: 10, k: 'secondary', o: 1, lanes: 2 });
  assert.equal(two.centres.length, 2);
  assert.equal(two.dividers.length, 1);
  const narrow = laneLayout({ w: 6, k: 'residential', lanes: 1 });
  assert.equal(narrow.n, 1);
  assert.equal(narrow.centre, false);
  const asym = laneLayout({ w: 10, k: 'secondary', lanes: 3, lanesForward: 2 });
  assert.ok(asym.separators[0] < 0 && asym.dividers[0] > 0);
  assert.ok(asym.drive > asym.dividers[0] && -asym.drive < asym.separators[0]);
  const shared = laneLayout({ w: 10, k: 'secondary', lanes: 3, lanesBothWays: 1 });
  assert.ok(shared.separators[0] < 0 && shared.separators[1] > 0);
  assert.equal(shared.dividers.length, 0);
});

test('doble sentido con anchura para dos carriles lleva línea central; el sentido único, ninguna', () => {
  const twoWay = plan.paths.filter((p) => plan.info.has(p.road) && !p.road.o && p.road.w >= 5.5 && p.len > 30 && !p.attr?.m && !p.ring);
  assert.ok(twoWay.length > 60);
  const marked = twoWay.filter((p) => { const i = plan.info.get(p.road); return i && (i.centre > 0 || i.solid > 0); });
  console.log(`doble sentido con línea central: ${marked.length}/${twoWay.length}`);
  assert.ok(marked.length / twoWay.length > 0.9, 'faltan líneas centrales');
  assert.ok(plan.lines.filter((l) => l.kind === 'centre').length > 300);
  assert.equal(plan.lines.filter((l) => l.kind === 'centre' && l.road.o).length, 0, 'línea central en un sentido único');
  // Las estrechas y las que OSM dice que no llevan marcas, tampoco.
  assert.equal(plan.lines.filter((l) => l.kind === 'centre' && l.road.w < 5.5).length, 0);
  const bare = plan.paths.filter((p) => p.attr?.m && plan.info.has(p.road));
  assert.ok(bare.length > 20);
  assert.ok(bare.every((p) => { const i = plan.info.get(p.road); return i.centre + i.solid + i.edge + i.lane === 0; }), 'pintura en una calle sin marcas');
});

test('las líneas de borde van en primary, secondary, tertiary, trunk y motorway, y en las demás no', () => {
  const edged = new Set(plan.lines.filter((l) => l.kind === 'edge').map((l) => l.road.k));
  assert.ok(['primary', 'secondary', 'tertiary', 'motorway'].every((k) => edged.has(k)), [...edged].join());
  assert.ok(!edged.has('residential') && !edged.has('living_street'));
  assert.ok([...edged].every((k) => /^(motorway|trunk|primary|secondary|tertiary)(_link)?$/.test(k)), [...edged].join());
});

test('las líneas se cortan en los cruces y no pisan la calzada de la otra calle', () => {
  // Ninguna línea de una calle secundaria llega hasta el eje de otra más importante que la cruce.
  let crossed = 0;
  for (const line of plan.lines.filter((l) => l.kind === 'centre')) {
    const path = plan.paths.find((p) => p.road === line.road);
    if (!path) continue;
    for (const end of [0, 1]) {
      const node = plan.nodes.get(`${path.pts[end ? path.pts.length - 1 : 0]}`);
      // Solo donde la calle choca contra otra de mayor rango; entre tramos de una misma calle la línea sigue.
      if (!node?.dominant || node.dominant[0].path === path || node.degree < 3 || node.dominant[0].path.rank <= path.rank) continue;
      const reach = end ? path.len - line.s1 : line.s0;
      if (path.road.w >= 5.5 && line.s0 < 1 === !end && reach < node.dominant[0].path.road.w / 2 - 0.1) crossed++;
    }
  }
  assert.equal(crossed, 0, `${crossed} líneas entran en la calzada principal`);
});

test('el sentido único tiene flechas, y señalan hacia donde se circula', () => {
  assert.ok(plan.arrows.length > 500, `${plan.arrows.length} flechas`);
  for (const arrow of plan.arrows) {
    assert.equal(arrow.road.o, 1, 'flecha en una calle de doble sentido');
    // Dirección real de la calle (la de sus puntos en orden) en ese lugar.
    const { dir } = toAxis(arrow.x, arrow.z, arrow.road.p);
    const forward = [arrow.tip[0] - arrow.tail[0], arrow.tip[2] - arrow.tail[2]];
    const len = Math.hypot(...forward);
    assert.ok((forward[0] * dir[0] + forward[1] * dir[1]) / len > 0.9, `flecha en ${arrow.road.n ?? arrow.road.k} apunta al revés`);
    // En el carril por donde circulan los coches: el de driveOffset, o alguno de los de una calle ancha.
    assert.ok(laneLayout(arrow.road).centres.includes(arrow.off));
  }
  const oneWays = plan.paths.filter((p) => p.road.o && !p.road.b && p.len >= 45 && !p.ring && Math.hypot(...p.pts[0]) < 600);
  const withArrows = oneWays.filter((p) => plan.info.get(p.road).arrows > 0);
  console.log(`sentido único con flechas: ${withArrows.length}/${oneWays.length}`);
  assert.ok(withArrows.length / oneWays.length > 0.8);
  // Las dobles (de los dos lados) y las de un carril tienen algún carril que coincide con el de los coches.
  for (const p of withArrows) assert.ok(plan.arrows.some((a) => a.road === p.road && Math.abs(a.off - driveOffset(p.road)) < 1e-9 || laneLayout(p.road).n > 2));
});

test('las rotondas llevan flechas y solo separan los carriles documentados', () => {
  const rings = plan.paths.filter((p) => p.ring);
  assert.ok(rings.length > 20, `${rings.length} tramos de rotonda`);
  const arrows = plan.arrows.filter((a) => a.ring);
  assert.ok(arrows.length >= 20, `${arrows.length} flechas en rotondas`);
  const ringRoads = new Set(rings.map((path) => path.road));
  const lines = plan.lines.filter((l) => ringRoads.has(l.road) && l.kind !== 'stop');
  assert.ok(lines.length > 0);
  assert.ok(lines.every((l) => l.kind === 'lane' && (l.road.lanes ?? l.road.lanesForward) > 1));
  const mexico = rings.filter((path) => path.road.n === 'Plaza de Méjico');
  assert.equal(mexico.length, 5);
  assert.ok(mexico.every((path) => path.road.o && laneLayout(path.road).n === 2));
  assert.ok(lines.some((line) => line.road.n === 'Plaza de Méjico'));
  const peral = rings.find((path) => String(path.road.p[0]) === '619.9,-759.2');
  assert.ok(peral?.road.o && laneLayout(peral.road).n === 3);
  assert.ok(lines.some((line) => line.road === peral.road));
});

test('Calle Real mantiene una calzada de un carril por cada sentido junto a Capitanía', () => {
  const harbour = data.roads.find((road) => road.n === 'Calle Real' && String(road.p.at(-1)) === '-321.1,-91.3');
  const inland = data.roads.find((road) => road.n === 'Calle Real' && String(road.p[0]) === '-304.2,-55.3');
  assert.ok(harbour?.o && inland?.o);
  assert.ok(harbour.p[0][1] < harbour.p.at(-1)[1] && inland.p[0][1] > inland.p.at(-1)[1]);
  assert.deepEqual(laneLayout(harbour).centres, [0]);
  assert.deepEqual(laneLayout(inland).centres, [0]);
});

test('pasos de peatones y líneas de detención: dentro de la calle y del lado de quien entra', () => {
  const osm = plan.zebras.filter((z) => z.source === 'osm');
  const heuristic = plan.zebras.filter((z) => z.source === 'heuristic');
  console.log(`cebras: ${osm.length} de OSM y ${heuristic.length} puestas a falta de datos; ${plan.stops.length} líneas de detención`);
  assert.ok(osm.length > 150 && heuristic.length > 30);
  for (const zebra of plan.zebras) {
    const { d } = toAxis(zebra.x, zebra.z, zebra.path.road.p);
    assert.ok(d < 0.1, `paso a ${d} m del eje`);
    assert.ok(zebra.s > zebra.depth / 2 && zebra.s < zebra.path.len - zebra.depth / 2);
  }
  assert.ok(plan.stops.length > 60);
  const types = new Set(plan.stops.map((s) => s.type));
  assert.ok(types.has('ceda') && types.has('stop'), [...types].join());
  for (const item of plan.stops) {
    const quads = plan.record.filter((q) => q.kind === 'stop' && q.path === item.path);
    assert.ok(quads.length > 0);
    // Los vértices de la línea de ese cruce que quedan junto a su posición: a la derecha de quien llega.
    const near = quads.filter((q) => q.v.every(([x, , z]) => Math.hypot(x - item.node.x, z - item.node.z) < item.stopD + 1));
    for (const q of near) {
      for (const [x, , z] of q.v) {
        const { side } = toAxis(x, z, item.path.road.p);
        if (!item.path.road.o) assert.ok(side * item.toward > -0.2, `línea de detención en el carril contrario (${side})`);
      }
    }
    // Nada de pintura central dentro de la zona de detención.
    assert.ok(item.stopD >= 2 && item.stopD < 30);
  }
});

test('las señales no están sobre la calzada ni dentro de un edificio ni a la deriva', () => {
  const kinds = {};
  for (const sign of plan.signs) {
    kinds[sign.type] = (kinds[sign.type] ?? 0) + 1;
    assert.ok(SIGN_CELLS.includes(sign.type));
    assert.equal(world.onRoad(sign.x, sign.z), false, `${sign.type} sobre la calzada`);
    assert.equal(world.buildingAt(sign.x, sign.z), undefined, `${sign.type} dentro de un edificio`);
    assert.ok(Math.abs(sign.y - world.heightAt(sign.x, sign.z)) < 1.4, `${sign.type} a ${sign.y} con suelo en ${world.heightAt(sign.x, sign.z)}`);
    assert.ok(world.tunnels.every((t) => { const f = tunnelFrame(t, sign.x, sign.z); return !(f.s > -4 && f.s < t.length + 4 && Math.abs(f.side) < t.half + 3); }), 'señal en un túnel');
    // Pegada a su calle, al lado.
    const near = world.nearestRoad(sign.x, sign.z, 2);
    assert.ok(near.d < near.road.w / 2 + 3, `${sign.type} lejos de toda calle`);
  }
  console.log('señales:', JSON.stringify(kinds));
  for (const type of ['stop', 'ceda', 'prohibida', 'peatones', 'zona']) assert.ok(kinds[type] > 0, `sin ${type}`);
  assert.ok(Object.keys(kinds).some((k) => /^v\d+$/.test(k)));
  assert.ok(kinds.obligatoria + kinds.sentidoUnico > 0);
});

test('dirección prohibida solo a la salida de los sentidos únicos, mirando hacia el cruce', () => {
  const list = plan.signs.filter((s) => s.type === 'prohibida');
  assert.ok(list.length > 5);
  for (const sign of list) {
    const { road } = sign;
    assert.equal(road.o, 1);
    const { dir, d } = toAxis(sign.x, sign.z, road.p);
    // La placa mira en el sentido de p: la ve quien entra al revés, que viene del final.
    const normal = [Math.sin(sign.angle), Math.cos(sign.angle)];
    assert.ok(normal[0] * dir[0] + normal[1] * dir[1] > 0.9, 'la señal no mira a quien entra al revés');
    // Cerca del final de la calle, no del principio.
    const end = road.p.at(-1);
    const start = road.p[0];
    assert.ok(Math.hypot(sign.x - end[0], sign.z - end[1]) < Math.hypot(sign.x - start[0], sign.z - start[1]), 'prohibida en la entrada');
    assert.ok(d < road.w / 2 + 1.5);
  }
  // Las de entrada (obligatoria / sentido único) miran contra p, a quien llega por donde se debe.
  for (const sign of plan.signs.filter((s) => s.type === 'obligatoria' || s.type === 'sentidoUnico')) {
    const { dir } = toAxis(sign.x, sign.z, sign.road.p);
    assert.ok(Math.sin(sign.angle) * dir[0] + Math.cos(sign.angle) * dir[1] < -0.9);
  }
});

test('stop y ceda miran a quien llega y los pasos de peatones tienen su señal', () => {
  let checked = 0;
  for (const item of plan.stops) {
    // Su señal es la que queda a la derecha de quien llega.
    const sign = plan.signs.find((s) => s.road === item.path.road && s.type === item.type && Math.hypot(s.x - item.node.x, s.z - item.node.z) < item.stopD + 3
      && toAxis(s.x, s.z, item.path.road.p).side * item.toward > 0);
    if (!sign) continue;
    checked++;
    const { dir } = toAxis(sign.x, sign.z, item.path.road.p);
    // Quien llega va en el sentido de item.toward respecto a p: la placa mira al revés.
    assert.ok((Math.sin(sign.angle) * dir[0] + Math.cos(sign.angle) * dir[1]) * item.toward < -0.9, 'la placa de stop da la espalda a quien llega');
  }
  assert.ok(checked > 30, `${checked} señales de stop o ceda comprobadas`);
  const withSign = plan.zebras.filter((z) => plan.signs.some((s) => s.type === 'peatones' && Math.hypot(s.x - z.x, s.z - z.z) < 8));
  assert.ok(withSign.length > 50, `${withSign.length} pasos con señal`);
});

test('límites de velocidad: los de OSM donde los hay y 30 o 50 donde no', () => {
  const speeds = plan.signs.filter((s) => /^v\d+$/.test(s.type));
  assert.ok(speeds.length > 10);
  assert.ok(speeds.every((s) => SPEEDS.includes(Number(s.type.slice(1)))));
  assert.equal(speedType(33), 'v30');
  assert.equal(speedType(120), 'v100');
  const byRoad = (road) => plan.paths.find((p) => p.road === road);
  for (const sign of speeds) {
    const path = byRoad(sign.road);
    assert.equal(sign.type, speedType(path.speed));
    if (!path.attr?.s) assert.ok(path.speed === (path.road.w < 5.5 ? 30 : 50) || path.road.k.startsWith('motorway') || path.road.k.startsWith('trunk') || path.road.k === 'living_street', `${path.road.k} ${path.speed}`);
  }
  assert.ok(speeds.some((s) => byRoad(s.road).attr?.s), 'ninguna usa el límite de OSM');
});

test('los datos de OSM se emparejan con las calles del juego', () => {
  const matched = matchMarks(data.roads, marks);
  console.log(`calles de OSM con datos: ${marks.ways.length}; emparejadas ${matched.size}`);
  assert.ok(matched.size >= marks.ways.length * 0.85, `solo ${matched.size} de ${marks.ways.length}`);
  const primary = data.roads.filter((r) => r.k === 'primary' || r.k === 'secondary');
  assert.ok(primary.filter((r) => matched.get(r)?.s).length > 30, 'pocas principales con límite');
  // Con límite 30 en OSM, el juego pone 30.
  const thirty = [...matched.entries()].filter(([, w]) => w.s === 30 && w.k === 'residential').length;
  assert.ok(thirty > 20);
  assert.equal(matchMarks(data.roads, null).size, 0);
});

test('nodos de OSM: un paso cartografiado en un punto y un stop forzado se respetan', () => {
  // Una calle de doble sentido larga y recta, lejos de cruces, y un cruce con una principal.
  const path = plan.paths.find((p) => !p.road.o && p.road.w >= 6 && p.len > 60 && p.zebras.length === 0 && p.road.p.length === 2 && p.gaps.length === 0);
  assert.ok(path);
  const mid = [(path.pts[0][0] + path.pts[1][0]) / 2, (path.pts[0][1] + path.pts[1][1]) / 2].map((v) => Math.round(v * 10) / 10);
  const synthetic = planMarkings(world, { ...marks, nodes: [[...mid, 'z']] });
  assert.equal(synthetic.zebras.filter((z) => z.source === 'osm').length, plan.zebras.filter((z) => z.source === 'osm').length + 1);
  const item = plan.stops.find((s) => s.type === 'ceda');
  const forced = planMarkings(world, { ...marks, nodes: [[item.node.x, item.node.z, 'S']] });
  assert.equal(forced.stops.find((s) => s.node.key === item.node.key && s.path.road === item.path.road)?.type, 'stop');
});

test('las señales: atlas, casillas y geometría', () => {
  assert.equal(SIGN_CELLS.length, 16);
  const cell = (type) => cellOffset(type).map((v) => v + 0);
  assert.deepEqual(cell('metal'), [0, 0]);
  assert.deepEqual(cell('stop'), [0.25, 0]);
  assert.deepEqual(cell('v20'), [0, -0.5]);
  assert.throws(() => cellOffset('nada'));
  const geometry = signGeometry();
  assert.ok(geometry.attributes.position.count / 3 <= 20);
  const plate = Array.from({ length: geometry.attributes.position.count }, (_, i) => geometry.attributes.onPlate.getX(i));
  assert.equal(plate.filter(Boolean).length, 6);
});

test('el tráfico circula por su derecha y por el centro de su carril, como pinta markings.js', () => {
  const traffic = createTraffic(world, { random: seeded(21), max: 40 });
  const player = createCar(data.start);
  player.level = 1000;
  let samples = 0;
  let wrongSide = 0;
  let offLane = 0;
  let straddle = 0;
  let wrongWay = 0;
  for (let frame = 0; frame < 60 * 45; frame++) {
    traffic.update(1 / 60, player);
    if (frame % 15) continue;
    for (const car of traffic.cars) {
      if (!car.active || !car.edge || car.prevEdge || car.next.edge === null) continue;
      if (car.s < 9 || car.s > car.edge.len - 9) continue;
      const { road } = car.edge;
      const { side, dir } = toAxis(car.x, car.z, car.edge.pts);
      samples++;
      // El carril por donde va, desde el eje y en el sentido de p.
      const lane = side * car.dir;
      const heading = [Math.sin(car.heading), Math.cos(car.heading)];
      if (heading[0] * dir[0] * car.dir + heading[1] * dir[1] * car.dir < 0.5) wrongWay++;
      if (car.edge.oneway && car.dir !== 1) wrongWay++;
      // En doble sentido, por la derecha del eje; en sentido único el carril puede ser el del medio.
      if (!car.edge.oneway && lane < 0.3) wrongSide++;
      if (Math.abs(lane - driveOffset(road)) > 0.6) offLane++;
      // Ni a caballo de una raya de carril ni de la central.
      const lines = [...laneLayout(road).dividers, ...(laneLayout(road).centre ? [0] : [])];
      if (lines.some((o) => Math.abs(side - o * car.dir) < 0.5)) straddle++;
    }
  }
  console.log(`tráfico: ${samples} muestras; lado contrario ${wrongSide}, fuera de su carril ${offLane}, sobre una raya ${straddle}, contramano ${wrongWay}`);
  assert.ok(samples > 150, `${samples} muestras`);
  assert.equal(wrongWay, 0, 'un coche circula en sentido contrario');
  assert.ok(wrongSide / samples < 0.02, `${wrongSide} coches por la izquierda`);
  assert.ok(offLane / samples < 0.05, `${offLane} fuera de su carril`);
  assert.ok(straddle / samples < 0.02, `${straddle} sobre una raya`);
});

test('el carril del tráfico en doble sentido queda a la derecha del eje en los dos sentidos de marcha', () => {
  const traffic = createTraffic(world, { spawn: false });
  const edge = traffic.graph.edges.find((e) => !e.oneway && !e.road.b && e.len > 40 && e.road.k === 'residential' && traffic.usable(e));
  assert.ok(edge);
  for (const dir of [1, -1]) {
    const at = lanePoint(edge, dir, 20, driveOffset(edge.road), {});
    const ahead = lanePoint(edge, dir, 21, driveOffset(edge.road), {});
    const axis = lanePoint(edge, dir, 20, 0, {});
    const forward = [ahead.x - at.x, ahead.z - at.z];
    const right = [-forward[1], forward[0]];
    assert.ok((at.x - axis.x) * right[0] + (at.z - axis.z) * right[1] > 1, `no va por la derecha en el sentido ${dir}`);
  }
});
