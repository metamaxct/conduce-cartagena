import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { drawSign } from './elevations.js';
import { balcony, carvedCrest, gallery, moulding, windowFrame } from './facade-kit.js';
import { beam, box, cap, disc, edgesOf, frame, mesher, pitched, slab, wall } from './landmarks-kit.js';
import { MANDARACHE_MONOLITH } from './plazas-plan.js';

const RIQUELME = 'w49293824';
const GOBIERNO = 'w49261221';
const CINE = 'w48774733';
const MONOLITH = 'w221607813';
const HEIGHTS = { [RIQUELME]: 14.7, [GOBIERNO]: 15.15, [CINE]: 13.4, [MONOLITH]: 34.5 };

export function plazaBuildingIndices(world) {
  return world.data.buildings.flatMap((b,i) => {
    if (!HEIGHTS[b.id] || b.gone) return [];
    b.h = HEIGHTS[b.id];
    if (b.id === MONOLITH) {
      b.n = 'Monolito del Mandarache';
      b.solid = true;
      b.roofAt = () => world.heightAt(...MANDARACHE_MONOLITH) + b.h;
    }
    return [i];
  });
}

function riquelme(m, group, p, y) {
  const salmon = '#c98270', stone = '#a4a39c', plinth = '#b7b2a7', trim = '#dbceb4';
  const edges = edgesOf(p);
  for (const { f, len, i } of edges) {
    if (i===7 || i===8) continue;
    const side = i===9 || i===10;
    wall(m,f,0,len,y-0.42,y+9.4,side ? '#b88471' : '#aa9e8d');
    moulding(m,f,0,len,y+9.26,0.22,stone);
    if (side) {
      wall(m,f,0,len,y-0.3,y+1.00,plinth,0.038);
      moulding(m,f,0,len,y+3.16,0.16,stone);
      for (let s=1.8;s<len-0.9;s+=3.8) {
        windowFrame(m,f,s,y+0.62,1.14,1.94,stone,{depth:0.039,glass:'#746b5f'});
        for (const h of [3.72,6.20]) windowFrame(m,f,s,y+h,1.07,1.94,trim,{depth:0.039});
      }
    }
  }
  cap(m,p,y+9.4,'#a79785');
  const glass = (f, width) => {
    box(m,f,0,width,y-0.4,y+9.47,-0.23,0,'#506571');
    for (let t=0;t<=width;t+=Math.min(1.0,width/3)) wall(m,f,t-0.03,t+0.03,y+0.08,y+9.41,'#c0c5bf',0.052);
    for (let level=1.1;level<9.5;level+=0.91) wall(m,f,0,width,y+level-0.03,y+level+0.03,'#babfb9',0.055);
    moulding(m,f,0,width,y+9.44,0.32,'#d7c8b1');
    windowFrame(m,f,width/2,y+0.18,Math.min(width-0.3,2.4),2.7,'#656b62',{depth:0.067,glass:'#343f3b'});
  };
  glass(edges[7].f,edges[7].len);
  const {f,len} = edges[8], start=1.38;
  glass(f,start);
  box(m,f,start,len,y-0.25,y+9.42,-0.24,0.03,salmon);
  box(m,f,start,len,y-0.40,y+1.04,-0.22,0.091,plinth);
  for (const level of [1.06,2.14,3.8,5.08,6.42,7.77,9.23]) {
    wall(m,f,start,len,y+level,y+level+0.035,'#d4937a',0.043);
  }
  moulding(m,f,start,len,y+3.16,0.21,stone);
  const width=(len-start)/5;
  for (let j=0;j<=5;j++) {
    if (j===2 || j===3) continue;
    const s=start+j*width;
    for (let k=0;k<12;k++) {
      const wide=k%2 ? 0.21 : 0.32;
      box(m,f,Math.max(start,s-wide),Math.min(len,s+wide),y+0.28+k*0.76,y+0.86+k*0.76,0.035,0.095,stone);
    }
  }
  for (let j=0;j<5;j++) {
    const s=start+(j+0.5)*width;
    const projection=j===0||j===4;
    windowFrame(m,f,s,y+3.53,0.91,2.18,trim,{depth:0.085});
    balcony(m,f,s,y+3.48,1.35,0.18,stone,'#424745');
    if (projection) gallery(m,f,s,y+6.32,1.67,1.99,'#e1dac6','#879299',0.52);
    else {
      windowFrame(m,f,s,y+6.04,1.16,2.5,trim,{depth:0.09});
      balcony(m,f,s,y+5.97,1.62,0.53,stone);
      carvedCrest(m,f,s,y+8.54,1.53,trim,0.11);
    }
    const gable = [[s-width*0.5,y+9.38],[s-width*0.40,y+9.66],[s-width*0.26,y+9.68],
      [s-width*0.18,y+(projection?10.51:10.05)],[s-width*0.11,y+(projection?10.81:10.28)],
      [s,y+(projection?10.96:10.38)],[s+width*0.11,y+(projection?10.81:10.28)],
      [s+width*0.18,y+(projection?10.51:10.05)],[s+width*0.26,y+9.68],[s+width*0.4,y+9.66],[s+width*0.5,y+9.38]];
    slab(m,f,gable,-0.32,0.09,salmon);
    for(let i=1;i<gable.length;i++)beam(m,f.at(...gable[i-1],0.13),f.at(...gable[i],0.13),0.072,stone);
    if (projection) windowFrame(m,f,s,y+9.48,0.64,0.36,stone,{depth:0.096});
    else disc(m,f,s,y+9.79,0.15,0.102,'#6d6d5f',10);
  }
  for (const s of [start+4.4,start+7.61,start+10.7]) {
    windowFrame(m,f,s,y+0.18,1.60,2.57,plinth,{depth:0.098,glass:'#434b3a'});
  }
  drawSign(group,f,start+7.65,y+2.94,3.13,'MUSEO DEL TEATRO ROMANO','#535454',{height:0.16,depth:0.148});
  const s=len-1.6;
  box(m,f,s-1.18,s+1.18,y+9.38,y+10.08,-3.0,-0.55,'#5f6667');
  const roof = [[s-1.42,y+10.08],[s+1.42,y+10.08],[s+0.98,y+12.45],[s+0.76,y+13.18],
    [s-0.76,y+13.18],[s-0.98,y+12.45]];
  slab(m,f,roof,-3.25,-0.39,'#626b72');
  box(m,f,s-0.99,s+0.99,y+13.14,y+13.34,-3.37,-0.27,stone);
  for(const a of [-0.77,0.77])box(m,f,s+a-0.05,s+a+0.05,y+13.32,y+13.72,-0.78,-0.66,'#4e585c');
}

function gobierno(m, _group, p, y) {
  const body='#9299a7', trim='#dedbcf', foot='#b2a590', top=y+15.03;
  for (const {f,len,i} of edgesOf(p)) {
    wall(m,f,0,len,y-0.44,top,body);
    box(m,f,0,len,y-0.45,y+0.93,0,0.045,foot);
    for(const h of [3.71,7.24,10.72,14.74])moulding(m,f,0,len,y+h,h>14?0.34:0.112,trim);
    if (len<4.2) continue;
    const n=Math.max(2,Math.round(len/(i===14||i===13?4.5:5.25)));
    for (let j=0;j<n;j++) {
      const s=(j+0.5)*len/n;
      for (const h of [4.32,7.84,11.38]) windowFrame(m,f,s,y+h,1.17,2.25,trim,{curved:true,glass:'#788588'});
      const arcade = i===13 || i===14;
      if (i===13 && j===0) continue;
      windowFrame(m,f,s,y+0.7,arcade?Math.min(len/n*0.88,3.1):1.47,arcade?2.75:2.37,trim,
        {curved:arcade,glass:arcade?'#9c9b97':'#79888a'});
      if (arcade) for (let k=-2;k<=2;k++) beam(m,f.at(s,y+2.29,0.071),f.at(s+k*0.46,y+3.22-Math.abs(k)*0.12,0.073),0.021,trim);
    }
    if (i===0||i===13||i===14) for(let j=0;j<19;j++){
      const width=j%2?0.31:0.43;
      box(m,f,0,width,y+0.93+j*0.72,y+1.5+j*0.72,0.012,0.063,trim);
    }
  }
  cap(m,p,top,'#a49082');
}

function cine(m, group, p, y) {
  const edges=edgesOf(p), wallColor='#c5ad8e', stone='#d1baa0', base='#978475';
  const eave=y+10.88;
  pitched(m,m,p,edges[1].mid,edges[5].mid,y-0.46,eave,y+13.4,'#a8957b',wallColor);
  for (const {f,len,i} of edges) {
    box(m,f,0,len,y-0.46,y+1.3,0,0.069,base);
    moulding(m,f,0,len,y+9.78,0.25,stone);
    if (i===1 || i===5) {
      const n=i===1 ? 5 : 6, w=len/n;
      for(let j=0;j<n;j++){
        const s=(j+0.5)*w;
        const glazed=i===5 && j>0 && j<n-1;
        windowFrame(m,f,s,y+3.18,glazed?w*0.77:w*0.51,glazed?6.13:3.72,stone,
          {curved:!glazed,glass:glazed?'#61584f':'#9a876e'});
        if (glazed) for (let h=3.35;h<9.3;h+=0.33) wall(m,f,s-w*0.37,s+w*0.37,y+h,y+h+0.07,'#756859',0.063);
        windowFrame(m,f,s,y+0.30,w*0.78,2.06,stone,{glass:'#817971'});
        box(m,f,j*w-0.115,j*w+0.155,y+1.23,eave+0.16,0.020,0.19,stone);
        box(m,f,j*w-0.15,j*w+0.17,eave-0.1,eave+0.53,0.03,0.29,stone);
      }
      if (i===5) {
        box(m,f,0.54,len-0.55,y+2.56,y+3.07,0.12,0.95,'#797974');
        drawSign(group,f,len/2,y+2.84,8.0,'CINE CENTRAL','#ccc6b8',{height:0.35,depth:0.98});
      }
    } else {
      for (let s=1.7;s<len-0.8;s+=3.8) {
        windowFrame(m,f,s,y+2.74,1.19,4.35,stone,{curved:true,glass:'#887d70'});
        box(m,f,s-1.64,s-1.43,y+1.27,eave+0.29,0.019,0.15,stone);
      }
    }
  }
}

export function buildPlazaBuildings(world, indices) {
  const group = new THREE.Group();
  group.name = 'Fachadas monumentales de Ayuntamiento y Risueño';
  const material = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const draw = { [RIQUELME]:riquelme, [GOBIERNO]:gobierno, [CINE]:cine };
  for (const index of indices) {
    const b = world.data.buildings[index], model = draw[b.id];
    if (!model) continue;
    const {low} = buildingSpan(world,b);
    const node=new THREE.Group(), m=mesher();
    node.name = b.id===GOBIERNO ? 'Gobierno Militar' : b.n;
    model(m,node,b.p,low);
    node.add(new THREE.Mesh(m.geometry().deleteAttribute('uv'),material));
    group.add(node);
  }
  return group;
}
