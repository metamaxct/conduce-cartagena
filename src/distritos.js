import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';
import { drawSign } from './elevations.js';
import { buildPeralExhibit } from './peral.js';
import { moulding, windowFrame } from './facade-kit.js';
import { beam, box, cap, disc, edgesOf, frame, lathe, mesher, pitched, slab, wall } from './landmarks-kit.js';

const WALL = '#d1b988', STONE = '#dfd1b7', IRON = '#3a3b3a';
const TILE = '#886151', WOOD = '#745541';
export const SALA_PERAL = { id: 'w56061892', entrance: [-283.9,221.2], camera: [-299,193], look: [-306.6,178.5] };

function salaPeral(m, g, building, y) {
  const p = building.p;
  const sides = edgesOf(p);
  const line = [sides[0].mid,sides[2].mid];
  const eave = y+6.6;
  const ridge = y+8.8;
  pitched(m,null,p,...line,y,eave,ridge,'#856658',WALL);
  cap(m,p,y+0.052,'#9b9b91');
  for (const { f, len, i } of sides) {
    if (i===0 || i===2) slab(m,f,[[0,eave],[len/2,ridge],[len,eave]],-0.18,0,WALL);
    moulding(m,f,0,len,eave,0.37,STONE);
    if (i===1 || i===3) {
      const pitch=7.6, n=Math.round(len/pitch);
      for (let j=0;j<n;j++) {
        const a=j*len/n,b=(j+1)*len/n, s=(a+b)/2;
        const open = i===1 && j>=n-3;
        if (open) {
          box(m,f,a,a+0.42,y-0.36,eave,-0.30,0,WALL);
          box(m,f,b-0.40,b,y-0.36,eave,-0.30,0,WALL);
          box(m,f,a+0.42,b-0.40,y+4.81,eave,-0.30,0,WALL);
          box(m,f,a+0.42,b-0.40,y-0.15,y+0.32,-0.28,0,STONE);
          for (let z=s-1.6;z<s+2;z+=1.07) box(m,f,z-0.035,z+0.035,y+0.34,y+4.82,-0.04,0.07,IRON);
          wall(m,f,a+0.42,b-0.40,y+2.86,y+2.94,IRON,0.065);
        } else {
          box(m,f,a,b,y-0.35,eave,-0.26,0,WALL);
          windowFrame(m,f,s,y+2.1,Math.min(3.1,(b-a)*0.46),3.12,STONE,{curved:true,glass:'#54727b'});
        }
        box(m,f,a-0.04,a+0.20,y-0.28,eave+0.08,-0.31,0.19,STONE);
      }
    } else {
      box(m,f,0,len,y-0.34,eave,-0.26,0,WALL);
      windowFrame(m,f,len/2,y+0.12,3.8,4.59,STONE,{curved:true,glass:'#46555a'});
      disc(m,f,len/2,eave+0.78,0.49,0.038,IRON,12);
      if(i===2)drawSign(g,f,len/2,y+5.33,10.5,'MUSEO NAVAL · SALA ISAAC PERAL','#343938',{ height:0.52 });
    }
  }
  const f=sides[1].f;
  for (let s=3;s<sides[1].len-1;s+=7) {
    beam(m,f.at(s,eave-0.4,-0.23),f.at(s,eave-0.4,-15.15),0.13,'#6d6960');
    beam(m,f.at(s,eave-0.4,-0.23),f.at(s,ridge-0.22,-7.7),0.085,'#746e65');
    beam(m,f.at(s,eave-0.4,-15.15),f.at(s,ridge-0.22,-7.7),0.085,'#746e65');
    box(m,f,s-0.45,s+0.45,eave-0.41,eave-0.33,-8.4,-7.1,'#eee4c6');
  }
  const u = sides[1].along;
  g.add(buildPeralExhibit(-306.6,y+0.05,178.5,Math.atan2(u[0],u[1])));
  const display=frame([-297.4,185.8], u, sides[1].out);
  box(m,display,-1.03,1.03,y,y+0.95,-0.38,0.4,'#464848');
  drawSign(g,display,0,y+0.70,1.88,'SUBMARINO PERAL · 1888','#e6e4d7',{height:0.31,depth:0.42});
  for (let s=25;s<=49;s+=3.8) {
    const [x,,z]=f.at(s,0,-4.5);
    lathe(m,x,z,[[0.17,y],[0.12,y+0.1],[0.045,y+0.11],[0.045,y+0.72],[0.09,y+0.76],[0,y+0.80]],7,IRON);
  }
}

function cannonCollection(m, world) {
  const line=frame([-171.3,247.4],[-0.972,0.235],[0.235,0.972]);
  // Doce piezas de museo sobre sus pedestales, orientadas hacia la dársena.
  for(let i=0;i<12;i++){
    const s=i*5.35;
    const [x,,z]=line.at(s,0);
    const y=world.heightAt(x,z);
    box(m,line,s-0.54,s+0.54,y-0.20,y+0.62,-0.87,0.85,'#a69e8c');
    box(m,line,s-0.43,s+0.43,y+0.60,y+0.76,-0.79,0.77,'#bbb2a1');
    const a=0.034*(i%3)+0.23;
    const profile=[[0,0],[0.19,0.04],[0.26,0.26],[0.215,0.58],[0.165,1.5],[0.153,2.52],[0.175,2.6],[0,2.6]];
    const marker=mesher();
    lathe(marker,0,0,profile,11, i%3===0 ? '#3d3d37' : '#2c3333');
    const base=line.at(s,y+0.78,-1.18);
    const direction=new THREE.Vector3(line.out[0], a/3, line.out[1]).normalize();
    const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    const positions=marker.geometry().getAttribute('position');
    for(let k=0;k<positions.count;k+=3) {
      const vertex=(j)=>new THREE.Vector3().fromBufferAttribute(positions,k+j).applyQuaternion(rotation).add(new THREE.Vector3(...base)).toArray();
      m.tri(vertex(0),vertex(1),vertex(2),'#363a39');
    }
    if(!world.onGroundRoad(x,z))world.addObstacle(x,z,0.65);
  }
}

function church(m,g,p,y) {
  const cream='#e0d1b0', limestone='#eee1c5';
  const sides=edgesOf(p);
  const {f,len}=sides[3];
  const eave=y+8.8;
  pitched(m,null,p,sides[0].mid,sides[3].mid,y,eave,y+10.38,TILE,cream);
  for(const e of sides) {
    wall(m,e.f,0,e.len,y-0.55,eave,cream);
    wall(m,e.f,0,e.len,y-0.36,y+0.51,'#978b79',0.033);
    moulding(m,e.f,0,e.len,eave-0.11,0.28,limestone);
    if(e.i===3 || e.len<5)continue;
    for(let s=2.25;s<e.len-1.4;s+=4.2)windowFrame(m,e.f,s,y+4.75,1.0,1.78,limestone,{curved:true,glass:'#565c58'});
  }
  slab(m,f,[[0,eave-0.16],[len*0.25,eave],[len/2,y+10.74],[len*0.77,eave],[len,eave-0.16]],-0.1,0.22,limestone);
  windowFrame(m,f,len/2,y+0.16,2.7,4.9,limestone,{curved:true,glass:WOOD});
  for(const [s,h,r] of [[len/2,7.23,0.87],[len*0.18,4.38,0.71],[len*0.82,4.38,0.71]]) {
    disc(m,f,s,y+h,r+0.13,0.072,limestone,16);
    disc(m,f,s,y+h,r,0.088,'#43413d',16);
  }
  for(const s of [0.24,len*0.30,len*0.70,len-0.24])box(m,f,s-0.12,s+0.12,y+0.55,eave,-0.06,0.23,limestone);
  drawSign(g,f,len/2,y+5.36,8.3,'SANTIAGO APÓSTOL','#6d5440',{height:0.34});
  const tower=frame(sides[4].mid,sides[4].along,sides[4].out);
  box(m,tower,-1.85,1.85,y-0.34,y+13.8,-1.82,1.82,cream);
  for(const h of [8.52,10.9,13.50])box(m,tower,-2,2,y+h,y+h+0.23,-1.98,1.98,limestone);
  windowFrame(m,tower,0,y+10.8,1.33,2.24,limestone,{curved:true,depth:1.824,glass:'#4c453c'});
  const [x,,z]=tower.at(0,0);
  lathe(m,x,z,[[1.81,y+13.69],[1.4,y+14.25],[0.53,y+15.2],[0.22,y+17.48],[0,y+17.9]],8,'#68574d');
  box(m,f,len/2-0.05,len/2+0.05,y+10.55,y+11.64,0,0.11,IRON);
  wall(m,f,len/2-0.34,len/2+0.34,y+11.21,y+11.30,IRON,0.115);
}

function pinos(m,g,p,y) {
  const base='#8f8271', body='#d3bd9e', trim='#b08f72', roof='#938370';
  for(const {f,len,i} of edgesOf(p)) {
    const top=y+9.2;
    box(m,f,0,len,y-0.72,top,-0.19,0,body);
    wall(m,f,0,len,y-0.52,y+0.72,base,0.035);
    for(const h of [1,3.0,6.17,8.91])moulding(m,f,0,len,y+h,h>8?0.34:0.18,trim);
    if(len<5)continue;
    let pitch=len/Math.max(1,Math.round(len/3.15));
    for(let s=pitch/2;s<len-0.4;s+=pitch){
      for(const h of [1.32,3.7,6.74]) {
        const door=i===0&&Math.abs(s-len/2)<pitch*0.5&&h===1.32;
        windowFrame(m,f,s,door?y+0.18:y+h,door?1.9:1.28,door?2.89:1.40,trim,{curved:door,glass:door?'#504137':'#68726c'});
      }
      if(i===0)box(m,f,s+pitch*0.39,s+pitch*0.47,y+1.02,y+8.84,0.021,0.12,trim);
    }
    if(i===0)drawSign(g,f,len/2,y+3.28,14,'SANTO Y REAL HOSPITAL DE LA CARIDAD','#65523e',{height:0.49});
  }
  cap(m,p,y+9.2,roof);
  for(const [x,z] of [[-896.5,-2851.88],[-836.86,-2851.32]]) {
    lathe(m,x,z,[[4.28,y-0.39],[4.28,y+0.72],[3.91,y+0.77],[3.91,y+8.93],[4.13,y+8.94],[4.13,y+9.22],[0,y+9.22]],18,body);
    for(let i=1;i<=5;i++){
      const theta=i*Math.PI/6, dx=Math.cos(theta),dz=Math.sin(theta);
      const pane=frame([x+dx*3.94,z+dz*3.94],[-dz,dx],[dx,dz]);
      for(const h of [1.37,3.74,6.78])windowFrame(m,pane,0,y+h,0.87,1.42,trim,{glass:'#737b72'});
    }
  }
}

function mares(m,g,p,y) {
  const sides=edgesOf(p), f=sides[0].f;
  pitched(m,m,p,sides[1].mid,sides[3].mid,y-0.43,y+3.1,y+4.56,'#9b5848','#d6c6ab');
  for (const e of sides) {
    if(e.len<3)continue;
    const count=Math.max(2,Math.round(e.len/2.75));
    for(let j=0;j<count;j++){
      const s=e.len*(j+0.5)/count;
      windowFrame(m,e.f,s,y+0.28,Math.min(1.87,e.len/count*0.72),2.13,'#e1d7be',{glass:'#6d8888'});
    }
    moulding(m,e.f,0,e.len,y+3.09,0.42,'#e2d4b8');
  }
  box(m,f,0.4,sides[0].len-0.4,y+2.65,y+2.85,0,3.25,'#d7c6a9');
  for(let s=0.6;s<sides[0].len-0.4;s+=4.15)box(m,f,s-0.052,s+0.052,y-0.1,y+2.65,3.02,3.18,'#c7bfad');
  drawSign(g,f,sides[0].len/2,y+2.75,9.5,'MARES BRAVAS','#5d4e42',{height:0.46,depth:3.26});
}

function fishShed(m, _group, p, y, height, paint, door) {
  const sides = edgesOf(p);
  const ends = [...sides].sort((a,b) => a.len - b.len).slice(0,2);
  const eave = y + height - 0.66;
  pitched(m,m,p,ends[0].mid,ends[1].mid,y-0.7,eave,y+height,'#97958c',paint);
  for (const {f,len} of sides) {
    wall(m,f,0,len,y-0.52,y+0.63,'#7c7970',0.033);
    wall(m,f,0,len,eave-0.08,eave+0.03,'#e1dfd0',0.09);
    const bays = Math.max(1,Math.round(len/5.6));
    const pitch = len/bays;
    for (let i=0;i<bays;i++) {
      const s = pitch*(i+0.5);
      if (pitch < 2.4) continue;
      box(m,f,s-pitch*0.34,s+pitch*0.34,y+0.06,eave-0.6,0.04,0.085,door);
      for (let rise=y+0.55;rise<eave-0.7;rise+=0.34) wall(m,f,s-pitch*0.34,s+pitch*0.34,rise,rise+0.028,'#5f6663',0.094);
      box(m,f,i*pitch-0.10,i*pitch+0.14,y-0.22,eave,0,0.23,'#c7c5b7');
    }
  }
}

const SPECIAL = {
  [SALA_PERAL.id]: ['Sala Isaac Peral · Museo Naval', 8.8, salaPeral, true],
  w273843854: ['Parroquia de Santiago Apóstol', 17.9, church],
  w133150621: ['Santo y Real Hospital de la Caridad', 9.2, pinos],
  w223187795: ['Restaurante Mares Bravas · Cala Cortina', 4.56, mares],
  w228116912: ['Nave del varadero de Santa Lucía', 5.2, (m,g,p,y) => fishShed(m,g,p,y,5.2,'#ac9b86','#68797c')],
  w228116919: ['Almacenes del varadero', 4.54, (m,g,p,y) => fishShed(m,g,p,y,4.54,'#aca899','#7b8c83')],
  w228116914: ['Taller del muelle pesquero', 5.8, (m,g,p,y) => fishShed(m,g,p,y,5.8,'#b3a98f','#7f6d5f')],
};

export function districtBuildings(world) {
  return world.data.buildings.flatMap((b,i)=>SPECIAL[b.id]&&!b.gone?[i]:[]);
}

export function buildDistricts(world, indices) {
  const group = new THREE.Group();
  group.name = 'Museo Naval, Santiago, Los Pinos y Cala Cortina';
  const material = new THREE.MeshLambertMaterial({ vertexColors:true,side:THREE.DoubleSide });
  for(const i of indices){
    const building=world.data.buildings[i];
    const [name,height,draw,room]=SPECIAL[building.id];
    const {low}=buildingSpan(world,building);
    const node=new THREE.Group(), m=mesher();
    node.name=name;
    building.n=name;
    building.h=height;
    building.roofAt=()=>low+height;
    if(room)building.solid=true;
    draw(m,node,room?building:building.p,low);
    node.add(new THREE.Mesh(m.geometry().deleteAttribute('uv'),material));
    group.add(node);
  }
  const m=mesher();
  cannonCollection(m,world);
  const display=new THREE.Mesh(m.geometry().deleteAttribute('uv'),material);
  display.name='Batería histórica del Museo Naval';
  group.add(display);
  return group;
}
