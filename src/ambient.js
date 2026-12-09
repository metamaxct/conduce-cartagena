// Sonido de ambiente sintetizado con Web Audio, sin archivos: rumor de ciudad en las calles y, cerca
// del puerto y del mar, agua que chapotea y alguna gaviota. Se conecta a la salida general de
// sound.js, así que obedece al mismo silencio, a la pulsación que desbloquea y a la pausa de pestaña.
import { SEA_LIMIT } from './world.js';

const STEP = 20; // m: paso de la rejilla de distancias al mar
const MIN_SEA = 20; // celdas: las hondonadas sueltas de tierra adentro no cuentan como mar

const clamp = (v) => Math.max(0, Math.min(1, v));
const fade = (distance, near, far) => clamp((far - distance) / (far - near));

// Volúmenes máximos: muy por debajo de un motor al ralentí (0,07 a 0,1 en sound.js).
export const LIMITS = { city: 0.022, water: 0.03, gull: 0.016 };

const TRAFFIC = { motorway: 1, trunk: 1, primary: 1, secondary: 0.95, tertiary: 0.85, residential: 0.7, unclassified: 0.65, living_street: 0.6, pedestrian: 0.6 };

// Qué debe oírse. Distancias en metros, speed en m/s.
// city y water: volumen; gull: volumen de cada graznido; gulls: lo a menudo que graznan, de 0 a 1.
export function ambientMix({ seaDistance = Infinity, roadDistance = Infinity, roadKind, inTunnel = false, speed = 0 } = {}) {
  // Al correr, el viento y el motor tapan parte del ambiente.
  const duck = 1 - 0.35 * clamp(Math.abs(speed) / 20);
  if (inTunnel) return { city: LIMITS.city * 0.5 * duck, water: 0, gull: 0, gulls: 0 };
  const street = fade(roadDistance, 6, 80) * (TRAFFIC[roadKind?.replace(/_link$/, '')] ?? 0.5);
  const shore = fade(seaDistance, 10, 140);
  const birds = fade(seaDistance, 40, 320);
  return {
    // Lejos de toda calle queda un fondo muy leve.
    city: LIMITS.city * (0.2 + 0.8 * street) * duck,
    water: LIMITS.water * shore ** 1.5 * duck,
    gull: LIMITS.gull * (0.35 + 0.65 * birds) * (birds > 0 ? 1 : 0) * duck,
    gulls: birds,
  };
}

// Distancia al mar desde cualquier punto, calculada una sola vez sobre el relieve.
export function createShore(world) {
  const { x0, z0, step, nx, nz, h } = world.data.terrain;
  const every = Math.max(1, Math.round(STEP / step));
  const size = every * step;
  const w = Math.ceil(nx / every);
  const d = Math.ceil(nz / every);
  const sea = new Uint8Array(w * d);
  for (let iz = 0; iz < d; iz++) {
    for (let ix = 0; ix < w; ix++) sea[iz * w + ix] = h[Math.min(nz - 1, iz * every) * nx + Math.min(nx - 1, ix * every)] / 10 < SEA_LIMIT ? 1 : 0;
  }
  const seen = new Uint8Array(w * d);
  const distance = new Float32Array(w * d).fill(Infinity);
  for (let first = 0; first < sea.length; first++) {
    if (!sea[first] || seen[first]) continue;
    const blob = [first];
    seen[first] = 1;
    for (let i = 0; i < blob.length; i++) {
      const k = blob[i];
      const x = k % w;
      for (const next of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) {
        if (next < 0 || next >= sea.length || !sea[next] || seen[next]) continue;
        seen[next] = 1;
        blob.push(next);
      }
    }
    // Las calas cortadas por el borde del mapa sí son mar aunque aquí asome poca agua.
    const edge = (k) => k < w || k >= w * (d - 1) || k % w === 0 || k % w === w - 1;
    if (blob.length >= MIN_SEA || blob.some(edge)) for (const k of blob) distance[k] = 0;
  }
  // Transformada de distancia en dos pasadas.
  const relax = (k, x, z, dx, dz) => {
    if (x + dx < 0 || x + dx >= w || z + dz < 0 || z + dz >= d) return;
    const through = distance[k + dx + dz * w] + (dx && dz ? Math.SQRT2 : 1) * size;
    if (through < distance[k]) distance[k] = through;
  };
  for (let z = 0; z < d; z++) {
    for (let x = 0; x < w; x++) for (const [dx, dz] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) relax(z * w + x, x, z, dx, dz);
  }
  for (let z = d - 1; z >= 0; z--) {
    for (let x = w - 1; x >= 0; x--) for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) relax(z * w + x, x, z, dx, dz);
  }
  return {
    distance(x, z) {
      const ix = Math.max(0, Math.min(w - 1, Math.round((x - x0) / size)));
      const iz = Math.max(0, Math.min(d - 1, Math.round((z - z0) / size)));
      return distance[iz * w + ix];
    },
  };
}

// Ruido suavizado y en bucle sin chasquido. `smooth` de 0 (blanco) a casi 1 (grave). Se deja con un
// valor eficaz de 0,4 para que los volúmenes de la mezcla signifiquen lo mismo en cualquier equipo.
function noiseBuffer(context, seconds, smooth, random) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let value = 0;
  for (let i = 0; i < length; i++) {
    value = value * smooth + (random() * 2 - 1) * (1 - smooth);
    samples[i] = value;
  }
  const drift = samples[length - 1] - samples[0];
  let power = 0;
  for (let i = 0; i < length; i++) {
    samples[i] -= (drift * i) / (length - 1);
    power += samples[i] * samples[i];
  }
  const scale = 0.4 / (Math.sqrt(power / length) || 1);
  for (let i = 0; i < length; i++) samples[i] = Math.max(-1, Math.min(1, samples[i] * scale));
  return buffer;
}

// sound: lo que devuelve createSound. Hasta que no hay pulsación (sound.nodes) no se crea nada.
export function createAmbient(world, sound, { random = Math.random } = {}) {
  const shore = createShore(world);
  let nodes = null;
  let mix = ambientMix();
  let measure = 0;
  let gullIn = 2;

  function build() {
    const { context } = sound;
    const gain = (value, to) => {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const filter = (type, frequency, to) => {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.connect(to);
      return node;
    };
    const loop = (buffer, to) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(to);
      source.start();
      return source;
    };

    const out = gain(1, sound.nodes.master);
    const city = gain(0, out);
    loop(noiseBuffer(context, 4, 0.97, random), filter('lowpass', 480, city));

    // El chapoteo es ruido cuyo volumen suben y bajan dos olas lentas desacompasadas.
    const water = gain(0, out);
    const swell = gain(0.6, water);
    loop(noiseBuffer(context, 3, 0.8, random), filter('lowpass', 900, swell));
    for (const [rate, depth] of [[0.17, 0.28], [0.43, 0.2]]) {
      const wave = context.createOscillator();
      const amount = context.createGain();
      wave.frequency.value = rate;
      amount.gain.value = depth;
      wave.connect(amount);
      amount.connect(swell.gain);
      wave.start();
    }

    const sky = filter('bandpass', 2000, out);
    sky.Q.value = 1.2;
    nodes = { out, city, water, sky };
  }

  // Una gaviota: dos a cuatro chillidos que suben deprisa y caen.
  function cry(volume) {
    const { context } = sound;
    const pitch = 0.85 + random() * 0.3;
    const count = 2 + Math.floor(random() * 3);
    for (let i = 0; i < count; i++) {
      const at = context.currentTime + i * 0.42;
      const voice = context.createOscillator();
      const envelope = context.createGain();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(1100 * pitch, at);
      voice.frequency.linearRampToValueAtTime(1900 * pitch, at + 0.08);
      voice.frequency.exponentialRampToValueAtTime(950 * pitch, at + 0.34);
      envelope.gain.setValueAtTime(0.001, at);
      envelope.gain.linearRampToValueAtTime(volume, at + 0.05);
      envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.34);
      voice.connect(envelope);
      envelope.connect(nodes.sky);
      voice.onended = () => envelope.disconnect?.();
      voice.start(at);
      voice.stop(at + 0.36);
    }
  }

  return {
    get nodes() { return nodes; },
    get mix() { return mix; },
    shore,
    update(dt, car) {
      if (!sound.nodes) return;
      if (!nodes) build();
      measure -= dt;
      if (measure <= 0) {
        measure = 0.2;
        const road = world.nearestRoad(car.x, car.z, 4);
        mix = ambientMix({ seaDistance: shore.distance(car.x, car.z), roadDistance: road?.d, roadKind: road?.road.k, inTunnel: Boolean(car.tunnel), speed: car.speed });
        const { currentTime } = sound.context;
        nodes.city.gain.setTargetAtTime(mix.city, currentTime, 0.5);
        nodes.water.gain.setTargetAtTime(mix.water, currentTime, 0.5);
      }
      // Sin sonido o con la pestaña en pausa no se encolan graznidos.
      if (sound.muted || sound.context.state === 'suspended' || !mix.gulls) return;
      gullIn -= dt * mix.gulls;
      if (gullIn <= 0) {
        gullIn = 4 + random() * 9;
        cry(mix.gull);
      }
    },
  };
}
