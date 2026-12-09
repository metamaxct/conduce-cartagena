// Pega las fotos rectificadas (assets/facades) sobre el frente elegido de cada edificio.
import * as THREE from '../vendor/three.module.js';
import { buildingSpan } from './city.js';

export function buildPhotos(world, plan) {
  const loader = new THREE.TextureLoader();
  const group = new THREE.Group();
  for (const { facade, building, front } of plan) {
    const span = buildingSpan(world, building);
    const { low } = span;
    // `photoHeight` (m): la foto solo cubre la parte baja cuando el edificio es más alto que lo fotografiado.
    const top = facade.photoHeight > 0 ? Math.min(span.top, low + facade.photoHeight) : span.top;
    const bottom = low;
    // La foto ocupa el frente entero salvo que se deformaría mucho; entonces va centrada.
    const natural = (top - bottom) * facade.widthOverHeight;
    const width = Math.min(front.length, natural * 1.35);
    const start = (front.length - width) / 2;
    const [ox, oz] = front.out;
    const position = [];
    const uv = [];
    let along = 0;
    for (const edge of front.edges) {
      const from = Math.max(along, start);
      const to = Math.min(along + edge.length, start + width);
      if (to > from) {
        const point = (s) => {
          const t = (s - along) / edge.length;
          return [edge.a[0] + (edge.b[0] - edge.a[0]) * t + ox * 0.12, edge.a[1] + (edge.b[1] - edge.a[1]) * t + oz * 0.12];
        };
        const p = point(from);
        const q = point(to);
        let u0 = (from - start) / width;
        let u1 = (to - start) / width;
        // Vista desde la calle, la izquierda de la foto debe quedar a la izquierda.
        const mirrored = (edge.b[0] - edge.a[0]) * oz - (edge.b[1] - edge.a[1]) * ox < 0;
        if (mirrored) {
          u0 = 1 - u0;
          u1 = 1 - u1;
        }
        for (const [point2, y, u, v] of [[p, bottom, u0, 0], [q, bottom, u1, 0], [p, top, u0, 1], [p, top, u0, 1], [q, bottom, u1, 0], [q, top, u1, 1]]) {
          position.push(point2[0], y, point2[1]);
          uv.push(u, v);
        }
      }
      along += edge.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const material = new THREE.MeshBasicMaterial({ color: '#e6e2dc', side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    loader.load(`assets/facades/${facade.building}.webp`, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      material.map = texture;
      material.needsUpdate = true;
      mesh.visible = true;
    });
    group.add(mesh);
  }
  return group;
}
