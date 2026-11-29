// GravForge world state: bodies, joints, particles, challenges and scoring.
import { CHALLENGES, FIELD, MAX_BODIES, TOOLS } from './config.js';
import { createBody, createJoint, pointInBody, resetBodyIds, stepPhysics, topmostY } from './physics.js';

export const MODE_BUILD = 'build';
export const MODE_PLAY = 'play';

export function createWorld(random) {
  const state = {
    bodies: [],
    joints: [],
    particles: [],
    mode: MODE_BUILD,
    toolIndex: 0,
    challengeIndex: 0,
    time: 0,
    partsUsed: 0,
    pinFirst: null,
    dragBody: null,
    dragOffset: { x: 0, y: 0 },
    mouse: { x: 640, y: 360, down: false },
    won: false,
    winTimer: 0,
    stars: 0,
    message: '',
    messageTimer: 0,
    towerHold: 0,
    goalZone: { x: 1080, y: FIELD.groundY - 60, r: 64 },
    skyLineY: 190,
    shake: 0,
  };

  function addBody(options) {
    if (state.bodies.length >= MAX_BODIES) return null;
    const body = createBody(options);
    state.bodies.push(body);
    return body;
  }

  function spawnFromTool(toolId, x, y) {
    const tool = TOOLS.find((t) => t.id === toolId);
    if (!tool || !tool.shape) return null;
    const body = addBody({ shape: tool.shape, x, y, w: tool.w, h: tool.h, material: tool.material, angle: tool.angle || 0 });
    if (body) state.partsUsed += 1;
    return body;
  }

  function buildChallengeScene(index) {
    state.bodies = [];
    state.joints = [];
    state.particles = [];
    state.won = false;
    state.winTimer = 0;
    state.stars = 0;
    state.partsUsed = 0;
    state.towerHold = 0;
    state.pinFirst = null;
    state.dragBody = null;
    resetBodyIds();
    const challenge = CHALLENGES[index];
    if (challenge.id === 'topple') {
      // Tower of stone blocks with the golden idol on top, on a wide stone
      // foundation so it stands until the player actually hits it.
      const baseX = 980;
      addBody({ shape: 'box', x: baseX + 33, y: FIELD.groundY - 11, w: 210, h: 22, material: 'stone' });
      for (let row = 0; row < 4; row++) {
        addBody({ shape: 'box', x: baseX, y: FIELD.groundY - 22 - 32 - row * 65, w: 64, h: 64, material: 'stone' });
        addBody({ shape: 'box', x: baseX + 66, y: FIELD.groundY - 22 - 32 - row * 65, w: 64, h: 64, material: 'stone' });
      }
      addBody({ shape: 'box', x: baseX + 33, y: FIELD.groundY - 22 - 32 - 4 * 65 - 11, w: 170, h: 22, material: 'wood' });
      const idol = addBody({ shape: 'circle', x: baseX + 33, y: FIELD.groundY - 22 - 32 - 4 * 65 - 22 - 27, w: 52, h: 52, material: 'gold', isTarget: true });
      if (idol) idol.isTarget = true;
      // Starter catapult parts on the left.
      addBody({ shape: 'box', x: 220, y: FIELD.groundY - 11, w: 150, h: 22, material: 'wood' });
      addBody({ shape: 'circle', x: 170, y: FIELD.groundY - 30, w: 60, h: 60, material: 'metal' });
      addBody({ shape: 'circle', x: 270, y: FIELD.groundY - 30, w: 60, h: 60, material: 'metal' });
      addBody({ shape: 'box', x: 220, y: FIELD.groundY - 60, w: 56, h: 56, material: 'wood' });
    } else if (challenge.id === 'deliver') {
      const payload = addBody({ shape: 'box', x: 200, y: FIELD.groundY - 40, w: 58, h: 58, material: 'gold', isPayload: true });
      if (payload) payload.isPayload = true;
      addBody({ shape: 'box', x: 620, y: FIELD.groundY - 11, w: 220, h: 22, material: 'wood' });
      addBody({ shape: 'box', x: 520, y: FIELD.groundY - 32, w: 64, h: 64, material: 'stone' });
      addBody({ shape: 'box', x: 720, y: FIELD.groundY - 32, w: 64, h: 64, material: 'stone' });
      addBody({ shape: 'circle', x: 340, y: FIELD.groundY - 26, w: 52, h: 52, material: 'rubber' });
      addBody({ shape: 'box', x: 420, y: FIELD.groundY - 28, w: 56, h: 56, material: 'wood' });
    } else if (challenge.id === 'tower') {
      addBody({ shape: 'box', x: 640, y: FIELD.groundY - 11, w: 300, h: 22, material: 'stone' });
      addBody({ shape: 'box', x: 560, y: FIELD.groundY - 50, w: 56, h: 56, material: 'wood' });
      addBody({ shape: 'box', x: 620, y: FIELD.groundY - 50, w: 56, h: 56, material: 'wood' });
      addBody({ shape: 'box', x: 680, y: FIELD.groundY - 50, w: 56, h: 56, material: 'wood' });
    } else {
      addBody({ shape: 'box', x: 400, y: FIELD.groundY - 28, w: 56, h: 56, material: 'wood' });
      addBody({ shape: 'box', x: 460, y: FIELD.groundY - 28, w: 56, h: 56, material: 'wood' });
      addBody({ shape: 'box', x: 430, y: FIELD.groundY - 84, w: 150, h: 22, material: 'wood' });
      addBody({ shape: 'circle', x: 430, y: FIELD.groundY - 121, w: 52, h: 52, material: 'rubber' });
      addBody({ shape: 'box', x: 800, y: FIELD.groundY - 32, w: 64, h: 64, material: 'stone' });
      addBody({ shape: 'circle', x: 900, y: FIELD.groundY - 30, w: 60, h: 60, material: 'metal' });
    }
    state.message = challenge.goal;
    state.messageTimer = 5;
  }

  function bodyAt(x, y) {
    for (let i = state.bodies.length - 1; i >= 0; i--) {
      if (pointInBody(state.bodies[i], x, y)) return state.bodies[i];
    }
    return null;
  }

  function pinBodies(a, b, x, y) {
    if (!a || !b || a === b) return false;
    const exists = state.joints.some((j) => (j.aId === a.id && j.bId === b.id) || (j.aId === b.id && j.bId === a.id));
    if (exists) return false;
    state.joints.push(createJoint(a, b, x, y));
    burst(x, y, 8, '#ffd166');
    return true;
  }

  function removeBody(body) {
    state.bodies = state.bodies.filter((b) => b !== body);
    state.joints = state.joints.filter((j) => j.aId !== body.id && j.bId !== body.id);
    burst(body.x, body.y, 10, '#9db3cc');
  }

  function burst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const angle = random.range(0, Math.PI * 2);
      const speed = random.range(40, 260);
      state.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        life: random.range(0.3, 0.8), maxLife: 0.8, size: random.range(2, 5), color,
      });
    }
  }

  function awardWin() {
    if (state.won) return;
    state.won = true;
    const parts = Math.max(1, state.partsUsed);
    state.stars = parts <= 6 ? 3 : parts <= 12 ? 2 : 1;
    state.message = `CHALLENGE COMPLETE! ${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}  (${parts} parts used)`;
    state.messageTimer = 8;
    for (let i = 0; i < 5; i++) burst(random.range(300, 980), random.range(140, 320), 16, ['#ffd166', '#4ade80', '#4fc3f7'][i % 3]);
  }

  function checkChallenge(dt) {
    if (state.won) return;
    const challenge = CHALLENGES[state.challengeIndex];
    if (challenge.id === 'topple') {
      const idol = state.bodies.find((b) => b.isTarget);
      if (idol && idol.y + idol.radius >= FIELD.groundY - 4) awardWin();
    } else if (challenge.id === 'deliver') {
      const payload = state.bodies.find((b) => b.isPayload);
      if (payload) {
        const dist = Math.hypot(payload.x - state.goalZone.x, payload.y - state.goalZone.y);
        if (dist < state.goalZone.r) awardWin();
      }
    } else if (challenge.id === 'tower') {
      const top = topmostY(state.bodies);
      if (top < state.skyLineY) {
        state.towerHold += dt;
        if (state.towerHold >= 3) awardWin();
      } else state.towerHold = 0;
    }
  }

  function step(dt) {
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    state.shake = Math.max(0, state.shake - dt * 30);
    // Particles always animate so impacts read even in build mode.
    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.mode !== MODE_PLAY) return;
    const events = [];
    // Held (dragged) body follows the mouse with a spring for throwing.
    if (state.dragBody) {
      const b = state.dragBody;
      const tx = state.mouse.x - state.dragOffset.x, ty = state.mouse.y - state.dragOffset.y;
      b.vx = (tx - b.x) * 12; b.vy = (ty - b.y) * 12;
      b.x = tx; b.y = ty;
    }
    stepPhysics(state.bodies, state.joints, dt, events);
    for (const e of events) {
      burst(e.x, e.y, Math.min(14, 3 + Math.floor(e.strength / 120)), '#ffd9a0');
      if (e.strength > 420) state.shake = Math.min(10, e.strength / 120);
    }
    checkChallenge(dt);
    if (state.won) state.winTimer += dt;
  }

  function setMode(mode) {
    state.mode = mode;
    if (mode === MODE_PLAY) {
      for (const b of state.bodies) { b.asleep = false; b.sleepTimer = 0; }
      state.message = 'PHYSICS ON — drag to throw, Space to pause';
      state.messageTimer = 3;
    } else {
      state.message = 'BUILD MODE — place parts, pin them, then press Play';
      state.messageTimer = 3;
    }
  }

  function setChallenge(index) {
    state.challengeIndex = ((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length;
    buildChallengeScene(state.challengeIndex);
    state.mode = MODE_BUILD;
  }

  function clearPlayerParts() {
    buildChallengeScene(state.challengeIndex);
  }

  buildChallengeScene(0);
  return { state, addBody, spawnFromTool, bodyAt, pinBodies, removeBody, burst, step, setMode, setChallenge, clearPlayerParts };
}
