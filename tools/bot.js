// node tools/bot.js [constant mu]   logs a run: the bot's, or one friction held throughout
import RAPIER from "@dimforge/rapier2d-compat";
import { createSim, DT } from "../src/sim.js";
import { botMu } from "../src/bot.js";

await RAPIER.init();
const sim = createSim(RAPIER);
const fixed = process.argv[2] === undefined ? null : Number(process.argv[2]);
for (let i = 0; i < 90 / DT && !sim.won; i++) {
  sim.mu = fixed ?? botMu(sim);
  sim.step();
  for (const e of sim.events.splice(0)) console.log(sim.time.toFixed(2), e, "cp", sim.checkpoint);
  if (i % 30 === 0) {
    const w = sim.wheel;
    console.log(sim.time.toFixed(2), "x", w.x.toFixed(1), "y", w.y.toFixed(1), "v", Math.hypot(w.vx, w.vy).toFixed(1), "mu", sim.mu, sim.grounded ? "g" : "air");
  }
}
console.log(sim.won ? `won in ${sim.time.toFixed(2)}s, deaths ${sim.deaths}` : `no win, cp ${sim.checkpoint}, deaths ${sim.deaths}`);
