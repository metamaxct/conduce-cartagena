import * as THREE from '../vendor/three.module.js';
import { drawSign } from './elevations.js';
import { beam, box, cap, centroid, edgesOf, frame, lathe, mesher, noise, quad, shade } from './landmarks-kit.js';
import { DECUMANO, LAGO, LAGO_EXCAVATIONS, LAGO_PAVEMENT, NINFEO, lagoTerrainPatch } from './lago-plan.js';
import { portStoneTexture } from './port-plaza.js';
import { branch, crown } from './san-francisco-trees.js';
import { pavedForecourt } from './street-paving.js';
import { pointInRing } from './world.js';

const STONE='#beb5a4', SOIL='#aa8565', IRON='#737b77';
const TILE=['#c5bfb3','#c8c0b3','#c2bdb0','#c9c4b8'];
const ALONG=[0.814,-0.581], ACROSS=[0.581,0.814];
const OMBUES=[[311.1,-329.4,11.3,6.6],[323.4,-339.3,13.3,7.6],[308.6,-312,12.4,8.0],[316,-298.6,11.8,7.4]];
const ARAUCARIAS=[[350.5,-327.1,17.4],[354.8,-320.6,14.4]];
const PALMS=[[304.6,-301.8,0.72],[321.8,-294.6,0.97],[330.3,-296.6,0.70],[352.4,-331.5,0.76]];
const BEDS=[
  [[300.7,-320],[309.1,-325.1],[317.2,-312.0],[307.8,-305.0],[303.4,-308.4]],
  [[307.6,-334.8],[326.7,-347.5],[330.8,-341.7],[311.1,-327.6]],
  [[302.5,-301.6],[317.9,-312.8],[324.7,-302.5],[308.3,-294.4]],
  [[311.3,-294.1],[326.3,-301.1],[338.5,-295.7],[330.7,-289.8],[320.3,-286.2]],
  [[346.6,-331.4],[351.2,-334.4],[362.0,-315.1],[355.2,-313.1]],
  [[345.1,-307.8],[352,-310.8],[357.1,-305.4],[343.8,-296.0],[340.6,-300.9]],
];
const inLago = (x,z) => x>=291 && x<=367 && z>=-354 && z<=-278 && pointInRing(x,z,LAGO);
export const managesLagoTrees = (x,z) => x>283 && x<372 && z>-361 && z<-273 && pointInRing(x,z,LAGO_PAVEMENT);
export const lagoTrees = () => [...PALMS.map(([x,z,scale]) => ({x,z,scale,kind:'fan',palm:true})),
  { x:345.6,z:-307.3,scale:1.04,kind:'laurel' }];

export function replacesLagoPath(road,x,z) {
  return road.k==='footway' && inLago(x,z) ||
    road.k==='living_street' && road.n==='Plaza de La Merced' && managesLagoTrees(x,z);
}

function floorPoint(f,s,t) {
  const [x,,z]=f.at(s,0,t);
  return [x,z];
}

function cobbles(m,f,ring,y) {
  for (let row=0; row<7; row++) {
    for (let col=0; col<35; col++) {
      const s=-15.55+col*0.91+(row%2)*0.43+(noise(col,9+row)-0.5)*0.13;
      const t=-2.85+row*0.84+(noise(row,col+11)-0.5)*0.09;
      const w=0.37+noise(col,row)*0.055;
      const stone=[[-w,-0.24],[-w*0.6,-0.38],[w*0.62,-0.37],[w,0.04],[w*0.63,0.38],[-w*0.76,0.32]]
        .map(([a,b],k) => floorPoint(f,s+a+(noise(k+row,col)-0.5)*0.16,t+b+(noise(k+col,row)-0.5)*0.12));
      if (stone.every(([x,z]) => pointInRing(x,z,ring))) cap(m,stone,y+0.07+noise(col,row)*0.10,shade(STONE,0.84+noise(row,col)*0.24));
    }
  }
}

function rubble(m,f,start,end,t,y,depth) {
  for (let row=0; row<2; row++) {
    for (let s=start+0.30*row; s<end-0.18; s+=0.68) {
      const h=0.24+0.16*noise(s,t+row);
      box(m,f,s,Math.min(end,s+0.64),y+row*0.19,y+row*0.19+h,t-depth/2,t+depth/2,
        shade('#b0987a',0.82+0.29*noise(t,s+row)));
    }
  }
}

function romanRoad(m,ring,y) {
  const f=frame([328.6,-326],ALONG,ACROSS);
  cobbles(m,f,ring,y);
  rubble(m,f,-14,13.5,-3.18,y,0.54);
  rubble(m,f,-13,13.6,3.35,y,0.60);
  box(m,f,-12.5,12.5,y-0.01,y+0.06,3.72,4.65,'#88765e');
  rubble(m,f,-7.7,-3.0,5.25,y-0.06,0.65);
}

function nymphaeum(m,ring,y) {
  const f=frame([337.4,-314.4],ALONG,ACROSS);
  // Pavimento y canal del ninfeo, con la exedra curva incompleta.
  box(m,f,-4.9,5.8,y,y+0.09,-2.1,2.7,'#c6b598');
  box(m,f,-4.45,5.5,y+0.093,y+0.105,-1.7,-1.18,'#8e7459');
  for (let k=0;k<19;k++) {
    const a=0.16+Math.PI*k/19, b=0.16+Math.PI*(k+0.91)/19;
    const piece=[floorPoint(f,Math.cos(a)*4.65,Math.sin(a)*4.65),
      floorPoint(f,Math.cos(b)*4.65,Math.sin(b)*4.65),
      floorPoint(f,Math.cos(b)*5.35,Math.sin(b)*5.35), floorPoint(f,Math.cos(a)*5.35,Math.sin(a)*5.35)];
    if (!piece.every(([x,z]) => pointInRing(x,z,ring))) continue;
    const top=y+0.31+noise(k,5)*0.26, stone=shade('#c2ac8b',0.83+noise(4,k)*0.27);
    cap(m,piece,top,stone);
    for (const {f:side,len} of edgesOf(piece)) box(m,side,0,len,y,top,-0.032,0,stone);
  }
  rubble(m,f,-8.7,7,-2.3,y,0.59);
  rubble(m,f,-5.7,5.4,-3.5,y-0.21,0.7);
  rubble(m,frame([330.4,-308.8],ACROSS,ALONG),-1.6,5.5,0,y,0.65);
}

function barrier(m,group,world,edge,label) {
  const {f,len}=edge;
  const ground=(s) => {
    const [x,,z]=f.at(s,0);
    return world.heightAt(x,z)+0.29;
  };
  const panels=Math.ceil(len/2.5), panelWidth=len/panels;
  for (let i=0;i<panels;i++) {
    const a=i*panelWidth, b=a+panelWidth, mid=(a+b)/2, y=ground(mid);
    const [x,,z]=f.at(a,0);
    world.addObstacle(x,z,panelWidth*0.58);
    box(m,f,a-0.037,a+0.037,ground(a)-0.07,ground(a)+1.78,-0.07,0.07,IRON);
    if (label && i<2 && panelWidth>1.8) {
      const r=0.64, p=y+0.91;
      box(m,f,a,b,y,y+0.255,-0.033,0.033,'#b7b9b2');
      box(m,f,a,b,y+1.57,y+1.75,-0.033,0.033,'#b7b9b2');
      for (let row=0;row<14;row++) {
        const low=y+0.255+row*0.094, high=low+0.095;
        const gap=Math.sqrt(Math.max(0,r*r-(low+0.047-p)**2));
        const tone=row%2===0?'#aaaead':'#b8bcb7';
        box(m,f,a,mid-gap,low,high,-0.025,0.025,tone);
        box(m,f,mid+gap,b,low,high,-0.025,0.025,tone);
      }
      for (const s of [-0.06,0.045]) {
        const t=s>0?0.035:-0.035;
        for (let k=0;k<18;k++) {
          const a0=k*Math.PI/9,a1=(k+1)*Math.PI/9;
          beam(m,f.at(mid+Math.cos(a0)*r,p+Math.sin(a0)*r,t),f.at(mid+Math.cos(a1)*r,p+Math.sin(a1)*r,t),
            0.026,'#d7d9d4');
        }
      }
    } else if (label) {
      for (let row=0;row<17;row++) {
        const bottom=row*0.103;
        quad(m,f.at(a,ground(a)+bottom,0.025),f.at(b,ground(b)+bottom,0.025),
          f.at(b,ground(b)+bottom+0.104,0.033),f.at(a,ground(a)+bottom+0.104,0.033),
          row%2===0?'#a7adab':'#b8bcb9');
      }
    } else {
      for (let s=a+0.12;s<b;s+=0.13) box(m,f,s-0.012,s+0.012,ground(s)+0.03,ground(s)+1.53,-0.014,0.014,IRON);
      for (const h of [0.09,0.80,1.52]) beam(m,f.at(a,ground(a)+h),f.at(b,ground(b)+h),0.025,IRON);
    }
  }
  if (label) {
    const s=len*0.72, y=ground(s)+0.94;
    drawSign(group,f,s,y,Math.min(len*0.53,10.5),label,'#983c39',{height:0.72,depth:0.06});
  }
}

function excavation(m,group,world,ring,deep,label,mainEdge,ruins) {
  const bottom=Math.min(...ring.map(([x,z]) => world.heightAt(x,z)))-deep;
  cap(m,ring,bottom,SOIL);
  for (const edge of edgesOf(ring)) {
    const {f,len,i}=edge;
    const n=Math.ceil(len/1.6);
    for (let j=0;j<n;j++) {
      const a=len*j/n,b=len*(j+1)/n;
      const [x,,z]=f.at(a,0),[u,,v]=f.at(b,0);
      const y0=world.heightAt(x,z)+0.29,y1=world.heightAt(u,v)+0.29;
      for (let layer=0;layer<5;layer++) {
        const l0=layer/5,l1=(layer+1)/5, color=shade(SOIL,0.88+0.16*l1+0.17*noise(j+13*i,layer));
        quad(m,[x,bottom+(y0-bottom)*l0,z],[u,bottom+(y1-bottom)*l0,v],
          [u,bottom+(y1-bottom)*l1,v],[x,bottom+(y0-bottom)*l1,z],color);
      }
      beam(m,[x,y0+0.02,z],[u,y1+0.02,v],0.13,'#c0b9a7');
    }
    barrier(m,group,world,edge,i===mainEdge?label:null);
  }
  ruins(m,ring,bottom+0.025);
}

// Ombúes de copa ancha, varios troncos y la base abultada que recogen las fotos de El Lago.
function ombu(m,world,x,z,h,r) {
  const y=world.heightAt(x,z)+0.34;
  const bark='#8d7a64', leaves=['#48573a','#536340','#5c6e43','#67774b','#76844f'];
  lathe(m,x,z,[[r*0.23,y-0.18],[r*0.20,y+0.36],[r*0.14,y+1.12],[r*0.107,y+1.83]],12,bark,{ribs:4});
  for (let i=0;i<8;i++) {
    const theta=i*Math.PI/4+0.34*noise(z,i), dx=Math.cos(theta),dz=Math.sin(theta);
    const rootReach=r*(0.255+noise(i,x)*0.092);
    const a=[x+dx*rootReach,y+0.08,z+dz*rootReach];
    branch(m,a,[x+dx*r*0.12,y+0.64,z+dz*r*0.12],0.13,0.39,bark,7);
    branch(m,[x+dx*r*0.11,y+1.02,z+dz*r*0.11],
      [x+dx*r*0.26,y+h*0.40,z+dz*r*0.26],r*0.075,r*0.041,bark,7);
    const tip=[x+dx*r*0.61,y+h*(0.58+noise(x,i)*0.08),z+dz*r*0.61];
    branch(m,[x+dx*r*0.26,y+h*0.40,z+dz*r*0.26],tip,r*0.041,0.086,bark,6);
    crown(m,tip,[r*0.35,h*0.20,r*0.34],x+4*i,leaves);
  }
  for (const [j,dx,dz] of [[0,0.17,0.2],[1,-0.23,-0.17],[2,0.07,-0.28]]) {
    crown(m,[x+r*dx,y+h*(0.80+j*0.026),z+r*dz],[r*0.47,h*0.21,r*0.36],z+j,leaves);
  }
  world.addObstacle(x,z,r*0.28);
}

function araucaria(m,world,x,z,h) {
  const y=world.heightAt(x,z)+0.30, bark='#776552';
  lathe(m,x,z,[[0.46,y-0.12],[0.31,y+0.88],[0.21,y+h*0.46],[0.11,y+h*0.82],[0,y+h]],9,bark);
  for (let k=0;k<8;k++) {
    const level=y+h*(0.31+k*0.087), r=h*(0.206-k*0.019);
    const count=k<5?7:5;
    for (let j=0;j<count;j++) {
      const a=j*2*Math.PI/count+k*0.56, dx=Math.cos(a), dz=Math.sin(a);
      const tip=[x+dx*r,level+r*0.13,z+dz*r];
      branch(m,[x,level,z],tip,0.089-k*0.008,0.019,bark,5);
      for (let q=0;q<3;q++) {
        const t=0.36+q*0.26, span=r*(0.21-q*0.019);
        const p=[x+dx*r*t,level+r*0.16,z+dz*r*t];
        m.tri([p[0]-dz*span,p[1]-0.06,p[2]+dx*span], [p[0]+dz*span,p[1]-0.06,p[2]-dx*span],
          [p[0]+dx*r*0.23,p[1]+r*0.19,p[2]+dz*r*0.23],'#485d3d');
        m.tri([p[0]-dz*span,p[1]-0.06,p[2]+dx*span], [p[0]+dx*r*0.11,p[1]+0.24,p[2]+dz*r*0.11],
          [p[0]+dx*r*0.23,p[1]+r*0.19,p[2]+dz*r*0.23],'#607349');
      }
    }
  }
  world.addObstacle(x,z,0.48);
}

function furnished(m,world) {
  for (const ring of BEDS) {
    const [x,z]=centroid(ring);
    pavedForecourt(m,world,ring,[x,z],15,'#65734b',() => false,0.39);
    for (const {f,len} of edgesOf(ring)) {
      const [ax,,az]=f.at(0,0),[bx,,bz]=f.at(len,0);
      beam(m,[ax,world.heightAt(ax,az)+0.36,az],[bx,world.heightAt(bx,bz)+0.36,bz],0.097,'#a5a18e');
    }
  }
  for (const tree of OMBUES) ombu(m,world,...tree);
  for (const tree of ARAUCARIAS) araucaria(m,world,...tree);
  for (const [x,z,turn] of [[333.1,-342.3,0],[336,-342.1,0],[338.4,-341.2,0],
    [300.6,-315.3,1],[312,-292.2,1],[354.8,-311,1],[343.4,-298.1,0]]) {
    const y=world.heightAt(x,z)+0.28;
    const f=frame([x,z],turn?ACROSS:ALONG,turn?ALONG:ACROSS);
    box(m,f,-1.04,1.04,y+0.43,y+0.56,-0.44,0.44,'#e0dbd0');
    for (const s of [-0.88,0.88]) box(m,f,s-0.16,s+0.16,y,y+0.44,-0.40,0.40,'#d7d2c7');
    world.addObstacle(x,z,0.62);
  }
  for (const [x,z] of [[299,-314.5],[316.6,-287.5],[339.8,-294.4],[357.1,-310.6],[351.6,-333.9],[332.9,-347.2]]) {
    const y=world.heightAt(x,z)+0.28;
    lathe(m,x,z,[[0.13,y],[0.12,y+0.58],[0.061,y+0.62],[0.046,y+4.08],
      [0.21,y+4.1],[0.17,y+4.19],[0,y+4.26]],8,'#676b66');
    world.addObstacle(x,z,0.16);
  }
}

export function buildLago(world) {
  const group=new THREE.Group();
  group.name='El Lago · Plaza de la Merced y excavaciones';
  const m=mesher(), plaza=mesher(2.84);
  const patch=lagoTerrainPatch(world.data);
  world.terrainPatch=patch;
  const {x0,z0,step}=world.data.terrain;
  const a=x0+patch.ix0*step,b=x0+patch.ix1*step,c=z0+patch.iz0*step,d=z0+patch.iz1*step;
  const terrain=[[a,c],[b,c],[b,d],[a,d]];
  const centre=[331,-320], noStreet=() => false;
  pavedForecourt(m,world,terrain,centre,65,'#bfae8e',noStreet,0,LAGO_EXCAVATIONS);
  pavedForecourt(plaza,world,LAGO_PAVEMENT,centre,65,(i,j) => TILE[Math.floor(noise(i,j)*TILE.length)],
    () => true,0.27,LAGO_EXCAVATIONS);
  excavation(m,group,world,DECUMANO,1.45,'DECUMANO MÁXIMO',1,romanRoad);
  excavation(m,group,world,NINFEO,1.73,'NINFEO ROMANO',1,nymphaeum);
  furnished(m,world);
  group.add(new THREE.Mesh(m.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})),
    new THREE.Mesh(plaza.geometry(),new THREE.MeshLambertMaterial({vertexColors:true,map:portStoneTexture(),side:THREE.DoubleSide})));
  return group;
}
