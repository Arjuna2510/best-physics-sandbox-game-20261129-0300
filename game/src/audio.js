// Gravity Atelier — sound.
// One job: synthesized WebAudio effects (no audio files) — soft thuds on
// impacts, pops on spawns, a boom for bombs and a little win arpeggio.
// Everything is an oscillator, so the game ships zero audio assets.
export function createAudio() {
  const audio = {
    enabled: true,
    ctx: null,
    lastThud: 0,
  };

  audio.unlock = function unlock() {
    if (!audio.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audio.ctx = new AC();
      } catch {
        audio.ctx = null;
      }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  function tone(freq, dur, type, gain, slideTo) {
    if (!audio.enabled || !audio.ctx) return;
    try {
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Audio is decoration; a failure must never break the game.
    }
  }

  audio.thud = function thud(strength) {
    const now = performance.now();
    if (now - audio.lastThud < 70) return;
    audio.lastThud = now;
    tone(90 + strength * 40, 0.12, 'sine', 0.12 + strength * 0.18, 55);
  };

  audio.pop = function pop() {
    tone(520, 0.09, 'triangle', 0.12, 880);
  };

  audio.boom = function boom() {
    tone(70, 0.5, 'sine', 0.35, 32);
    tone(220, 0.18, 'sawtooth', 0.08, 60);
  };

  audio.win = function win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 110);
    });
  };

  audio.toggle = function toggle() {
    audio.enabled = !audio.enabled;
    return audio.enabled;
  };

  return audio;
}
