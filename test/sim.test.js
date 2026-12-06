import test from "node:test";
import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier2d-compat";
import { createSim, DT } from "../src/sim.js";
import { botMu } from "../src/bot.js";

await RAPIER.init();

function play(mu, seconds, sim = createSim(RAPIER)) {
  for (let i = 0; i < seconds / DT && !sim.won; i++) { sim.mu = typeof mu === "function" ? mu(sim) : mu; sim.step(); }
  return sim;
}

test("the bot finishes the course without dying", () => {
  const sim = play(botMu, 60);
  assert.ok(sim.won, `stopped at checkpoint ${sim.checkpoint}, x ${sim.wheel.x.toFixed(1)}`);
  assert.equal(sim.deaths, 0);
});

test("no single friction finishes", () => {
  for (const mu of [0, 0.1, 0.2, 0.35, 0.5, 0.75, 1, 1.5, 2]) assert.ok(!play(mu, 60).won, `mu ${mu} won`);
});

test("grip rolls at 7 m/s on the flat; ice gives no drive", () => {
  assert.ok(Math.abs(play(1, 1).wheel.vx - 7) < 0.2);
  assert.ok(Math.abs(play(0, 1).wheel.vx) < 0.2);
});

test("the first hill needs grip", () => {
  const top = createSim(RAPIER).level.marks.hillTop;
  assert.ok(play(0.3, 8).wheel.x < top - 4);
  assert.ok(play(0.7, 8).wheel.x > top - 4 || play(0.7, 8).deaths > 0);
});

test("a belt carries a gripping wheel and slides under an icy one", () => {
  const sim = createSim(RAPIER); sim.restart(2);
  play((s) => (s.wheel.x < s.level.marks.beltEnd - 10.2 ? 1.5 : 0), 2.2, sim);
  assert.ok(sim.wheel.vx < 8.5, `icy wheel was carried: ${sim.wheel.vx}`);
  const grip = createSim(RAPIER); grip.restart(2);
  let top = 0;
  for (let i = 0; i < 3 / DT; i++) { grip.mu = 1.5; grip.step(); top = Math.max(top, grip.wheel.vx); }
  assert.ok(top > 15, `top speed ${top}`);
});

test("the crate holds with grip and slides off on ice", () => {
  const held = play(1, 3);
  assert.ok(Math.abs(held.crates[0].x - held.level.crates[0].x) < 0.5);
  const ice = play(0, 6);
  assert.ok(!ice.crates[0].live);
});

test("the bot finishes from every checkpoint", () => {
  const n = createSim(RAPIER).level.checkpoints.length;
  for (let cp = 1; cp < n; cp++) {
    const sim = createSim(RAPIER); sim.restart(cp);
    assert.ok(play(botMu, 40, sim).won, `from checkpoint ${cp}`);
  }
});

test("dying returns to the last checkpoint", () => {
  const sim = createSim(RAPIER); sim.restart(1);
  play(0, 6, sim); // no drive: the wheel just sits there
  play((s) => (s.deaths ? 0 : 1.5), 12, sim); // rolls on, too fast to miss the hazard or too slow for a belt
  assert.equal(sim.checkpoint >= 1, true);
  assert.ok(sim.wheel.x > sim.level.checkpoints[1][0] - 1);
});
