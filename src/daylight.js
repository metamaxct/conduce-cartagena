import * as THREE from '../vendor/three.module.js';

export const DAY_SECONDS = 16 * 60;
const START_HOUR = 9.5;
const STOPS = [6.25, 12, 17.25, 23];
const wrap = (hour) => ((hour % 24) + 24) % 24;
const smooth = THREE.MathUtils.smoothstep;

const SKY_VERTEX = `
varying vec3 vRay;
void main() {
  vRay = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position.z = gl_Position.w;
}`;

const SKY_FRAGMENT = `
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 sunDirection;
uniform vec3 moonDirection;
uniform float sunGlow;
uniform float night;
uniform float cloudCover;
uniform float cloudTime;
varying vec3 vRay;

float cloudNoise(vec2 p) {
  vec2 s = floor(p);
  vec2 t = smoothstep(vec2(0.), vec2(1.), fract(p));
  vec4 v = dot(s, vec2(41., 289.)) + vec4(0., 41., 289., 330.);
  vec4 k = fract(sin(v) * 43758.5);
  return mix(mix(k.x, k.y, t.x), mix(k.z, k.w, t.x), t.y);
}

float starField(vec3 ray) {
  vec2 grid = vec2(atan(ray.z, ray.x) * 55.0, ray.y * 115.0);
  vec2 cell = floor(grid);
  float random = fract(sin(dot(cell, vec2(173.6, 71.9))) * 43758.5);
  vec2 centre = vec2(0.23 + random * 0.51, 0.20 + fract(random * 31.7) * 0.61);
  float star = 1.0 - smoothstep(0.016, 0.085, length(fract(grid) - centre));
  return star * smoothstep(0.96, 1.0, random) * smoothstep(0.02, 0.25, ray.y);
}

void main() {
  vec3 ray = normalize(vRay);
  vec3 color = mix(horizon, zenith, smoothstep(-0.02, 0.78, ray.y));
  float aboveHorizon = smoothstep(-0.018, 0.016, ray.y);

  float facingSun = max(0.0, dot(ray, sunDirection));
  float haze = pow(facingSun, 12.0) * (1.0 - smoothstep(0.0, 0.55, ray.y));
  color = mix(color, vec3(1.0, 0.36, 0.13), haze * sunGlow * 0.42);
  float sun = smoothstep(0.99971, 0.99983, facingSun) * aboveHorizon;
  color += vec3(1.0, 0.63, 0.24) * pow(facingSun, 160.0) * sunGlow * 0.24;
  color = mix(color, vec3(1.0, 0.87, 0.56), sun * sunGlow);

  if (night > 0.01) {
    color += vec3(0.57, 0.75, 1.0) * starField(ray) * night * 0.62;
  }
  if (moonDirection.y > -0.035) {
    float facingMoon = max(0.0, dot(ray, moonDirection));
    color += vec3(0.24, 0.37, 0.66) * pow(facingMoon, 210.0) * aboveHorizon * (0.03 + night * 0.17);
    if (facingMoon > 0.99961) {
      vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), moonDirection));
      vec3 up = cross(moonDirection, right);
      vec2 p = vec2(dot(ray, right), dot(ray, up)) / 0.026;
      float shadow = smoothstep(-0.85, 0.28, p.x + 0.18 * p.y);
      float crater = 1.0 - smoothstep(0.12, 0.31, length(p - vec2(0.44, 0.14)));
      crater += 0.75 * (1.0 - smoothstep(0.07, 0.21, length(p - vec2(0.10, -0.35))));
      vec3 disc = vec3(0.77, 0.85, 0.99) * (0.39 + 0.61 * shadow) * (1.0 - crater * 0.21);
      color = mix(color, disc, (1.0 - smoothstep(0.91, 1.0, length(p))) * aboveHorizon);
    }
  }
  if (cloudCover > 0.0 && ray.y > 0.0) {
    vec2 p = ray.xz * 3.2 / (ray.y + 0.15) + cloudTime * vec2(0.018, 0.007);
    float noiseValue = cloudNoise(p) * 0.6 + cloudNoise(p*2.7)*0.28 + cloudNoise(p*7.1)*0.12;
    float amount = smoothstep(0.78-cloudCover*0.68, 0.94-cloudCover*0.55, noiseValue);
    color = mix(color, horizon * (0.65 + noiseValue * 0.55), amount * smoothstep(0.0,0.12,ray.y));
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

// Recorrido este-oeste con el sol hacia el sur a mediodía. La luna recorre otro arco.
function celestialPosition(target, hour, peak, south) {
  const angle = (hour - peak) * Math.PI / 12;
  const arc = Math.cos(angle);
  target.set(-Math.sin(angle), arc * Math.sqrt(1 - south * south), arc * south);
}

export function createDaylight(scene) {
  const horizon = new THREE.Color();
  const zenith = new THREE.Color();
  const sunDirection = new THREE.Vector3();
  const moonDirection = new THREE.Vector3();
  const uniforms = {
    horizon: { value: horizon }, zenith: { value: zenith },
    sunDirection: { value: sunDirection }, moonDirection: { value: moonDirection },
    sunGlow: { value: 1 }, night: { value: 0 },
    cloudCover: { value: 0 }, cloudTime: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 14), new THREE.ShaderMaterial({
    uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide, depthWrite: false,
  }));
  sky.name = 'Cielo, sol y luna';
  sky.frustumCulled = false;
  sky.renderOrder = 100;
  const skyLight = new THREE.HemisphereLight('#eaf6ff', '#8a7a5c', 1.7);
  const sun = new THREE.DirectionalLight('#fff0d6', 1.7);
  const moon = new THREE.DirectionalLight('#b7caff', 0);
  scene.fog = new THREE.Fog(horizon, 350, 1500);
  scene.add(sky, skyLight, sun, moon);

  const colors = {
    dayHorizon: new THREE.Color('#b7ddef'), nightHorizon: new THREE.Color('#172743'),
    duskHorizon: new THREE.Color('#e49f75'), dayZenith: new THREE.Color('#5bafe4'),
    nightZenith: new THREE.Color('#090f26'), duskZenith: new THREE.Color('#405989'),
    daySky: new THREE.Color('#eaf6ff'), nightSky: new THREE.Color('#9cbae8'),
    dayGround: new THREE.Color('#8a7a5c'), nightGround: new THREE.Color('#536b8e'),
    noon: new THREE.Color('#fff1d9'), dusk: new THREE.Color('#ff9f66'),
  };
  scene.background = horizon;
  const state = { horizon, zenith, sunDirection, moonDirection, day: 1, twilight: 0, moonlight: 0 };
  let hour = START_HOUR;

  function setHour(value) {
    hour = wrap(value);
    celestialPosition(sunDirection, hour, 12, 0.58);
    celestialPosition(moonDirection, hour, 0.9, 0.41);
    const height = sunDirection.y;
    state.day = smooth(height, -0.12, 0.28);
    state.twilight = 1 - smooth(Math.abs(height + 0.025), 0.025, 0.29);
    state.moonlight = (1 - state.day) * smooth(moonDirection.y, -0.02, 0.32);
    const dusk = state.twilight;
    horizon.copy(colors.nightHorizon).lerp(colors.dayHorizon, state.day).lerp(colors.duskHorizon, dusk * 0.69);
    zenith.copy(colors.nightZenith).lerp(colors.dayZenith, state.day).lerp(colors.duskZenith, dusk * 0.43);
    scene.fog.color.copy(horizon);
    skyLight.color.copy(colors.nightSky).lerp(colors.daySky, state.day);
    skyLight.groundColor.copy(colors.nightGround).lerp(colors.dayGround, state.day);
    skyLight.intensity = 0.71 + state.day * 0.99;
    sun.position.copy(sunDirection).multiplyScalar(400);
    sun.color.copy(colors.noon).lerp(colors.dusk, dusk);
    sun.intensity = 1.72 * smooth(height, -0.025, 0.47);
    moon.position.copy(moonDirection).multiplyScalar(400);
    moon.intensity = 0.37 * state.moonlight;
    uniforms.sunGlow.value = smooth(height, -0.055, 0.12);
    uniforms.night.value = 1 - state.day;
  }

  setHour(hour);
  return {
    state,
    get hour() { return hour; },
    setHour,
    update(dt) { setHour(hour + (24 * dt) / DAY_SECONDS); },
    next() { setHour(STOPS.find((stop) => stop > hour) ?? STOPS[0]); },
  };
}

export function clockLabel(hour) {
  const minutes = Math.floor(wrap(hour) * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
