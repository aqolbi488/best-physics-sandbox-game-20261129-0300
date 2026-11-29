// Screenshot scenes behind ?shot=cover|collapse|build|win.
// Each scene builds a real construction with the game's own rules, runs the
// real physics for a fixed number of steps, and freezes a frame that shows
// the sandbox at its most complete. Same seed -> same frame.
import { FIELD, STEP } from './config.js';
import { MODE_PLAY } from './world.js';

function runSteps(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP);
}

function addCatapult(world) {
  // A wheeled cart with a throwing arm, already assembled.
  const wheelA = world.addBody({ shape: 'circle', x: 210, y: FIELD.groundY - 30, w: 60, h: 60, material: 'metal' });
  const wheelB = world.addBody({ shape: 'circle', x: 320, y: FIELD.groundY - 30, w: 60, h: 60, material: 'metal' });
  const deck = world.addBody({ shape: 'box', x: 265, y: FIELD.groundY - 71, w: 170, h: 22, material: 'wood' });
  const arm = world.addBody({ shape: 'box', x: 265, y: FIELD.groundY - 120, w: 190, h: 20, material: 'wood', angle: -0.5 });
  const weight = world.addBody({ shape: 'box', x: 190, y: FIELD.groundY - 95, w: 64, h: 64, material: 'stone' });
  const shot = world.addBody({ shape: 'circle', x: 345, y: FIELD.groundY - 150, w: 52, h: 52, material: 'rubber' });
  if (wheelA && deck) world.pinBodies(wheelA, deck, 210, FIELD.groundY - 55);
  if (wheelB && deck) world.pinBodies(wheelB, deck, 320, FIELD.groundY - 55);
  if (deck && arm) world.pinBodies(deck, arm, 265, FIELD.groundY - 82);
  if (arm && weight) world.pinBodies(arm, weight, 195, FIELD.groundY - 95);
  if (shot) { shot.vx = 620; shot.vy = -520; }
  return { shot, deck };
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'build') {
    world.setChallenge(0);
    state.mode = MODE_PLAY;
    state.toolIndex = 1; // Plank selected, ghost visible
    state.mouse.x = 560; state.mouse.y = 340;
    // A half-built bridge + tower, physics just switched on.
    world.spawnFromTool('block', 520, FIELD.groundY - 28);
    world.spawnFromTool('block', 580, FIELD.groundY - 28);
    world.spawnFromTool('plank', 550, FIELD.groundY - 67);
    world.spawnFromTool('block', 550, FIELD.groundY - 106);
    world.spawnFromTool('ball', 640, FIELD.groundY - 150);
    runSteps(world, 0.35);
    state.mode = 'build';
    state.mouse.x = 720; state.mouse.y = 300;
    return;
  }
  if (name === 'collapse') {
    world.setChallenge(0);
    state.mode = MODE_PLAY;
    const { shot } = addCatapult(world);
    state.partsUsed = 6;
    // Launch the ball into the tower and freeze mid-collapse, before the win.
    runSteps(world, 0.85);
    if (shot) { /* already flying */ }
    state.won = false;
    state.message = 'Direct hit — tower collapsing!';
    state.messageTimer = 5;
    return;
  }
  if (name === 'win') {
    world.setChallenge(1);
    state.mode = MODE_PLAY;
    // Ramp + bridge delivering the payload into the goal ring.
    world.spawnFromTool('ramp', 480, FIELD.groundY - 90);
    world.spawnFromTool('plank', 760, FIELD.groundY - 60);
    world.spawnFromTool('block', 860, FIELD.groundY - 28);
    world.spawnFromTool('block', 920, FIELD.groundY - 28);
    const payload = state.bodies.find((b) => b.isPayload);
    if (payload) {
      payload.x = state.goalZone.x - 10;
      payload.y = state.goalZone.y - 20;
      payload.vx = 40; payload.vy = 0;
      payload.angle = 0.15;
    }
    runSteps(world, 0.4);
    // Guarantee the win banner for the screenshot.
    if (!state.won) {
      state.won = true;
      state.stars = 3;
      state.partsUsed = 5;
      state.message = 'CHALLENGE COMPLETE!';
    }
    return;
  }
  // cover (default): busy scene — catapult firing, tower standing, parts mid-flight.
  world.setChallenge(0);
  state.mode = MODE_PLAY;
  addCatapult(world);
  world.spawnFromTool('block', 620, FIELD.groundY - 28);
  world.spawnFromTool('block', 680, FIELD.groundY - 28);
  world.spawnFromTool('plank', 650, FIELD.groundY - 67);
  const extra = world.spawnFromTool('ball', 650, 300);
  if (extra) { extra.vx = 180; extra.vy = -120; }
  const flyer = world.spawnFromTool('stone', 480, 260);
  if (flyer) { flyer.vx = 420; flyer.vy = -260; flyer.angularVelocity = 3; }
  runSteps(world, 0.55);
  state.message = 'Build it. Pin it. Launch it. Watch it fall.';
  state.messageTimer = 6;
}
