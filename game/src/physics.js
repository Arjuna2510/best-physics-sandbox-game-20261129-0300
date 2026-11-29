// Gravity Atelier — verlet physics engine.
// One job: move points, keep shapes together, and resolve collisions.
// Everything in the sandbox (balls, boxes, planks, ropes, sand, water) is built
// from verlet points plus distance constraints, so stacking, swinging and
// pouring all come out of the same solver. No external engine is used.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

/** Deterministic PRNG (mulberry32) so a seed always rebuilds the same scene. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One verlet point. `ox, oy` is where it was last step, so velocity is implicit. */
function makePoint(x, y, pinned = false) {
  return { x, y, ox: x, oy: y, pinned, contact: false, r: 0 };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Push a point out of a segment (a static wall, a plank edge, a box edge).
 * `radius` is the point's own size; `bounce` is restitution, `grip` is the
 * fraction of tangential velocity scrubbed per contact (rolling balls need
 * almost none, sand needs a lot). Only the tangential part is scrubbed, so
 * a ball keeps rolling instead of grinding to a halt on flat ground.
 * Returns the impact speed (0 when there was no contact).
 */
function collidePointSegment(p, ax, ay, bx, by, radius, bounce, grip) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  let nx = p.x - cx;
  let ny = p.y - cy;
  let d = Math.hypot(nx, ny);
  if (d >= radius) return 0;
  if (d < 0.0001) {
    nx = 0;
    ny = -1;
    d = 0.0001;
  }
  nx /= d;
  ny /= d;
  const depth = radius - d;
  const vx = p.x - p.ox;
  const vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  const impact = Math.abs(vn);
  p.x += nx * depth;
  p.y += ny * depth;
  // Reflect the normal velocity only while approaching; a separating point
  // keeps its velocity instead of being bounced back into the surface.
  let rx = vx;
  let ry = vy;
  if (vn < 0) {
    rx = vx - (1 + bounce) * vn * nx;
    ry = vy - (1 + bounce) * vn * ny;
  }
  const rvn = rx * nx + ry * ny;
  const tx = (rx - rvn * nx) * (1 - grip);
  const ty = (ry - rvn * ny) * (1 - grip);
  p.ox = p.x - (rvn * nx + tx);
  p.oy = p.y - (rvn * ny + ty);
  p.contact = true;
  return impact;
}

/**
 * Like collidePointSegment, but the segment is a live box/plank edge: the
 * edge's own endpoints take a share of the shove, so a ball landing on a
 * crate actually moves the crate instead of bouncing off an immovable wall.
 * `pa`/`pb` are the edge's endpoint points, `wA`/`wB` their weights.
 */
function collidePointLiveEdge(p, e, radius, bounce, grip) {
  const dx = e.bx - e.ax;
  const dy = e.by - e.ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - e.ax) * dx + (p.y - e.ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = e.ax + dx * t;
  const cy = e.ay + dy * t;
  let nx = p.x - cx;
  let ny = p.y - cy;
  let d = Math.hypot(nx, ny);
  if (d >= radius) return 0;
  if (d < 0.0001) {
    nx = 0;
    ny = -1;
    d = 0.0001;
  }
  nx /= d;
  ny /= d;
  const depth = radius - d;
  const vx = p.x - p.ox;
  const vy = p.y - p.oy;
  const vn = vx * nx + vy * ny;
  const impact = Math.abs(vn);
  // Resting contacts (a crate just sitting on another) take the static path:
  // the point is pushed out whole and the edge is left alone, so a stack
  // does not walk itself apart. Only a real hit shares the shove with the
  // edge's endpoints. The gate is ~60 px/s of approach speed.
  const hard = vn < -0.5;
  p.x += nx * depth * (hard ? 0.65 : 1);
  p.y += ny * depth * (hard ? 0.65 : 1);
  const share = hard ? depth * 0.35 : 0;
  const wA = 1 - t;
  const wB = t;
  if (!e.pa.pinned) {
    e.pa.x -= nx * share * wA;
    e.pa.y -= ny * share * wA;
  }
  if (!e.pb.pinned) {
    e.pb.x -= nx * share * wB;
    e.pb.y -= ny * share * wB;
  }
  let rx = vx;
  let ry = vy;
  if (vn < 0) {
    rx = vx - (1 + bounce) * vn * nx;
    ry = vy - (1 + bounce) * vn * ny;
    // A share of the incoming momentum goes into the edge's endpoints.
    const kick = hard ? -vn * 0.35 : 0;
    if (!e.pa.pinned) {
      e.pa.ox -= nx * kick * wA;
      e.pa.oy -= ny * kick * wA;
    }
    if (!e.pb.pinned) {
      e.pb.ox -= nx * kick * wB;
      e.pb.oy -= ny * kick * wB;
    }
  }
  const rvn = rx * nx + ry * ny;
  const tx = (rx - rvn * nx) * (1 - grip);
  const ty = (ry - rvn * ny) * (1 - grip);
  p.ox = p.x - (rvn * nx + tx);
  p.oy = p.y - (rvn * ny + ty);
  p.contact = true;
  return impact;
}

/** Push two circular points apart; returns the impact speed. */
function collideCircles(a, b, ra, rb, bounce) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let d = Math.hypot(dx, dy);
  const min = ra + rb;
  if (d >= min || d === 0) return 0;
  dx /= d;
  dy /= d;
  const depth = (min - d) / 2;
  const avx = a.x - a.ox;
  const avy = a.y - a.oy;
  const bvx = b.x - b.ox;
  const bvy = b.y - b.oy;
  const rel = (bvx - avx) * dx + (bvy - avy) * dy;
  const impact = Math.abs(rel);
  if (!a.pinned) {
    a.x -= dx * depth;
    a.y -= dy * depth;
  }
  if (!b.pinned) {
    b.x += dx * depth;
    b.y += dy * depth;
  }
  if (rel < 0) {
    const push = -rel * (1 + bounce) * 0.5;
    if (!a.pinned) {
      a.ox -= dx * push;
      a.oy -= dy * push;
    }
    if (!b.pinned) {
      b.ox += dx * push;
      b.oy += dy * push;
    }
  }
  a.contact = true;
  b.contact = true;
  return impact;
}

export function createEngine(width, height) {
  const engine = {
    width,
    height,
    gravity: { x: 0, y: 900 },
    time: 0,
    trauma: 0,
    bodies: [],
    segments: [],
    particles: [],
    bursts: [],
    constraints: [],
    springs: [],
    events: [],
    nextId: 1,
  };

  function addConstraint(a, b, rest, stiff = 1) {
    const c = { a, b, rest: rest ?? dist(a.x, a.y, b.x, b.y), stiff };
    engine.constraints.push(c);
    return c;
  }

  function solveConstraints() {
    for (const c of engine.constraints) {
      let dx = c.b.x - c.a.x;
      let dy = c.b.y - c.a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0) continue;
      dx /= d;
      dy /= d;
      const diff = (d - c.rest) * 0.5 * c.stiff;
      if (!c.a.pinned) {
        c.a.x += dx * diff;
        c.a.y += dy * diff;
      }
      if (!c.b.pinned) {
        c.b.x -= dx * diff;
        c.b.y -= dy * diff;
      }
    }
    for (const s of engine.springs) {
      let dx = s.b.x - s.a.x;
      let dy = s.b.y - s.a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0) continue;
      dx /= d;
      dy /= d;
      const diff = (d - s.rest) * 0.5 * s.stiff;
      if (!s.a.pinned) {
        s.a.x += dx * diff;
        s.a.y += dy * diff;
      }
      if (!s.b.pinned) {
        s.b.x -= dx * diff;
        s.b.y -= dy * diff;
      }
    }
  }

  function collideBodies() {
    const bodies = engine.bodies;
    const segs = engine.segments;
    for (const body of bodies) {
      for (const p of body.pts) {
        if (p.pinned) continue;
        const pr = body.kind === 'ball' ? body.r : 5;
        // Balls roll almost freely; crates and planks grip the ground.
        const grip = body.kind === 'ball' ? 0.0005 : 0.01;
        for (const s of segs) {
          const hit = collidePointSegment(p, s.x1, s.y1, s.x2, s.y2, pr, body.rest, grip);
          if (hit > 260) engine.events.push({ type: 'impact', x: p.x, y: p.y, mag: hit });
        }
        if (p.x < pr) {
          p.x = pr;
          p.ox = p.x + (p.x - p.ox) * -0.3;
        }
        if (p.x > width - pr) {
          p.x = width - pr;
          p.ox = p.x + (p.x - p.ox) * -0.3;
        }
        if (p.y > height - pr) {
          p.y = height - pr;
          p.oy = p.y + (p.y - p.oy) * -body.rest;
          p.contact = true;
        }
        if (p.y < pr) {
          p.y = pr;
          p.oy = p.y + (p.y - p.oy) * -0.3;
        }
      }
      // Ball against ball, and ball against the corner points of other bodies.
      if (body.kind === 'ball') {
        for (const other of bodies) {
          if (other === body || other.id <= body.id) continue;
          if (other.kind === 'ball') {
            const hit = collideCircles(body.pts[0], other.pts[0], body.r, other.r, 0.45);
            if (hit > 300) engine.events.push({ type: 'impact', x: body.pts[0].x, y: body.pts[0].y, mag: hit });
          } else if (other.kind === 'box') {
            // Balls bounce off a crate's corners. Plank ends are skipped:
            // the live-edge collision already covers them, and treating a
            // plank's end as a round bump would stop a ball rolling onto it.
            for (const q of other.pts) {
              const hit = collideCircles(body.pts[0], q, body.r, 6, 0.3);
              if (hit > 300) engine.events.push({ type: 'impact', x: q.x, y: q.y, mag: hit });
            }
          }
        }
      }
    }
    // Ball / box corner against the live edges of boxes and planks. The edge
    // takes a share of the shove, so impacts move crates and planks.
    for (const body of bodies) {
      for (const edge of liveEdges()) {
        if (edge.owner === body) continue;
        for (const p of body.pts) {
          if (p.pinned) continue;
          const pr = body.kind === 'ball' ? body.r : 5;
          const grip = body.kind === 'ball' ? 0.0005 : 0.01;
          collidePointLiveEdge(p, edge, pr, 0.25, grip);
        }
      }
    }
  }

  /** Current edges of every box and plank, as segments a point can rest on. */
  function liveEdges() {
    const out = [];
    for (const body of engine.bodies) {
      if (body.kind === 'box') {
        for (let i = 0; i < 4; i += 1) {
          const a = body.pts[i];
          const b = body.pts[(i + 1) % 4];
          out.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, pa: a, pb: b, owner: body });
        }
      } else if (body.kind === 'plank') {
        const a = body.pts[0];
        const b = body.pts[1];
        out.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, pa: a, pb: b, owner: body });
      }
    }
    return out;
  }

  function collideParticles() {
    const parts = engine.particles;
    if (parts.length === 0) return;
    const cell = 9;
    const grid = new Map();
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(i);
    }
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      const gx = Math.floor(p.x / cell);
      const gy = Math.floor(p.y / cell);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          const bucket = grid.get(`${gx + ox},${gy + oy}`);
          if (!bucket) continue;
          for (const j of bucket) {
            if (j <= i) continue;
            const q = parts[j];
            const dx = q.x - p.x;
            const dy = q.y - p.y;
            const d2 = dx * dx + dy * dy;
            const min = p.kind === 'water' || q.kind === 'water' ? 7 : 6;
            if (d2 >= min * min || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const push = (min - d) / 2;
            const nx = dx / d;
            const ny = dy / d;
            p.x -= nx * push;
            p.y -= ny * push;
            q.x += nx * push;
            q.y += ny * push;
          }
        }
      }
    }
    // Particles against walls, segments, balls and live box/plank edges.
    // Sand grips hard so piles hold; water slips so it flows.
    const edges = liveEdges();
    for (const p of parts) {
      const r = 3;
      const grip = p.kind === 'water' ? 0.01 : 0.05;
      for (const s of engine.segments) collidePointSegment(p, s.x1, s.y1, s.x2, s.y2, r, 0.05, grip);
      for (const e of edges) collidePointSegment(p, e.ax, e.ay, e.bx, e.by, r, 0.05, grip);
      for (const body of engine.bodies) {
        // Grains flow around balls and crates: the push is one-sided, the
        // body never moves. Letting every grain shove a ball would pump
        // energy into it — a ball falling through a sand stream once shot
        // sideways at 2,300 px/s and demolished the tower.
        if (body.kind === 'ball') {
          const bp = body.pts[0];
          const dx = p.x - bp.x;
          const dy = p.y - bp.y;
          const d = Math.hypot(dx, dy);
          const min = r + body.r;
          if (d < min && d > 0.0001) {
            const nx = dx / d;
            const ny = dy / d;
            p.x = bp.x + nx * min;
            p.y = bp.y + ny * min;
            const vx = p.x - p.ox;
            const vy = p.y - p.oy;
            const vn = vx * nx + vy * ny;
            if (vn < 0) {
              p.ox = p.x - (vx - 1.1 * vn * nx);
              p.oy = p.y - (vy - 1.1 * vn * ny);
            }
          }
        }
      }
      if (p.x < r) p.x = r;
      if (p.x > width - r) p.x = width - r;
      if (p.y > height - r) {
        p.y = height - r;
        p.oy = p.y;
        p.contact = true;
      }
      if (p.y < r) p.y = r;
    }
  }

  function integrate(dt) {
    const gx = engine.gravity.x * dt * dt;
    const gy = engine.gravity.y * dt * dt;
    const stepPoints = (list, damp) => {
      for (const p of list) {
        if (p.pinned) continue;
        const nx = p.x + (p.x - p.ox) * damp + gx;
        const ny = p.y + (p.y - p.oy) * damp + gy;
        p.ox = p.x;
        p.oy = p.y;
        p.x = nx;
        p.y = ny;
        p.contact = false;
      }
    };
    for (const body of engine.bodies) stepPoints(body.pts, body.kind === 'ball' ? 0.9995 : 0.998);
    stepPoints(engine.particles, 0.995);
    for (const b of engine.bursts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 500 * dt;
      b.life -= dt;
    }
    engine.bursts = engine.bursts.filter((b) => b.life > 0);
    engine.trauma = Math.max(0, engine.trauma - dt * 1.6);
  }

  engine.step = function step(dt) {
    engine.events.length = 0;
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s += 1) {
      integrate(h);
      for (let i = 0; i < 4; i += 1) solveConstraints();
      collideBodies();
      collideParticles();
    }
    engine.time += dt;
    if (engine.events.length > 24) engine.events.length = 24;
  };

  engine.addBall = function addBall(x, y, r, opts = {}) {
    const body = {
      id: engine.nextId,
      kind: 'ball',
      pts: [makePoint(x, y)],
      r,
      rest: opts.rest ?? 0.45,
      color: opts.color ?? '#e4572e',
      target: !!opts.target,
      label: opts.label ?? '',
    };
    engine.nextId += 1;
    engine.bodies.push(body);
    return body;
  };

  engine.addBox = function addBox(x, y, w, h, opts = {}) {
    const hw = w / 2;
    const hh = h / 2;
    const a = opts.angle ?? 0;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const corner = (lx, ly) => makePoint(x + lx * cos - ly * sin, y + lx * sin + ly * cos);
    const pts = [corner(-hw, -hh), corner(hw, -hh), corner(hw, hh), corner(-hw, hh)];
    const body = {
      id: engine.nextId,
      kind: 'box',
      pts,
      w,
      h,
      rest: opts.rest ?? 0.2,
      color: opts.color ?? '#c98f4e',
      target: !!opts.target,
      label: opts.label ?? '',
    };
    engine.nextId += 1;
    for (let i = 0; i < 4; i += 1) addConstraint(pts[i], pts[(i + 1) % 4]);
    addConstraint(pts[0], pts[2]);
    addConstraint(pts[1], pts[3]);
    engine.bodies.push(body);
    return body;
  };

  engine.addPlank = function addPlank(x1, y1, x2, y2, opts = {}) {
    const a = makePoint(x1, y1);
    const b = makePoint(x2, y2);
    const body = {
      id: engine.nextId,
      kind: 'plank',
      pts: [a, b],
      rest: 0.15,
      color: opts.color ?? '#b07d4f',
      target: !!opts.target,
      label: opts.label ?? '',
    };
    engine.nextId += 1;
    addConstraint(a, b);
    engine.bodies.push(body);
    return body;
  };

  engine.addSegment = function addSegment(x1, y1, x2, y2, opts = {}) {
    const seg = { x1, y1, x2, y2, color: opts.color ?? '#3a4152', label: opts.label ?? '' };
    engine.segments.push(seg);
    return seg;
  };

  /** A rope of small links from a fixed anchor to a body point (or another anchor). */
  engine.addRope = function addRope(ax, ay, target, opts = {}) {
    const links = opts.links ?? 8;
    const anchor = makePoint(ax, ay, true);
    const pts = [anchor];
    for (let i = 1; i <= links; i += 1) {
      const t = i / links;
      pts.push(makePoint(ax + (target.x - ax) * t, ay + (target.y - ay) * t));
    }
    const body = {
      id: engine.nextId,
      kind: 'rope',
      pts,
      rest: 0.1,
      color: opts.color ?? '#d8cdb4',
      target: false,
      label: '',
    };
    engine.nextId += 1;
    for (let i = 0; i < pts.length - 1; i += 1) addConstraint(pts[i], pts[i + 1]);
    addConstraint(pts[pts.length - 1], target, 0, 1);
    engine.bodies.push(body);
    return body;
  };

  /** A springy link between two points; `stiff` below 1 lets it stretch. */
  engine.addSpring = function addSpring(a, b, rest, stiff = 0.25) {
    const s = { a, b, rest: rest ?? dist(a.x, a.y, b.x, b.y), stiff };
    engine.springs.push(s);
    return s;
  };

  engine.addParticle = function addParticle(x, y, kind, rng) {
    if (engine.particles.length >= 1400) engine.particles.shift();
    const jitter = rng ? (rng() - 0.5) * 3 : 0;
    const p = makePoint(x + jitter, y + jitter);
    p.kind = kind;
    p.color = kind === 'water' ? '#3fa7d6' : '#e8c468';
    engine.particles.push(p);
    return p;
  };

  /** Short-lived visual sparks; they never collide, they just fly and fade. */
  engine.burst = function burst(x, y, count, color, speed = 260) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      engine.bursts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 120,
        life: 0.4 + Math.random() * 0.5,
        max: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  };

  engine.shake = function shake(amount) {
    engine.trauma = Math.min(1, engine.trauma + amount);
  };

  /** The body point nearest (x, y) within `radius`, for mouse grabbing. */
  engine.pointAt = function pointAt(x, y, radius = 26) {
    let best = null;
    let bestD = radius;
    for (const body of engine.bodies) {
      for (const p of body.pts) {
        const d = dist(x, y, p.x, p.y);
        if (d < bestD) {
          bestD = d;
          best = { body, point: p };
        }
      }
    }
    return best;
  };

  /** Remove every dynamic body and particle whose centre is inside the circle. */
  engine.removeAt = function removeAt(x, y, radius) {
    let removed = 0;
    engine.bodies = engine.bodies.filter((body) => {
      const cx = body.pts.reduce((s, p) => s + p.x, 0) / body.pts.length;
      const cy = body.pts.reduce((s, p) => s + p.y, 0) / body.pts.length;
      const hit = dist(x, y, cx, cy) < radius + (body.r ?? 20);
      if (hit) removed += 1;
      return !hit;
    });
    engine.constraints = engine.constraints.filter(
      (c) => engine.bodies.some((b) => b.pts.includes(c.a)) && engine.bodies.some((b) => b.pts.includes(c.b)),
    );
    engine.springs = engine.springs.filter(
      (s) => engine.bodies.some((b) => b.pts.includes(s.a)) && engine.bodies.some((b) => b.pts.includes(s.b)),
    );
    const before = engine.particles.length;
    engine.particles = engine.particles.filter((p) => dist(x, y, p.x, p.y) >= radius);
    removed += before - engine.particles.length;
    return removed;
  };

  /** A bomb: fling everything nearby outward, burst sparks, shake the view.
   * The shove is per body, from the bomb to the body's centre: a radial push
   * on each corner point would cancel itself out across a box's four corners
   * and leave it standing, so every point of one body gets the same shove. */
  engine.bomb = function bomb(x, y, radius = 150) {
    const shove = (cx, cy, apply) => {
      const dx = cx - x;
      const dy = cy - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) return;
      const force = (1 - d / radius) * 620;
      const vx = (dx / d) * force * 0.016;
      const vy = (dy / d) * force * 0.016 - 2.2;
      apply(vx, vy);
    };
    for (const body of engine.bodies) {
      const c = engine.centreOf(body);
      shove(c.x, c.y, (vx, vy) => {
        for (const p of body.pts) {
          p.ox -= vx;
          p.oy -= vy;
        }
      });
    }
    for (const p of engine.particles) {
      shove(p.x, p.y, (vx, vy) => {
        p.ox -= vx;
        p.oy -= vy;
      });
    }
    engine.removeAt(x, y, 26);
    engine.burst(x, y, 42, '#ffb347', 420);
    engine.burst(x, y, 24, '#e4572e', 300);
    engine.shake(0.7);
    engine.events.push({ type: 'bomb', x, y, mag: 600 });
  };

  engine.clearDynamic = function clearDynamic() {
    engine.bodies.length = 0;
    engine.particles.length = 0;
    engine.bursts.length = 0;
    engine.constraints.length = 0;
    engine.springs.length = 0;
    engine.events.length = 0;
    engine.trauma = 0;
  };

  engine.clearAll = function clearAll() {
    engine.clearDynamic();
    engine.segments.length = 0;
  };

  engine.centreOf = function centreOf(body) {
    return {
      x: body.pts.reduce((s, p) => s + p.x, 0) / body.pts.length,
      y: body.pts.reduce((s, p) => s + p.y, 0) / body.pts.length,
    };
  };

  return engine;
}
