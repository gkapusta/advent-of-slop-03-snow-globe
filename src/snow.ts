// The snow. Each flake is a small cube carried by the liquid in the globe: the liquid sloshes against the way the
// globe is moved, swirls, and calms down, and the flakes sink through it until they land on something.
import * as THREE from 'three';
import { HALF, SIZE, cell } from './voxels';

const DRAG = 2.2;
const SINK = 4.6; // with the drag, flakes fall at about 2 voxels a second
const FLAKE = 0.3;

export class Snow {
  readonly mesh: THREE.InstancedMesh;
  private readonly p: Float32Array;
  private readonly v: Float32Array;
  private readonly resting: Int32Array; // the column a flake lies in, or -1 while it is afloat
  private readonly pile = new Uint8Array(SIZE * SIZE);
  private readonly slosh = new THREE.Vector3();
  private swirl = 0;
  private stir = 0;
  private lift = 0; // chance per frame that a resting flake is thrown up

  constructor(
    private readonly count: number,
    private readonly heights: Uint8Array,
    private readonly centre: THREE.Vector3,
    private readonly radius: number,
  ) {
    this.p = new Float32Array(count * 3);
    this.v = new Float32Array(count * 3);
    this.resting = new Int32Array(count).fill(-1);
    const geometry = new THREE.BoxGeometry(FLAKE, FLAKE, FLAKE);
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), count);
    this.mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      // Somewhere in the globe above the ground, so the page opens on falling snow.
      let x = 0;
      let y = 0;
      let z = 0;
      do {
        x = (Math.random() * 2 - 1) * radius;
        y = (Math.random() * 2 - 1) * radius;
        z = (Math.random() * 2 - 1) * radius;
      } while (x * x + y * y + z * z > (radius - 1) ** 2 || centre.y + y < 2);
      this.p[i * 3] = centre.x + x;
      this.p[i * 3 + 1] = centre.y + y;
      this.p[i * 3 + 2] = centre.z + z;
      this.mesh.setMatrixAt(i, m);
    }
  }

  private height(x: number, z: number): number {
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (cx < -HALF || cx >= HALF || cz < -HALF || cz >= HALF) return 1;
    return Math.max(1, this.heights[cell(cx, cz)] as number);
  }

  // The globe accelerated by (ax, ay, az), in city space, for dt seconds.
  push(ax: number, ay: number, az: number, dt: number): void {
    const a = Math.hypot(ax, ay, az) / 1000;
    this.slosh.x -= ax * dt * 0.04;
    this.slosh.y -= ay * dt * 0.04;
    this.slosh.z -= az * dt * 0.04;
    this.slosh.clampLength(0, 30);
    this.stir = Math.min(3, this.stir + a * dt * 2.5);
    this.swirl += ax * dt * 0.0006;
    this.lift = Math.max(this.lift, Math.min(1, a * dt * 6));
  }

  // One good shake, all at once.
  burst(strength: number): void {
    this.stir = Math.min(3, this.stir + strength);
    this.swirl += (Math.random() < 0.5 ? -1 : 1) * strength * 0.7;
    this.lift = 1;
  }

  update(dt: number, t: number): void {
    const { p, v, resting, centre } = this;
    const limit = this.radius - 0.5;
    const stir = this.stir;
    const calm = stir < 0.35 && this.slosh.lengthSq() < 4;
    const lift = this.lift;
    this.lift = 0;
    const arr = this.mesh.instanceMatrix.array;

    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      if ((resting[i] as number) >= 0) {
        if (lift <= 0 || Math.random() > lift) continue;
        const col = resting[i] as number;
        this.pile[col] = Math.max(0, (this.pile[col] as number) - 1);
        resting[i] = -1;
        v[k] = (Math.random() - 0.5) * 8 + this.slosh.x * 0.5;
        v[k + 1] = 3 + Math.random() * 9;
        v[k + 2] = (Math.random() - 0.5) * 8 + this.slosh.z * 0.5;
      }
      let x = p[k] as number;
      let y = p[k + 1] as number;
      let z = p[k + 2] as number;
      // What the liquid is doing here.
      const ux = this.slosh.x - this.swirl * (z - centre.z) + Math.sin(i * 12.9898 + t * 2.1 + y * 0.5) * (stir * 5 + 0.35);
      const uy = this.slosh.y + Math.sin(i * 78.233 + t * 1.7 + x * 0.5) * stir * 4 + stir * 1.2;
      const uz = this.slosh.z + this.swirl * (x - centre.x) + Math.cos(i * 37.719 + t * 2.3 + z * 0.5) * (stir * 5 + 0.35);
      let vx = (v[k] as number) + (ux - (v[k] as number)) * DRAG * dt;
      let vy = (v[k + 1] as number) + ((uy - (v[k + 1] as number)) * DRAG - SINK) * dt;
      let vz = (v[k + 2] as number) + (uz - (v[k + 2] as number)) * DRAG * dt;

      const nx = x + vx * dt;
      const nz = z + vz * dt;
      y += vy * dt;
      // Walls: a flake cannot drift sideways into a building, it slides down the face.
      if (y < this.height(nx, nz) - 0.3) {
        vx = 0;
        vz = 0;
      } else {
        x = nx;
        z = nz;
      }
      // The glass.
      const dx = x - centre.x;
      const dy = y - centre.y;
      const dz = z - centre.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > limit) {
        const s = limit / dist;
        x = centre.x + dx * s;
        y = centre.y + dy * s;
        z = centre.z + dz * s;
        const out = (vx * dx + vy * dy + vz * dz) / dist;
        if (out > 0) {
          vx -= (dx / dist) * out * 1.3;
          vy -= (dy / dist) * out * 1.3;
          vz -= (dz / dist) * out * 1.3;
        }
      }
      // Landing. Flakes pile up a little where many have landed.
      const col = this.columnOf(x, z);
      const floor = this.height(x, z) + 0.12 + (col >= 0 ? Math.min(this.pile[col] as number, 14) * 0.035 : 0);
      if (y <= floor) {
        y = floor;
        if (calm && vy <= 0) {
          resting[i] = col >= 0 ? col : 0;
          if (col >= 0) this.pile[col] = Math.min(255, (this.pile[col] as number) + 1);
          vx = vy = vz = 0;
        } else if (vy < 0) vy = -vy * 0.3;
      }
      p[k] = x;
      p[k + 1] = y;
      p[k + 2] = z;
      v[k] = vx;
      v[k + 1] = vy;
      v[k + 2] = vz;
      arr[i * 16 + 12] = x;
      arr[i * 16 + 13] = y;
      arr[i * 16 + 14] = z;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.slosh.multiplyScalar(Math.exp(-2.5 * dt));
    this.swirl *= Math.exp(-0.5 * dt);
    this.stir *= Math.exp(-0.6 * dt);
  }

  private columnOf(x: number, z: number): number {
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (cx < -HALF || cx >= HALF || cz < -HALF || cz >= HALF) return -1;
    return cell(cx, cz);
  }
}
