# Mu

Rough prototype (12/5/26) of a one-input game: a wheel drives itself to the right and the player only sets **the friction of every surface** (μ 0 ice to 2 glue). Grip climbs, brakes and rides belts; ice slides downhill past the motor's 7 m/s, coasts over backward belts and lets crates slide away.

- `src/level.js` the course, data only (header comment lists the parts). One course: hill, ice downhill jump, brake + drop under a hazard, forward belt, backward belt, crate on a slope, glue ramp, flag.
- `src/sim.js` all physics (Rapier 2D 0.14, no three.js, runs in node). Fixed step 1/120. Every collider gets `sim.mu` each step. The wheel's motor holds its spin at rolling speed with a torque limit; traction is whatever friction allows. Belts are kinematic bodies given a velocity and put back each step. A crate past its `gone` x is removed. Events: `death`, `checkpoint`, `win`, `crate`.
- `src/bot.js` friction by position: a run that finishes. `?bot` in the browser plays it.
- `src/main.js` flat three.js drawing (surfaces coloured by friction, sparks when the wheel slips), input (mouse height, W/S, scroll, gamepad triggers), HUD.
- Tests: `npm test` (bot wins from the start and from every checkpoint; no single friction wins; hill, belt and crate behaviour). Run after any level or sim change. `node tools/bot.js [mu]` logs a run.
- Served from `dist/` by user unit `mu.service` on http://localhost:5184: run `npx vite build` after changes.
- Screenshots: `GALLIUM_DRIVER=d3d12 LD_LIBRARY_PATH=~/.local/opt/chromium-libs/root/usr/lib/x86_64-linux-gnu ~/.venvs/proshop/bin/python tools/shots.py "http://localhost:5184/?bot" OUTDIR [steps.json]`.
- Live: https://pixelpotts.github.io/mu/ (GitHub Pages from the `gh-pages` branch; the repo is public since 12/5/26 because Pages needs that on this plan). Publish with `bash tools/deploy.sh`.
