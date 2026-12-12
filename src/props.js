// Mallas instanciadas de árboles, palmeras y farolas.
import * as THREE from '../vendor/three.module.js';
import { placeFurniture } from './furniture.js';
import { byTile } from './tiles.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// Una malla instanciada por cuadro del mapa.
function instances(geometry, material, list, ground, lift = 0) {
  const tiles = byTile(() => []);
  for (const item of list) tiles.at(item.x, item.z).push(item);
  return tiles.values().map((part) => tileMesh(geometry, material, part, ground, lift));
}

function tileMesh(geometry, material, list, ground, lift) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  list.forEach((item, i) => {
    const s = item.scale ?? 1;
    turn.setFromAxisAngle(up, item.angle ?? (item.x + item.z) * 2.4);
    matrix.compose(new THREE.Vector3(item.x, ground(item.x, item.z) + lift * s, item.z), turn, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, matrix);
  });
  return mesh;
}

function merge(parts) {
  const position = [];
  const normal = [];
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part;
    position.push(...flat.attributes.position.array);
    normal.push(...flat.attributes.normal.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

// Corona de palmera: hojas arqueadas alrededor del extremo del tronco.
function palmCrown(kind) {
  const leaves = [];
  const tiers = kind === 'date' ? [[11, 3.75, 0.95, 1.58], [7, 2.5, 0.7, 0.25]]
    : kind === 'fan' ? [[9, 2.4, 1.55, 0.8], [5, 1.78, 1.2, 0.26]] : [[9, 3, 0.75, 1.1]];
  tiers.forEach(([count, length, width, droop], tier) => {
    for (let i = 0; i < count; i++) {
      const leaf = new THREE.PlaneGeometry(width, length, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, length / 2);
      const p = leaf.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const t = p.getZ(v) / length;
        p.setY(v, Math.sin(t * Math.PI * 0.75) * 0.9 - t * t * droop + tier * 0.19);
        const taper = kind === 'fan' ? Math.sin(Math.PI * (t * 0.88 + 0.04)) : 1 - t * 0.85;
        p.setX(v, p.getX(v) * taper);
      }
      leaf.computeVertexNormals();
      leaves.push(leaf.rotateY((i / count) * Math.PI * 2 + tier * 0.47));
    }
  });
  return merge(leaves);
}

function laurelCrown() {
  return merge([[0, 1.35, 0, 2.65], [-2.05, 0.35, -0.5, 2.1], [1.9, 0.4, -0.78, 2],
    [0.2, 0.35, 1.95, 2.04], [-0.1, 0.3, -1.7, 1.8]].map(([x, y, z, r], i) =>
    new THREE.IcosahedronGeometry(r, i < 3 ? 1 : 0).scale(1, 0.76, 1).translate(x, y, z)));
}

// Pequeños círculos de luz que siguen el relieve de la calle. Una sola malla para toda la ciudad.
function lampPools(world, lamps) {
  const positions = [];
  const brightness = [];
  const indices = [];
  for (const { x, z, angle } of lamps) {
    const cx = x + Math.sin(angle) * 2.2;
    const cz = z + Math.cos(angle) * 2.2;
    const start = brightness.length;
    const vertex = (px, pz, light) => {
      positions.push(px, world.groundAt(px, pz) + 0.25, pz);
      brightness.push(light);
    };
    vertex(cx, cz, 1);
    for (const [radius, light] of [[2.3, 0.52], [6.8, 0]]) {
      for (let i = 0; i < 10; i++) {
        const turn = i * Math.PI / 5;
        vertex(cx + Math.cos(turn) * radius, cz + Math.sin(turn) * radius, light);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = start + 1 + i;
      const b = start + 1 + (i + 1) % 10;
      indices.push(start, b, a, a, b, b + 10, a, b + 10, a + 10);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('brightness', new THREE.Float32BufferAttribute(brightness, 1));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { night: { value: 0 } },
    vertexShader: `
      attribute float brightness;
      varying float strength;
      void main() {
        float distanceToEye = length(cameraPosition - position);
        strength = brightness * (1.0 - smoothstep(85.0, 220.0, distanceToEye));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float night;
      varying float strength;
      void main() {
        gl_FragColor = vec4(1.0, 0.66, 0.29, night * strength * strength * 0.25);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  mesh.name = 'Luz de las farolas sobre la calzada';
  return mesh;
}

function lampHalos(lamps, ground) {
  const material = new THREE.ShaderMaterial({
    uniforms: { night: { value: 0 } },
    vertexShader: `
      varying vec2 disc;
      varying float fade;
      void main() {
        disc = uv * 2.0 - 1.0;
        vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 3.98, 0.62, 1.0);
        fade = 1.0 - smoothstep(105.0, 250.0, -centre.z);
        centre.xy += position.xy;
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: `
      uniform float night;
      varying vec2 disc;
      varying float fade;
      void main() {
        float glow = 1.0 - smoothstep(0.04, 1.0, length(disc));
        gl_FragColor = vec4(1.0, 0.62, 0.21, night * fade * glow * glow * 0.58);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const mesh = tileMesh(new THREE.PlaneGeometry(1.45, 1.45), material, lamps, ground, 0);
  mesh.name = 'Halos de las farolas';
  // La geometría se coloca a la altura de la luminaria en el sombreador.
  mesh.frustumCulled = false;
  return mesh;
}

function broadTreeLayers(trees, ground) {
  return [
    ...instances(new THREE.CylinderGeometry(0.16, 0.26, 2.6, 6), lambert('#6b4a2f'), trees, ground, 1.3),
    ...instances(new THREE.IcosahedronGeometry(1.9, 1), lambert('#4f7a36', { flatShading: true }), trees, ground, 3.7),
  ];
}

function addLamps(group, world, lamps, ground) {
  const lampGlass = lambert('#d8caa2', { emissive: '#ffcb72', emissiveIntensity: 0 });
  const poles = instances(merge([
    new THREE.CylinderGeometry(0.06, 0.11, 4.2, 6).translate(0, 2.1, 0),
    new THREE.BoxGeometry(0.08, 0.08, 0.7).translate(0, 4.15, 0.3),
  ]), lambert('#20272b'), lamps, ground);
  const bulbs = instances(new THREE.BoxGeometry(0.28, 0.34, 0.28).translate(0, 3.98, 0.62), lampGlass, lamps, ground);
  const illumination = [lampPools(world, lamps), lampHalos(lamps, ground)];
  group.add(...poles, ...bulbs, ...illumination);
  group.userData.setNight = (level) => {
    lampGlass.emissiveIntensity = level * 1.65;
    for (const mesh of illumination) {
      mesh.visible = level > 0;
      mesh.material.uniforms.night.value = level;
    }
  };
  group.userData.setNight(0);
}

export function addEditedTreesAndLamps(group, world, trees, lamps) {
  const ground = (x, z) => world.groundAt(x, z) + 0.18;
  if (trees.length) group.add(...broadTreeLayers(trees, ground));
  if (lamps.length) addLamps(group, world, lamps, ground);
}

export function buildProps(world, vegetation) {
  const { trees, lamps } = placeFurniture(world, vegetation);
  const ground = (x, z) => world.heightAt(x, z);
  const broad = trees.filter((t) => !t.palm && t.kind !== 'laurel');
  const laurels = trees.filter((t) => t.kind === 'laurel');
  const palms = trees.filter((t) => t.palm && !t.kind);
  const date = trees.filter((t) => t.kind === 'date');
  const fan = trees.filter((t) => t.kind === 'fan');
  const group = new THREE.Group();
  const layers = [
    instances(new THREE.CylinderGeometry(0.38, 0.56, 4.65, 8), lambert('#74644c'), laurels, ground, 2.325),
    instances(laurelCrown(), lambert('#455b3b', { flatShading: true }), laurels, ground, 4.6),
    instances(new THREE.CylinderGeometry(0.17, 0.27, 6.4, 7), lambert('#8a6b4a'), palms, ground, 3.2),
    instances(palmCrown(), lambert('#3f7d3a', { side: THREE.DoubleSide }), palms, ground, 6.4),
    instances(new THREE.CylinderGeometry(0.24, 0.34, 6.4, 8), lambert('#8d7756'), date, ground, 3.2),
    instances(palmCrown('date'), lambert('#547841', { side: THREE.DoubleSide }), date, ground, 6.35),
    instances(new THREE.CylinderGeometry(0.15, 0.29, 7.6, 8), lambert('#86745d'), fan, ground, 3.8),
    instances(palmCrown('fan'), lambert('#657e47', { side: THREE.DoubleSide }), fan, ground, 7.54),
  ];
  group.add(...broadTreeLayers(broad, ground), ...layers.flat());
  addLamps(group, world, lamps, ground);
  return group;
}
