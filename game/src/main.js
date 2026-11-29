// GravForge boot + main loop. ?seed=N fixes randomness; ?shot=cover|collapse|build|win
// stages a deterministic screenshot scene instead of running live input.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function announce(message) { status.textContent = message; }

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput(canvas, renderer, world, announce);
  let accumulator = 0;
  let last = performance.now();
  const MAX_FRAME = 0.25;
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      world.step(STEP);
      accumulator -= STEP;
    }
    renderer.draw(world.state);
  }
  announce('GravForge Sandbox. Build mode: pick a part, click to place, press Play or Space to run physics.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
