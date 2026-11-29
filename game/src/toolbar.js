// Gravity Atelier — toolbar and HUD.
// One job: build and keep the DOM chrome around the canvas — the tool
// buttons, challenge picker, gravity slider, pause/reset/sound controls,
// the score bar and the result banner — and wire them to the world.
import { TOOLS } from './materials.js';
import { CHALLENGES } from './challenges.js';

export function createToolbar(world, input, sound, els) {
  const ui = {
    aim: { active: false },
    sound,
  };
  const toolButtons = new Map();

  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.type = 'button';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.label} (${tool.key}) — ${tool.hint}`;
    btn.setAttribute('aria-pressed', 'false');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = tool.color;
    const label = document.createElement('span');
    label.className = 'tool-label';
    label.textContent = tool.label;
    const key = document.createElement('kbd');
    key.textContent = tool.key;
    btn.append(swatch, label, key);
    btn.addEventListener('click', () => ui.setTool(tool.id));
    els.tools.appendChild(btn);
    toolButtons.set(tool.id, btn);
  }

  for (const ch of CHALLENGES) {
    const opt = document.createElement('option');
    opt.value = ch.id;
    opt.textContent = ch.name;
    els.challenge.appendChild(opt);
  }
  els.challenge.addEventListener('change', () => {
    world.setChallenge(els.challenge.value);
    ui.hideResult();
    ui.announce(world.message);
  });

  ui.setTool = function setTool(id) {
    input.setTool(id);
    for (const [tid, btn] of toolButtons) {
      const on = tid === id;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const tool = TOOLS.find((t) => t.id === id);
    els.hint.textContent = tool ? `${tool.label} — ${tool.hint}` : '';
  };

  ui.togglePause = function togglePause() {
    world.paused = !world.paused;
    els.pause.textContent = world.paused ? '▶ Resume' : '⏸ Pause';
    els.pause.setAttribute('aria-pressed', world.paused ? 'true' : 'false');
    ui.announce(world.paused ? 'Paused.' : 'Playing.');
  };

  ui.reset = function reset() {
    world.reset();
    ui.hideResult();
    ui.announce(world.message);
  };

  ui.flipGravity = function flipGravity() {
    const g = world.engine.gravity;
    g.y = -g.y;
    els.gravity.value = String(Math.round(g.y));
    ui.updateGravityLabel();
    ui.announce(g.y < 0 ? 'Gravity flipped — everything falls up!' : 'Gravity back to normal.');
  };

  ui.toggleSound = function toggleSound() {
    const on = sound.toggle();
    els.sound.textContent = on ? '🔊 Sound on' : '🔇 Muted';
    els.sound.setAttribute('aria-pressed', on ? 'true' : 'false');
  };

  ui.updateGravityLabel = function updateGravityLabel() {
    const g = world.engine.gravity;
    els.gravityValue.textContent = g.y < 0 ? '↑ up' : g.y === 0 ? '0 — float' : `${Math.round(g.y)} ↓`;
  };

  els.pause.addEventListener('click', ui.togglePause);
  els.reset.addEventListener('click', ui.reset);
  els.sound.addEventListener('click', ui.toggleSound);
  els.flip.addEventListener('click', ui.flipGravity);
  els.gravity.addEventListener('input', () => {
    world.engine.gravity.y = Number(els.gravity.value);
    ui.updateGravityLabel();
  });
  els.speed.addEventListener('change', () => {
    world.speed = Number(els.speed.value);
  });

  ui.announce = function announce(text) {
    els.status.textContent = text;
  };

  ui.showResult = function showResult(result) {
    els.resultTitle.textContent = result.title;
    els.resultText.textContent = result.text;
    els.resultStars.textContent = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    els.result.hidden = false;
  };

  ui.hideResult = function hideResult() {
    els.result.hidden = true;
  };

  ui.update = function update() {
    const ch = CHALLENGES.find((c) => c.id === world.challengeId);
    els.challengeName.textContent = ch ? ch.name : 'Free Play';
    els.challengeBlurb.textContent = ch ? ch.blurb : '';
    els.score.textContent = `Score ${world.score}`;
    const parts = world.engine.particles.length;
    const bodies = world.engine.bodies.length;
    els.counts.textContent = `${bodies} bodies · ${parts} grains`;
    if (world.challengeId === 'topple') {
      const left = world.targets.length - world.knocked;
      els.progress.textContent = `Crates left: ${left}`;
    } else if (world.challengeId === 'aloft') {
      els.progress.textContent = `Aloft: ${world.aloftTime.toFixed(1)}s / 10s`;
    } else if (world.challengeId === 'bridge') {
      els.progress.textContent = world.result ? 'Orb home!' : 'Get the orb to the green pad';
    } else {
      els.progress.textContent = `${world.placed} things placed`;
    }
    if (world.result && els.result.hidden) ui.showResult(world.result);
    if (world.message && world.engine.time - world.messageAt < 6) {
      els.toast.textContent = world.message;
      els.toast.hidden = false;
    } else {
      els.toast.hidden = true;
    }
  };

  ui.setTool('sand');
  ui.updateGravityLabel();
  return ui;
}
