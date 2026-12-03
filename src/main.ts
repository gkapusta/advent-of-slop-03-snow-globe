// Shake Warszawa. A voxel Warszawa in a snow globe. Drag the globe to shake it: the snow flies, and the city
// reacts the way it does to everything, by opening another Żabka and delaying a tram.
import './style.css';
import * as THREE from 'three';
import { buildCity } from './city';
import { AIR, Pigeons, Roadworks, Shops, SMALL_TALK, Smog, Trams } from './quirks';
import { Snow } from './snow';

const R = 26; // the glass, in voxels
const GROUND = -0.45 * R; // the top of the ground, measured from the middle of the glass
const FOV = 32;
const FLAKES = 2600;

function must<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (el === null) throw new Error(`Missing ${selector} in index.html`);
  return el;
}

function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  if (c === null) throw new Error('No 2d canvas');
  draw(c);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------- the scene

const canvas = must<HTMLCanvasElement>('#globe');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 1000);
scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x3a3f55, 1.7));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.0);
sun.position.set(-40, 70, 50);
scene.add(sun);

// Everything that moves when the globe is shaken.
const souvenir = new THREE.Group();
scene.add(souvenir);

// The city stands on a turntable, so every side comes round.
const turntable = new THREE.Group();
turntable.position.y = GROUND - 1;
const city = new THREE.Group();
city.position.set(-0.5, 0, -0.5);
turntable.add(city);
souvenir.add(turntable);

const grid = buildCity();
const heights = grid.heights();
const centre = new THREE.Vector3(0.5, 1 - GROUND, 0.5); // the middle of the glass, in city space
const underGlass = (x: number, y: number, z: number): boolean => (x - centre.x) ** 2 + (y - centre.y) ** 2 + (z - centre.z) ** 2 < (R - 0.6) ** 2;

const snow = new Snow(FLAKES, heights, centre, R);
const shops = new Shops(heights, underGlass);
const trams = new Trams();
const works = new Roadworks(heights);
const pigeons = new Pigeons();
city.add(grid.build(), shops.group, trams.group, works.group, pigeons.group, snow.mesh);

// The clock on the Palace of Culture shows the time in Warszawa.
const clockTex = texture(128, 128, () => undefined);
function warsawTime(): { h: number; m: number; text: string } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return { h, m, text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}
function drawClock(h: number, m: number): void {
  const c = (clockTex.image as HTMLCanvasElement).getContext('2d');
  if (c === null) return;
  c.fillStyle = '#3a3324';
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#fff6d8';
  c.beginPath();
  c.arc(64, 64, 56, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#2b2118';
  c.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    c.lineWidth = i % 3 === 0 ? 7 : 3;
    c.beginPath();
    c.moveTo(64 + Math.sin(a) * 44, 64 - Math.cos(a) * 44);
    c.lineTo(64 + Math.sin(a) * 52, 64 - Math.cos(a) * 52);
    c.stroke();
  }
  const hand = (a: number, len: number, width: number): void => {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(64, 64);
    c.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len);
    c.stroke();
  };
  hand((((h % 12) + m / 60) * Math.PI) / 6, 28, 10);
  hand((m * Math.PI) / 30, 42, 7);
  clockTex.needsUpdate = true;
}
const clockFace = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false });
for (let i = 0; i < 4; i++) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), clockFace);
  const a = (i * Math.PI) / 2;
  face.position.set(0.5 + Math.sin(a) * 2.54, 24, 0.5 + Math.cos(a) * 2.54);
  face.rotation.y = a;
  city.add(face);
}

// Snow to the edge of the glass, and under it.
const white = new THREE.MeshLambertMaterial({ color: 0xe9eff6, emissive: 0x7b8594 });
const rim = new THREE.Mesh(new THREE.CircleGeometry(Math.sqrt(R * R - GROUND * GROUND) - 0.2, 64), white);
rim.rotation.x = -Math.PI / 2;
rim.position.y = GROUND - 0.03;
const polar = Math.acos(GROUND / R);
const drift = new THREE.Mesh(new THREE.SphereGeometry(R - 0.25, 48, 12, 0, Math.PI * 2, polar, Math.PI - polar), white);
souvenir.add(rim, drift);

const haze = new THREE.MeshBasicMaterial({ color: 0x9a8c66, transparent: true, opacity: 0, depthWrite: false });
const hazeBall = new THREE.Mesh(new THREE.SphereGeometry(R - 0.3, 32, 24), haze);
hazeBall.renderOrder = 1;
const smog = new Smog(haze);

const glass = new THREE.Mesh(
  new THREE.SphereGeometry(R, 64, 48),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vV);
        float edge = pow(1.0 - max(dot(n, v), 0.0), 2.6);
        float glint = pow(max(dot(n, normalize(normalize(vec3(-0.55, 0.7, 0.5)) + v)), 0.0), 420.0) * 0.9;
        float sheen = pow(max(dot(n, normalize(normalize(vec3(-0.45, 0.6, 0.6)) + v)), 0.0), 14.0) * 0.16;
        float window = pow(max(dot(n, normalize(normalize(vec3(0.7, 0.25, 0.6)) + v)), 0.0), 60.0) * 0.35;
        float a = clamp(edge * 0.7 + glint + sheen + window + 0.02, 0.0, 1.0);
        gl_FragColor = vec4(mix(vec3(0.78, 0.88, 1.0), vec3(1.0), clamp(glint + window, 0.0, 1.0)), a);
      }`,
  }),
);
glass.renderOrder = 2;
souvenir.add(hazeBall, glass);

// The wooden base and its plaque.
const profile = [[16.5, -18.2], [18.2, -18.7], [19.8, -19.8], [21.6, -21.2], [23.3, -26.4], [24.4, -27.8], [24.4, -29.2], [0, -29.2]].map(
  ([x, y]) => new THREE.Vector2(x, y),
);
const wood = texture(256, 64, (c) => {
  c.fillStyle = '#5a341d';
  c.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(${i % 2 === 0 ? '30,14,6' : '120,70,40'},${0.08 + Math.random() * 0.12})`;
    c.fillRect(0, Math.random() * 64, 256, 1 + Math.random() * 2);
  }
});
wood.wrapS = THREE.RepeatWrapping;
wood.repeat.set(3, 1);
souvenir.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 72), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, metalness: 0.05 })));
const brass = new THREE.Mesh(new THREE.TorusGeometry(18.1, 0.55, 12, 72), new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.35, metalness: 0.4 }));
brass.rotation.x = Math.PI / 2;
brass.position.y = -18.6;
souvenir.add(brass);
const plaque = new THREE.Mesh(
  new THREE.PlaneGeometry(17, 4.25),
  new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: texture(512, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 512, 128);
      g.addColorStop(0, '#f0d68a');
      g.addColorStop(0.5, '#b8943f');
      g.addColorStop(1, '#e3c675');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = 'rgba(59,43,10,0.55)';
      c.lineWidth = 4;
      c.strokeRect(8, 8, 496, 112);
      c.fillStyle = '#3b2b0a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 60px Georgia, serif';
      c.fillText('WARSZAWA', 256, 54);
      c.font = 'italic 21px Georgia, serif';
      c.fillText('shake well before viewing', 256, 99);
    }),
  }),
);
plaque.position.set(0, -24.3, 22.95);
plaque.rotation.x = -0.31;
souvenir.add(plaque);

// A shadow on the table.
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(60, 48),
  new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 30, 128, 128, 128);
      g.addColorStop(0, 'rgba(0,0,0,0.75)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    }),
  }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -29.3;
scene.add(shadow);

// ---------------------------------------------------------------- the board

const timeEl = must<HTMLElement>('#board-time');
const statsEl = must<HTMLElement>('#board-stats');
const newsEl = must<HTMLElement>('#board-news');
const hintEl = must<HTMLElement>('#hint');
const news: string[] = ['Drag the globe to shake it. On a phone, shake the phone.'];
let line = '';
let lineAt = -9;
let typed = -1;
let shakes = 0;
let lastMinute = -1;

function writeStats(): void {
  statsEl.textContent = `Żabka: ${shops.count} · Tram 17: +${trams.delay} min · Roadworks: ${works.where} · Air: ${AIR[smog.grade] as string}`;
}

// ---------------------------------------------------------------- shaking

const pos = new THREE.Vector2();
const vel = new THREE.Vector2();
const target = new THREE.Vector2();
const jolt = new THREE.Vector3(); // from the phone's own motion
let dragFrom: { id: number; x: number; y: number } | null = null;
let unitsPerPx = 0.1;
let angle = 0.6;
let spin = 0;
let energy = 0;
let cooldown = 0;
let now = 0;
let last = performance.now() / 1000;
let grade = 0;

function shake(): void {
  shakes++;
  hintEl.hidden = true;
  const cleared = smog.grade >= 2;
  news.length = 0;
  news.push(shops.open(now));
  pigeons.scatter(now);
  if (shakes % 2 === 0) news.push(trams.hold(now, shakes % 6 === 0));
  if (shakes % 3 === 0) news.push(works.move(now));
  if (cleared) news.push('The smog has moved to the suburbs.');
  if (shakes % 4 === 1 && shakes > 1) news.push(SMALL_TALK[Math.floor(Math.random() * SMALL_TALK.length)] as string);
  lineAt = -9;
  writeStats();
}

// For the button and the keyboard: one sharp knock.
function knock(): void {
  const side = Math.random() < 0.5 ? -1 : 1;
  vel.x += side * 130;
  vel.y += 70;
  energy += 1.3;
  snow.burst(1.3);
}

function frame(): void {
  const real = performance.now() / 1000;
  const dt = Math.min(0.05, real - last);
  last = real;
  now += dt;

  // The globe follows the hand on a stiff spring, and wobbles back on a soft one when let go.
  const k = dragFrom !== null ? 240 : 90;
  const damp = dragFrom !== null ? 24 : 6.5;
  const ax = (target.x - pos.x) * k - vel.x * damp;
  const ay = (target.y - pos.y) * k - vel.y * damp;
  vel.x += ax * dt;
  vel.y += ay * dt;
  pos.x += vel.x * dt;
  pos.y += vel.y * dt;
  souvenir.position.set(pos.x, pos.y, 0);
  souvenir.rotation.z = -pos.x * 0.022;
  souvenir.rotation.x = pos.y * 0.012;

  const fx = ax + jolt.x;
  const fy = ay + jolt.y;
  const force = Math.hypot(fx, fy, jolt.z) / 1000;
  jolt.multiplyScalar(Math.exp(-dt * 12));
  spin = (spin + vel.x * dt * 0.02) * Math.exp(-dt * 1.5);
  angle += (0.14 + spin) * dt;
  turntable.rotation.y = angle;
  // The same push, as the city on its turntable feels it.
  snow.push(fx * Math.cos(angle) - jolt.z * Math.sin(angle), fy, fx * Math.sin(angle) + jolt.z * Math.cos(angle), dt);
  snow.update(dt, now);

  energy = (energy + force * dt * 3) * Math.exp(-dt);
  if (energy > 1 && now > cooldown) {
    cooldown = now + 1.5;
    energy = 0.3;
    shake();
  }

  shops.update(now);
  trams.update(dt, now);
  works.update(now);
  pigeons.update(now);
  smog.update(dt, Math.min(3, force + energy));
  if (smog.grade !== grade) {
    if (smog.grade > grade && smog.grade >= 2 && news.length === 0) news.push(`Air quality: ${AIR[smog.grade] as string}. Shake to ventilate.`);
    grade = smog.grade;
    writeStats();
  }

  // The board: the time in Warszawa, and the news, typed out one item at a time.
  const time = warsawTime();
  if (time.m !== lastMinute) {
    lastMinute = time.m;
    timeEl.textContent = time.text;
    drawClock(time.h, time.m);
  }
  if (news.length > 0 && now - lineAt > Math.max(3.2, line.length / 28 + 1.6)) {
    line = news.shift() as string;
    lineAt = now;
    typed = -1;
  }
  const letters = Math.min(line.length, Math.floor((now - lineAt) * 45));
  if (letters !== typed) {
    typed = letters;
    newsEl.textContent = line.slice(0, letters);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- wiring

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Far enough back that the whole souvenir fits above the board, with room to shake it.
  const board = must<HTMLElement>('#board').offsetHeight + 24;
  const span = 2 * Math.tan((FOV * Math.PI) / 360);
  const dist = Math.max(66 / (span * Math.max(0.4, (h - board) / h)), 64 / (span * camera.aspect));
  camera.position.set(0, dist * 0.2, dist);
  camera.lookAt(0, -1.5, 0);
  camera.setViewOffset(w, h, 0, board / 2, w, h);
  camera.updateProjectionMatrix();
  unitsPerPx = (span * dist) / h;
}

canvas.addEventListener('pointerdown', (ev) => {
  dragFrom = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  canvas.setPointerCapture(ev.pointerId);
  canvas.classList.add('held');
  hintEl.hidden = true;
  // Phones that ask before sharing motion have to be asked from inside a tap.
  const ask = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  if (typeof ask === 'function') void ask().catch(() => undefined);
});
canvas.addEventListener('pointermove', (ev) => {
  if (dragFrom === null || ev.pointerId !== dragFrom.id) return;
  target.set((ev.clientX - dragFrom.x) * unitsPerPx, -(ev.clientY - dragFrom.y) * unitsPerPx).clampLength(0, 15);
});
const release = (ev: PointerEvent): void => {
  if (dragFrom === null || ev.pointerId !== dragFrom.id) return;
  dragFrom = null;
  target.set(0, 0);
  canvas.classList.remove('held');
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
must<HTMLButtonElement>('#shake').addEventListener('click', knock);
addEventListener('keydown', (ev) => {
  if (ev.code === 'Space' && !ev.repeat && ev.target === document.body) {
    ev.preventDefault();
    knock();
  }
});
addEventListener('devicemotion', (ev) => {
  const a = ev.acceleration;
  if (a === null || a.x === null || a.y === null || a.z === null) return;
  // Metres per second squared from the phone, turned into voxels per second squared for the globe.
  jolt.set(a.x * 110, a.y * 110, a.z * 110);
  vel.x += a.x * 0.6;
  vel.y += a.y * 0.6;
});
addEventListener('resize', resize);

resize();
writeStats();
news.push(shops.open(0));
writeStats();
requestAnimationFrame(frame);
