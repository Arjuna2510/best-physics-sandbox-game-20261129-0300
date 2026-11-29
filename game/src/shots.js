// Gravity Atelier — screenshot scenes behind ?shot=cover|build|collapse|play.
// One job: stage a deterministic scene for each screenshot. Each preset picks
// a challenge, places its pieces from the seeded RNG, runs the real physics
// forward a fixed number of steps, and hands back what the frame should show.
// The same seed always gives the same frame.
import { STEP } from './physics.js';

function runSteps(world, seconds, perStep) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) {
    if (perStep) perStep(i);
    world.step(STEP, null);
  }
}

/**
 * Stage `name` on `world` and return the overlay text for the frame.
 * Unknown names stage the cover.
 */
export function stageShot(name, world) {
  const engine = world.engine;
  if (name === 'build') {
    // Bridge challenge, mid-crossing: one long plank spans the gap, resting
    // on both cliffs, and the golden orb is rolling over it toward the pad.
    world.setChallenge('bridge');
    engine.addPlank(490, 518, 790, 518, {});
    world.orb.pts[0].x = 560;
    world.orb.pts[0].y = 486;
    world.orb.pts[0].ox = 560 - 150 * STEP;
    world.orb.pts[0].oy = 486;
    for (let i = 0; i < 30; i += 1) world.pour(300 + i * 2, 300, 'sand', 1);
    runSteps(world, 2.2);
    return { title: 'Bridge the Gap', blurb: 'Planks span the gap — the golden orb is rolling home.' };
  }
  if (name === 'collapse') {
    // Topple challenge, mid-collapse: a bomb has just gone off under the
    // tower and the pink crates are flying off the bench.
    world.setChallenge('topple');
    runSteps(world, 1.2);
    engine.bomb(640, 575, 220);
    runSteps(world, 0.6);
    return { title: 'Topple the Tower', blurb: 'The tower comes down — crates flying everywhere.' };
  }
  if (name === 'play') {
    // Free play with sand and water pouring and a finished challenge result:
    // three stars on screen, so the frame shows a visible result.
    world.setChallenge('free');
    runSteps(world, 1.0, (i) => {
      if (i % 2 === 0) world.pour(420 + (i % 40), 120, 'sand', 4);
      if (i % 3 === 0) world.pour(880, 110, 'water', 4);
    });
    world.score = 950;
    world.result = {
      stars: 3,
      title: 'Tower toppled!',
      text: 'All 6 crates off the bench in 18s — a clean sweep.',
    };
    world.resultAt = engine.time;
    runSteps(world, 1.5, (i) => {
      if (i % 2 === 0) world.pour(430 + (i % 30), 130, 'sand', 3);
    });
    return { title: 'Free Play', blurb: 'Sand, water, balls and crates — all at once.' };
  }
  // Cover: topple challenge mid-collapse, with the tower, the rope swing,
  // sand and water all in motion and the toolbar on show. Two balls are
  // launched at the tower's base and flank so crates are already flying.
  world.setChallenge('topple');
  runSteps(world, 1.0);
  const ball = engine.addBall(260, 500, 26, { color: '#e4572e' });
  ball.pts[0].ox = 260 - 520 * STEP;
  ball.pts[0].oy = 500;
  const ball2 = engine.addBall(1020, 420, 22, { color: '#3fa7d6' });
  ball2.pts[0].ox = 1020 + 380 * STEP;
  ball2.pts[0].oy = 420;
  runSteps(world, 1.6, (i) => {
    if (i % 2 === 0) world.pour(880 + (i % 20), 140, 'water', 3);
    if (i % 3 === 0) world.pour(480, 110, 'sand', 3);
  });
  return { title: 'Topple the Tower', blurb: 'Knock every pink crate off the bench.' };
}
