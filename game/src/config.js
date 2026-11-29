// GravForge Sandbox tuning: field size, materials, tools and challenge goals in one place.
export const FIELD = { width: 1280, height: 720, groundY: 648, wallLeft: 16, wallRight: 1264 };
export const STEP = 1 / 60;
export const GRAVITY = 1400; // px/s^2 downward
export const SOLVER_ITERATIONS = 6;
export const MAX_BODIES = 90;

export const MATERIALS = {
  wood:   { density: 1.0, friction: 0.55, restitution: 0.08, color: '#b07a3f', edge: '#7a4f24', label: 'Wood' },
  stone:  { density: 2.2, friction: 0.7,  restitution: 0.04, color: '#8d97a5', edge: '#5c6572', label: 'Stone' },
  metal:  { density: 3.0, friction: 0.35, restitution: 0.18, color: '#5f7fa6', edge: '#38506e', label: 'Metal' },
  rubber: { density: 0.7, friction: 0.9,  restitution: 0.62, color: '#c94f6d', edge: '#8a2f47', label: 'Rubber' },
  gold:   { density: 1.6, friction: 0.5,  restitution: 0.1,  color: '#f2c94c', edge: '#a87f1f', label: 'Payload' },
};

export const TOOLS = [
  { id: 'block',  name: 'Block',  key: '1', w: 56, h: 56, shape: 'box', material: 'wood', hint: 'Sturdy cube — stack it' },
  { id: 'plank',  name: 'Plank',  key: '2', w: 150, h: 22, shape: 'box', material: 'wood', hint: 'Long beam — bridge & lever' },
  { id: 'stone',  name: 'Stone',  key: '3', w: 64, h: 64, shape: 'box', material: 'stone', hint: 'Heavy — crush & anchor' },
  { id: 'ball',   name: 'Ball',   key: '4', w: 52, h: 52, shape: 'circle', material: 'rubber', hint: 'Bouncy — roll & launch' },
  { id: 'wheel',  name: 'Wheel',  key: '5', w: 60, h: 60, shape: 'circle', material: 'metal', hint: 'Rolls far — vehicle wheel' },
  { id: 'ramp',   name: 'Ramp',   key: '6', w: 140, h: 26, shape: 'box', material: 'metal', angle: -0.42, hint: 'Angled — deflect & climb' },
  { id: 'pin',    name: 'Pin',    key: '7', hint: 'Click two parts to join them' },
  { id: 'erase',  name: 'Erase',  key: '8', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  { id: 'topple', name: 'Topple the Idol', goal: 'Knock the golden idol off its tower onto the ground.', stars: 'Faster + fewer parts = more stars' },
  { id: 'deliver', name: 'Deliver the Payload', goal: 'Roll or carry the gold crate into the glowing goal ring.', stars: 'Gentle landing keeps the crate intact' },
  { id: 'tower', name: 'Sky Tower', goal: 'Stack parts so the tower top crosses the sky line and holds 3 s.', stars: 'Taller stable tower = more stars' },
  { id: 'free', name: 'Free Sandbox', goal: 'No goal. Build, pin, launch, demolish.', stars: 'Your imagination is the score' },
];

export const PALETTE = {
  skyTop: '#16233d', skyBottom: '#0e1420', ground: '#22304a', groundEdge: '#3b5878',
  panel: 'rgba(16,24,40,0.92)', panelEdge: '#3b5878', text: '#eef3fb', muted: '#9db3cc',
  accent: '#ffd166', good: '#4ade80', bad: '#f87171', goal: '#4ade80',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'gravforge.stars';
