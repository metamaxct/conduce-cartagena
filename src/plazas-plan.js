// Huellas OSM, levantamiento PNOA y parcelas de Catastro INSPIRE.
export const RISUENO = [[206.4,-267.7],[228.6,-281.8],[232.9,-277],[256.4,-250.5],
  [246.8,-240.7],[255.2,-230.3],[245.1,-222.7],[215.5,-258.8]];
export const INMACULADA = [229,-254.5];
export const DAVO = [212.1,-253.5];
export const INMACULADA_MONUMENT = {
  id:'inmaculada', name:'Monumento a la Inmaculada', x:INMACULADA[0], z:INMACULADA[1],
  turn:Math.atan2(DAVO[0]-INMACULADA[0],DAVO[1]-INMACULADA[1]),
};
export const MANDARACHE = [[-1.2,-1824.5],[10.5,-1831],[16.8,-1832.3],[24.8,-1832],[32.3,-1830.3],
  [38.3,-1825.7],[42.7,-1818.5],[46.3,-1811.5],[48.2,-1805],[48.2,-1797.7],[46.5,-1792.3],
  [43,-1786],[38,-1781.5],[29.2,-1776],[17.2,-1769.5],[5,-1762.5],[-7.2,-1755.2],
  [-14.3,-1751.8],[-20,-1750],[-26.7,-1749.7],[-33.2,-1751.2],[-39.5,-1754.2],[-43.5,-1758.5],
  [-46.8,-1764.2],[-49.7,-1771.2],[-51,-1779.3],[-49.8,-1787],[-46.2,-1794.5],[-40.7,-1799.7],
  [-34.8,-1804],[-22.3,-1811.5],[-10.7,-1818.3]];
export const MANDARACHE_POOL = [[-40.5,-1776],[-15.8,-1781.7],[-2.8,-1761],[-27,-1754.3]];
export const MANDARACHE_MONOLITH = [-19.75,-1764.4];

export function preparePlazaDestinations(map) {
  for (const [n,[x,z]] of [
    ['Plaza del Risueño',[229.8,-255.6]],
    ['Casa Moreno · Carthagineses y Romanos',[194.5,-269.8]],
    ['Decumano · Plaza de los Tres Reyes',[-104,-188]],
    ['Rotonda del Mandarache · Plaza Severo Ochoa',MANDARACHE_MONOLITH],
  ]) if (!map.landmarks.some((p) => p.n===n)) map.landmarks.push({ n, x, z, label: false });
}

export const PLAZA_FRONTS = {
  w273735374: { street: 'Plaza del Ayuntamiento', edges: [
    [0,[0,null,'canonEste']], [1,[0,16.6,'canonEste'],[16.6,null,'canonOeste']],
    [2,[0,null,'canonOeste']], [3,[0,null,'canonOeste']], [4,[0,12,'canonOeste'],[12,null,'ayuntamientoCentro']],
    [5,[0,5.1,'ayuntamientoCentro'],[5.1,null,'ayuntamientoMuseo']], [6,[0,18,'ayuntamientoMuseo'],[18,null,'monjas']],
  ] },
  w273735370: { street: 'Plaza José María Artés', edges: [
    [5,[0,null,'artesEste']], [6,[0,12,'artesEste'],[12,25.1,'artesCentro'],[25.1,null,'artesOeste']],
    [7,[0,null,'artesOeste']],
  ] },
  w273610283: { street: 'Plaza de Risueño', edges: [
    [14,[0,4.6,'risuenoOcre'],[4.6,10.3,'risuenoMalva'],[10.3,16.8,'risuenoDavo'],
      [16.8,25.4,'risuenoMirador'],[25.4,30.6,'risuenoLadrillo'],[30.6,null,'risuenoModerno']],
  ] },
  w273610923: { street: 'Plaza de Risueño', edges: [
    [5,[0,16.1,'risuenoBlanco'],[16.1,25.2,'risuenoMostaza'],[25.2,null,'risuenoChaflan']],
    [6,[0,null,'risuenoChaflan']], [7,[0,null,'risuenoChaflan']],
  ] },
  w273615596: { street: 'Plaza de Risueño', edges: [
    [1,[0,null,'berruezo']], [2,[0,10.8,'berruezo'],[10.8,null,'risuenoGris']], [3,[0,null,'risuenoGris']],
  ] },
  w273615598: { street: 'Plaza de Risueño', keepShell: true, edges: [[2,[0,4,'risuenoOcre'],[4,null,'risuenoMalva']]] },
  w224102554: { street: 'Plaza de Risueño', edges: [
    [0,[0,13.4,'risuenoFortuna'],[13.4,null,'risuenoDuque']], [4,[0,null,'risuenoFortuna']], [5,[0,null,'risuenoFortuna']],
  ] },
};

export const PLAZA_APPEARANCES = {
  canonEste: [6,'#b3a58f','#dbd3bc','bBbbw/bBbbw/bBbbw/wwwww','xddd',{ base:'#a3917c' }],
  canonOeste: [7,'#ad7561','#bd9a83','f.f/f.f/f.f/f.f/w.w','xxd',{ base:'#78655c', height:20.9 }],
  ayuntamientoCentro: [5,'#b98e72','#ded2b9','qbqb/bbbb/bbbb/wwww','xSxd',{ base:'#9b7c63', masonry:'brick' }],
  ayuntamientoMuseo: [7,'#9b6655','#b89582','f.f/f.f/f.f/f.f/ww','xSdx',{ base:'#806a5f', height:20.9 }],
  monjas: [3,'#c7ae8f','#dbc6ac','bbbl/bbbl','xxd',{ base:'#a09280' }],
  artesEste: [6,'#b58772','#c4b8aa','bbB/bbB/bbB/wwB','xxd',{ base:'#807469' }],
  artesCentro: [5,'#bca889','#daceb5','bgb/bgb/bsb/www','xdx'],
  artesOeste: [5,'#c7b9a2','#ddd1be','bb/gb/bb/bb','dx',{ base:'#988f83' }],
  risuenoOcre: [4,'#bc8b5f','#eed3aa','ob/gb/ob','xd',{ masonry:'stone' }],
  risuenoMalva: [3,'#bb8172','#e1bfa6','bb/ao','dx'],
  risuenoMirador: [3,'#a87966','#d9c6a9','g/og','dxd',{ masonry:'brick' }],
  risuenoDavo: [5,'#d0b998','#f0e2c9','gq/gq/gq/wb','xxd',{
    base:'#96877c', sign:['PANADERÍA · DAVÓ · CONFITERÍA','#284457'],
  }],
  risuenoLadrillo: [5,'#9d5a4e','#dbd7cc','FF/FF/FF/FF','xd',{ base:'#7f6d63' }],
  risuenoModerno: [5,'#94735f','#d8cbb5','bqq/bqq/bqq/wqq','xdd'],
  risuenoBlanco: [5,'#c7c0ac','#ede7da','bqbb/bqbb/bqbb/www','ddxd',{base:'#ad9b7f'}],
  risuenoMostaza: [4,'#c6af7c','#e4d7b4','bbB/bbB/bww','xdx'],
  risuenoChaflan: [4,'#c1ad91','#ded2bb','gob/obg/bob','dxd',{masonry:'stone'}],
  berruezo: [4,'#a65746','#d1aa79','qob/obo/obo','pxd',{
    masonry:'brick', base:'#8e493c', height:13.05, balconyColor:'#3c3533',
  }],
  risuenoGris: [4,'#808187','#c2b9ab','ao/ao/ao','pS',{base:'#777371', masonry:'stone', height:13.05}],
  risuenoFortuna: [5,'#c3b294','#e2d8be','bbqb/bbqb/bbqb/wwb','dSx',{base:'#9d8d77'}],
  risuenoDuque: [6,'#b08967','#d9c6ac','bLw/bLw/bLw/bLw/ww','xdx'],
};
