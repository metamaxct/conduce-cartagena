import * as THREE from '../vendor/three.module.js';
import { FORT_STOPS, EXTRA_GUIDE_STOPS, GUIDE_APPROACHES, NARRATIONS } from './guide-text.js';

const byId = id => document.getElementById(id);
const radius = 14;
const locales = ['es','en','fr'];
const prompts = {
  es:['Detente en la baliza para escuchar','En camino','Repetir','Siguiente','Pausar ruta','Continuar','Sonido desactivado · M'],
  en:['Stop at the beacon to listen','On the way','Replay','Next','Pause tour','Continue','Muted · M'],
  fr:['Arrêtez-vous près de la balise pour écouter','En route','Réécouter','Suivant','Pause','Continuer','Son coupé · M'],
};

function markers(scene, world, places) {
  const group = new THREE.Group();
  group.name = 'Balizas de la audioguía';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0c3446';
  c.strokeStyle = '#60f2d8';
  c.lineWidth = 6;
  c.beginPath(); c.arc(64,64,59,0,Math.PI*2); c.fill(); c.stroke();
  c.lineWidth = 10;
  c.beginPath(); c.arc(64,65,32,Math.PI,2*Math.PI); c.stroke();
  c.fillStyle = '#fff';
  for (const x of [27,83]) c.fillRect(x,62,18,29);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const icon = new THREE.SpriteMaterial({map:texture,depthWrite:false});
  const border = new THREE.MeshBasicMaterial({ color:0x55eed7,side:THREE.DoubleSide,transparent:true,opacity:0.73,depthWrite:false });
  const circle = new THREE.RingGeometry(radius - 0.25,radius,64).rotateX(-Math.PI/2);
  const pin = new THREE.RingGeometry(1.7,2.0,32).rotateX(-Math.PI/2);
  for (const p of places) {
    const point = new THREE.Group();
    point.position.set(p.x,world.heightAt(p.x,p.z)+0.34,p.z);
    const sprite = new THREE.Sprite(icon);
    sprite.position.y = 4;
    point.add(sprite,new THREE.Mesh(circle,border),new THREE.Mesh(pin,border));
    point.name = p.name;
    group.add(point);
  }
  scene.add(group);
  return group;
}

export function createGuide({scene, world, car, sound, auto, tours, current}) {
  const panel = byId('audioguide'), select = byId('language'), enable = byId('guide');
  const label = byId('guide-place'), time = byId('guide-time'), caption = byId('guide-caption');
  const language = byId('guide-lang'), replay = byId('guide-replay'), skip = byId('guide-skip'), tour = byId('guide-tour');
  const places = [...tours.sights,...FORT_STOPS,...EXTRA_GUIDE_STOPS].filter(p => NARRATIONS[p.id])
    .map(p => ({...p,...GUIDE_APPROACHES[p.id]}));
  const group = markers(scene,world,places);
  let clip, track, elapsed = 0, settled = 0, anchor, completed = false, suspended = false, loading = false;
  let generation = 0, delay = 0, startedAt = 0;
  let words = [];
  const cache = new Map();
  try {
    const lang = localStorage.getItem('guia-idioma');
    if (locales.includes(lang)) select.value = lang;
    enable.checked = localStorage.getItem('guia-balizas') !== 'no';
  } catch { /* Sin almacenamiento local. */ }

  function cancel() {
    delay=0;
    generation++;
    if (clip) { clip.stop(); clip.disconnect(); }
    clip = track = null;
    elapsed = settled = 0;
    completed = loading = false;
    caption.textContent = '';
  }
  function change() {
    cancel();
    auto.restartCommentary();
    try {
      localStorage.setItem('guia-idioma',select.value);
      localStorage.setItem('guia-balizas',enable.checked ? 'si':'no');
    } catch { /* Preferencias de esta sesión. */ }
  }
  select.onchange = enable.onchange = change;
  language.onclick = () => { select.value = locales[(locales.indexOf(select.value)+1)%3]; change(); };
  replay.onclick = () => { cancel(); auto.restartCommentary(); sound.unlock(); };
  skip.onclick = () => { cancel(); auto.skip(); };

  async function buffer(id) {
    const key = select.value + '/' + id;
    if (!cache.has(key)) {
      if (cache.size >= 4) cache.delete(cache.keys().next().value);
      const data = fetch(new URL('../assets/guide/'+key+'.mp3',import.meta.url),{signal:AbortSignal.timeout?.(12000)})
        .then(r=>{ if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
        .then(bytes=>sound.context.decodeAudioData(bytes))
        .catch(e=>{cache.delete(key);throw e;});
      cache.set(key,data);
    }
    return cache.get(key);
  }
  async function speak() {
    const token = generation;
    loading = true;
    try {
      const data = await buffer(track.id);
      if (token !== generation || sound.muted || suspended) return;
      clip = sound.context.createBufferSource();
      clip.buffer = data;
      clip.connect(sound.context.destination);
      startedAt = sound.context.currentTime - elapsed;
      clip.start(0,Math.min(elapsed,data.duration));
      clip.onended = () => { if (token === generation) completed = true; };
    } catch { /* Se mantienen los subtítulos si la voz aún no está en la caché. */ }
    finally { if (token === generation) loading = false; }
  }
  function pause(value) {
    if (value === suspended) return;
    suspended = value;
    if (value) {
      generation++;
      clip?.stop(); clip?.disconnect(); clip = null;
      loading = false;
    }
  }
  const put = (el,s) => { if (el.textContent !== s) el.textContent = s; };
  function update(dt,walking,photo) {
    const tuk = current()==='tuktuk' && !walking;
    const guided = tuk && auto.active;
    const hidden = photo || document.body.classList.contains('clean');
    group.visible = enable.checked && !hidden && !guided;
    const pos = [car.x,car.air?.y ?? 0,car.z];
    const moved = anchor && Math.hypot(...pos.map((v,i)=>v-anchor[i])) > 0.12;
    if (!guided && (moved || Math.abs(car.speed)>0.09)) {
      if (track) cancel();
      anchor = pos; settled = 0;
    } else {
      anchor ??= pos;
      settled += dt;
    }
    let near, distance = Infinity;
    places.forEach((p,i)=>{
      const d = Math.hypot(car.x-p.x,car.z-p.z);
      const marker = group.children[i];
      marker.visible = d < (car.air ? 550:210);
      if (marker.visible) marker.children[0].scale.setScalar(Math.min(9,1.55+Math.hypot(d,car.air?.agl||0)*0.03));
      if (d < distance) {distance=d;near=p;}
    });
    const inZone = enable.checked && !car.tunnel && distance<=radius;
    const point = guided ? auto.current : (inZone && settled>0.6 ? near : null);
    if (track && track.id!==point?.id) cancel();
    if (point && !track) {
      track=point;
      elapsed=0;
      words=NARRATIONS[point.id][select.value].split(/\s+/);
    }
    if (clip && sound.muted) { generation++; clip.stop(); clip.disconnect(); clip=null; }
    if (track && !suspended && !completed) {
      if (!sound.muted && sound.context && !clip && !loading && delay<=0) {delay=3; speak();}
      if (clip) elapsed = sound.context.currentTime - startedAt;
      else if (!loading) elapsed+=dt;
      if (elapsed>=27) completed=true;
    }
    delay=Math.max(0,delay-dt);
    panel.hidden = hidden || !(tuk || inZone || track);
    if (panel.hidden) return;
    const lang=select.value, msg=prompts[lang];
    const focus = track || (guided ? auto.target : inZone ? near : null);
    put(label,focus?.name || 'Tuk-tuk');
    put(time,guided ? (auto.current ? Math.ceil(auto.remaining)+' s' : msg[1]) : Math.round(distance)+' m');
    put(language,lang.toUpperCase());
    replay.hidden=!track; skip.hidden=!guided; tour.hidden=!tuk;
    put(replay,msg[2]);put(skip,msg[3]);put(tour,guided?msg[4]:msg[5]);
    if (track) {
      const size=11;
      const offset=Math.min(Math.floor((words.length-1)/size), Math.floor(elapsed/(clip?.buffer.duration||24)*words.length/size))*size;
      put(caption,(sound.muted ? msg[6]+' · ' : '') + words.slice(offset,offset+size).join(' '));
    } else put(caption,guided ? 'Tuk-tuk · '+(auto.index+1)+' / '+auto.stops.length : inZone ? msg[0] : '');
  }
  function minimap(ctx,scale) {
    if(!group.visible)return;
    const {width,height}=ctx.canvas;
    ctx.save();
    for(const p of places) {
      const x=(p.x-car.x)*scale,z=(p.z-car.z)*scale;
      if(Math.hypot(x,z)>width/2-5)continue;
      ctx.strokeStyle='#1ce5c0';ctx.fillStyle='#063c49';
      ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(width/2+x,height/2+z,radius*scale,0,2*Math.PI);ctx.stroke();
      ctx.beginPath();ctx.arc(width/2+x,height/2+z,4,0,2*Math.PI);ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
  return {update,cancel,pause,minimap,places,group,get active(){return track;},get playing(){return !!clip&&!completed;}};
}
