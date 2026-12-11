// Perímetro, catas y parterres sobre ortofoto PNOA. Medidas del Decumano según la excavación municipal.
export const LAGO = [[292,-319.4],[337.7,-352.8],[356.6,-330.7],[366,-310.6],
  [351,-300.6],[333,-286.9],[322.4,-279.8],[309.3,-293.4]];
export const LAGO_PAVEMENT = [[284.8,-323.7],[337.3,-360.2],[347.6,-355.7],
  [362.4,-334.3],[371.1,-314.3],[351.2,-300.8],[332.9,-286.8],
  [316.8,-274.1],[300.2,-295.9],[284,-316.3]];

export const DECUMANO = [[309.8,-326.7],[329.7,-341.1],[340.9,-338.5],[346.8,-330.6],[319.3,-310.5]];
export const NINFEO = [[320.4,-309],[346.8,-327.9],[353.7,-316.2],[344.5,-309.1],
  [337.5,-301],[327.8,-299.5]];
export const LAGO_EXCAVATIONS = [DECUMANO,NINFEO];
export const ARCO = [509.4,-400.6];

export function lagoTerrainPatch(data) {
  const { x0, z0, step } = data.terrain;
  const snap = (value, origin, round) => round((value-origin)/step);
  return {
    ix0: snap(308,x0,Math.floor), ix1: snap(355,x0,Math.ceil),
    iz0: snap(-342,z0,Math.floor), iz1: snap(-298,z0,Math.ceil),
  };
}

export function prepareLagoDestinations(map) {
  for (const [n,x,z] of [['Plaza de la Merced · El Lago',350,-309],
    ['Decumano Máximo · El Lago',326,-328],['Rectorado de la UPCT',498,-442],['Arco de la Misericordia',...ARCO]]) {
    if (!map.landmarks.some((p) => p.n===n)) map.landmarks.push({ n, x, z, label: false });
  }
}

export const LAGO_FRONTS = {
  w273616575: { street:'Plaza de la Merced', shellAxis:[0.81,-0.587], edges:[
    [0,[0,5.3,'lagoEncalado'],[5.3,null,'lagoEsquina']],
    [1,[0,4.7,'lagoEsquina'],[4.7,9,'lagoMiradorMetal'],[9,24.3,'lagoTorreLadrillo'],
      [24.3,29.3,'lagoCarpinteria'],[29.3,37.5,'lagoMiradorDorado'],[37.5,56.1,'lagoTorreDorada'],
      [56.1,null,'casaCelestino']],
    [2,[0,7.5,'lagoCelestinoLateral'],[7.5,null,'lagoCelestinoTrasera']],
  ] },
  w273616837: { street:'Subida a San Diego', shellAxis:[0.81,-0.586], edges:[
    [0,[0,11.6,'lagoEsquina'],[11.6,16,'lagoEncalado'],[16,22.3,'lagoSanDiegoLadrillo'],
      [22.3,null,'lagoSanDiegoTorre']],
    [3,[0,null,'lagoAdosadoMuram']], [5,[0,1.8,'lagoAdosadoMuram'],[1.8,null,'lagoLienzo']],
    [6,[0,16.2,'lagoLienzo'],[16.2,null,'lagoEsquina']],
  ] },
  w273615601: { street:'Plaza de la Merced', edges:[
    [8,[0,13,'lagoAzulejo'],[13,null,'lagoViviendas']],
    [0,[0,9.3,'lagoViviendas'],[9.3,14.3,'lagoEncalado'],[14.3,17.8,'lagoMedianera'],[17.8,null,'lagoAzulejo']],
    [1,[0,2.5,'lagoAzulejo'],[2.5,6.7,'lagoRosa'],[6.7,15.3,'lagoRosadoMirador'],[15.3,null,'lagoRosa']],
  ] },
  w303757915: { street:'Calle del Alto', keepShell:true, edges:[[0,[0,null,'lagoEstrecho']],[1,[0,null,'lagoEncalado']]] },
};

export const LAGO_APPEARANCES = {
  casaCelestino:363,
  lagoCelestinoLateral: [5,'#a89d88','#ded2b6','gb/gb/ob/ww','dd',{height:17.3,masonry:'stone'}],
  lagoCelestinoTrasera: [4,'#b4a893','#dbd0b9','ob/bb/ww','dxd',{height:14.6}],
  lagoEstrecho: [4,'#a78370','#cdbca8','gb/gb/ww','dx',{ base:'#8f7d71', height:12.9 }],
  lagoEncalado: [4,'#d7cdb5','#ede4d2','ob/ob/ww','dx',{ base:'#b3a28c', height:13.2 }],
  lagoEsquina: [5,'#c0aa87','#dbccb0','gb/gb/gb/wb','xx',{ base:'#aa987d', height:16.2 }],
  lagoMiradorMetal: [5,'#d7c9a9','#ddd7c3','q/q/q/w','xd',{ height:16.6 }],
  lagoTorreLadrillo: [11,'#a9705b','#d5c1a8','LwL/LwL/LwL/LwL/LwL/LwL/LwL/Lw./.w./.w.',
    'xxdx',{ height:31.3, masonry:'brick', base:'#b5a697', balconyColor:'#9b9481' }],
  lagoCarpinteria: [4,'#b9916e','#baa78d','b/b/w','x',{ height:13.2, base:'#b5936c' }],
  lagoMiradorDorado: [5,'#c1a57d','#e4ccb0','q/q/b/o','dx',{ height:16.4, base:'#b7aa92' }],
  lagoTorreDorada: [9,'#bb966c','#dbc4a2','LwL/LwL/LwL/LwL/LwL/LwL/.wL/.wL',
    'dxxx',{ height:26.3, base:'#aa9b85', balconyColor:'#9f9077' }],
  lagoSanDiegoLadrillo: [6,'#a7775d','#c2ad92','Bb/Bb/Bb/Bb/wb','xx',{height:18.9,masonry:'brick'}],
  lagoSanDiegoTorre: [7,'#b99f7c','#ceb99a','wwfw/wwfw/wwfw/wwfw/wwfw/wwfw','xxdx',
    {height:21.7,base:'#998a77',bayPitch:3.52,shopPitch:5.5}],
  lagoAdosadoMuram: [4,'#bf996b','#d9c198','gb/ob/ow','xd',{height:13.2}],
  lagoLienzo: [4,'#c4a783','#d8c6a9','wwqww/wwqww/wbqww','xxd',{ base:'#ac9a84', height:13.8 }],
  lagoAzulejo: [5,'#c5a274','#e2c6a3','qww/qww/qww/wbw','ddx',{base:'#ad8e73',height:15.8}],
  lagoViviendas: [6,'#aa8466','#ccb498','Bw/Bw/Bw/Bw/ww','xxd',{
    base:'#946f60', height:18.3, sign:['CARNICERÍA CARTAGENA','#e4e6d9'], balconyColor:'#716a5d',
  }],
  lagoMedianera: [1,'#a88667','#c7ad82','.','.',{height:3.7}],
  lagoRosa: [3,'#b48977','#d9bcab','ob/ow','xd',{base:'#a88e72',height:10.1}],
  lagoRosadoMirador: [4,'#b88f79','#d4b8a3','gb/bb/ww','xxd',{base:'#ad927c',height:12.8}],
};
