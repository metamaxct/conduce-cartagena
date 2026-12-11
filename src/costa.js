import * as THREE from '../vendor/three.module.js';
import { pointInRing } from './world.js';
import { beam, box, cap, edgesOf, frame, lathe, mesher, noise, quad, shade } from './landmarks-kit.js';
import { drawSign } from './elevations.js';
import { BASINS, CORTINA_PALMS, CORTINA_SAND, CORTINA_SHORE, CORTINA_WALK, CURRA_ROCK_EDGE, DECKS } from './costa-plan.js';

const STONE = '#beb2a0';
const METAL = '#46494a';
const APPROACH = [[877.8, 2008.8], [889.2, 2025.5], [882.9, 2036.2]];

function bounded(p) {
  const xs = p.map(([x]) => x), zs = p.map(([, z]) => z);
  return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}
const inside = ({ p, x0, x1, z0, z1 }, x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && pointInRing(x, z, p);
const decks = DECKS.map((part) => ({ ...bounded(part.p), ...part }));
const basins = BASINS.map(bounded);
const quayAt = (x, z) => decks.find((p) => inside(p, x, z));
export const basinAt = (x, z) => basins.some((p) => inside(p, x, z)) && !quayAt(x, z);

export function coastGround(x, z, ground) {
  const quay = quayAt(x, z);
  if (quay) return Math.max(ground, quay.y);
  if (basinAt(x, z)) return Math.min(ground, -1.7);
  return ground;
}

function shapeCalaShore(grid) {
  const { x0, z0, nx, nz, step, h } = grid;
  const minX = Math.ceil((797 - x0) / step), maxX = Math.floor((930 - x0) / step);
  const minZ = Math.ceil((2018 - z0) / step), maxZ = Math.min(nz - 1, Math.floor((2145 - z0) / step));
  const water = [...CORTINA_SHORE, [886,2155], [770,2155], [770,2094]];
  for (let iz = minZ; iz <= maxZ; iz++) for (let ix = minX; ix <= maxX && ix < nx; ix++) {
    const x = x0 + ix * step, z = z0 + iz * step;
    let distance = Infinity;
    for (let i = 1; i < CORTINA_SHORE.length; i++) {
      const [ax, az] = CORTINA_SHORE[i - 1], [bx, bz] = CORTINA_SHORE[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      distance = Math.min(distance, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
    if (distance > 14) continue;
    const i = iz * nx + ix;
    const wet = pointInRing(x, z, water);
    const measured = wet ? Math.min(h[i], -7) : Math.max(h[i], 4);
    const profile = distance * (wet ? -1.05 : 1.15);
    const blend = Math.min(1, Math.max(0, (distance - 6) / 8));
    h[i] = Math.round(profile * (1 - blend) + measured * blend);
    if (!h[i]) h[i] = wet ? -1 : 1;
  }
}

export function prepareCoast({ terrain, far, roads, areas }) {
  const { x0, z0, nx, nz, step, h } = terrain;
  for (const basin of basins) {
    const minX = Math.max(0, Math.ceil((basin.x0 - x0) / step)), maxX = Math.min(nx - 1, Math.floor((basin.x1 - x0) / step));
    const minZ = Math.max(0, Math.ceil((basin.z0 - z0) / step)), maxZ = Math.min(nz - 1, Math.floor((basin.z1 - z0) / step));
    for (let iz = minZ; iz <= maxZ; iz++) for (let ix = minX; ix <= maxX; ix++) {
      if (basinAt(x0 + ix * step, z0 + iz * step)) h[iz * nx + ix] = Math.min(h[iz * nx + ix], -26);
    }
  }
  shapeCalaShore(terrain);
  if (far) shapeCalaShore(far);
  // El tramo final se une al último vértice de la carretera original.
  const end = roads.find((r) => r.k === 'tertiary' && r.p.at(-1)[0] === 977.1 && r.p.at(-1)[1] === 2100.9);
  const next = roads.find((r) => r.k === 'tertiary' && r.p[0][0] === 978.2 && r.p[0][1] === 2102.8);
  if (end && next) next.p[0] = end.p.at(-1);
  const sand = areas.find((a) => a.k === 'beach' && a.p.some(([x,z]) => x > 803 && x < 824 && z > 2034 && z < 2048));
  if (sand) sand.p = CORTINA_SAND;
}

function follow(mesh, path, each) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.02) continue;
    const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    each(frame(a, u, [u[1], -u[0]]), length, mesh, i - 1);
  }
}

function harbourSlab(m, world, { p, y, color }) {
  cap(m, p, y + 0.045, color);
  for (const { f, len } of edgesOf(p)) {
    box(m, f, 0, len, y - 0.23, y + 0.06, -0.20, 0.035, '#bdb6a8');
    const mid = f.at(len / 2, 0, 0.4);
    if (world.heightAt(mid[0], mid[2]) > 0.45) continue;
    box(m, f, 0, len, -0.6, y - 0.23, -0.18, 0, '#888477');
    for (let s = 1; s < len - 0.6; s += 3.2) {
      box(m, f, s - 0.011, s + 0.011, Math.max(-0.2, y - 1.65), y - 0.25, 0, 0.012, '#777467');
    }
  }
}

function bollards(m, world, path, pitch = 16) {
  follow(m, path, (f, len) => {
    const n = Math.floor(len / pitch);
    for (let i = 0; i < n; i++) {
      const s = len * (i + 0.5) / n;
      const [x, , z] = f.at(s, 0, -0.62);
      const y = world.heightAt(x, z) + 0.045;
      if (y < 0.5) continue;
      lathe(m, x, z, [[0.28,y],[0.28,y+0.07],[0.17,y+0.11],[0.16,y+0.32],[0.23,y+0.42],[0,y+0.47]], 9, METAL);
    }
  });
}

function quayHardware(m, world) {
  bollards(m, world, [[225.2,1157.7],[826.1,1176.1]], 19);
  bollards(m, world, [[-39,439],[-12.4,446.2],[60.4,456.3],[145,457],[207.7,455.9]], 13);
  bollards(m, world, [[700.6,278.3],[805.1,273],[805.3,290],[875,346]], 12);
  bollards(m, world, [[831.4,410.5],[1002.4,754.4]], 20);
  follow(m, [[230,303],[233,456],[235,484]], (f, len) => {
    for (let s = 4; s < len - 2; s += 11) {
      const [x,,z] = f.at(s, 0, -0.61);
      const y = world.heightAt(x,z);
      box(m, f,s-0.14,s+0.14,y,y+0.83,-0.75,-0.48,'#d7dcdb');
      box(m, f,s-0.08,s+0.08,y+0.56,y+0.74,-0.47,-0.45,'#4e6d80');
    }
  });
  follow(m, [[236,483],[298,482],[506,476],[631,473]], (f, len) => {
    for (let s = 4; s < len - 1; s += 12) {
      const [x,,z]=f.at(s,0,-0.65);
      const y = world.heightAt(x,z);
      box(m, f,s-0.13,s+0.13,y,y+0.8,-0.76,-0.56,'#bfc4bc');
      box(m, f,s-0.58,s+0.58,y+0.68,y+0.79,-0.71,-0.63,METAL);
    }
  });
  // Defensas de goma en el cantil de servicio de La Curra.
  follow(m, [[225.2,1157.7],[826.1,1176.1]], (f, len) => {
    for (let s = 8; s < len - 2; s += 12.5) {
      box(m, f,s-0.42,s+0.42,0.28,1.53,0.02,0.32,'#393c3a');
    }
  });
}

function rocks(m, world, path, width, spacing, tones) {
  follow(m, path, (f, len, _, k) => {
    for (let s = 0.6; s < len; s += spacing) for (let row = 0; row < width; row++) {
      const seed = s + row * 73 + k * 91;
      const [x,,z]=f.at(s + noise(seed,2) * spacing * 0.55,0, row * 1.36 - 0.1);
      const y = Math.max(-0.16, world.heightAt(x,z) - 0.19);
      const size = 0.45 + noise(seed,11) * 0.95;
      const ring = Array.from({ length: 5 }, (_, i) => {
        const a = i * Math.PI * 0.4 + noise(seed,10);
        const r = size * (0.73 + noise(i,seed) * 0.54);
        return [x + Math.cos(a) * r,y + noise(i,seed+7) * 0.22,z + Math.sin(a) * r];
      });
      const tip=[x + size * 0.12,y + size * 0.78,z - size * 0.21];
      for (let i=0;i<5;i++) m.tri(ring[i],ring[(i+1)%5],tip,tones[(i+row+Math.floor(seed))%tones.length]);
    }
  });
}

function craneSanson(m, group, world) {
  // La pluma expuesta conserva el pie de 12,9 por 8,1 m cartografiado en el centro de la rotonda.
  const f = frame([1341.6,591.5], [0.281,-0.959], [-0.959,-0.281]);
  const y = world.heightAt(1341.6,591.5);
  box(m, f,-7,7,y-0.25,y+0.47,-4.65,4.65,'#a6a69e');
  const levels = [[0,0,5.75,3.8],[5.3,0.6,5.05,3.4],[10.9,1.45,4.3,3.0],[16.8,2.52,3.5,2.53],
    [22.9,3.75,2.69,2.03],[29.1,5.2,1.7,1.55],[34.4,6.51,0.9,1.05],[35.2,6.65,0.77,0.82]];
  const vertex = (level, a, b) => {
    const [rise, offset, half, breadth] = levels[level];
    return f.at(offset + a * half, y + rise + 0.52, b * breadth);
  };
  const steel = '#8d9496', brace = '#687478';
  for (let j = 1; j < levels.length; j++) {
    for (const a of [-1,1]) for (const b of [-1,1]) {
      const here = vertex(j,a,b), below=vertex(j-1,a,b);
      beam(m, below, here, 0.23 - j * 0.015, steel);
      beam(m, here, vertex(j,-a,b), 0.105, steel);
      beam(m, below, vertex(j,-a,b), 0.105, brace);
      beam(m, below, vertex(j,a,-b), 0.095, brace);
      if (a === 1) beam(m, here, vertex(j,a,-b), 0.104, steel);
    }
  }
  const [hx,,hz] = f.at(7.7, 0, 0.3);
  beam(m, f.at(7.7,y+35.5,0.3), [hx,y+24.7,hz], 0.043, '#4b5051');
  box(m, f,7.44,7.96,y+24.05,y+24.8,0.10,0.50,'#656968');
  const plate = frame([1331.1,606.3], [0.83,0.558], [-0.558,0.83]);
  const base = world.heightAt(1331.1,606.3);
  box(m, plate, -3.1,3.1,base-0.12,base+1.24,-0.32,0.28,'#8a6546');
  drawSign(group, plate, 0, base+0.80, 5.85, 'GRÚA SANSÓN', '#f1ded1', { height: 0.48, depth: 0.3 });
  const names = ['QART HADASHT','CARTHAGO NOVA','CARTHAGO SPARTARIA','QARTAYANNAT AL-HALFA','CARTAGENA'];
  for (const [i,name] of names.entries()) {
    const a = 0.55 + i * Math.PI * 0.4;
    const x=1344.8 + 23.8 * Math.cos(a), z=575.9 + 23.8 * Math.sin(a);
    const p = frame([x,z], [-Math.sin(a),Math.cos(a)], [Math.cos(a),Math.sin(a)]);
    const y0=world.heightAt(x,z);
    box(m, p,-4.2,4.2,y0-0.12,y0+0.82,-0.24,0.24,'#896042');
    drawSign(group,p,0,y0+0.46,7.9,name,'#f1debe',{height:0.31,depth:0.26});
  }
  world.addObstacle(1341.6,591.5,7.4);
}

function santaPort(m, world) {
  // Almacenes apilados detrás de la línea de muelle de contenedores.
  const f = frame([908,461], [0.50,0.866], [0.866,-0.50]);
  const colors = ['#8f5e4d','#a17b54','#827e6c','#466e7b','#8b8b83','#63564f'];
  for (let row=0; row<5; row++) for (let i=0; i<10; i++) {
    if (noise(row+1,i+5)<0.25) continue;
    const s=i*14.2+noise(i,row)*1.1, t=row*8.15;
    const [x,,z]=f.at(s,0,t);
    if (world.heightAt(x,z)<0.4 || world.onRoad(x,z)) continue;
    const y=world.heightAt(x,z);
    const layers=1+Math.floor(noise(i+19,row+17)*3);
    for (let k=0;k<layers;k++) {
      const b=y+k*2.52;
      box(m,f,s-5.8,s+5.8,b,b+2.52,t-1.18,t+1.18,colors[(i+row+k)%colors.length]);
      for(let rib=1;rib<10;rib++) {
        const a=s-6.1+rib*1.17;
        if (a<s-5.8 || a>s+5.7) continue;
        box(m,f,a,a+0.045,b+0.08,b+2.43,t+1.18,t+1.22,'#686961');
      }
    }
    world.addObstacle(x,z,2.1);
  }
  const apron = [[717,146],[759,119],[786,128],[789,248],[770,274],[713,276]];
  cap(m, apron, 2.44, '#a4a296');
}

function walkway(m, world, p, color) {
  const contour=p.map(([x,z])=>new THREE.Vector2(x,z));
  const top=(i)=>[p[i][0],Math.max(world.heightAt(...p[i]),0.67)+0.085,p[i][1]];
  for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(contour,[])) m.tri(top(a),top(b),top(c),color);
}

function cortina(m, world) {
  walkway(m, world, CORTINA_WALK, '#bdb3a3');
  follow(m, CORTINA_WALK.slice(0,17), (f, len) => {
    const n=Math.ceil(len/2.5);
    for(let i=0;i<n;i++) {
      const a=i*len/n,b=(i+1)*len/n;
      const [x,,z]=f.at(a,0),[u,,v]=f.at(b,0);
      const ya=Math.max(0.7,world.heightAt(x,z)), yb=Math.max(0.7,world.heightAt(u,v));
      quad(m,f.at(a,ya-1.25),f.at(b,yb-1.25),f.at(b,yb+0.31),f.at(a,ya+0.31),shade(STONE,0.84+0.13*noise(x,z)));
      quad(m,f.at(a,ya+0.31,-0.16),f.at(b,yb+0.31,-0.16),f.at(b,yb+0.31,0.16),f.at(a,ya+0.31,0.16),'#d0c4af');
    }
  });
  follow(m, APPROACH, (f,len) => {
    const a=f.at(0,0), b=f.at(len,0);
    const start=world.heightAt(a[0],a[2])+0.07, end=world.heightAt(b[0],b[2])+0.07;
    const steps=Math.max(1,Math.ceil(Math.abs(start-end)/0.17));
    for (let i=0;i<steps;i++) {
      const lo=i*len/steps, hi=(i+1)*len/steps, y=start+(end-start)*(i+1)/steps;
      box(m,f,lo,hi,Math.min(start,end)-0.25,y,-1.7,1.7,i%3 ? '#c1b7a5' : '#c8bfad');
    }
    for (const t of [-1.64,1.64]) {
      beam(m,f.at(0,start+0.87,t),f.at(len,end+0.87,t),0.033,METAL);
      for (let s=0.16;s<len;s+=2.25) {
        const y=start+(end-start)*s/len;
        beam(m,f.at(s,y,t),f.at(s,y+0.87,t),0.037,METAL);
      }
    }
  });
  // Espigón bajo de piedra que cierra el extremo meridional de la playa.
  walkway(m,world,[[860,2137.5],[892.9,2138.2],[900.5,2137.8],[900.1,2143.1],[860.8,2143.2]],'#b2a898');
  rocks(m,world,[[861,2142],[894,2143]],3,1.38,['#847b70','#9e9381','#a59884']);
  rocks(m,world,CORTINA_SHORE.slice(0,3),2,2.4,['#8d8170','#a19a82','#b6a48b']);
  // Matorral y caliza al descubierto en los taludes, fuera de la playa y su paseo.
  for (let x = 777; x < 1110; x += 6.8) for (let z = 1985; z < 2180; z += 6.8) {
    const east = x + noise(x,z) * 4.1, south = z + noise(z,x) * 4.1;
    const y = world.heightAt(east,south);
    if (y < 7.3 || world.onRoad(east,south) || world.buildingAt(east,south) || noise(x+12,z) < 0.53) continue;
    const r = 0.30 + noise(x+3,z) * 0.85;
    const f = frame([east,south], [0.8,0.6], [-0.6,0.8]);
    const tone = shade(noise(x,z+3) > 0.62 ? '#9a927f' : '#626949', 0.87 + noise(z+4,x) * 0.29);
    const top = f.at(-r*0.24,y+r*0.77,-r*0.17);
    const ring = [f.at(-r,y-0.21,0), f.at(0,y-0.21,r*0.65), f.at(r,y-0.21,0), f.at(0,y-0.21,-r*0.55)];
    for (let i = 0; i < 4; i++) m.tri(ring[i],ring[(i+1)%4],top,tone);
  }
  for (const [x,z,r] of [[901.8,2027,2.7],[911.8,2034.3,2.15],[919.1,2041,2.45],[923.4,2052.5,2.65]]) {
    const y=world.heightAt(x,z);
    lathe(m,x,z,[[r,y-0.8],[r,y+0.33],[r-0.21,y+0.41],[0,y+0.41]],14,'#b7a389');
  }
  for (const [x,z] of [[889,2025],[907,2040],[914.6,2063.7],[925.7,2091.3],[917.5,2115]]) {
    const y=world.heightAt(x,z);
    lathe(m,x,z,[[0.085,y],[0.052,y+3.15],[0.19,y+3.17],[0.19,y+3.30],[0,y+3.37]],8,'#525357');
  }
}

export const coastTrees = () => CORTINA_PALMS.map(([x,z],i)=>({x,z,kind:i%3===0 ? 'fan' : 'date',palm:true,scale:0.68+0.26*noise(x,z)}));

export function buildDetailedCoast(world) {
  const group = new THREE.Group();
  group.name = 'Muelles, Grúa Sansón y Cala Cortina';
  const material = new THREE.MeshLambertMaterial({ vertexColors:true,side:THREE.DoubleSide });
  const add = (name, draw) => {
    const m=mesher();
    draw(m);
    const mesh=new THREE.Mesh(m.geometry().deleteAttribute('uv'),material);
    mesh.name=name; group.add(mesh);
  };
  add('Cantil del Puerto Deportivo, Santa Lucía y La Curra', (m) => {
    for (const deck of DECKS) harbourSlab(m,world,deck);
    quayHardware(m,world);
    santaPort(m,world);
    rocks(m,world,CURRA_ROCK_EDGE,3,1.43,['#8f8b81','#a5a094','#777970','#b0aa9b']);
  });
  add('Grúa Sansón',m=>craneSanson(m,group,world));
  add('Paseo, escaleras y espigón de Cala Cortina',m=>cortina(m,world));
  return group;
}
