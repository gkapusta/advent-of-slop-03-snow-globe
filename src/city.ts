// Warszawa, more or less. Everything that does not move is placed here, one voxel at a time.
// x grows east, z grows south, y grows up. The ground is the layer y = 0; things stand on y = 1.
import { Grid, HALF, hash } from './voxels';

const GROUND_R = 22.4;

const SNOW = [0xf2f6fa, 0xe8eef5, 0xf7fafc] as const;
const PAVING = [0xb9bec7, 0xaeb3bc] as const;
const TRACK = 0x5b6068;
const ROAD = 0x474c57;
const WATER = 0x3d78ad;
const ICE = 0xdcebf5;
const STONE = 0xd8c9a3;
const STONE_DARK = 0xbfae86;
const UNLIT = 0x4b4636;
const LIT = 0xffd98a;
const METAL = 0xdfe5ec;
const BRONZE = 0x4f8f7a;
const PINE = 0x2d6a4f;

const onGround = (x: number, z: number): boolean => Math.hypot(x, z) <= GROUND_R;
const riverAt = (z: number): number => 13 + Math.round(Math.sin(z / 7));

function ground(g: Grid): void {
  for (let z = -HALF; z < HALF; z++) {
    for (let x = -HALF; x < HALF; x++) {
      if (!onGround(x, z)) continue;
      const n = hash(x, 0, z);
      let c: number = SNOW[Math.floor(n * 3)] as number;
      const rondo = Math.hypot(x - 4, z - 14.5);
      if (Math.abs(x) <= 10 && Math.abs(z) <= 10) c = PAVING[(x + z) & 1] as number;
      if ((Math.abs(x) === 9 && Math.abs(z) <= 9) || (Math.abs(z) === 9 && Math.abs(x) <= 9)) c = TRACK;
      if (z === 14 || z === 15 || (rondo > 2.2 && rondo <= 4.3)) c = ROAD;
      if (rondo <= 2.2) c = 0xdfeadf;
      if (Math.abs(x - riverAt(z)) <= 1) c = n < 0.22 ? ICE : WATER;
      g.set(x, 0, z, c);
    }
  }
}

// Windows on the outside of a box: a chequer of cells, some of them lit.
function windows(g: Grid, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, lit: number, dark = UNLIT): void {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const wall = x === x0 || x === x1 || z === z0 || z === z1;
        if (!wall || (x + y + z) % 2 !== 0) continue;
        if (hash(x, y, z) < lit) g.set(x, y, z, LIT, true);
        else g.set(x, y, z, dark);
      }
    }
  }
}

// Pałac Kultury i Nauki. It is in the middle because it is always in the middle.
function palace(g: Grid): void {
  g.box(-6, 1, -6, 6, 4, 6, STONE);
  windows(g, -6, 2, -6, 6, 3, 6, 0.5);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.box(sx * 5 - 1, 5, sz * 5 - 1, sx * 5 + 1, 9, sz * 5 + 1, STONE);
      g.set(sx * 5, 10, sz * 5, STONE_DARK);
      g.set(sx * 5, 11, sz * 5, STONE_DARK);
    }
  }
  g.box(-4, 5, -4, 4, 16, 4, STONE);
  windows(g, -4, 6, -4, 4, 15, 4, 0.45);
  g.box(-3, 17, -3, 3, 21, 3, STONE);
  windows(g, -3, 18, -3, 3, 20, 3, 0.4);
  for (const sx of [-3, 3]) for (const sz of [-3, 3]) g.box(sx, 22, sz, sx, 23, sz, STONE_DARK);
  g.box(-2, 22, -2, 2, 25, 2, STONE);
  g.box(-1, 26, -1, 1, 27, 1, STONE_DARK);
  g.box(0, 28, 0, 0, 33, 0, 0x8d8468);
}

function oldTown(g: Grid): void {
  const paint = [0xe8c66a, 0xe39a7a, 0x9fbf8f, 0x9db3c9, 0xe7a6b5];
  paint.forEach((color, i) => {
    const x0 = -13 + i * 3;
    const h = 5 + ((i * 7) % 3);
    g.box(x0, 1, -18, x0 + 2, h, -15, color);
    g.box(x0, h + 1, -18, x0 + 2, h + 1, -15, 0xb5452f);
    g.box(x0 + 1, h + 2, -18, x0 + 1, h + 2, -15, 0x9c3a27);
    g.set(x0 + 1, 1, -15, 0x5a3a22);
    for (let y = 3; y <= h; y += 2) {
      for (const x of [x0, x0 + 2]) {
        if (hash(x, y, 7) < 0.6) g.set(x, y, -15, LIT, true);
        else g.set(x, y, -15, UNLIT);
      }
    }
  });
  // The Royal Castle.
  g.box(-19, 1, -10, -14, 5, -7, 0xb5533c);
  windows(g, -19, 2, -10, -14, 4, -7, 0.4, 0x6b3526);
  g.box(-19, 6, -10, -14, 6, -7, 0x5f4a44);
  g.box(-17, 6, -9, -16, 10, -8, 0xb5533c);
  g.box(-17, 11, -9, -16, 11, -8, BRONZE);
  g.box(-17, 12, -9, -17, 13, -9, BRONZE);
  // King Zygmunt on his column.
  g.box(-11, 1, -12, -9, 1, -10, 0x9aa0a8);
  g.box(-10, 2, -11, -10, 8, -11, 0xc9c2b4);
  g.box(-10, 9, -11, -10, 10, -11, 0x6f7f5f);
  g.set(-9, 10, -11, 0x6f7f5f);
  // The Christmas tree in front of it all.
  const baubles = [0xff3b30, 0xffd60a, 0x34c9ff];
  g.set(-5, 1, -12, 0x5a3a22);
  [2, 2, 1, 1, 1, 0, 0].forEach((r, i) => {
    const y = 2 + i;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.abs(dx) + Math.abs(dz);
        if (d > r) continue;
        if (d === r && r > 0 && hash(dx, y, dz) < 0.4) g.set(-5 + dx, y, -12 + dz, baubles[(dx + dz + y + 9) % 3] as number, true);
        else g.set(-5 + dx, y, -12 + dz, 0x1f6b3a);
      }
    }
  });
  g.set(-5, 9, -12, 0xffe066, true);
}

function towers(g: Grid): void {
  // Varso Tower.
  for (let y = 1; y <= 18; y++) g.box(-19, y, 5, -16, y, 8, y % 4 === 0 ? 0x35607f : 0x4f7fa3);
  windows(g, -19, 1, 5, -16, 18, 8, 0.2, 0x44708f);
  g.box(-18, 19, 6, -17, 20, 7, 0x35607f);
  g.box(-18, 21, 6, -18, 24, 6, METAL);
  // The one that looks like a sail.
  [17, 16, 14, 11].forEach((h, i) => {
    g.box(-12 + i, 1, 16, -12 + i, h, 18, 0x9fc6d8);
    for (let y = 2; y < h; y += 2) if (hash(i, y, 3) < 0.3) g.set(-12 + i, y, 16, LIT, true);
  });
  // The round one.
  for (let z = -6; z <= 1; z++) {
    for (let x = -20; x <= -14; x++) {
      if (((x + 17) / 2.4) ** 2 + ((z + 2) / 3) ** 2 > 1) continue;
      for (let y = 1; y <= 15; y++) {
        const lit = y % 3 !== 0 && hash(x, y, z) < 0.12;
        g.set(x, y, z, lit ? LIT : y % 3 === 0 ? 0x2b7f78 : 0x3aa39a, lit);
      }
    }
  }
}

function river(g: Grid): void {
  // The bridge, with its pylon on the west bank.
  g.box(11, 1, 14, 16, 1, 15, 0x5a5f6b);
  for (const z of [13, 16]) g.box(11, 1, z, 11, 11, z, METAL);
  g.box(11, 8, 13, 11, 8, 16, METAL);
  g.box(11, 11, 13, 11, 11, 16, METAL);
  for (const [z, deck] of [[13, 14], [16, 15]] as const) {
    g.line([11, 11, z], [16, 2, deck], 0xf2f5f9);
    g.line([11, 11, z], [14, 2, deck], 0xf2f5f9);
  }
  // Stadion Narodowy: a red and white basket.
  for (let z = -9; z <= 5; z++) {
    for (let x = 15; x <= 23; x++) {
      const e = ((x - 19) / 3.5) ** 2 + ((z + 2) / 5.5) ** 2;
      if (e > 1 || !onGround(x, z)) continue;
      if (e <= 0.5) {
        g.set(x, 1, z, 0x3f8f4f);
        continue;
      }
      const stripe = Math.floor(((Math.atan2(z + 2, x - 19) + Math.PI) * 7) / Math.PI);
      g.box(x, 1, z, x, 4, z, stripe % 2 === 0 ? 0xd4213d : 0xf4f4f4);
      if (e > 0.75 && stripe % 2 === 0 && hash(x, 5, z) < 0.6) g.box(x, 5, z, x, 6, z, METAL);
    }
  }
  // One house in Praga.
  g.box(17, 1, 6, 19, 4, 8, 0xa5523a);
  windows(g, 17, 2, 6, 19, 3, 8, 0.5, 0x5b2c1f);
  g.box(17, 5, 6, 19, 5, 8, 0x5b3a2e);
  // Syrenka, sword up.
  g.box(10, 1, -2, 11, 2, -1, 0x9aa0a8);
  g.box(11, 3, -2, 11, 3, -1, BRONZE);
  g.box(10, 3, -1, 10, 5, -1, BRONZE);
  g.set(10, 6, -1, BRONZE);
  g.set(10, 5, -2, BRONZE);
  g.box(10, 6, -2, 10, 8, -2, METAL);
}

function greenery(g: Grid): void {
  // The palm tree on the roundabout. It is artificial, and it is real.
  g.box(4, 1, 14, 4, 8, 14, 0x8a6a3a);
  g.set(4, 9, 14, 0x2f9e44);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
    g.set(4 + dx, 9, 14 + dz, 0x2f9e44);
    g.set(4 + dx * 2, 9, 14 + dz * 2, 0x38b24f);
    g.set(4 + dx * 3, 8, 14 + dz * 3, 0x2f9e44);
  }
  // Ogród Saski.
  for (const [x, z, h] of [[4, -14, 5], [7, -16, 6], [9, -13, 4], [6, -19, 5], [11, -17, 6], [2, -18, 4]] as const) {
    g.set(x, 1, z, 0x5a3a22);
    for (let y = 2; y <= h; y++) {
      const r = y === 2 ? 2 : y < h ? 1 : 0;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r) g.set(x + dx, y, z + dz, PINE);
    }
    g.set(x, h + 1, z, 0xf7fafc);
  }
  // Street lamps.
  for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [-15, 13], [-7, 13], [0, 12], [9, 12]] as const) {
    g.box(x, 1, z, x, 3, z, 0x3a3f4a);
    g.set(x, 4, z, LIT, true);
  }
}

export function buildCity(): Grid {
  const g = new Grid();
  ground(g);
  palace(g);
  oldTown(g);
  towers(g);
  river(g);
  greenery(g);
  return g;
}

// Where the next Żabka opens. They start out plausible. The list is walked again and again, so they also stack.
export interface Slot {
  x: number;
  z: number;
  w: number;
  d: number;
  where: string;
}
export const SHOP_SLOTS: readonly Slot[] = [
  { x: 7, z: -2, w: 2, d: 3, where: 'by the Palace of Culture' },
  { x: -8, z: 3, w: 2, d: 3, where: 'on the other side of the Palace of Culture' },
  { x: -2, z: 7, w: 3, d: 2, where: 'on Plac Defilad' },
  { x: 5, z: -1, w: 2, d: 3, where: 'on the terrace of the Palace of Culture' },
  { x: 0, z: -13, w: 3, d: 2, where: 'in Ogród Saski' },
  { x: -13, z: 11, w: 3, d: 2, where: 'under Varso Tower' },
  { x: 12, z: 3, w: 3, d: 2, where: 'on the Vistula. It floats' },
  { x: 9, z: 17, w: 2, d: 2, where: 'at Rondo de Gaulle’a' },
  { x: -14, z: -13, w: 3, d: 2, where: 'in the Old Town' },
  { x: 19, z: -3, w: 2, d: 3, where: 'on the pitch of Stadion Narodowy' },
  { x: 17, z: -10, w: 3, d: 2, where: 'in Praga' },
  { x: 14, z: 14, w: 3, d: 2, where: 'on the bridge' },
  { x: -10, z: -18, w: 3, d: 2, where: 'on a roof in the Old Town' },
  { x: -19, z: 7, w: 3, d: 2, where: 'on top of Varso Tower' },
  { x: 3, z: 14, w: 3, d: 2, where: 'on the palm tree' },
  { x: -18, z: -10, w: 3, d: 2, where: 'on the Royal Castle' },
  { x: -1, z: 0, w: 3, d: 2, where: 'on the spire of the Palace of Culture. Finally' },
];

// Where the roadworks can be. Each is the corner of a 2 by 2 hole.
export const WORK_SPOTS: readonly { x: number; z: number; name: string }[] = [
  { x: 7, z: 4, name: 'Marszałkowska' },
  { x: -5, z: 14, name: 'Aleje Jerozolimskie' },
  { x: -8, z: -5, name: 'Emilii Plater' },
  { x: 3, z: 7, name: 'Plac Defilad' },
  { x: 11, z: 14, name: 'Most Poniatowskiego' },
  { x: 5, z: -11, name: 'Świętokrzyska' },
  { x: -16, z: -13, name: 'the Old Town' },
  { x: 7, z: 14, name: 'Rondo de Gaulle’a' },
];

// Ledges of the Palace of Culture where pigeons sit.
export const PERCHES: readonly (readonly [number, number, number])[] = [
  [4.5, 17.3, -1.5],
  [-3.5, 17.3, 2.5],
  [1.5, 17.3, 4.5],
  [-1.5, 17.3, -3.5],
  [3.5, 22.3, 0.5],
  [-2.5, 22.3, -0.5],
  [6.5, 5.3, 2.5],
  [-5.5, 5.3, -2.5],
];
