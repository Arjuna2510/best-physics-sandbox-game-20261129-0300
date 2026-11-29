// Gravity Atelier — boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps, and the
// renderer paints what is there. ?seed=N fixes the scene; ?shot=cover|build|
// collapse|play (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './physics.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createToolbar } from './toolbar.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const sound = createAudio();

const els = {
  tools: document.getElementById('tools'),
  challenge: document.getElementById('challenge'),
  challengeName: document.getElementById('challenge-name'),
  challengeBlurb: document.getElementById('challenge-blurb'),
  score: document.getElementById('score'),
  progress: document.getElementById('progress'),
  counts: document.getElementById('counts'),
  hint: document.getElementById('hint'),
  status,
  toast: document.getElementById('toast'),
  pause: document.getElementById('pause'),
  reset: document.getElementById('reset'),
  sound: document.getElementById('sound'),
  flip: document.getElementById('flip'),
  gravity: document.getElementById('gravity'),
  gravityValue: document.getElementById('gravity-value'),
  speed: document.getElementById('speed'),
  result: document.getElementById('result'),
  resultTitle: document.getElementById('result-title'),
  resultText: document.getElementById('result-text'),
  resultStars: document.getElementById('result-stars'),
};

// The input needs a toolbar to talk to, and the toolbar needs the input:
// build the input against a stub, then hand it the real toolbar.
const stubUi = {
  sound,
  aim: { active: false },
  setTool() {},
  togglePause() {},
  reset() {},
  flipGravity() {},
  toggleSound() {},
};
const input = createInput(canvas, world, stubUi);
const ui = createToolbar(world, input, sound, els);
input.setUi(ui);

function runShot(name) {
  const scene = stageShot(name, world);
  els.challengeName.textContent = scene.title;
  els.challengeBlurb.textContent = scene.blurb;
  els.challenge.value = world.challengeId;
  els.score.textContent = `Score ${world.score}`;
  els.progress.textContent =
    world.challengeId === 'topple' ? `Crates left: ${world.targets.length - world.knocked}` : '';
  els.counts.textContent = `${world.engine.bodies.length} bodies · ${world.engine.particles.length} grains`;
  if (world.result) ui.showResult(world.result);
  let painted = 0;
  function paint() {
    renderer.draw(world, ui.aim);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const speed = world.speed || 1;
    while (accumulator >= STEP) {
      world.step(STEP * speed, sound);
      accumulator -= STEP;
    }
    renderer.draw(world, ui.aim);
    ui.update();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !world.paused) ui.togglePause();
  });

  status.textContent = 'Gravity Atelier. Pick a tool, then drag on the canvas.';
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
