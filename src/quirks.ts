// What a shake does to the city, apart from the snow: another Żabka, a later tram, roadworks somewhere new,
// offended pigeons. And what happens when nobody shakes it: smog.
import * as THREE from 'three';
import { PERCHES, SHOP_SLOTS, WORK_SPOTS } from './city';
import { block, cell } from './voxels';

const backOut = (t: number): number => {
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.70158 * u * u * u + 1.70158 * u * u;
};
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;

// ---------------------------------------------------------------- Żabka

interface Shop {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  born: number;
  first: number; // index of its first voxel in the instanced meshes
}

const SHOP_MAX = 90;

export class Shops {
  readonly group = new THREE.Group();
  private readonly walls: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly list: Shop[] = [];
  private next = 0;
  private readonly m = new THREE.Matrix4();

  constructor(
    private readonly heights: Uint8Array,
    private readonly fits: (x: number, y: number, z: number) => boolean,
  ) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.walls = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial(), SHOP_MAX * 12);
    this.lights = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false }), SHOP_MAX * 2);
    this.walls.count = 0;
    this.lights.count = 0;
    this.walls.frustumCulled = false;
    this.lights.frustumCulled = false;
    this.group.add(this.walls, this.lights);
  }

  get count(): number {
    return this.list.length;
  }

  // Opens the next one and returns where, for the news.
  open(now: number): string {
    for (let tries = 0; tries < SHOP_SLOTS.length; tries++) {
      const round = Math.floor(this.next / SHOP_SLOTS.length);
      const slot = SHOP_SLOTS[this.next % SHOP_SLOTS.length] as (typeof SHOP_SLOTS)[number];
      this.next++;
      let y = 0;
      for (let dz = 0; dz < slot.d; dz++) for (let dx = 0; dx < slot.w; dx++) y = Math.max(y, this.heights[cell(slot.x + dx, slot.z + dz)] as number);
      // It has to fit under the glass.
      const corners = [slot.x, slot.x + slot.w].flatMap((x) => [slot.z, slot.z + slot.d].map((z) => this.fits(x, y + 2, z)));
      if (this.list.length >= SHOP_MAX || corners.includes(false)) continue;
      for (let dz = 0; dz < slot.d; dz++) for (let dx = 0; dx < slot.w; dx++) this.heights[cell(slot.x + dx, slot.z + dz)] = y + 2;
      const shop: Shop = { ...slot, y, born: now, first: this.list.length };
      this.list.push(shop);
      this.walls.count = this.list.length * 12;
      this.lights.count = this.list.length * 2;
      const color = new THREE.Color();
      for (let i = 0; i < slot.w * slot.d * 2; i++) {
        const top = i >= slot.w * slot.d;
        color.setHex(top ? (i % 2 === 0 ? 0x6cc24a : 0x58b03a) : 0x0b7a3b);
        this.walls.setColorAt(shop.first * 12 + i, color);
      }
      if (this.walls.instanceColor !== null) this.walls.instanceColor.needsUpdate = true;
      this.place(shop, 0);
      const no = this.list.length;
      if (round === 0) return `Żabka no. ${no} opened ${slot.where}.`;
      return `Żabka no. ${no} opened on top of the Żabka ${slot.where.replace(/\. .*$/, '')}.`;
    }
    return 'No room for another Żabka. A historic first.';
  }

  // Writes the voxels of one shop, scaled about the middle of its floor while it pops up.
  private place(shop: Shop, scale: number): void {
    const cx = shop.x + shop.w / 2;
    const cz = shop.z + shop.d / 2;
    const long = shop.w >= shop.d ? 'x' : 'z';
    let wall = shop.first * 12;
    let light = shop.first * 2;
    for (let dy = 0; dy < 2; dy++) {
      for (let dz = 0; dz < shop.d; dz++) {
        for (let dx = 0; dx < shop.w; dx++) {
          this.m.makeScale(scale, scale, scale);
          this.m.setPosition(cx + (shop.x + dx + 0.5 - cx) * scale, shop.y + (dy + 0.5) * scale, cz + (shop.z + dz + 0.5 - cz) * scale);
          this.walls.setMatrixAt(wall++, this.m);
          // The shop window: a lit pane on each long side.
          const middle = long === 'x' ? dx === Math.floor(shop.w / 2) : dz === Math.floor(shop.d / 2);
          const face = long === 'x' ? (dz === 0 ? -1 : dz === shop.d - 1 ? 1 : 0) : dx === 0 ? -1 : dx === shop.w - 1 ? 1 : 0;
          if (dy === 0 && middle && face !== 0 && light < shop.first * 2 + 2) {
            const pane = new THREE.Matrix4().makeScale(long === 'x' ? scale * 0.7 : scale * 0.2, scale * 0.7, long === 'x' ? scale * 0.2 : scale * 0.7);
            pane.setPosition(
              cx + (shop.x + dx + 0.5 - cx + (long === 'x' ? 0 : face * 0.45)) * scale,
              shop.y + 0.5 * scale,
              cz + (shop.z + dz + 0.5 - cz + (long === 'x' ? face * 0.45 : 0)) * scale,
            );
            this.lights.setMatrixAt(light++, pane);
          }
        }
      }
    }
    this.walls.instanceMatrix.needsUpdate = true;
    this.lights.instanceMatrix.needsUpdate = true;
  }

  update(now: number): void {
    for (const shop of this.list) {
      const age = now - shop.born;
      if (age < 0.7) this.place(shop, backOut(age / 0.5));
      else if (age < 0.8) this.place(shop, 1);
    }
  }
}

// ---------------------------------------------------------------- tram 17

const LOOP_MIN = -8.5;
const LOOP_MAX = 9.5;
const SIDE = LOOP_MAX - LOOP_MIN;

export class Trams {
  readonly group = new THREE.Group();
  private readonly cars: THREE.Group[] = [];
  private s = 0;
  private haltUntil = 0;
  delay = 0;

  constructor() {
    this.add();
  }

  private add(): void {
    const car = new THREE.Group();
    car.add(
      block(0xc8102e, 4.6, 0.8, 1, 0, 0.5, 0),
      block(0xf2b705, 4.6, 0.9, 1, 0, 1.35, 0),
      block(0xfff2b0, 4.0, 0.45, 1.04, 0, 1.3, 0, true),
      block(0x3a3f4a, 0.3, 0.5, 0.3, 0.6, 2.05, 0),
    );
    this.cars.push(car);
    this.group.add(car);
  }

  get count(): number {
    return this.cars.length;
  }

  // Later again. Sometimes a second and third tram of the same line catch up with the first.
  hold(now: number, bunch: boolean): string {
    const minutes = 2 + Math.floor(Math.random() * 7);
    this.delay += minutes;
    this.haltUntil = now + 4;
    if (bunch && this.cars.length < 4) {
      this.add();
      return `${['Two', 'Two', 'Three', 'Four'][this.cars.length - 1] as string} trams of line 17 arrived together. The next one is in ${this.delay} minutes.`;
    }
    return `Tram 17 is ${minutes} more minutes late. ${pick(REASONS)}`;
  }

  update(dt: number, now: number): void {
    const halted = now < this.haltUntil;
    if (!halted) this.s = (this.s + dt * 5.5) % (SIDE * 4);
    this.cars.forEach((car, i) => {
      const s = (((this.s - i * 5.6) % (SIDE * 4)) + SIDE * 4) % (SIDE * 4);
      const side = Math.floor(s / SIDE);
      const u = s - side * SIDE;
      if (side === 0) car.position.set(LOOP_MIN + u, 1, LOOP_MIN);
      else if (side === 1) car.position.set(LOOP_MAX, 1, LOOP_MIN + u);
      else if (side === 2) car.position.set(LOOP_MAX - u, 1, LOOP_MAX);
      else car.position.set(LOOP_MIN, 1, LOOP_MAX - u);
      car.rotation.y = (-side * Math.PI) / 2;
      // Hazard lights while it waits.
      (car.children[2] as THREE.Mesh).visible = !halted || Math.floor(now * 4) % 2 === 0;
    });
  }
}

const REASONS = [
  'Reason: snow. In December.',
  'Reason: somebody shook the city.',
  'Reason: a car parked on the tracks. Just for a minute.',
  'Reason: the driver is at the Żabka.',
  'Reason: unknown. As usual.',
];

// ---------------------------------------------------------------- roadworks

export class Roadworks {
  readonly group = new THREE.Group();
  private index = 0;
  private movedAt = -9;

  constructor(private readonly heights: Uint8Array) {
    const stripes = [0xd4213d, 0xf4f4f4];
    // Barriers round a hole, a heap of sand, and a very small excavator.
    [[-0.1, -0.1], [1, -0.1], [2.1, -0.1], [-0.1, 1], [2.1, 1], [-0.1, 2.1], [1, 2.1], [2.1, 2.1]].forEach(([x, z], i) => {
      this.group.add(block(stripes[i % 2] as number, 0.35, 1, 0.35, x as number, 0.5, z as number));
    });
    this.group.add(
      block(0x2b2118, 1.6, 0.06, 1.6, 1, 0.03, 1),
      block(0xc9a36b, 0.8, 0.5, 0.8, 0.5, 0.25, 1.5),
      block(0xf2b705, 0.9, 0.7, 0.7, 1.4, 0.5, 0.6),
      block(0xf2b705, 0.2, 0.2, 1.0, 1.4, 1.0, 1.1),
      block(0x3a3f4a, 0.3, 0.5, 0.2, 1.4, 0.7, 1.6),
    );
    this.settle();
  }

  get where(): string {
    return (WORK_SPOTS[this.index] as (typeof WORK_SPOTS)[number]).name;
  }

  private settle(): void {
    const spot = WORK_SPOTS[this.index] as (typeof WORK_SPOTS)[number];
    let y = 1;
    for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) y = Math.max(y, this.heights[cell(spot.x + dx, spot.z + dz)] as number);
    this.group.position.set(spot.x, y, spot.z);
  }

  move(now: number): string {
    this.index = (this.index + 1) % WORK_SPOTS.length;
    this.movedAt = now;
    this.settle();
    const year = 2029 + Math.floor(Math.random() * 9);
    return `Roadworks moved to ${this.where}. Planned completion: Q${1 + Math.floor(Math.random() * 4)} ${year}.`;
  }

  update(now: number): void {
    const s = backOut((now - this.movedAt) / 0.5);
    this.group.scale.set(s, s, s);
  }
}

// ---------------------------------------------------------------- pigeons

export class Pigeons {
  readonly group = new THREE.Group();
  private flyUntil = 0;
  private flewAt = 0;

  constructor() {
    for (const [x, y, z] of PERCHES) this.group.add(block(0x8d93a0, 0.6, 0.5, 0.6, x, y, z));
  }

  scatter(now: number): void {
    if (now > this.flyUntil) this.flewAt = now;
    this.flyUntil = now + 6;
  }

  update(now: number): void {
    this.group.children.forEach((bird, i) => {
      const home = PERCHES[i] as (typeof PERCHES)[number];
      // 0 on the ledge, 1 in the air: up quickly, back down slowly.
      const up = Math.min(1, (now - this.flewAt) / 0.6);
      const down = Math.min(1, Math.max(0, (this.flyUntil - now) / 1.5));
      const air = now < this.flyUntil ? Math.min(up, down) : 0;
      const a = now * (1.1 + i * 0.07) + i * 0.8;
      const r = 9 + (i % 3) * 2.5;
      const fx = 0.5 + Math.cos(a) * r;
      const fy = 20 + (i % 4) * 2.5 + Math.sin(now * 9 + i) * 0.4;
      const fz = 0.5 + Math.sin(a) * r;
      bird.position.set(home[0] + (fx - home[0]) * air, home[1] + (fy - home[1]) * air, home[2] + (fz - home[2]) * air);
      bird.rotation.y = air > 0 ? -a : 0;
    });
  }
}

// ---------------------------------------------------------------- smog

export const AIR = ['good', 'moderate', 'bad', 'very bad', 'you can chew it'] as const;

export class Smog {
  level = 0; // 0 clear, 1 as bad as it gets
  private idle = 0;

  constructor(private readonly haze: THREE.MeshBasicMaterial) {}

  get grade(): number {
    return Math.min(AIR.length - 1, Math.floor(this.level * AIR.length));
  }

  // stirred: how hard the globe is being shaken right now, 0 for not at all.
  update(dt: number, stirred: number): void {
    this.idle = stirred > 0.2 ? 0 : this.idle + dt;
    if (stirred > 0.2) this.level = Math.max(0, this.level - dt * stirred * 1.2);
    else if (this.idle > 15) this.level = Math.min(1, this.level + dt / 75);
    this.haze.opacity = this.level * 0.5;
  }
}

// Said now and then, for no reason at all.
export const SMALL_TALK = [
  'The palm tree is fine. It is plastic.',
  'A pigeon boarded tram 17 without a ticket.',
  'Parking spaces found: none.',
  'Snow in December surprised the road services. Again.',
  'The Syrenka approves.',
  'Somebody is filming the Palace of Culture for a reel.',
  'A queue formed. Nobody knows what for.',
  'The Vistula is still there.',
];
