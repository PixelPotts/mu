// All physics (Rapier 2D, no three.js: runs in node).
// The wheel drives itself to the right; the only input is `sim.mu`, the friction of every surface.
import { LEVEL } from "./level.js";

export const DT = 1 / 120;
export const MU_MAX = 2;
export const R = 0.5; // wheel radius
const SPEED = 7; // wheel's rolling speed with grip, m/s
const TORQUE = 20; // motor limit, N·m
const GRAVITY = -20;

// dial position 0..1 -> friction (finer steps near ice)
export const dialToMu = (t) => MU_MAX * Math.min(1, Math.max(0, t)) ** 2;

export function createSim(RAPIER, level = LEVEL) {
  const sim = {
    level, mu: 0.3, time: 0, deaths: 0, won: false, checkpoint: 0,
    wheel: null, crates: [], grounded: false, slip: 0, events: [],
  };
  let world, wheelCol, belts, colliders, lastMu;

  function slab(p, q) {
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const nx = -dy / len, ny = dx / len; // up normal
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation((p[0] + q[0]) / 2 - nx * 0.5, (p[1] + q[1]) / 2 - ny * 0.5).setRotation(ang));
    colliders.push(world.createCollider(RAPIER.ColliderDesc.cuboid(len / 2, 0.5), body));
  }

  function build(cp) {
    world = new RAPIER.World({ x: 0, y: GRAVITY });
    world.timestep = DT;
    colliders = []; belts = []; sim.crates = []; lastMu = null;
    for (const line of level.ground) for (let i = 0; i + 1 < line.length; i++) slab(line[i], line[i + 1]);
    for (const c of level.conveyors) {
      // a belt: a kinematic body given a velocity each step and put back where it was
      const home = { x: c.from[0] + c.len / 2, y: c.from[1] - 0.5 };
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(home.x, home.y));
      colliders.push(world.createCollider(RAPIER.ColliderDesc.cuboid(c.len / 2, 0.5), body));
      belts.push({ body, home, v: c.v });
    }
    for (const c of level.crates) {
      const a = c.slope * Math.PI / 180, off = c.h / 2 + 0.02;
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(c.x - Math.sin(a) * off, c.y + Math.cos(a) * off).setRotation(a).setCanSleep(false));
      colliders.push(world.createCollider(RAPIER.ColliderDesc.cuboid(c.w / 2, c.h / 2).setDensity(1), body));
      sim.crates.push({ body, w: c.w, h: c.h, gone: c.gone ?? Infinity, live: true, x: 0, y: 0, a: 0 });
    }
    const p = level.checkpoints[cp];
    const wb = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(p[0], p[1] + R + 0.05).setCanSleep(false).setCcdEnabled(true));
    wheelCol = world.createCollider(RAPIER.ColliderDesc.ball(R).setDensity(1), wb);
    colliders.push(wheelCol);
    for (const c of colliders) { c.setRestitution(0); c.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min); }
    sim.wheel = { body: wb, x: p[0], y: p[1] + R, a: 0, vx: 0, vy: 0, w: 0 };
    read();
  }

  function read() {
    const w = sim.wheel, t = w.body.translation(), v = w.body.linvel();
    w.x = t.x; w.y = t.y; w.a = w.body.rotation(); w.vx = v.x; w.vy = v.y; w.w = w.body.angvel();
    for (const c of sim.crates) { const p = c.body.translation(); c.x = p.x; c.y = p.y; c.a = c.body.rotation(); }
  }

  function die() {
    sim.deaths++; sim.events.push("death");
    build(sim.checkpoint);
  }

  sim.restart = (cp = sim.checkpoint) => { sim.checkpoint = cp; build(cp); if (cp === 0) { sim.time = 0; sim.deaths = 0; sim.won = false; } };

  sim.step = () => {
    sim.mu = Math.min(MU_MAX, Math.max(0, sim.mu));
    if (sim.mu !== lastMu) { for (const c of colliders) c.setFriction(sim.mu); lastMu = sim.mu; }
    for (const b of belts) b.body.setLinvel({ x: b.v, y: 0 }, true);

    // motor: hold the wheel's spin at rolling speed (clockwise = negative)
    const wb = sim.wheel.body, inertia = wb.mass() * R * R / 2;
    const want = ((sim.won ? 0 : -SPEED / R) - wb.angvel()) * inertia; // parks itself after the flag
    wb.applyTorqueImpulse(Math.max(-TORQUE * DT, Math.min(TORQUE * DT, want)), true);

    world.step();
    for (const b of belts) b.body.setTranslation(b.home, false);
    read();
    if (!sim.won) sim.time += DT;

    const w = sim.wheel;
    let touching = 0;
    world.contactPairsWith(wheelCol, () => { touching++; });
    sim.grounded = touching > 0;
    sim.slip = sim.grounded ? Math.abs(Math.hypot(w.vx, w.vy) - Math.abs(w.w) * R) : 0;

    for (const c of sim.crates) if (c.live && (c.y < level.killY || c.x > c.gone)) { c.live = false; c.body.setEnabled(false); sim.events.push("crate"); }
    const cps = level.checkpoints, next = cps[sim.checkpoint + 1];
    if (next && sim.grounded && w.x > next[0] && Math.abs(w.y - R - next[1]) < 1.5) { sim.checkpoint++; sim.events.push("checkpoint"); }
    if (!sim.won && sim.grounded && w.x > level.goal[0] && w.y > level.goal[1]) { sim.won = true; sim.events.push("win"); }

    let dead = w.y < level.killY;
    for (const h of level.hazards) {
      const dx = Math.max(Math.abs(w.x - h.x) - h.w / 2, 0), dy = Math.max(Math.abs(w.y - h.y) - h.h / 2, 0);
      if (dx * dx + dy * dy < R * R) dead = true;
    }
    if (dead) die();
  };

  build(0);
  return sim;
}
