// A block of voxels, and a way to turn it into two meshes: one lit by the scene, one that glows by itself.
import * as THREE from 'three';

export const HALF = 24; // x and z run from -HALF to HALF - 1
export const SIZE = HALF * 2;
export const TALL = 44;

const FILLED = 1 << 24;
const GLOW = 1 << 25;

// A repeatable random number from a position, so the city looks the same on every visit.
export function hash(x: number, y: number, z: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

export const cell = (x: number, z: number): number => (z + HALF) * SIZE + (x + HALF);

export class Grid {
  private readonly data = new Uint32Array(SIZE * SIZE * TALL);

  private at(x: number, y: number, z: number): number {
    return y * SIZE * SIZE + cell(x, z);
  }

  inside(x: number, y: number, z: number): boolean {
    return x >= -HALF && x < HALF && z >= -HALF && z < HALF && y >= 0 && y < TALL;
  }

  has(x: number, y: number, z: number): boolean {
    return this.inside(x, y, z) && (this.data[this.at(x, y, z)] as number) !== 0;
  }

  set(x: number, y: number, z: number, color: number, glow = false): void {
    if (this.inside(x, y, z)) this.data[this.at(x, y, z)] = FILLED | (glow ? GLOW : 0) | color;
  }

  // Both corners are part of the box.
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number, glow = false): void {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, color, glow);
  }

  line(a: readonly [number, number, number], b: readonly [number, number, number], color: number): void {
    const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      this.set(Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t), color);
    }
  }

  // The height of the highest voxel in each column: where snow lands, and where a new shop can stand.
  heights(): Uint8Array {
    const out = new Uint8Array(SIZE * SIZE);
    for (let z = -HALF; z < HALF; z++) {
      for (let x = -HALF; x < HALF; x++) {
        let y = TALL - 1;
        while (y >= 0 && !this.has(x, y, z)) y--;
        out[cell(x, z)] = y + 1;
      }
    }
    return out;
  }

  build(): THREE.Group {
    const lit: number[] = [];
    const glowing: number[] = [];
    for (let y = 0; y < TALL; y++) {
      for (let z = -HALF; z < HALF; z++) {
        for (let x = -HALF; x < HALF; x++) {
          const v = this.data[this.at(x, y, z)] as number;
          if (v === 0) continue;
          // A voxel with all six neighbours filled is never seen.
          const buried =
            this.has(x + 1, y, z) && this.has(x - 1, y, z) && this.has(x, y + 1, z) && this.has(x, y - 1, z) && this.has(x, y, z + 1) && this.has(x, y, z - 1);
          if (buried) continue;
          ((v & GLOW) !== 0 ? glowing : lit).push(x, y, z, v & 0xffffff);
        }
      }
    }
    const group = new THREE.Group();
    group.add(instances(lit, new THREE.MeshLambertMaterial(), true), instances(glowing, new THREE.MeshBasicMaterial({ toneMapped: false }), false));
    return group;
  }
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);

function instances(list: readonly number[], material: THREE.Material, grain: boolean): THREE.InstancedMesh {
  const count = list.length / 4;
  const mesh = new THREE.InstancedMesh(CUBE, material, count);
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = list[i * 4] as number;
    const y = list[i * 4 + 1] as number;
    const z = list[i * 4 + 2] as number;
    m.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
    mesh.setMatrixAt(i, m);
    color.setHex(list[i * 4 + 3] as number);
    if (grain) color.multiplyScalar(0.93 + hash(x, y, z) * 0.14);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// A single box, for the few things that move: trams, pigeons, the roadworks.
export function block(color: number, w: number, h: number, d: number, x: number, y: number, z: number, glow = false): THREE.Mesh {
  const material = glow ? new THREE.MeshBasicMaterial({ color, toneMapped: false }) : new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(CUBE, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
}
