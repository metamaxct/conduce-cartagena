import * as THREE from '../vendor/three.module.js';

const VERTEX = `
uniform float elapsed;
varying vec3 vWater;
void main() {
  vWater = position;
  float swell = sin(dot(position.xz, vec2(0.067, 0.192)) - elapsed * 1.48);
  float crossSwell = sin(dot(position.xz, vec2(0.138, -0.07)) + elapsed * 1.12);
  vWater.y += 0.079 * swell + 0.047 * crossSwell;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vWater, 1.0);
}`;

const FRAGMENT = `
uniform float elapsed;
uniform sampler2D shoreTexture;
uniform vec2 shoreOrigin;
uniform vec2 shoreSize;
uniform vec3 horizon;
uniform vec3 sunDirection;
uniform vec3 moonDirection;
uniform float day;
uniform float twilight;
uniform float moonlight;
varying vec3 vWater;

void main() {
  vec2 p = vWater.xz;
  vec3 ray = cameraPosition - vWater;
  float distanceToEye = length(ray);
  vec3 view = ray / max(distanceToEye, 0.001);
  vec2 uv = (p - shoreOrigin) / shoreSize;
  float shore = 1.0;
  if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
    shore = texture2D(shoreTexture, uv).r;
  }

  // Crestas curvas y discontinuas, con frecuencias distintas para que no parezcan una rejilla.
  float drift = sin(p.x * 0.081 - p.y * 0.043 + elapsed * 0.73);
  float slow = sin(dot(p, vec2(0.061, 0.172)) - elapsed * 1.58 + 1.27 * drift);
  float crossWave = sin(dot(p, vec2(0.21, -0.12)) + elapsed * 1.17);
  float ripple = sin(dot(p, vec2(0.173, 0.48)) - elapsed * 2.71 + 1.32 * crossWave);
  float detail = 1.0 - smoothstep(90.0, 390.0, distanceToEye);
  float swell = smoothstep(-0.25, 0.68, slow * 0.74 + crossWave * 0.26);
  float crest = smoothstep(0.77, 0.96, slow * 0.84 + ripple * 0.16);
  crest *= (0.27 + detail * 0.73) * smoothstep(0.05, 0.74, crossWave + 0.32);
  float beachFoam = (1.0 - smoothstep(0.08, 0.32, shore));
  // Dentro de la dársena hay cantiles, sin una lengua de arena ni rompiente continua.
  float harbour = smoothstep(-420.0, -320.0, p.x) * (1.0 - smoothstep(1040.0, 1200.0, p.x))
    * smoothstep(240.0, 292.0, p.y) * (1.0 - smoothstep(1190.0, 1260.0, p.y));
  float fishingBasin = smoothstep(700.0, 788.0, p.x) * (1.0 - smoothstep(1056.0, 1140.0, p.x))
    * smoothstep(96.0, 119.0, p.y) * (1.0 - smoothstep(434.0, 499.0, p.y));
  harbour = max(harbour, fishingBasin);
  float wash = sin(shore * 41.0 + elapsed * 2.1 + 1.8 * drift + slow);
  beachFoam *= smoothstep(0.40, 0.94, wash + 0.22 * ripple) * (0.48 + 0.52 * detail) * (1.0 - harbour * 0.98);

  vec3 deep = mix(vec3(0.009, 0.027, 0.052), vec3(0.021, 0.192, 0.286), day);
  vec3 shallow = mix(vec3(0.017, 0.064, 0.083), vec3(0.051, 0.360, 0.401), day);
  vec3 water = mix(shallow, deep, max(harbour * 0.88, smoothstep(0.08, 0.66, shore)));
  water *= 0.88 + 0.27 * swell + 0.051 * ripple * detail;

  vec3 normal = normalize(vec3(0.11 * crossWave + 0.058 * ripple, 1.0, 0.12 * slow + 0.076 * ripple));
  vec3 reflected = reflect(-view, normal);
  float glint = pow(max(0.0, dot(reflected, sunDirection)), 35.0) * smoothstep(0.005, 0.13, sunDirection.y);
  float moonGlint = pow(max(0.0, dot(reflected, moonDirection)), 40.0) * moonlight;
  vec3 sunTint = mix(vec3(1.0, 0.88, 0.62), vec3(1.0, 0.42, 0.16), twilight);
  water += sunTint * glint * (0.26 + 0.41 * swell);
  water += vec3(0.34, 0.50, 0.84) * moonGlint * (0.18 + 0.30 * swell);
  vec3 foam = mix(vec3(0.13, 0.25, 0.37), vec3(0.65, 0.91, 0.94), day);
  water = mix(water, foam, min(0.75, crest * mix(0.25, 0.07, harbour) + beachFoam * 0.48));

  float air = smoothstep(330.0, 1490.0, distanceToEye);
  float grazing = pow(1.0 - clamp(abs(view.y), 0.0, 1.0), 5.0) * 0.16;
  gl_FragColor = vec4(mix(water, horizon, air + grazing * (1.0 - air)), 1.0);
  #include <colorspace_fragment>
}`;

// Distancia aproximada a tierra en la rejilla del relieve, con dos pasadas lineales.
export function shoreDistances(terrain) {
  const { h, nx, nz } = terrain;
  const cells = Uint8Array.from(h, (height) => height >= 0 ? 0 : 255);
  const step = Math.max(1, Math.round(terrain.step * 3));
  for (let z = 0; z < nz; z++) {
    for (let x = 0; x < nx; x++) {
      const i = z * nx + x;
      if (x > 0) cells[i] = Math.min(cells[i], cells[i - 1] + step);
      if (z > 0) cells[i] = Math.min(cells[i], cells[i - nx] + step);
    }
  }
  for (let z = nz - 1; z >= 0; z--) {
    for (let x = nx - 1; x >= 0; x--) {
      const i = z * nx + x;
      if (x + 1 < nx) cells[i] = Math.min(cells[i], cells[i + 1] + step);
      if (z + 1 < nz) cells[i] = Math.min(cells[i], cells[i + nx] + step);
    }
  }
  return cells;
}

function waterGeometry() {
  const xs = [-6500, ...Array.from({ length: 141 }, (_, i) => -1180 + 20 * i), 6500];
  const zs = [-6500, ...Array.from({ length: 111 }, (_, i) => 210 + 18 * i), 6500];
  const geometry = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const p = geometry.attributes.position;
  for (let j = 0; j < zs.length; j++) {
    for (let i = 0; i < xs.length; i++) p.setXYZ(j * xs.length + i, xs[i], 0, zs[j]);
  }
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  return geometry;
}

export function createSea(world, daylight) {
  const terrain = world.data.terrain;
  const depth = new THREE.DataTexture(shoreDistances(terrain), terrain.nx, terrain.nz, THREE.RedFormat);
  depth.magFilter = THREE.LinearFilter;
  depth.minFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  const uniforms = {
    shoreTexture: { value: depth },
    shoreOrigin: { value: new THREE.Vector2(terrain.x0 - terrain.step * 0.5, terrain.z0 - terrain.step * 0.5) },
    shoreSize: { value: new THREE.Vector2(terrain.step * terrain.nx, terrain.step * terrain.nz) },
    horizon: { value: daylight.horizon },
    sunDirection: { value: daylight.sunDirection },
    moonDirection: { value: daylight.moonDirection },
    elapsed: { value: 0 }, day: { value: daylight.day },
    twilight: { value: daylight.twilight }, moonlight: { value: daylight.moonlight },
  };
  const mesh = new THREE.Mesh(waterGeometry(), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }));
  mesh.name = 'Mar con oleaje';
  mesh.renderOrder = 20;
  return {
    mesh,
    heightAt(x, z) {
      const t = uniforms.elapsed.value;
      return 0.079 * Math.sin(x * 0.067 + z * 0.192 - t * 1.48) +
        0.047 * Math.sin(x * 0.138 - z * 0.07 + t * 1.12);
    },
    update(dt) {
      uniforms.elapsed.value += dt;
      uniforms.day.value = daylight.day;
      uniforms.twilight.value = daylight.twilight;
      uniforms.moonlight.value = daylight.moonlight;
    },
  };
}
