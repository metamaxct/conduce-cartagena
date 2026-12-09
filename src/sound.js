// Sonido de cada vehículo, sintetizado con Web Audio: no hay archivos de audio.

const clamp = (v) => Math.max(0, Math.min(1, v));

// Vueltas dentro de la marcha, de 0 a 1: suben, cambia, y vuelven a subir desde más arriba.
function revs(fraction, gears) {
  const gear = Math.min(gears - 1, Math.floor(fraction * gears));
  return 0.25 + 0.75 * clamp(fraction * gears - gear) * (gear ? 0.85 : 1);
}

// Qué debe sonar. speed en m/s, throttle de -1 a 1, top la velocidad máxima del vehículo.
// freq y level: tono principal; sub: segundo tono, en múltiplos del primero; cutoff: filtro;
// pulse y depth: petardeo; hiss y hissCutoff: ruido de rodadura y viento.
export function engineSound(id, speed, throttle, top) {
  const v = clamp(Math.abs(speed) / top);
  const gas = Math.abs(throttle);
  const hiss = v * v;
  switch (id) {
    case 'tuktuk': {
      const r = revs(v, 3);
      return { wave: 'square', freq: 38 + 55 * r, sub: 0.5, level: 0.1 + 0.07 * gas, cutoff: 500 + 700 * r, pulse: 11 + 22 * r, depth: 0.75, hiss: 0.05 * hiss, hissCutoff: 900 };
    }
    case 'vespa': {
      const r = revs(v, 4);
      return { wave: 'sawtooth', freq: 70 + 140 * r, sub: 1.5, level: 0.07 + 0.06 * gas, cutoff: 900 + 1900 * r, pulse: 24 + 30 * r, depth: 0.4, hiss: 0.07 * hiss, hissCutoff: 1400 };
    }
    case 'tesla':
      // Parado no suena nada.
      return { wave: 'sine', freq: 180 + 1100 * v, sub: 2.01, level: v > 0.002 ? 0.02 + 0.03 * gas : 0, cutoff: 5000, pulse: 1, depth: 0, hiss: 0.18 * hiss, hissCutoff: 1100 };
    case 'bici':
      // El motor solo ayuda al pedalear.
      return { wave: 'triangle', freq: 260 + 340 * v, sub: 3, level: throttle > 0 && v > 0.01 ? 0.022 : 0, cutoff: 2600, pulse: 1, depth: 0, hiss: 0.06 * hiss, hissCutoff: 2600 };
    default: {
      const r = revs(v, 5);
      return { wave: 'sawtooth', freq: 42 + 95 * r, sub: 0.5, level: 0.09 + 0.08 * gas, cutoff: 350 + 1300 * r + 300 * gas, pulse: 1, depth: 0, hiss: 0.1 * hiss, hissCutoff: 800 };
    }
  }
}

// El navegador solo deja sonar después de una pulsación: hasta unlock() no se crea nada.
export function createSound({ makeContext = () => new AudioContext(), muted = false } = {}) {
  let context;
  let nodes;

  function build() {
    const gain = (value, to) => {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const filter = (to) => {
      const node = context.createBiquadFilter();
      node.type = 'lowpass';
      node.connect(to);
      return node;
    };
    const tone = (to) => {
      const node = context.createOscillator();
      node.connect(to);
      node.start();
      return node;
    };

    const master = gain(muted ? 0 : 1, context.destination);
    const level = gain(0, master);
    const tremolo = gain(1, level);
    const body = filter(tremolo);
    const main = tone(body);
    const second = tone(gain(0.45, body));
    // El petardeo es una onda lenta que sube y baja el volumen.
    const depth = context.createGain();
    depth.gain.value = 0;
    depth.connect(tremolo.gain);
    const pulse = tone(depth);
    pulse.type = 'square';

    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const hiss = gain(0, master);
    const road = filter(hiss);
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(road);
    source.start();

    nodes = { master, level, tremolo, body, main, second, pulse, depth, hiss, road };
  }

  return {
    get context() { return context; },
    get nodes() { return nodes; },
    get muted() { return muted; },
    unlock() {
      if (!context) {
        context = makeContext();
        build();
      }
      if (context.state === 'suspended') context.resume?.()?.catch?.(() => {});
    },
    setMuted(value) {
      muted = value;
      nodes?.master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.02);
    },
    update(id, speed, throttle, top) {
      if (!nodes) return;
      const s = engineSound(id, speed, throttle, top);
      const to = (param, value) => param.setTargetAtTime(value, context.currentTime, 0.05);
      nodes.main.type = s.wave;
      nodes.second.type = s.wave;
      to(nodes.main.frequency, s.freq);
      to(nodes.second.frequency, s.freq * s.sub);
      to(nodes.pulse.frequency, s.pulse);
      to(nodes.body.frequency, s.cutoff);
      to(nodes.road.frequency, s.hissCutoff);
      to(nodes.tremolo.gain, 1 - s.depth / 2);
      to(nodes.depth.gain, s.depth / 2);
      to(nodes.level.gain, s.level);
      to(nodes.hiss.gain, s.hiss);
    },
    // Timbre de bicicleta: dos campanadas.
    bell() {
      if (!nodes || muted) return;
      for (const start of [0, 0.16]) {
        for (const [freq, volume] of [[2093, 0.12], [3140, 0.06]]) {
          const at = context.currentTime + start;
          const osc = context.createOscillator();
          const ring = context.createGain();
          osc.frequency.value = freq;
          ring.gain.setValueAtTime(volume, at);
          ring.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
          osc.connect(ring).connect(nodes.master);
          osc.start(at);
          osc.stop(at + 0.5);
        }
      }
    },
  };
}
