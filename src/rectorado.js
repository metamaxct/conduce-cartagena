import * as THREE from '../vendor/three.module.js';
import { drawSign } from './elevations.js';
import { ashlar, balcony, carvedCrest, moulding, windowFrame } from './facade-kit.js';
import { arch, beam, box, cap, disc, edgesOf, frame, lathe, mesher, pitched, shade, slab, wall } from './landmarks-kit.js';
import { ARCO } from './lago-plan.js';
import { portStoneTexture } from './port-plaza.js';
import { ficus } from './san-francisco-trees.js';
import { pavedForecourt } from './street-paving.js';
import { pointInRing } from './world.js';

const RECTORADO='w48683536';
const PLASTER='#e3ded0', WHITE='#ede6d7', GRANITE='#b5aa99', GLASS='#6d817b';
const BRICK='#a48063', SANDSTONE='#beaa89', IRON='#444944';
const ALONG=[0.866,-0.5], OUT=[0.5,0.866];
const COURT=[[475.6,-415.3],[460.7,-459.9],[512.2,-477.6],[527.6,-434.2],
  [545.0,-422.4],[510.2,-404.2],[499.2,-397.5],[468.0,-379.6],[438.4,-400.1],[456.2,-410.1]];
const GARDENS=[
  [[457.5,-405.2],[473.5,-413.8],[484.4,-409.2],[491.1,-401.9],[467.9,-387.9]],
  [[513.1,-415],[505.1,-426.1],[526.4,-430.1],[540.7,-434.4],[542.5,-424.5]],
  [[473.7,-451.1],[483.7,-460.6],[491.2,-461.7],[496.5,-450.7],[486.2,-440.4],[478,-441.7]],
  [[499.4,-448.1],[513.1,-452.4],[517.5,-438.8],[507.5,-433.8]],
];
const TREES=[[468.6,-401.1,13.2,8.0],[476.2,-404.6,10.3,5.7],[527.7,-425.0,12.4,6.8],
  [485.5,-452.0,12.2,7.1],[504.7,-441.2,12.9,7.4],[481.5,-426.2,8.5,3.8]];
export const rectoradoManagesTrees=(x,z) => x>435 && x<546 && z>-479 && z<-377 && pointInRing(x,z,COURT);
export const replacesRectoradoPath=(road,x,z) => (road.k==='footway' || road.k==='service' ||
  road.n==='Plaza del Cronista Isidoro Valverde') &&
  rectoradoManagesTrees(x,z);
export const rectoradoPalms=() => [[512.7,-417.9,0.83],[493.5,-418.7,0.98],[526.1,-423.2,0.69],
  [456.4,-401.3,0.69]].map(([x,z,scale])=>({x,z,scale,kind:'date',palm:true}));

export function rectoradoBuildingIndices(world) {
  return world.data.buildings.flatMap((b,i) => {
    if (b.id!==RECTORADO || b.gone) return [];
    b.h=12.8;
    b.roofAt=() => world.heightAt(486.4,-468.8)+11.6;
    return [i];
  });
}

function columns(m,f,s,y,d) {
  const [x,,z]=f.at(s,y,d);
  lathe(m,x,z,[[0.31,y],[0.31,y+0.12],[0.23,y+0.17],[0.20,y+0.28],
    [0.16,y+2.55],[0.25,y+2.64],[0.25,y+2.75]],9,WHITE);
}

function portico(m,f,a,b,y) {
  const n=Math.max(1,Math.round((b-a)/3.45)), cell=(b-a)/n, depth=2.24, spring=y+2.62;
  const radius=cell/2-0.18, top=y+4.32;
  box(m,f,a,b,y-0.17,y+0.01,-depth,0,GRANITE);
  box(m,f,a,b,y-0.15,top,-depth-0.14,-depth,'#aba995');
  for (let i=0;i<n;i++) {
    const start=a+i*cell, end=start+cell, s=(start+end)/2;
    const outline=[[start,spring],[start,top],[end,top],[end,spring]];
    for (let j=0;j<=10;j++) {
      const t=j*Math.PI/10;
      outline.push([s+Math.cos(t)*radius,spring+Math.sin(t)*radius*0.68]);
    }
    slab(m,f,outline,-0.35,0.045,PLASTER);
    if (i===0) columns(m,f,start,y,-0.12);
    columns(m,f,end,y,-0.12);
    windowFrame(m,f,s,y+0.22,1.36,2.44,GRANITE,{depth:-depth+0.02,glass:'#444942'});
  }
  balcony(m,f,(a+b)/2,top,b-a,0.19,WHITE,WHITE,true);
}

function upperWindow(m,f,s,y,ornate) {
  windowFrame(m,f,s,y,1.13,1.90,WHITE,{depth:0.038,glass:GLASS});
  moulding(m,f,s-0.79,s+0.79,y-0.05,0.17,WHITE);
  moulding(m,f,s-0.76,s+0.76,y+2.04,0.24,WHITE);
  if (ornate) {
    for (const q of [-0.73,0.73]) box(m,f,s+q-0.069,s+q+0.069,y+1.54,y+2.08,0.02,0.16,WHITE);
    carvedCrest(m,f,s,y+2.17,1.44,WHITE,0.06);
  }
}

function rectoradoEntrance(m,group,f,y) {
  const s0=-4.05,s1=4.05;
  box(m,f,s0,s1,y+4.15,y+10.75,-0.32,0.48,PLASTER);
  const ornate=[[s0,y+10.64],[s0,y+11.31],[-2.65,y+11.68],[-1.28,y+12.02],[0,y+12.11],
    [1.28,y+12.02],[2.65,y+11.68],[s1,y+11.31],[s1,y+10.64]];
  slab(m,f,ornate,-0.74,0.52,WHITE);
  for (let i=1;i<ornate.length-1;i++) {
    const a=ornate[i],b=ornate[i+1];
    beam(m,f.at(...a,0.56),f.at(...b,0.56),0.11,WHITE);
  }
  box(m,f,-3.04,3.04,y+4.27,y+4.62,0.2,0.88,WHITE);
  windowFrame(m,f,0,y+4.63,4.0,3.55,WHITE,{depth:0.51,glass:'#83a09a'});
  for (const s of [-1.34,0,1.34]) box(m,f,s-0.035,s+0.035,y+4.64,y+8.13,0.52,0.615,'#c7c9b8');
  for (const s of [-2.27,2.27]) box(m,f,s-0.14,s+0.14,y+4.58,y+8.38,0.48,0.83,GRANITE);
  moulding(m,f,-3.2,3.2,y+8.38,0.79,WHITE);
  moulding(m,f,-3.85,3.85,y+8.9,0.69,WHITE);
  arch(m,f,0,y+2.62,1.79,2.12,-0.22,0.58,WHITE,16);
  // La enjuta queda por encima del arco rebajado y de los pasos laterales del pórtico.
  box(m,f,-3.95,-1.89,y+3.45,y+4.28,-0.35,0.45,PLASTER);
  box(m,f,1.89,3.95,y+3.45,y+4.28,-0.35,0.45,PLASTER);
  for (const s of [-2.45,-1.79,1.79,2.45]) columns(m,f,s,y,0.39);
  for (const side of [-1,1]) {
    const s=side*3.47;
    for (let i=0;i<16;i++) {
      const low=y+0.25+i*0.63;
      box(m,f,s-0.53,s+0.53,low,low+0.613,-0.12,0.57,i%4===0?WHITE:'#ded8c9');
    }
    disc(m,f,s,y+4.56,0.61,0.61,GRANITE,16);
    disc(m,f,s,y+4.56,0.49,0.615,WHITE,16);
    carvedCrest(m,f,s,y+5.23,1.16,WHITE,0.59);
  }
  windowFrame(m,f,0,y+0.24,1.55,2.65,WHITE,{depth:-2.16,glass:'#37433c'});
  drawSign(group,f,0,y+11.24,5.1,'CASA DE MISERICORDIA','#807565',{height:0.35,depth:0.56});
}

function building(m,group,world,b) {
  const roof=mesher(), edges=edgesOf(b.p), y=world.heightAt(486.4,-468.8)+0.17, top=y+10.45;
  const main=frame([486.4,-468.8],edges[15].along,edges[15].out);
  const ground=(x,z) => world.heightAt(x,z)+0.11;
  for (const {f,len,i} of edges) {
    const front=i===14||i===15, courtyard=front||i===13||i===16;
    const [ax,,az]=f.at(0,0),[bx,,bz]=f.at(len,0);
    const base=Math.min(y,ground(ax,az),ground(bx,bz))-0.09;
    if (courtyard) {
      wall(m,f,0,len,base,y-0.12,GRANITE);
      wall(m,f,0,len,y+4.25,top,PLASTER);
      if (front) {
        const [start,end]=i===14?[0,len-4.05]:[4.05,len];
        portico(m,f,start,end,y);
        for (let s=start+1.78;s<end-0.55;s+=3.14) {
          upperWindow(m,f,s,y+4.78,true);
          upperWindow(m,f,s,y+7.82,false);
        }
      } else {
        wall(m,f,0,len,y-0.12,y+4.25,PLASTER);
        for (let s=1.5;s<len-0.9;s+=3.27) {
          windowFrame(m,f,s,y+0.46,1.4,2.76,WHITE,{curved:true,depth:0.055,glass:'#5a6259'});
          upperWindow(m,f,s,y+4.78,true);
          upperWindow(m,f,s,y+7.82,false);
        }
      }
    } else {
      wall(m,f,0,len,base,top,PLASTER);
      box(m,f,0,len,base,y+0.44,0,0.051,GRANITE);
      if (len>9) {
        const n=Math.ceil(len/3.82);
        for (let j=0;j<n;j++) {
          const s=(j+0.5)*len/n;
          windowFrame(m,f,s,y+0.48,1.07,2.68,WHITE,{curved:i===12||i===17,depth:0.056});
          upperWindow(m,f,s,y+4.78,i===12||i===17);
          upperWindow(m,f,s,y+7.82,false);
        }
      }
    }
    for (const [h,d] of [[4.39,0.16],[7.38,0.16],[10.23,0.28],[10.42,0.36]]) moulding(m,f,0,len,y+h,d,WHITE);
  }
  const school=edges[2].f, s=edges[2].len*0.49;
  const sy=world.heightAt(...edges[2].mid)+0.23;
  box(m,school,s-4.1,s+4.1,sy,sy+0.47,0,0.21,GRANITE);
  box(m,school,s-3.99,s+3.99,sy+0.47,sy+4.02,0,0.10,PLASTER);
  windowFrame(m,school,s,sy+0.47,6.64,4.92,BRICK,{curved:true,depth:0.105,glass:'#514e46'});
  arch(m,school,s,sy+2.07,3.54,3.67,0.13,0.26,BRICK,22);
  box(m,school,s-0.18,s+0.18,sy+0.47,sy+5.23,0.12,0.33,BRICK);
  for (let c=-3.05;c<=3.06;c+=0.18) {
    const h=sy+2.07+Math.sqrt(3.28**2-c**2);
    box(m,school,s+c-0.015,s+c+0.015,sy+0.53,h,0.18,0.22,IRON);
  }
  drawSign(group,school,s,sy+5.73,6.4,'ESCUELAS DE LA MILAGROSA','#574d43',{height:0.36,depth:0.16});
  cap(m,b.p,top-0.025,'#98897e');
  // Tres faldones siguen las alas y dejan el patio en U al aire libre.
  const p=b.p;
  for (const ring of [[p[0],p[1],p[2],p[15],p[16],p[17]],[p[10],p[11],p[12],p[13],p[14],p[9]],
    [p[2],p[3],p[4],p[5],p[6],p[7],p[8],p[9],p[14],p[15]]]) {
    const ridgeAxis=ring.length===10 ? [p[5],p[9]] : [ring[0],ring[2]];
    pitched(roof,m,ring,...ridgeAxis,top,top+0.13,top+1.4,'#a66650',PLASTER);
  }
  rectoradoEntrance(m,group,main,y);
  group.add(new THREE.Mesh(roof.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
}

function archPiers(m,f,y) {
  const wing=[[3.54,0],[6.62,0],[6.62,2.63],[5.98,2.79],[5.48,3.01],[5.08,3.31],
    [4.78,3.70],[4.58,4.19],[4.43,4.93],[3.62,4.93],[3.58,3.1]];
  for (const sign of [-1,1]) {
    slab(m,f,wing.map(([s,h])=>[s*sign,y+h]),-0.49,0.47,BRICK);
    const a=sign*5,b=sign*6.55, [x,,z]=f.at(Math.min(a,b),0,0.47);
    ashlar(m,frame([x,z],ALONG,OUT),Math.abs(a-b),y+0.06,2.12,BRICK,true,0.78);
    const outer=6.57*sign, pier=3.76*sign, inner=1.52*sign;
    box(m,f,outer-0.12,outer+0.12,y-0.18,y+2.66,-0.50,0.56,SANDSTONE);
    const base=[[-0.77,0],[-0.77,0.59],[-0.59,0.63],[-0.48,0.91],[-0.48,1.67],
      [-0.72,1.77],[-0.72,2.02],[0.72,2.02],[0.72,1.77],[0.48,1.67],[0.48,0.91],[0.59,0.63],[0.77,0.59],[0.77,0]];
    slab(m,f,base.map(([s,h])=>[pier+s,y+h]),-0.64,0.72,SANDSTONE);
    for (const [h,w] of [[0.59,1.5],[1.68,1.25],[2.03,1.51],[2.14,1.62],[4.95,1.0]]) {
      box(m,f,pier-w/2,pier+w/2,y+h,y+h+0.12,-0.59,0.80,shade(SANDSTONE,1.03));
    }
    slab(m,f,[[pier-0.23,y+2.12],[pier+0.27,y+2.12],[pier+0.29,y+2.98],[pier,y+3.26],
      [pier-0.27,y+2.99]],0.48,0.72,SANDSTONE);
    disc(m,f,pier,y+3.30,0.23,0.74,shade(SANDSTONE,1.05),10);
    box(m,f,inner-0.23,inner+0.23,y-0.13,y+3.0,-0.31,0.41,BRICK);
    for (const h of [0.31,0.68,1.18,2.59,2.75,2.97]) moulding(m,f,inner-0.25,inner+0.25,y+h,0.44,SANDSTONE);
    disc(m,f,inner,y+3.22,0.30,0.55,SANDSTONE,12);
    carvedCrest(m,f,inner,y+3.22,0.52,shade(SANDSTONE,0.78),0.551);
  }
}

function misericordia(m,group,world) {
  const piece=new THREE.Group(), mesh=mesher();
  piece.name='Arco de la Misericordia · La Milagrosa';
  const f=frame(ARCO,ALONG,OUT), y=world.heightAt(...ARCO)+0.18, spring=y+2.25;
  archPiers(mesh,f,y);
  // Despiece radial de ladrillo, arquivolta de piedra y reja superior calada.
  arch(mesh,f,0,spring,3.14,4.20,-0.49,0.50,BRICK,35);
  arch(mesh,f,0,spring,3.93,4.09,0.48,0.67,SANDSTONE,35);
  for (let k=0;k<69;k++) {
    const t=k*Math.PI/68, c=Math.cos(t),s=Math.sin(t);
    beam(mesh,f.at(c*3.17,spring+s*3.17,0.514),f.at(c*3.90,spring+s*3.90,0.514),0.009,
      shade(BRICK,0.72+0.29*(k%5)/4));
  }
  for (let k=0;k<31;k++) {
    const t=k*Math.PI/30;
    disc(mesh,f,Math.cos(t)*4.01,spring+Math.sin(t)*4.01,0.078,0.688,shade(SANDSTONE,0.85),5);
  }
  const cross=y+3.10;
  box(mesh,f,-3.04,3.04,cross-0.12,cross+0.22,-0.30,0.38,SANDSTONE);
  for (const r of [2.77,2.94,3.08]) arch(mesh,f,0,spring,r-0.012,r+0.012,-0.12,0.027,IRON,34);
  for (let k=0;k<43;k++) {
    const t=0.28+k*(Math.PI-0.56)/42, s=Math.sin(t),c=Math.cos(t);
    const r=Math.max(2.69,(cross+0.21-spring)/s);
    beam(mesh,f.at(c*r,spring+s*r,0),f.at(c*3.13,spring+s*3.13,0),0.018,IRON);
  }
  const plaque=[[-1.52,cross],[-1.55,cross+0.45],[-1.19,cross+0.85],[-0.62,cross+1.04],[0,cross+1.12],
    [0.62,cross+1.04],[1.19,cross+0.85],[1.55,cross+0.45],[1.52,cross]];
  slab(mesh,f,plaque,-0.31,0.57,SANDSTONE);
  drawSign(piece,f,0,cross+0.47,2.57,'LA MILAGROSA','#8b795f',{height:0.22,depth:0.578});
  for (const s of [-6.5,-3.76,-1.52,1.52,3.76,6.5]) {
    const [x,,z]=f.at(s,0);
    world.addObstacle(x,z,Math.abs(s)===3.76?0.86:0.36);
  }
  piece.add(new THREE.Mesh(mesh.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  group.add(piece);
  for (const s of [-5.27,0.15,5.21]) {
    const [x,,z]=f.at(s,0,1.31), h=world.heightAt(x,z)+0.18;
    box(m,f,s-0.99,s+0.99,h+0.37,h+0.50,1,1.62,'#d7cdbb');
    for (const a of [s-0.79,s+0.79]) box(m,f,a-0.10,a+0.10,h,h+0.37,1.10,1.5,SANDSTONE);
    world.addObstacle(x,z,0.57);
  }
}

export function buildRectorado(world,indices) {
  const group=new THREE.Group(), m=mesher(), walk=mesher(1.43);
  group.name='Rectorado de la UPCT · Casa de Misericordia';
  for (const i of indices) building(m,group,world,world.data.buildings[i]);
  misericordia(m,group,world);
  const noStreet=() => false;
  pavedForecourt(walk,world,COURT,[490,-427],95,'#c0ab9b',noStreet,0.19);
  const entry=frame(ARCO,ALONG,OUT);
  const archWalk=[[-7.6,-2.05],[7.6,-2.05],[7.6,2.45],[-7.6,2.45]].map(([s,t])=>{
    const [x,,z]=entry.at(s,0,t);
    return [x,z];
  });
  pavedForecourt(walk,world,archWalk,ARCO,20,'#b3a091',noStreet,0.195);
  for (const ring of GARDENS) {
    pavedForecourt(m,world,ring,[489,-428],95,'#6c7552',noStreet,0.31);
    for (const {f,len} of edgesOf(ring)) {
      const [x,,z]=f.at(0,0),[u,,v]=f.at(len,0);
      beam(m,[x,world.heightAt(x,z)+0.29,z],[u,world.heightAt(u,v)+0.29,v],0.085,SANDSTONE);
    }
  }
  for (const [x,z,height,radius] of TREES) ficus(m,world,{x,z,height,radius,turn:z/13,trunkScale:0.76});
  for (const [j,offset] of [-7.3,-4.9,-2.5].entries()) {
    const f=frame([492.3,-426.2],ALONG,OUT), [x,,z]=f.at(offset,0), y=world.heightAt(x,z);
    lathe(m,x,z,[[0.11,y],[0.071,y+0.26],[0.065,y+7.28],[0.085,y+7.32],[0,y+7.44]],8,'#babbb0');
    for (let k=0;k<3;k++) {
      const colors=[['#a62827','#d6ae47','#a62827'],['#971f32','#971f32','#971f32'],['#28468b','#28468b','#28468b']];
      box(m,f,offset+0.04,offset+1.57,y+6.18+k*0.31,y+6.49+k*0.31,-0.01,0.01,colors[j][k]);
    }
  }
  group.add(new THREE.Mesh(m.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})),
    new THREE.Mesh(walk.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,map:portStoneTexture(),side:THREE.DoubleSide})));
  return group;
}
