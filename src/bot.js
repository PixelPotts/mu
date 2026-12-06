// A scripted run of the course: friction to dial in, by where the wheel is.
// Used by the tests (the course must stay beatable) and by ?bot in the browser.
export function botMu(sim) {
  const m = sim.level.marks, w = sim.wheel, x = w.x;
  if (x < m.hillTop) return 1; // climb
  if (x < m.strip) return 0; // slide downhill, fly
  if (x < m.pad) return 1.5; // brake, drop under the hazard
  if (x < m.beltEnd - 0.5) return 1.5; // ride the forward belt
  if (x < m.back) return 0; // coast over the backward belt
  if (x < m.slope + 1) return 1; // brake, roll to the crate
  if (x < m.last) return 0; // let the crate and the wheel slide
  return 2; // glue up the ramp
}
