// The course, data only. x right, y up, metres.
// ground: polylines; each segment becomes a 1 m thick slab under the line.
// conveyors: flat belts, `v` = surface speed (+ right).
// crates: boxes resting on the ground at (x, y = surface height), turned to `slope` degrees;
//   one that slides past x = `gone` is taken out (so it can't land on the next island).
// hazards: touching one is a death. checkpoints: respawn points, passed left to right.

const D = Math.PI / 180;
const run = (p, len, deg = 0) => [p[0] + len * Math.cos(deg * D), p[1] + len * Math.sin(deg * D)];

// 1: hill (needs grip), downhill + kicker (needs ice for speed)
const a0 = [-6, 0], a1 = [10, 0], a2 = run(a1, 9.5, 25), a3 = run(a2, 4.5), a4 = run(a3, 14, -30),
  a5 = run(a4, 3), a6 = run(a5, 3, 15);
// 2: landing strip (brake), then a drop under a hazard block
const b0 = [a6[0] + 8, a6[1] - 1.8], b1 = run(b0, 17);
// 3: pad, forward belt (grip to ride it up to speed)
const c0 = [b1[0] + 2.5, b1[1] - 4], c1 = run(c0, 9.5), c2 = run(c1, 10);
// 4: backward belt (ice to coast over it), strip, slope with a crate, short run-out
const d0 = [c2[0] + 6.5, c2[1] - 3], d1 = run(d0, 12), d2 = run(d1, 11.5), d3 = run(d2, 14, -20), d4 = run(d3, 3);
// 5: landing, glue ramp, goal
const e0 = [d4[0] + 3.8, d4[1] - 1.5], e1 = run(e0, 12), e2 = run(e1, 8, 50), e3 = run(e2, 10);

const crateAt = run(d2, 3.5, -20);

export const LEVEL = {
  start: [-2, 0],
  ground: [
    [a0, a1, a2, a3, a4, a5, a6],
    [b0, b1],
    [c0, c1],
    [d1, d2, d3, d4],
    [e0, e1, e2, e3],
  ],
  conveyors: [
    { from: c1, len: 10, v: 9 },
    { from: d0, len: 12, v: -10 },
  ],
  crates: [
    { x: crateAt[0], y: crateAt[1], w: 2.4, h: 1.2, slope: -20, gone: d4[0] + 1.5 },
  ],
  hazards: [
    { x: c0[0] + 5.5, y: c0[1] + 4.3, w: 1, h: 5 },
  ],
  checkpoints: [[-2, 0], [b0[0] + 2, b0[1]], [c0[0] + 1.5, c0[1]], [d1[0] + 3.5, d1[1]], [e0[0] + 3, e0[1]]],
  goal: [e2[0] + 5, e2[1]],
  killY: e0[1] - 30,
  // marks the bot and tests steer by
  marks: { hillTop: a3[0], kicker: a6[0], strip: b0[0], pad: c0[0], beltEnd: c2[0], back: d1[0], slope: d2[0], last: e0[0] },
};
