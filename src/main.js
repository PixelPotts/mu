// Renderer, input, HUD. The game itself is src/sim.js.
import * as THREE from "three";
import RAPIER from "@dimforge/rapier2d-compat";
import { createSim, dialToMu, DT, MU_MAX, R } from "./sim.js";
import { botMu } from "./bot.js";

await RAPIER.init();
const sim = createSim(RAPIER);
const level = sim.level;
const bot = new URLSearchParams(location.search).has("bot");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e14);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener("resize", resize); resize();

const basic = (color) => new THREE.MeshBasicMaterial({ color });
const rect = (w, h, mat, x, y, a = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.z = a; scene.add(m); return m;
};

// surfaces take the friction colour: ice blue to glue orange
const ICE = new THREE.Color(0x8fdcff), MID = new THREE.Color(0x9aa6b8), GLUE = new THREE.Color(0xff9a3c);
const surf = basic(0xffffff), beltMat = basic(0xffffff), chevMat = basic(0x0b0e14);
for (const line of level.ground) for (let i = 0; i + 1 < line.length; i++) {
  const p = line[i], q = line[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
  rect(len, 1, surf, (p[0] + q[0]) / 2 + dy / len * 0.5, (p[1] + q[1]) / 2 - dx / len * 0.5, Math.atan2(dy, dx));
}
const belts = level.conveyors.map((c) => {
  rect(c.len, 1, beltMat, c.from[0] + c.len / 2, c.from[1] - 0.5);
  const bars = [];
  for (let i = 0; i < Math.floor(c.len / 1.25); i++) bars.push(rect(0.18, 0.7, chevMat, 0, c.from[1] - 0.5, c.v > 0 ? -0.6 : 0.6, 0.01));
  return { c, bars };
});
for (const h of level.hazards) rect(h.w, h.h, basic(0xff2d4a), h.x, h.y);
const crates = sim.crates.map((c) => rect(c.w, c.h, basic(0xc9a26b), 0, 0, 0, 0.02));
const posts = level.checkpoints.slice(1).map((p) => rect(0.12, 2.2, basic(0x3a4660), p[0], p[1] + 1.1, 0, -0.05));
rect(0.15, 4, basic(0xffd36a), level.goal[0], level.goal[1] + 2, 0, -0.05);
rect(1.4, 0.9, basic(0xffd36a), level.goal[0] + 0.75, level.goal[1] + 3.5, 0, -0.05);

// far dots for a sense of speed
{
  const n = 600, pos = new Float32Array(n * 3);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { pos[i * 3] = -40 + rnd() * 260; pos[i * 3 + 1] = -60 + rnd() * 90; pos[i * 3 + 2] = -15 - rnd() * 40; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x33415c, size: 0.35 })));
}

const wheel = new THREE.Group();
wheel.add(new THREE.Mesh(new THREE.RingGeometry(R * 0.7, R, 40), basic(0xffffff)));
for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.5, 0.09), basic(0xffffff)); s.rotation.z = i * Math.PI / 3; wheel.add(s); }
wheel.position.z = 0.05; scene.add(wheel);

// sparks where the wheel slips
const N = 80, sparkPos = new Float32Array(N * 3).fill(1e6), sparks = [];
for (let i = 0; i < N; i++) sparks.push({ life: 0, vx: 0, vy: 0 });
const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.16 });
const sparkPts = new THREE.Points(sparkGeo, sparkMat); sparkPts.frustumCulled = false; scene.add(sparkPts);
let sparkI = 0;

// input: one dial, 0 (ice) to 1 (glue)
let dial = 0.4;
const keys = new Set();
addEventListener("mousemove", (e) => { dial = Math.min(1, Math.max(0, 1 - (e.clientY / innerHeight - 0.15) / 0.7)); });
addEventListener("wheel", (e) => { dial = Math.min(1, Math.max(0, dial - Math.sign(e.deltaY) * 0.06)); });
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyR") sim.restart();
  if (e.code === "Enter") { sim.restart(0); banner.classList.remove("show"); }
});
addEventListener("keyup", (e) => keys.delete(e.code));
function readInput(dt) {
  const up = keys.has("KeyW") || keys.has("ArrowUp"), down = keys.has("KeyS") || keys.has("ArrowDown");
  dial = Math.min(1, Math.max(0, dial + ((up ? 1 : 0) - (down ? 1 : 0)) * 1.6 * dt));
  const pad = navigator.getGamepads?.()[0];
  if (pad) { const rt = pad.buttons[7]?.value ?? 0, lt = pad.buttons[6]?.value ?? 0; if (rt + lt > 0.03) dial = 0.4 + rt * 0.6 - lt * 0.4; }
}

const $ = (id) => document.getElementById(id);
const banner = $("banner"), mark = $("mark"), muText = $("mu"), timeText = $("time"), deathText = $("deaths");
const col = new THREE.Color();
const cam = { x: sim.wheel.x, y: sim.wheel.y, z: 30 };
let acc = 0, last = performance.now(), clock = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  readInput(dt);
  acc += dt;
  while (acc >= DT) {
    sim.mu = bot ? botMu(sim) : dialToMu(dial);
    sim.step(); acc -= DT;
    for (const e of sim.events.splice(0)) {
      if (e === "win") { banner.innerHTML = `${sim.time.toFixed(2)}s<small>${sim.deaths} deaths · Enter to go again</small>`; banner.classList.add("show"); }
      if (e === "death") cam.z = 24;
    }
  }
  const w = sim.wheel, t = Math.sqrt(sim.mu / MU_MAX);

  col.copy(t < 0.45 ? ICE : MID).lerp(t < 0.45 ? MID : GLUE, t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55);
  surf.color.copy(col); beltMat.color.copy(col).multiplyScalar(0.7); sparkMat.color.copy(col);
  for (const b of belts) b.bars.forEach((bar, i) => { bar.position.x = b.c.from[0] + (((i * 1.25 + clock * b.c.v) % b.c.len) + b.c.len) % b.c.len; });
  sim.crates.forEach((c, i) => { crates[i].position.set(c.x, c.y, 0.02); crates[i].rotation.z = c.a; crates[i].visible = c.live; });
  posts.forEach((p, i) => p.material.color.set(i < sim.checkpoint ? 0x7dffd0 : 0x3a4660));
  wheel.position.set(w.x, w.y, 0.05); wheel.rotation.z = w.a;

  if (sim.slip > 1.5) for (let k = 0; k < 2; k++) {
    const s = sparks[sparkI]; s.life = 0.35; s.vx = -w.vx * 0.2 + (Math.random() - 0.5) * 4; s.vy = Math.random() * 4;
    sparkPos[sparkI * 3] = w.x; sparkPos[sparkI * 3 + 1] = w.y - R; sparkPos[sparkI * 3 + 2] = 0.1;
    sparkI = (sparkI + 1) % N;
  }
  sparks.forEach((s, i) => {
    if (s.life <= 0) return;
    s.life -= dt; s.vy -= 20 * dt;
    sparkPos[i * 3] += s.vx * dt; sparkPos[i * 3 + 1] += s.vy * dt;
    if (s.life <= 0) sparkPos[i * 3 + 1] = 1e6;
  });
  sparkGeo.attributes.position.needsUpdate = true;

  const k = 1 - Math.exp(-dt * 6), speed = Math.hypot(w.vx, w.vy);
  cam.x += (w.x + 5 - cam.x) * k; cam.y += (w.y + 1 - cam.y) * k; cam.z += (28 + speed * 0.7 - cam.z) * (1 - Math.exp(-dt * 2));
  camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.x, cam.y, 0);

  mark.style.bottom = `calc(${t * 100}% - 2px)`; muText.style.bottom = `${t * 100}%`; muText.textContent = `μ ${sim.mu.toFixed(2)}`;
  timeText.textContent = `${sim.time.toFixed(2)}s`; deathText.textContent = sim.deaths ? `${sim.deaths} deaths` : "";
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { sim, setDial: (v) => { dial = v; } };
