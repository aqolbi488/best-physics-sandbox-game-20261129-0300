// GravForge input: mouse placement/dragging and keyboard shortcuts.
import { TOOLS } from './config.js';
import { CHALLENGE_BUTTON, CLEAR_BUTTON, PLAY_BUTTON, pointInRect, toolButtonRect } from './render.js';
import { MODE_BUILD, MODE_PLAY } from './world.js';

export function createInput(canvas, renderer, world, announce) {
  const state = world.state;
  let rotating = false;

  function gamePoint(event) {
    return renderer.toGame(event.clientX, event.clientY);
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = gamePoint(event);
    state.mouse.x = p.x; state.mouse.y = p.y;
    if (state.mode === MODE_BUILD && state.dragBody) {
      const b = state.dragBody;
      b.x = p.x - state.dragOffset.x;
      b.y = p.y - state.dragOffset.y;
      b.vx = 0; b.vy = 0;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const p = gamePoint(event);
    state.mouse.x = p.x; state.mouse.y = p.y; state.mouse.down = true;

    // Toolbar buttons first.
    if (pointInRect(p.x, p.y, PLAY_BUTTON)) {
      world.setMode(state.mode === MODE_PLAY ? MODE_BUILD : MODE_PLAY);
      announce(state.mode === MODE_PLAY ? 'Physics on.' : 'Build mode.');
      return;
    }
    if (pointInRect(p.x, p.y, CLEAR_BUTTON)) {
      world.clearPlayerParts();
      announce('Scene reset.');
      return;
    }
    if (pointInRect(p.x, p.y, CHALLENGE_BUTTON)) {
      world.setChallenge(state.challengeIndex + 1);
      announce('Next challenge.');
      return;
    }
    for (let i = 0; i < TOOLS.length; i++) {
      const r = toolButtonRect(i);
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y + 18 && p.y <= r.y + r.h) {
        state.toolIndex = i;
        state.pinFirst = null;
        announce(`${TOOLS[i].name} selected. ${TOOLS[i].hint}.`);
        return;
      }
    }
    if (p.y < 160) return; // panel area

    const tool = TOOLS[state.toolIndex];
    const hit = world.bodyAt(p.x, p.y);

    if (tool.id === 'erase') {
      if (hit) { world.removeBody(hit); announce('Part removed.'); }
      return;
    }
    if (tool.id === 'pin') {
      if (!hit) return;
      if (!state.pinFirst) {
        state.pinFirst = hit;
        announce('First part pinned — click a second part to join.');
      } else if (world.pinBodies(state.pinFirst, hit, p.x, p.y)) {
        state.pinFirst = null;
        announce('Parts pinned together.');
      } else {
        state.pinFirst = hit;
      }
      return;
    }

    if (state.mode === MODE_PLAY) {
      // Grab and throw: drag any part while physics runs.
      if (hit) {
        state.dragBody = hit;
        hit.held = true;
        state.dragOffset = { x: p.x - hit.x, y: p.y - hit.y };
      }
      return;
    }

    // Build mode: drag existing part, or place a new one on empty space.
    if (hit) {
      state.dragBody = hit;
      state.dragOffset = { x: p.x - hit.x, y: p.y - hit.y };
    } else if (tool.shape) {
      const placed = world.spawnFromTool(tool.id, p.x, p.y);
      if (placed) {
        world.burst(p.x, p.y, 6, '#ffd166');
        announce(`${tool.name} placed. Drag to move, R to rotate.`);
      }
    }
  });

  function release() {
    state.mouse.down = false;
    if (state.dragBody) {
      state.dragBody.held = false;
      state.dragBody = null;
    }
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || event.code === 'Space') {
      event.preventDefault();
      world.setMode(state.mode === MODE_PLAY ? MODE_BUILD : MODE_PLAY);
      announce(state.mode === MODE_PLAY ? 'Physics on.' : 'Build mode.');
      return;
    }
    if (key === 'r') {
      const target = state.dragBody || world.bodyAt(state.mouse.x, state.mouse.y);
      if (target && target.shape === 'box') {
        target.angle += Math.PI / 8;
        announce('Part rotated.');
      }
      rotating = true;
      return;
    }
    if (key === 'delete' || key === 'backspace') {
      const hit = world.bodyAt(state.mouse.x, state.mouse.y);
      if (hit) { world.removeBody(hit); announce('Part removed.'); }
      return;
    }
    if (key === 'c') { world.clearPlayerParts(); announce('Scene reset.'); return; }
    if (key === 'n') { world.setChallenge(state.challengeIndex + 1); announce('Next challenge.'); return; }
    const toolIndex = TOOLS.findIndex((t) => t.key === key);
    if (toolIndex >= 0) {
      state.toolIndex = toolIndex;
      state.pinFirst = null;
      announce(`${TOOLS[toolIndex].name} selected.`);
    }
  });
  window.addEventListener('keyup', () => { rotating = false; });

  return { isRotating: () => rotating };
}
