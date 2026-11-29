// Gravity Atelier — materials and tools.
// One job: the palette and the build/spawn toolbar's tool definitions, so the
// toolbar, the renderer and the input handler all agree on what each tool is.
export const PALETTE = {
  background: '#14161c',
  panel: '#1e222c',
  panelEdge: '#323947',
  ink: '#f2ede4',
  muted: '#9aa3b2',
  accent: '#f5a623',
  accentSoft: '#ffcf6e',
  danger: '#e4572e',
  sand: '#e8c468',
  water: '#3fa7d6',
  wood: '#b07d4f',
  woodDark: '#8a5f36',
  steel: '#8b98ad',
  target: '#ff5d73',
  targetSoft: '#ff8fa0',
  rope: '#d8cdb4',
  grass: '#7fb069',
};

/** Every tool on the toolbar: its key, label, hint and what it spawns. */
export const TOOLS = [
  { id: 'sand', key: '1', label: 'Sand', hint: 'Drag to pour golden sand', color: PALETTE.sand, cursor: 'crosshair' },
  { id: 'water', key: '2', label: 'Water', hint: 'Drag to pour water', color: PALETTE.water, cursor: 'crosshair' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a bouncy ball', color: '#e4572e', cursor: 'pointer' },
  { id: 'box', key: '4', label: 'Crate', hint: 'Click to drop a wooden crate', color: PALETTE.wood, cursor: 'pointer' },
  { id: 'plank', key: '5', label: 'Plank', hint: 'Drag to draw a plank', color: '#c98f4e', cursor: 'crosshair' },
  { id: 'wall', key: '6', label: 'Wall', hint: 'Drag to draw a fixed wall', color: PALETTE.steel, cursor: 'crosshair' },
  { id: 'rope', key: '7', label: 'Rope', hint: 'Drag from an anchor to hang a rope', color: PALETTE.rope, cursor: 'crosshair' },
  { id: 'bomb', key: '8', label: 'Bomb', hint: 'Click to blast things apart', color: '#ff5d73', cursor: 'pointer' },
  { id: 'eraser', key: '9', label: 'Eraser', hint: 'Click to remove things', color: '#9aa3b2', cursor: 'pointer' },
];

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));
export const TOOL_BY_KEY = Object.fromEntries(TOOLS.map((t) => [t.key, t]));

/** Ball sizes cycle through these on repeated clicks (small, medium, large). */
export const BALL_RADII = [14, 22, 32];
export const CRATE_SIZES = [34, 48, 64];

/** Particle colours vary slightly so piles read as grain, not flat fill. */
export function sandShade(rng) {
  const shades = ['#e8c468', '#dfb95a', '#f0d07e', '#d9ac4e'];
  return shades[Math.floor(rng() * shades.length)];
}

export function waterShade(rng) {
  const shades = ['#3fa7d6', '#3593c2', '#57b6e0', '#2f86b5'];
  return shades[Math.floor(rng() * shades.length)];
}
