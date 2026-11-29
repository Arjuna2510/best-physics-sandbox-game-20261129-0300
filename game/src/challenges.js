// Gravity Atelier — challenges.
// One job: describe the three goal modes plus free play — their names, blurbs
// and what counts as winning — so the toolbar, the world and the screenshot
// presets all read the same list. The scenes themselves live in world.js.
export const CHALLENGES = [
  {
    id: 'free',
    name: 'Free Play',
    blurb: 'No goal — just build and break things.',
    goal: 'Pour sand and water, drop balls and crates, draw planks and walls, hang ropes, and blow it all up.',
  },
  {
    id: 'topple',
    name: 'Topple the Tower',
    blurb: 'Knock every pink crate off the bench.',
    goal: 'All 6 pink target crates must leave the bench. 3 stars under 25s, 2 under 60s, 1 after that.',
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Build across the gap; roll the orb onto the green pad.',
    goal: 'The golden orb starts on the left cliff. Span the gap with planks or walls so it can roll onto the green pad on the right.',
  },
  {
    id: 'aloft',
    name: 'Keep the Orb Aloft',
    blurb: 'Hold the golden orb above the line for 10 seconds.',
    goal: 'The orb must stay above the dashed line for 10 seconds in total. Catch it with planks, bounce it with balls, or flip gravity.',
  },
];

export function challengeById(id) {
  return CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0];
}

/** Stars for a timed win: faster finishes earn more stars. */
export function starsForTime(seconds, fast, medium) {
  if (seconds < fast) return 3;
  if (seconds < medium) return 2;
  return 1;
}
