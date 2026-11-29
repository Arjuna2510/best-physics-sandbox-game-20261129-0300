// Gravity Atelier — the world: scenes, scoring and challenge state.
// One job: own the engine plus everything that makes a scene a game — the
// default atelier, the three challenges, the score/stars, and the impact
// effects (sparks, shake, sound cues) the step loop produces.
import { createEngine, mulberry32, STEP, WORLD_WIDTH, WORLD_HEIGHT } from './physics.js';
import { BALL_RADII, CRATE_SIZES, sandShade, waterShade } from './materials.js';

export const FLOOR_Y = WORLD_HEIGHT - 8;

/** Build the room every scene starts in: floor, walls and two side shelves. */
function buildRoom(engine) {
  engine.addSegment(0, FLOOR_Y, WORLD_WIDTH, FLOOR_Y, { color: '#3a4152' });
  engine.addSegment(8, 0, 8, FLOOR_Y, { color: '#2c3140' });
  engine.addSegment(WORLD_WIDTH - 8, 0, WORLD_WIDTH - 8, FLOOR_Y, { color: '#2c3140' });
  engine.addSegment(60, 300, 240, 300, { color: '#3a4152' });
  engine.addSegment(1040, 300, 1220, 300, { color: '#3a4152' });
}

export function createWorld(seed = 20261129) {
  const rng = mulberry32(seed);
  const engine = createEngine(WORLD_WIDTH, WORLD_HEIGHT);
  const world = {
    engine,
    rng,
    seed,
    challengeId: 'free',
    paused: false,
    speed: 1,
    score: 0,
    stars: 0,
    knocked: 0,
    placed: 0,
    result: null,
    resultAt: 0,
    message: '',
    messageAt: 0,
    aloftTime: 0,
    aloftBest: 0,
    orb: null,
    ballSizeIndex: 1,
    crateSizeIndex: 1,
    targetZone: null,
    platformY: 0,
    targets: [],
    challengeStart: 0,
  };

  function say(text) {
    world.message = text;
    world.messageAt = engine.time;
  }

  function countTargetsDown() {
    return world.targets.filter((b) => {
      const c = engine.centreOf(b);
      return c.y < world.platformY + 30 && c.x > 380 && c.x < 900;
    }).length;
  }

  /** Free-play atelier: a tower, a rope swing, balls rolling, sand and water. */
  function buildFree() {
    buildRoom(engine);
    engine.addSegment(430, 560, 850, 560, { color: '#4a5266', label: 'bench' });
    // A pyramid of shrinking crates: each row's corners rest well inside the
    // row below, so the atelier opens on a standing tower, not a rubble pile.
    const towerX = 640;
    const towerWidths = [120, 100, 80, 60];
    for (let row = 0; row < 4; row += 1) {
      const y = 560 - 24 - row * 48;
      engine.addBox(towerX, y, towerWidths[row], 44, { color: row % 2 === 0 ? '#c98f4e' : '#a86f3c' });
    }
    engine.addBall(140, 460, 22, { color: '#e4572e' });
    engine.addBall(1120, 250, 18, { color: '#3fa7d6' });
    engine.addBall(300, 220, 16, { color: '#7fb069' });
    const swingBall = engine.addBall(180, 380, 20, { color: '#f5a623' });
    engine.addRope(180, 120, swingBall.pts[0], { links: 7 });
    engine.addPlank(950, 420, 1080, 460, { color: '#b07d4f' });
    engine.addBox(1010, 380, 44, 44, { color: '#c98f4e' });
    // Sand and water pour clear of the tower, so it still stands after the
    // first seconds while grains pile up on the sides.
    for (let i = 0; i < 60; i += 1) {
      engine.addParticle(280 + rng() * 140, 120 + rng() * 60, 'sand', rng);
    }
    for (let i = 0; i < 40; i += 1) {
      engine.addParticle(1050 + rng() * 90, 100 + rng() * 50, 'water', rng);
    }
    world.targetZone = null;
    say('Welcome to the Atelier — pour, drop, build, topple.');
  }

  /** Challenge 1: knock every pink target crate off the bench. */
  function buildTopple() {
    buildRoom(engine);
    engine.addSegment(380, 560, 900, 560, { color: '#4a5266', label: 'bench' });
    world.platformY = 560;
    world.targets = [];
    const spots = [
      [520, 536], [640, 536], [760, 536],
      [580, 488], [700, 488],
      [640, 440],
    ];
    for (const [x, y] of spots) {
      world.targets.push(engine.addBox(x, y, 46, 44, { color: '#ff5d73', target: true, label: 'target' }));
    }
    engine.addBall(240, 500, 24, { color: '#e4572e' });
    engine.addBall(1010, 500, 24, { color: '#3fa7d6' });
    engine.addBall(150, 200, 18, { color: '#f5a623' });
    world.targetZone = { x: 380, y: 560, w: 520, h: 40, label: 'Knock all pink crates off the bench' };
    say('Topple the Tower — knock every pink crate off the bench!');
  }

  /** Challenge 2: bridge the gap so the orb can roll to the green pad. */
  function buildBridge() {
    buildRoom(engine);
    engine.addSegment(80, 520, 520, 520, { color: '#4a5266', label: 'left cliff' });
    engine.addSegment(760, 520, 1200, 520, { color: '#4a5266', label: 'right cliff' });
    world.targetZone = { x: 980, y: 470, w: 150, h: 50, label: 'Roll the orb onto the green pad' };
    world.orb = engine.addBall(200, 460, 22, { color: '#f5a623', label: 'orb' });
    // A spare crate on the far cliff — the orb's own path stays clear, so a
    // pushed orb can roll straight onto whatever bridge the player builds.
    engine.addBox(1050, 480, 44, 44, { color: '#c98f4e' });
    // Starter planks lie flat on the cliffs, ready to be dragged across —
    // angled over the edge they would slide off before the player touches them.
    engine.addPlank(300, 492, 440, 492, { color: '#b07d4f' });
    engine.addPlank(840, 492, 980, 492, { color: '#b07d4f' });
    say('Bridge the Gap — build across, then roll the golden orb home.');
  }

  /** Challenge 3: keep the golden orb above the line for 10 seconds. */
  function buildAloft() {
    buildRoom(engine);
    engine.addSegment(200, 600, 1080, 600, { color: '#4a5266', label: 'floor shelf' });
    world.orb = engine.addBall(640, 300, 26, { color: '#f5a623', label: 'orb' });
    engine.addBall(420, 500, 20, { color: '#e4572e' });
    engine.addBall(860, 500, 20, { color: '#3fa7d6' });
    engine.addPlank(480, 520, 620, 540, { color: '#b07d4f' });
    engine.addPlank(660, 540, 800, 520, { color: '#b07d4f' });
    world.targetZone = { x: 0, y: 400, w: WORLD_WIDTH, h: 4, label: 'Keep the orb above this line' };
    world.aloftTime = 0;
    say('Keep the Orb Aloft — hold it above the line for 10 seconds.');
  }

  const BUILDERS = { free: buildFree, topple: buildTopple, bridge: buildBridge, aloft: buildAloft };

  world.setChallenge = function setChallenge(id) {
    world.challengeId = BUILDERS[id] ? id : 'free';
    world.score = 0;
    world.stars = 0;
    world.knocked = 0;
    world.placed = 0;
    world.result = null;
    world.aloftTime = 0;
    world.aloftBest = 0;
    world.targets = [];
    world.orb = null;
    world.challengeStart = engine.time;
    engine.clearAll();
    BUILDERS[world.challengeId]();
  };

  world.reset = function reset() {
    world.setChallenge(world.challengeId);
  };

  /** Pour a fan of particles at (x, y); called once per frame while dragging. */
  world.pour = function pour(x, y, kind, count = 5) {
    for (let i = 0; i < count; i += 1) {
      const p = engine.addParticle(x + (rng() - 0.5) * 14, y + (rng() - 0.5) * 8, kind, rng);
      p.color = kind === 'water' ? waterShade(rng) : sandShade(rng);
    }
    world.placed += count;
  };

  world.dropBall = function dropBall(x, y) {
    const r = BALL_RADII[world.ballSizeIndex];
    world.ballSizeIndex = (world.ballSizeIndex + 1) % BALL_RADII.length;
    const colors = ['#e4572e', '#3fa7d6', '#7fb069', '#f5a623'];
    const ball = engine.addBall(x, y, r, { color: colors[Math.floor(rng() * colors.length)] });
    engine.burst(x, y, 8, ball.color, 160);
    world.placed += 1;
    return ball;
  };

  world.dropCrate = function dropCrate(x, y) {
    const s = CRATE_SIZES[world.crateSizeIndex];
    world.crateSizeIndex = (world.crateSizeIndex + 1) % CRATE_SIZES.length;
    const box = engine.addBox(x, y, s, s, { angle: (rng() - 0.5) * 0.4 });
    world.placed += 1;
    return box;
  };

  /** Turn impact events into sparks, shake and sound cues for the frame. */
  function handleEvents(sound) {
    for (const e of engine.events) {
      if (e.type === 'impact' && e.mag > 380) {
        engine.burst(e.x, e.y, 5, '#ffd9a0', 140);
        if (e.mag > 700) engine.shake(0.12);
        if (sound) sound.thud(Math.min(1, e.mag / 900));
      } else if (e.type === 'bomb' && sound) {
        sound.boom();
      }
    }
  }

  function checkChallenge(sound) {
    if (world.result) return;
    if (world.challengeId === 'topple') {
      const left = countTargetsDown();
      const down = world.targets.length - left;
      if (down > world.knocked) {
        world.score += (down - world.knocked) * 100;
        world.knocked = down;
        say(`${down} of ${world.targets.length} crates down!`);
        if (sound) sound.pop();
      }
      if (left === 0) {
        const seconds = Math.max(1, engine.time - world.challengeStart);
        world.stars = seconds < 25 ? 3 : seconds < 60 ? 2 : 1;
        world.score += world.stars * 150;
        world.result = { stars: world.stars, title: 'Tower toppled!', text: `All ${world.targets.length} crates off the bench in ${Math.round(seconds)}s.` };
        world.resultAt = engine.time;
        if (sound) sound.win();
      }
    } else if (world.challengeId === 'bridge') {
      if (!world.orb) return;
      const c = engine.centreOf(world.orb);
      const z = world.targetZone;
      if (c.x > z.x && c.x < z.x + z.w && c.y > z.y - 30 && c.y < z.y + z.h + 40) {
        const seconds = Math.max(1, engine.time - world.challengeStart);
        world.stars = seconds < 40 ? 3 : seconds < 90 ? 2 : 1;
        world.score += 500 + world.stars * 150;
        world.result = { stars: world.stars, title: 'Bridge crossed!', text: `The golden orb reached the pad in ${Math.round(seconds)}s.` };
        world.resultAt = engine.time;
        if (sound) sound.win();
      }
    } else if (world.challengeId === 'aloft') {
      if (!world.orb) return;
      const c = engine.centreOf(world.orb);
      if (c.y < 400) {
        world.aloftTime += STEP;
        world.aloftBest = Math.max(world.aloftBest, world.aloftTime);
      } else {
        world.aloftTime = Math.max(0, world.aloftTime - STEP * 0.5);
      }
      if (world.aloftTime >= 10) {
        world.stars = 3;
        world.score += 800;
        world.result = { stars: 3, title: 'Orb kept aloft!', text: 'Ten seconds above the line — a steady hand.' };
        world.resultAt = engine.time;
        if (sound) sound.win();
      }
    }
  }

  world.step = function step(dt, sound) {
    if (world.paused) return;
    engine.step(dt);
    handleEvents(sound);
    checkChallenge(sound);
  };

  world.setChallenge('free');
  return world;
}
