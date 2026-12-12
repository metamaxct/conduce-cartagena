import * as THREE from '../vendor/three.module.js';
import { drawSign } from './elevations.js';
import { beam, box, cap, edgesOf, frame, lathe, mesher, noise, quad, ringDistance, shade, wall } from './landmarks-kit.js';
import { INMACULADA_MONUMENT, MANDARACHE, MANDARACHE_MONOLITH, MANDARACHE_POOL, RISUENO } from './plazas-plan.js';
import { monumentTurn } from './map-edits.js';
import { sculptor } from './statues.js';
import { pavedForecourt } from './street-paving.js';
import { pointInRing } from './world.js';

const STONE='#c8b79c', IRON='#484c48', LEAVES=['#52633e','#5c713e','#627746','#6a7d47'];
const MAIN_WALK=[[-1.9,-1822.4],[2.2,-1825.3],[1.2,-1792.2],[-3.0,-1787.8],
  [-9.0,-1785.2],[-15.8,-1789],[-19.0,-1796.3],[-23.8,-1803.7],[-21.5,-1810.2],
  [-14.5,-1806.3],[-6.5,-1811.2],[-3.2,-1812.8]];
const PALM_GROUPS=[[-44.2,-1773.5],[-41.5,-1783.5],[-37.0,-1791.3],[-32,-1794],[-28,-1790.2],
  [-23,-1786.2],[-14,-1774.0],[-10.5,-1768.7],[-23.5,-1755.8],[-35.9,-1759.4],[-4.7,-1781.2],
  [11,-1824.8],[17.7,-1827.5],[24.6,-1825.5],[31.2,-1823.8],[37.6,-1819.4],[41.4,-1813.4],
  [42.4,-1800.9],[38.1,-1795.3],[29,-1787.7],[23.6,-1781.2],[11.3,-1776.4],[-9,-1803.6]];
const FORTUNA_DOOR = 6.85;
const FORTUNA_THRESHOLD = 0.23;
const MUSEUM_BLUE = '#253447';
const plazaMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

function fortunaFront(world) {
  const building = world.data.buildings.find(({ id }) => id === 'w224102554');
  return building && edgesOf(building.p)[4]?.f;
}

export function fortunaEntrance(world) {
  const f = fortunaFront(world);
  if (!f) return;
  const point = (t) => {
    const [x, , z] = f.at(FORTUNA_DOOR, 0, t);
    return [x, z];
  };
  return { threshold: point(FORTUNA_THRESHOLD), approach: point(2) };
}

function casaFortuna(group, world) {
  const f = fortunaFront(world);
  if (!f) return;
  const m = mesher();
  const entrance = fortunaEntrance(world);
  const s = FORTUNA_DOOR;
  const y = world.groundAt(...entrance.threshold) + 0.17;
  const portal = new THREE.Group();
  portal.name = 'Casa de la Fortuna · acceso de la plaza del Risueño';
  portal.userData.entrance = entrance;
  group.add(portal);

  // El acceso contemporáneo acristalado abre a la escalera del yacimiento (pliego 25305
  // de Cartagena Puerto de Culturas). La señal azul exenta guía desde la plaza.
  box(m, f, s - 1.65, s + 1.65, y - 0.11, y + 2.85, 0.08, 0.21, '#383d3e');
  const metal = '#77807d';
  const glass = ['#435351', '#586966', '#4b5c5a', '#62716c'];
  for (const [i, [lo, hi]] of [[-1.42, -0.75], [-0.75, 0], [0, 0.75], [0.75, 1.42]].entries()) {
    wall(m, f, s + lo, s + hi, y + 0.11, y + 2.15, glass[i], 0.225);
    wall(m, f, s + lo, s + hi, y + 2.18, y + 2.57, glass[(i + 1) % glass.length], 0.227);
    box(m, f, s + lo - 0.024, s + lo + 0.024, y, y + 2.60, 0.21, 0.28, metal);
    quad(m, f.at(s + lo + 0.08, y + 1.58, 0.229), f.at(s + hi - 0.09, y + 2.02, 0.229),
      f.at(s + hi - 0.09, y + 2.10, 0.229), f.at(s + lo + 0.08, y + 1.66, 0.229), '#71817a');
  }
  for (const side of [-1, 1]) {
    const x = s + side * 1.53;
    box(m, f, x - 0.13, x + 0.13, y - 0.12, y + 2.72, 0.20, 0.36, '#77766e');
    const handle = s + side * 0.12;
    box(m, f, handle - 0.017, handle + 0.017, y + 0.87, y + 1.15, 0.248, 0.291, '#bdbfb2');
  }
  for (const height of [0.08, 2.15, 2.57]) box(m, f, s - 1.43, s + 1.43, y + height, y + height + 0.034, 0.21, 0.28, metal);
  box(m, f, s - 1.65, s + 1.65, y + 2.62, y + 2.97, 0.19, 0.37, MUSEUM_BLUE);
  drawSign(portal, f, s, y + 2.80, 2.80, 'CASA DE LA FORTUNA', '#f4f4e9', { height: 0.27, depth: 0.376 });
  box(m, f, s - 0.82, s + 0.82, y - 0.08, y + 0.035, 0.23, 0.52, '#a29987');
  box(m, f, s - 1.11, s + 1.11, y - 0.13, y - 0.06, 0.48, 0.79, '#918b7d');

  // Vitrina de información integrada en el acceso, junto a la puerta.
  box(m, f, s + 1.80, s + 2.65, y + 0.75, y + 2.10, 0.13, 0.28, MUSEUM_BLUE);
  wall(m, f, s + 1.87, s + 2.58, y + 0.82, y + 2.02, '#cfc8ad', 0.283);
  wall(m, f, s + 1.87, s + 2.58, y + 1.58, y + 1.74, '#963d30', 0.286);
  drawSign(portal, f, s + 2.22, y + 1.89, 0.66, 'FORTVNA PROPITIA', '#393831', { height: 0.12, depth: 0.287 });
  for (const [i, width] of [0.46, 0.53, 0.37, 0.45].entries()) {
    wall(m, f, s + 1.96, s + 1.96 + width, y + 1.35 - i * 0.10, y + 1.367 - i * 0.10, '#7b7465', 0.287);
  }

  fortunaWayfinding(m, portal, world, f);
  portal.add(new THREE.Mesh(m.geometry().deleteAttribute('uv'), plazaMaterial));
}

function fortunaWayfinding(m, portal, world, f) {
  const [x, , z] = f.at(4, 0, 3.8);
  if (world.onRoad(x, z) || world.buildingAt(x, z)) return;
  const post = frame([x, z], f.along, f.out);
  const low = world.groundAt(x, z) + 0.19;
  box(m, post, -0.46, 0.46, low - 0.19, low + 0.04, -0.10, 0.10, '#77736a');
  box(m, post, -0.38, 0.38, low, low + 1.72, -0.055, 0.055, MUSEUM_BLUE);
  drawSign(portal, post, 0, low + 1.47, 0.70, 'CASA DE LA', '#f3f0e2', { height: 0.14, depth: 0.060 });
  drawSign(portal, post, 0, low + 1.34, 0.69, 'FORTUNA', '#f3f0e2', { height: 0.14, depth: 0.060 });
  drawSign(portal, post, 0, low + 0.95, 0.61, 'ENTRADA / ENTRY', '#f3f0e2', { height: 0.12, depth: 0.060 });
  wall(m, post, -0.21, 0.13, low + 0.73, low + 0.77, '#f3f0e2', 0.061);
  m.tri(post.at(0.13, low + 0.68, 0.061), post.at(0.24, low + 0.75, 0.061), post.at(0.13, low + 0.82, 0.061), '#f3f0e2');
  world.addObstacle(x, z, 0.43);
}

export function managesPlazaTrees(x,z) {
  return x>=205 && x<=258 && z>=-283 && z<=-222 && pointInRing(x,z,RISUENO) ||
    x>=-52 && x<=50 && z>=-1834 && z<=-1749 && pointInRing(x,z,MANDARACHE);
}

export function mandarachePalms() {
  return PALM_GROUPS.flatMap(([x,z],i) => {
    const crown = {x,z,palm:true,kind:'fan',scale:0.31+noise(i,5)*0.43};
    return i%3===0 ? [crown,{ ...crown, x:x-0.77, z:z+0.68, scale:crown.scale*0.68 }] : [crown];
  });
}

function pedestal(k) {
  k.turned([[0,0],[1.63,0],[1.63,0.12],[1.50,0.16],[1.50,0.27],[1.33,0.3],
    [1.33,0.41],[1.12,0.43],[1.12,0.52],[0,0.52]],'#b9aa95',{seg:8,turn:Math.PI/8});
  k.block(1.59,1.56,0.53,0.71,STONE);
  k.taper(1.47,1.46,1.19,1.18,0.71,1.16,STONE);
  k.block(1.09,1.07,1.15,3.83,'#d2c2aa');
  for (const side of [-1,1]) {
    k.box(0.20,2.50,0.17,side*0.49,2.48,0.54,'#c7b49a');
    k.box(0.24,2.55,0.13,side*0.49,2.54,-0.57,'#c7b49a');
    k.turned([[0.08,0.75],[0.20,0.81],[0.24,0.99],[0.22,1.23],[0.15,1.40],[0,1.47]],
      STONE,{x:side*0.58,z:0.57,seg:7});
  }
  k.taper(1.10,1.11,1.42,1.41,3.78,4.0,'#baab95');
  k.block(1.55,1.52,4.0,4.14,'#dbcdb6');
  k.block(1.05,1.03,4.14,4.26,STONE);
  k.box(0.56,0.37,0.037,0,2.02,0.553,'#ac9b83');
}

function virgin(k) {
  const cream='#e2d5be', shadow='#c3b39c', bright='#eadcc6';
  k.turned([[0,4.26],[0.43,4.26],[0.43,4.39],[0.35,4.63],[0.30,4.87],[0.27,5.17],
    [0.26,5.45],[0.38,5.78],[0.29,5.94],[0.15,6.03]],cream,{sz:0.67,seg:12});
  for (let i=0;i<7;i++) {
    const side=(i-3)/3;
    k.rod([side*0.23,5.69,0.13],[side*0.31,4.39,0.24-0.09*Math.abs(side)],0.037,0.071,
      i%3===0?shadow:bright,6);
  }
  k.ball(0.177,[0,6.10,0.035],bright,[0.84,1.18,0.93],10);
  k.ball(0.199,[0,6.13,-0.07],cream,[0.91,1.14,0.72],10);
  for(const s of [-1,1]) {
    k.rod([s*0.27,5.75,0.04],[s*0.22,5.54,0.23],0.112,0.09,cream,8);
    k.rod([s*0.22,5.54,0.23],[0.04,5.82,0.29],0.089,0.041,bright,8);
  }
  for(let i=0;i<10;i++) {
    const a=0.16+i*Math.PI*1.72/9;
    k.ball(0.026,[Math.cos(a)*0.28,6.12+Math.sin(a)*0.29,-0.10],'#b59d64',[1,1,1],5);
  }
}

function topiary(m, world, x,z,w,d) {
  const y=world.heightAt(x,z)+0.26, f=frame([x,z],[0.646,0.763],[0.763,-0.646]);
  box(m,f,-0.61,0.61,y-0.02,y+0.028,-0.59,0.59,'#8e8272');
  lathe(m,x,z,[[0.24,y],[0.21,y+0.64],[0.18,y+2.29],[0,y+2.32]],8,'#796149');
  const outline=[[-0.5,-0.33],[-0.35,-0.5],[0.35,-0.5],[0.5,-0.33],[0.5,0.33],[0.35,0.5],[-0.35,0.5],[-0.5,0.33]];
  const levels=[[2.0,0.73],[2.45,0.97],[4.02,1],[4.6,0.84],[4.83,0.55]];
  const rings=levels.map(([h,r],k)=>outline.map(([a,b],i)=>f.at(w*a*r,y+h+noise(i,k)*0.14,d*b*r)));
  for(let j=1;j<rings.length;j++)for(let i=0;i<outline.length;i++) {
    const next=(i+1)%outline.length;
    quad(m,rings[j-1][i],rings[j-1][next],rings[j][next],rings[j][i],LEAVES[(i+j)%LEAVES.length]);
  }
  for(let i=0;i<8;i++)m.tri(rings.at(-1)[i],rings.at(-1)[(i+1)%8],f.at(0,y+4.94,0),'#627742');
  world.addObstacle(x,z,0.63);
}

function risueno(m, group, world) {
  const {x,z,id,turn}=INMACULADA_MONUMENT;
  const statue=sculptor();
  statue.place(x,world.heightAt(x,z)+0.28,z,monumentTurn(world,id,turn));
  pedestal(statue);
  virgin(statue);
  const mesh=statue.mesh();
  mesh.name='Monumento a la Inmaculada · Manuel Ardil';
  group.add(mesh);
  world.addObstacle(x,z,1.62);
  for(const tree of [[215.9,-260.6,7.3,6.15],[231.1,-247.0,7.1,6.8],[227.9,-269.8,7.5,6.9],
    [234.1,-262.5,7.8,7.2],[240.7,-255.3,7.8,7.35]]) topiary(m,world,...tree);
  const fence=frame([207.4,-263.2],[0.631,0.776],[0.776,-0.631]);
  for (let s=4.2;s<36;s+=3.58) {
    const [a,,b]=fence.at(s,0,2.20);
    if (world.onRoad(a,b) || world.buildingAt(a,b)) continue;
    const y=world.heightAt(a,b)+0.26;
    lathe(m,a,b,[[0.083,y],[0.073,y+0.77],[0.069,y+0.82],[0,y+0.82]],8,IRON);
    world.addObstacle(a,b,0.14);
  }
  for(const [a,b,t] of [[231.3,-276.4,0.65],[245.7,-243.4,0.62],[223.8,-247.5,0.66]]) {
    const y=world.heightAt(a,b)+0.26, f=frame([a,b],[0.627,0.779],[0.779,-0.627]);
    if (world.buildingAt(a,b)||world.onRoad(a,b)) continue;
    for (const s of [-0.74,0.74])box(m,f,s-0.07,s+0.07,y,y+0.45,-0.23,0.22,IRON);
    box(m,f,-1.04,1.04,y+0.43,y+0.51,-0.26,0.26,'#977552');
    box(m,f,-1.05,1.05,y+0.68,y+0.97,-0.28,-0.18,'#8a6e53');
    world.addObstacle(a,b,t);
  }
  casaFortuna(group, world);
}

function mandarache(m, group, world) {
  const [x,z]=MANDARACHE_MONOLITH;
  const y=world.heightAt(x,z);
  const noRoad=()=>false;
  pavedForecourt(m,world,MANDARACHE,[x,z],84,'#a1987b',noRoad,0.15,[MANDARACHE_POOL]);
  pavedForecourt(m,world,MAIN_WALK,[x,z],84,'#c2bbab',noRoad,0.173);
  for (const { f,len } of edgesOf(MANDARACHE)) {
    const segments=Math.ceil(len/2.5);
    for(let i=0;i<segments;i++) {
      const a=i*len/segments,b=(i+1)*len/segments;
      const [ax,,az]=f.at(a,0),[bx,,bz]=f.at(b,0);
      const h=world.heightAt(ax,az), end=world.heightAt(bx,bz);
      quad(m,f.at(a,h-0.06,0.03),f.at(b,end-0.06,0.03),f.at(b,end+0.175,0.03),f.at(a,h+0.175,0.03),'#b2aa98');
      quad(m,f.at(a,h+0.175,0.03),f.at(b,end+0.175,0.03),f.at(b,end+0.175,-0.28),f.at(a,h+0.175,-0.28),'#d9d2c0');
    }
  }
  cap(m,MANDARACHE_POOL,y+0.26,'#7fa8aa');
  for (const {f,len} of edgesOf(MANDARACHE_POOL)) {
    box(m,f,0,len,y-1.10,y+0.39,-0.58,0.075,'#bdb4a0');
    box(m,f,0,len,y+0.27,y+0.32,-0.72,-0.54,'#aac1b6');
  }
  const f=frame([x,z],[0.912,-0.410],[-0.410,-0.912]);
  box(m,f,-3.69,3.72,y+0.14,y+0.57,-1.88,1.97,'#ada393');
  box(m,f,-2.62,1.78,y+0.49,y+30.98,-0.82,0.80,'#b7b3a5');
  for(let h=3.35;h<30.7;h+=3.23) {
    wall(m,f,-2.64,1.80,y+h,y+h+0.045,'#9b988e',0.808);
    wall(m,f,-2.64,1.80,y+h,y+h+0.045,'#9b988e',-0.824);
  }
  for(let s=-1.42;s<=1.62;s+=1.02)wall(m,f,s,s+0.026,y+0.8,y+30.95,'#a29f93',0.813);
  box(m,f,-0.50,3.60,y+0.41,y+34.5,0.83,1.23,'#625051');
  wall(m,f,-0.49,3.59,y+28.6,y+34.49,'#675156',1.239);
  const sail = (u,v) => {
    const rise=(1-u)*((1-v)*16.20+0.55*v)+u*0.72;
    const s=0.3+u*7.9-0.94*v*(1-u), t=-0.89-u*(4.75-1.38*v)-1.0*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
    return f.at(s,y+rise-4.1*Math.sin(Math.PI*u)*(1-v),t);
  };
  for(let i=0;i<12;i++) for(let j=0;j<7;j++) {
    const a=i/12,b=(i+1)/12,c=j/7,d=(j+1)/7;
    quad(m,sail(a,c),sail(b,c),sail(b,d),sail(a,d),shade('#e8e9df',0.95+0.07*noise(i,j)));
  }
  beam(m,sail(0,0),f.at(0.44,y+17.77,-0.78),0.026,'#7d7e75');
  beam(m,sail(1,1),f.at(8.67,y+0.42,-4.43),0.029,'#6c706c');
  const plate=frame([4.3,-1803],[0.01,1],[-1,0]);
  const ground=world.heightAt(4.3,-1803);
  box(m,plate,-1.18,1.18,ground+0.1,ground+0.88,-0.23,0.22,'#ac6b50');
  drawSign(group,plate,0,ground+0.66,2.05,'SEVERO OCHOA','#f3debd',{height:0.23,depth:0.235});
  const greens=['#62764b','#73884d','#7c8f58','#89975d','#536948'];
  for(let a=-50;a<49;a+=1.08) for(let b=-1832;b<-1751;b+=1.08) {
    const px=a+noise(a,b)*0.73,pz=b+noise(b,a)*0.71;
    if(!pointInRing(px,pz,MANDARACHE)||pointInRing(px,pz,MANDARACHE_POOL)||pointInRing(px,pz,MAIN_WALK) ||
      ringDistance(px,pz,MANDARACHE)<0.48 || world.onRoad(px,pz)) continue;
    const h=world.heightAt(px,pz)+0.157;
    const r=0.19+noise(px,pz)*0.30;
    const tone=greens[Math.floor(noise(a,b+9)*greens.length)];
    for(let i=0;i<4;i++) {
      const angle=Math.PI*i/2+noise(a+1,b)*1.5, dx=Math.cos(angle)*r,dz=Math.sin(angle)*r;
      m.tri([px-dz*0.32,h,pz+dx*0.32],[px+dz*0.32,h,pz-dx*0.32],[px+dx,h+0.09+r*0.35,pz+dz],tone);
    }
  }
  for(let a=-49;a<48;a+=2.9) for(let b=-1830;b<-1750;b+=2.9) {
    if(pointInRing(a,b,MANDARACHE) && ringDistance(a,b,MANDARACHE)>2.02 && !world.onRoad(a,b)) world.addObstacle(a,b,1.9);
  }
}

export function buildPlazaSpaces(world) {
  const group = new THREE.Group();
  group.name = 'Plaza de Risueño y rotonda del Mandarache';
  for (const [name,draw] of [['Plaza del Risueño',risueno],['Rotonda del Mandarache',mandarache]]) {
    const m=mesher(), plaza=new THREE.Group();
    plaza.name=name;
    draw(m,plaza,world);
    plaza.add(new THREE.Mesh(m.geometry().deleteAttribute('uv'),plazaMaterial));
    group.add(plaza);
  }
  return group;
}
