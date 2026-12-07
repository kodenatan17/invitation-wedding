import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function paint(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const count = geo.attributes.position!.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/**
 * Tiny puffy five-petal blossom (kamboja / jasmine) of unit radius facing +Y,
 * with a soft golden centre. Petals are white in vertex colour so per-instance colour tints them;
 * use with `vertexColors` on the material.
 */
export function createBlossomGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const petals = 5;
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Rose curve gives five rounded petals with soft notches between them
    const r = 0.55 + 0.45 * Math.abs(Math.cos((petals / 2) * a));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  const petalGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 3,
    curveSegments: 4,
  });
  petalGeo.rotateX(-Math.PI / 2);
  petalGeo.translate(0, -0.06, 0);
  paint(petalGeo, '#FFFFFF');

  const centre = new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
  centre.translate(0, 0.12, 0);
  paint(centre, '#F2C85B');

  const merged = mergeGeometries([petalGeo, centre], false) ?? petalGeo;
  if (merged !== petalGeo) petalGeo.dispose();
  centre.dispose();
  merged.computeBoundingSphere();
  return merged;
}
