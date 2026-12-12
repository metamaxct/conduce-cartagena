import * as THREE from '../vendor/three.module.js';
import { arch, box, disc, edgesOf, frame, lathe, mesher, opening, quad } from './landmarks-kit.js';
import { drawSign } from './elevations.js';
import { prepareAxisElevations } from './axis-streets.js';

// Fachadas enfrentadas entre San Francisco y Caridad. Se mantiene la altura de los
// edificios ya modelados por su otra cara y se viste sólo el lado de Caballero.
const fronts = {
  w226853359: [2, 'rosa'], w226853372: [7, 'marfil'], w226853348: [7, 'ocre'],
  w226853363: [1, 'balcones'], w224102550: [6, 'augusto'], w226853365: [0, 'miradores'],
  w374537057: [6, 'estrecha'], w224287064: [8, 'residencia', 7],
  w226853366: [2, 'moreno', 1], w221486827: [3, 'caridad', 2],
};
const cream = '#f2e4cc', stone = '#bfb4a3', iron = '#283b40', brass = '#deb46a';
const styles = {
  rosa: [4,'#c38b79',cream,'gbbbbg','jjpxx'],
  marfil: [4,'#e3d2b3','#faf0e2','gbbg','xdp'],
  ocre: [5,'#c6905c',cream,'bgb','xdp',{height:16}],
  balcones: [7,'#e3d4c3','#faf7e9','BlBlBlB','xxpdxpx',{height:22.2}],
  augusto: [8,'#d7c6ae',cream,'fvvf','',{height:25.3,base:'#544b45'}],
  miradores: [5,'#d5a28a',cream,'gbg','pjj',{height:16}],
  estrecha: [3,'#e6d3ab','#fff2e4','b','d',{height:9.8}],
  residencia: [3,'#ca825c','#f5e1c0','vvvvvvv','jjpjjdj',{height:9.5,bayPitch:3.1,shopPitch:3.5}],
  moreno: [3,'#dba979',cream,'bb','Aj',{height:10.8,base:stone,bayPitch:2.7,shopPitch:2.8}],
  caridad: [4,'#d9aa77',cream,'obbo','AjpA',{height:13.6,base:stone}],
};
export function planCaballero(world, ownShells) {
  const plans = {};
  for (const [id,[edge,key,side]] of Object.entries(fronts)) {
    plans[id] = {street:'Calle Caballero', edges:[edge,side].filter(Number.isInteger).map(i=>[i,[0,null,key]])};
  }
  return prepareAxisElevations(world, ownShells, { fronts:plans, appearances:styles, replacedBuildings:[] });
}

function museum(m, group, world, edge) {
  const {f,len,mid:[x,z]} = edge;
  const y = world.heightAt(x,z)+0.21, c = len/2;
  const panel = (a,b,lo,hi,d,color) => box(m,f,c+a,c+b,y+lo,y+hi,0.07,d,color);
  panel(-6.43,6.43,-0.4,3.54,0.11,'#645853');
  for (let i=-5;i<=5;i++) panel(i*1.16-0.56,i*1.16+0.56,0.05,3.47,0.14,'#884e36');
  panel(-2.04,2.04,-0.07,2.8,0.17,iron);
  for (const side of [-1,1]) {
    const u = side*0.94;
    panel(u-0.9,u+0.9,0.08,2.65,0.19,'#446774');
    panel(u-0.89,u+0.89,0.9,0.96,0.21,'#b3c2bc');
    panel(side*0.13-0.023,side*0.13+0.023,0.71,1.42,0.25,cream);
    panel(side*2.15-0.1,side*2.15+0.1,-0.14,3.46,0.32,stone);
  }
  panel(-2.41,2.41,2.73,3.42,0.34,'#302d30');
  panel(-2.63,2.63,3.42,3.54,0.56,stone);
  drawSign(group,f,c,y+3.1,3.98,'A V G V S T E V M',cream,{height:0.61,depth:0.36});
  // Relieve del templo junto al acceso, a escala de un expositor.
  panel(2.83,5.83,0.43,2.9,0.18,iron);
  for (let i=0;i<5;i++) {
    const a=3.33+i*0.50;
    panel(a-0.10,a+0.10,0.92,2.00,0.22,stone);
    panel(a-0.15,a+0.15,1.96,2.08,0.25,cream);
  }
  panel(3,5.66,0.74,0.93,0.24,cream);
  panel(3,5.66,2.08,2.19,0.25,cream);
  m.tri(f.at(c+3,y+2.2,0.24),f.at(c+4.33,y+2.68,0.24),f.at(c+5.66,y+2.2,0.24),brass);
  panel(-5.65,-3.15,0.48,2.83,0.18,'#e6dac4');
  drawSign(group,f,c-4.4,y+2.5,2.21,'CARTHAGO NOVA',iron,{depth:0.2});
  for (let j=0;j<4;j++) for(let i=0;i<3;i++) {
    const a=-5.4+i*0.68;
    panel(a,a+0.55,0.74+j*0.36,1.01+j*0.36,0.20,i===1 && j===1?'#af5538':'#aa967c');
  }
}

// Las dos alas de la Casa Moreno se abren al jardín de la esquina.
// El cerramiento sigue la línea OSM w374537201.
function moreno(m, group, world) {
  const fence = [[190.2,-279.8],[196.5,-273.1],[187,-265.1]];
  for (let k=0;k<2;k++) {
    const {f,len,mid:[x,z]}=edgesOf(fence)[k];
    const y=world.heightAt(x,z)+0.2;
    const c=len/2;
    box(m,f,0,len,y-0.47,y+0.47,-0.17,0.08,stone);
    for(let i=0;i<len;i+=0.19) box(m,f,i,i+0.032,y+0.45,y+2.3,-0.04,0.01,iron);
    for(const h of [0.55,1.78,2.11]) box(m,f,0,len,y+h,y+h+0.05,-0.08,0.05,iron);
    for (const s of [0,c-1.6,c+1.6,len]) {
      box(m,f,s-0.16,s+0.16,y-0.26,y+2.47,-0.18,0.14,'#d6b38d');
      box(m,f,s-0.23,s+0.23,y+2.47,y+2.61,-0.22,0.21,cream);
    }
    for (let i=0;i<=Math.ceil(len);i++) {
      const [a,,b]=f.at(i*len/Math.ceil(len),0);
      world.addObstacle(a,b,0.51);
    }
    arch(m,f,c,y+2.18,1.49,1.58,-0.07,0.06,iron,18);
    box(m,f,c-1.49,c+1.49,y+1.08,y+1.95,0.055,0.10,'#45202b');
    drawSign(group,f,c,y+1.68,2.82,'CARTHAGINESES Y ROMANOS',cream,{height:0.39,depth:0.12});
    drawSign(group,f,c,y+1.32,2.59,'Federación de Tropas y Legiones',brass,{height:0.32,depth:0.12});
    for (const side of [-1,1]) {
      const s=c+side*2.39;
      box(m,f,s-0.41,s+0.41,y+0.75,y+2.85,0.05,0.11,side===1?'#882937':'#273e67');
      disc(m,f,s,y+2.05,0.26,0.12,brass);
      opening(m,f,s-0.14,s+0.14,y+1.89,y+2.20,0.14,iron,true);
    }
  }
  for(const [x,z,r] of [[190,-274,1.55],[186.8,-270.7,1.28],[192.7,-273.2,0.95]]) {
    const y=world.heightAt(x,z);
    lathe(m,x,z,[[0.14,y],[0.1,y+2.6]],7,'#665044');
    lathe(m,x,z,[[0,y+1.7],[r*0.88,y+2.13],[r,y+3],[r*0.72,y+3.88],[0,y+4.3]],9,'#557340');
  }
}

export function buildCaballero(world) {
  const group=new THREE.Group(), m=mesher();
  group.name='Calle Caballero · Augusteum y Casa Moreno';
  const building=world.data.buildings.find(b=>b.id==='w224102550');
  if (building && !building.gone) museum(m,group,world,edgesOf(building.p)[6]);
  moreno(m,group,world);
  const road=world.data.roads.find(r=>r.n==='Calle Caballero');
  if(road) {
    const {len,along}=edgesOf(road.p)[0];
    const f=frame(road.p[0],along,[-along[1],along[0]]);
    const at=(s,t)=>{
      const [x,,z]=f.at(s,0,t);
      return [x,world.heightAt(x,z)+0.238,z];
    };
    const bands=[-2.65,-1.82,-1.64,0,1.64,1.82,2.65];
    for(let i=0;i<Math.floor(len)-2;i++) for(let j=0;j<6;j++) {
      const a=i+1,b=a+0.986,l=bands[j],r=bands[j+1]-0.008;
      quad(m,at(a,l),at(b,l),at(b,r),at(a,r),[1,4].includes(j)?'#796f64':
        ['#c5bbae','#c9bfb1','#c4bcaf'][(i*5+j)%3]);
    }
  }
  const mesh = new THREE.Mesh(m.geometry().deleteAttribute('uv'),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
