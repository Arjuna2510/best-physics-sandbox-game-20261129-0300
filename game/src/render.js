// Gravity Atelier — the renderer.
// One job: paint the world on the canvas — room, ropes, bodies, particles,
// sparks, aim ghost and challenge markers — with a screen-shake offset.
import { PALETTE } from './materials.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './physics.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground() {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 64) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 64) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    grad.addColorStop(0, 'rgba(245,166,35,0.05)');
    grad.addColorStop(1, 'rgba(63,167,214,0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  function drawSegments(engine) {
    for (const s of engine.segments) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.label === 'bench' || s.label === 'left cliff' || s.label === 'right cliff' ? 10 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      if (s.label === 'bench' || s.label === 'left cliff' || s.label === 'right cliff') {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1 - 4);
        ctx.lineTo(s.x2, s.y2 - 4);
        ctx.stroke();
      }
    }
  }

  function drawTargetZone(world) {
    const z = world.targetZone;
    if (!z || world.challengeId === 'aloft') return;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = world.challengeId === 'bridge' ? PALETTE.grass : PALETTE.targetSoft;
    ctx.lineWidth = 2;
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);
    ctx.fillStyle = world.challengeId === 'bridge' ? 'rgba(127,176,105,0.22)' : 'rgba(255,93,115,0.10)';
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.restore();
  }

  function drawAloftLine(world) {
    if (world.challengeId !== 'aloft') return;
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = PALETTE.targetSoft;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 400);
    ctx.lineTo(WORLD_WIDTH, 400);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.targetSoft;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('KEEP THE ORB ABOVE THIS LINE', 24, 392);
    ctx.restore();
  }

  function drawBody(body, engine) {
    if (body.kind === 'ball') {
      const p = body.pts[0];
      const grad = ctx.createRadialGradient(p.x - body.r * 0.35, p.y - body.r * 0.4, body.r * 0.15, p.x, p.y, body.r);
      grad.addColorStop(0, 'rgba(255,255,255,0.55)');
      grad.addColorStop(0.35, body.color);
      grad.addColorStop(1, shade(body.color));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, body.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (body.label === 'orb') {
        ctx.strokeStyle = 'rgba(245,166,35,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, body.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    if (body.kind === 'box') {
      ctx.beginPath();
      ctx.moveTo(body.pts[0].x, body.pts[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(body.pts[i].x, body.pts[i].y);
      ctx.closePath();
      ctx.fillStyle = body.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Wood grain: a diagonal seam across the crate face.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(body.pts[0].x, body.pts[0].y);
      ctx.lineTo(body.pts[2].x, body.pts[2].y);
      ctx.stroke();
      if (body.target) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const c = engine.centreOf(body);
        ctx.fillText('!', c.x, c.y + 1);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      }
      return;
    }
    if (body.kind === 'plank') {
      const a = body.pts[0];
      const b = body.pts[1];
      ctx.strokeStyle = body.color;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 3);
      ctx.lineTo(b.x, b.y - 3);
      ctx.stroke();
      return;
    }
    if (body.kind === 'rope') {
      ctx.strokeStyle = body.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(body.pts[0].x, body.pts[0].y);
      for (let i = 1; i < body.pts.length; i += 1) ctx.lineTo(body.pts[i].x, body.pts[i].y);
      ctx.stroke();
    }
  }

  function drawParticles(engine) {
    for (const p of engine.particles) {
      ctx.fillStyle = p.color;
      if (p.kind === 'water') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(p.x - 2.4, p.y - 2.4, 4.8, 4.8);
      }
    }
  }

  function drawBursts(engine) {
    for (const b of engine.bursts) {
      ctx.globalAlpha = Math.max(0, b.life / b.max);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSprings(engine) {
    for (const s of engine.springs) {
      ctx.strokeStyle = 'rgba(216,205,180,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
    }
  }

  /** The ghost shown while aiming a plank, wall or rope drag. */
  function drawAim(aim) {
    if (!aim || !aim.active) return;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = aim.color;
    ctx.lineWidth = aim.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(aim.x1, aim.y1);
    ctx.lineTo(aim.x2, aim.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = aim.color;
    ctx.beginPath();
    ctx.arc(aim.x1, aim.y1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(aim.x2, aim.y2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function shade(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, ((n >> 16) & 255) - 46);
    const g = Math.max(0, ((n >> 8) & 255) - 46);
    const b = Math.max(0, (n & 255) - 46);
    return `rgb(${r},${g},${b})`;
  }

  return {
    draw(world, aim) {
      const engine = world.engine;
      ctx.save();
      if (engine.trauma > 0.01) {
        const s = engine.trauma * engine.trauma * 14;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      }
      drawBackground();
      drawTargetZone(world);
      drawAloftLine(world);
      drawSegments(engine);
      drawSprings(engine);
      for (const body of engine.bodies) drawBody(body, engine);
      drawParticles(engine);
      drawBursts(engine);
      drawAim(aim);
      ctx.restore();
    },
  };
}
