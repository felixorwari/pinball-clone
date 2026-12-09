import * as THREE from 'three';
import type { BumperDef } from './table';

/** One attack bumper: body, glowing base ring and a pale cap. The renderer animates flashMaterial. */
export function createBumperMesh(def: BumperDef): { group: THREE.Group; flashMaterial: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.position.set(def.x, 0, -def.y);

  const flashMaterial = new THREE.MeshStandardMaterial({
    color: 0xff4d6d, emissive: 0xff2244, emissiveIntensity: 0.4, roughness: 0.4,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r, 2.6, 32), flashMaterial);
  body.position.y = 1.3;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(def.r * 1.05, 0.25, 12, 48).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x331018, emissive: 0xff4d6d, emissiveIntensity: 1.2 }),
  );
  ring.position.y = 0.15;

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(def.r * 0.6, def.r * 0.6, 0.4, 32),
    new THREE.MeshStandardMaterial({ color: 0xffe3ea, metalness: 0.6, roughness: 0.2 }),
  );
  cap.position.y = 2.8;

  group.add(body, ring, cap);
  return { group, flashMaterial };
}
