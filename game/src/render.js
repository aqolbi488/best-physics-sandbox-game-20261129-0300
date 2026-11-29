// GravForge renderer: textured materials, shadows, force effects, toolbar and HUD.
// Everything is drawn with canvas paths — no images, no network.
import { CHALLENGES, FIELD, FONT, MATERIALS, PALETTE, TOOLS } from './config.js';
import { MODE_BUILD, MODE_PLAY } from './world.js';

export const TOOLBAR = { x: 16, y: 12, h: 86, gap: 8, btnW: 96 };
export const PLAY_BUTTON = { x: 16, y: 106, w: 150, h: 40 };
export const CLEAR_BUTTON = { x: 174, y: 106, w: 110, h: 40 };
export const CHALLENGE_BUTTON = { x: 292, y: 106, w: 330, h: 40 };

export function toolButtonRect(index) {
  return { x: TOOLBAR.x + index * (TOOLBAR.btnW + TOOLBAR.gap), y: TOOLBAR.y, w: TOOLBAR.btnW, h: TOOLBAR.h };
}
export function pointInRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewScale = 1, viewOX = 0, viewOY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    viewScale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    viewOX = (canvas.width - FIELD.width * viewScale) / 2;
    viewOY = (canvas.height - FIELD.height * viewScale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toGame(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / rect.width;
    return { x: ((clientX - rect.left) * dpr - viewOX) / viewScale, y: ((clientY - rect.top) * dpr - viewOY) / viewScale };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackdrop() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint blueprint grid — the scene reads as a workshop, not empty space.
    ctx.strokeStyle = 'rgba(120,160,220,0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.groundY); ctx.stroke(); }
    for (let y = 0; y <= FIELD.groundY; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke(); }
    // Ground slab with a lit edge.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundEdge;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 20; x < FIELD.width; x += 90) ctx.fillRect(x, FIELD.groundY + 22, 46, 4);
    // Side walls.
    ctx.fillStyle = 'rgba(59,88,120,0.5)';
    ctx.fillRect(0, 0, FIELD.wallLeft, FIELD.groundY);
    ctx.fillRect(FIELD.wallRight, 0, FIELD.width - FIELD.wallRight, FIELD.groundY);
  }

  function drawGoal(state) {
    const challenge = CHALLENGES[state.challengeIndex];
    if (challenge.id === 'deliver') {
      const g = state.goalZone;
      const pulse = 1 + Math.sin(state.time * 3) * 0.05;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(74,222,128,0.14)';
      ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.good;
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GOAL', 0, 5);
      ctx.restore();
    }
    if (challenge.id === 'tower') {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 10]);
      ctx.beginPath(); ctx.moveTo(FIELD.wallLeft, state.skyLineY); ctx.lineTo(FIELD.wallRight, state.skyLineY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('SKY LINE — cross it & hold 3s', FIELD.wallLeft + 10, state.skyLineY - 10);
      if (state.towerHold > 0 && !state.won) {
        ctx.fillStyle = PALETTE.good;
        ctx.font = `bold 22px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`HOLDING… ${state.towerHold.toFixed(1)}s / 3.0s`, FIELD.width / 2, 180);
      }
    }
  }

  function drawBody(body, state) {
    const mat = MATERIALS[body.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    // Drop shadow on the ground reads as weight.
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    const shadowW = body.shape === 'circle' ? body.radius * 2 : body.w;
    ctx.beginPath();
    ctx.ellipse(body.x, FIELD.groundY + 10, shadowW * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    if (body.shape === 'circle') {
      const r = body.radius;
      const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.2, 0, 0, r);
      grad.addColorStop(0, mat.color);
      grad.addColorStop(1, mat.edge);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = mat.edge; ctx.lineWidth = 3; ctx.stroke();
      // Spokes / tread so rolling is visible.
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke();
      }
      ctx.fillStyle = mat.edge;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
      if (body.isTarget) {
        ctx.fillStyle = '#7a5a00';
        ctx.font = `bold ${Math.max(14, r)}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      }
    } else {
      const hw = body.w / 2, hh = body.h / 2;
      const grad = ctx.createLinearGradient(0, -hh, 0, hh);
      grad.addColorStop(0, mat.color);
      grad.addColorStop(1, mat.edge);
      ctx.fillStyle = grad;
      roundRect(-hw, -hh, body.w, body.h, 5);
      ctx.fill();
      ctx.strokeStyle = mat.edge; ctx.lineWidth = 3; ctx.stroke();
      // Material texture: wood grain / stone speckle / metal rivets.
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.5;
      if (body.material === 'wood') {
        for (let gy = -hh + 7; gy < hh - 4; gy += 9) {
          ctx.beginPath(); ctx.moveTo(-hw + 5, gy);
          ctx.bezierCurveTo(-hw * 0.3, gy + 2, hw * 0.3, gy - 2, hw - 5, gy + 1); ctx.stroke();
        }
      } else if (body.material === 'stone') {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        const seed = body.id * 37;
        for (let i = 0; i < 6; i++) {
          const sx = -hw + 8 + ((seed + i * 23) % Math.max(10, body.w - 16));
          const sy = -hh + 8 + ((seed + i * 17) % Math.max(10, body.h - 16));
          ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (body.material === 'metal') {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
          ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (body.isPayload) {
        ctx.fillStyle = '#7a5a00';
        ctx.font = `bold 20px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⬢', 0, 1);
        ctx.font = `bold 9px ${FONT}`;
        ctx.fillText('PAYLOAD', 0, hh - 10);
      }
      // Highlight edge so the part reads as solid, not flat.
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-hw + 3, -hh + 2); ctx.lineTo(hw - 3, -hh + 2); ctx.stroke();
    }
    if (body.hitFlash > 0.05) {
      ctx.fillStyle = `rgba(255,255,255,${body.hitFlash * 0.45})`;
      if (body.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, body.radius, 0, Math.PI * 2); ctx.fill(); }
      else { roundRect(-body.w / 2, -body.h / 2, body.w, body.h, 5); ctx.fill(); }
    }
    if (state.dragBody === body || state.pinFirst === body) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      if (body.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, body.radius + 6, 0, Math.PI * 2); ctx.stroke(); }
      else ctx.strokeRect(-body.w / 2 - 6, -body.h / 2 - 6, body.w + 12, body.h + 12);
      ctx.setLineDash([]);
    }
    ctx.restore();
    // Velocity streaks show force and direction while flying.
    const speed = Math.hypot(body.vx, body.vy);
    if (state.mode === MODE_PLAY && speed > 260) {
      ctx.strokeStyle = 'rgba(255,209,102,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(body.x, body.y);
      ctx.lineTo(body.x - body.vx * 0.06, body.y - body.vy * 0.06);
      ctx.stroke();
    }
  }

  function drawJoints(state) {
    const byId = new Map(state.bodies.map((b) => [b.id, b]));
    for (const joint of state.joints) {
      const a = byId.get(joint.aId), b = byId.get(joint.bId);
      if (!a || !b) continue;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      for (const body of [a, b]) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(body.x, body.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7a5a00';
        ctx.beginPath(); ctx.arc(body.x, body.y, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawGhost(state) {
    if (state.mode !== MODE_BUILD) return;
    const tool = TOOLS[state.toolIndex];
    if (!tool || !tool.shape) return;
    if (state.mouse.y < 160) return; // over toolbar
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(state.mouse.x, state.mouse.y);
    ctx.rotate(tool.angle || 0);
    const mat = MATERIALS[tool.material] || MATERIALS.wood;
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    if (tool.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, tool.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else { roundRect(-tool.w / 2, -tool.h / 2, tool.w, tool.h, 5); ctx.fill(); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(state.mouse.x, state.mouse.y); ctx.lineTo(state.mouse.x, FIELD.groundY); ctx.stroke();
  }

  function drawToolbar(state) {
    // Title bar.
    ctx.fillStyle = PALETTE.panel;
    roundRect(TOOLBAR.x - 6, 6, FIELD.width - 20, 146, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // Title sits at top-right to keep tool buttons unobstructed on the left.
    ctx.textAlign = 'right';
    ctx.fillText('GravForge Sandbox', FIELD.width - 28, 34);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('BUILD · PIN · LAUNCH · DEMOLISH', FIELD.width - 28, 54);
    ctx.textAlign = 'left';

    for (let i = 0; i < TOOLS.length; i++) {
      const tool = TOOLS[i];
      const r = toolButtonRect(i);
      const active = i === state.toolIndex;
      ctx.fillStyle = active ? '#2c4a72' : '#182740';
      roundRect(r.x, r.y + 18, r.w, r.h - 18, 8);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.stroke();
      // Mini preview of the part.
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + 46);
      const mat = MATERIALS[tool.material] || MATERIALS.wood;
      if (tool.id === 'pin') {
        ctx.fillStyle = PALETTE.accent;
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7a5a00'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      } else if (tool.id === 'erase') {
        ctx.fillStyle = PALETTE.bad;
        ctx.font = `bold 26px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✕', 0, 1);
      } else if (tool.shape === 'circle') {
        ctx.fillStyle = mat.color;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = mat.edge; ctx.stroke();
      } else {
        ctx.rotate(tool.angle || 0);
        ctx.fillStyle = mat.color;
        const pw = Math.min(46, tool.w * 0.32), ph = Math.max(8, tool.h * 0.32);
        roundRect(-pw / 2, -ph / 2, pw, ph, 3); ctx.fill();
        ctx.strokeStyle = mat.edge; ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = active ? PALETTE.accent : PALETTE.text;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(tool.name, r.x + r.w / 2, r.y + 76);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText(`[${tool.key}]`, r.x + r.w / 2, r.y + 90);
    }
    ctx.textAlign = 'left';

    // Play / Clear / Challenge buttons.
    const playing = state.mode === MODE_PLAY;
    ctx.fillStyle = playing ? '#7a2f2f' : '#1e6b3a';
    roundRect(PLAY_BUTTON.x, PLAY_BUTTON.y, PLAY_BUTTON.w, PLAY_BUTTON.h, 8); ctx.fill();
    ctx.strokeStyle = playing ? PALETTE.bad : PALETTE.good; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(playing ? '■ PAUSE' : '▶ PLAY', PLAY_BUTTON.x + PLAY_BUTTON.w / 2, PLAY_BUTTON.y + 27);

    ctx.fillStyle = '#182740';
    roundRect(CLEAR_BUTTON.x, CLEAR_BUTTON.y, CLEAR_BUTTON.w, CLEAR_BUTTON.h, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('↺ RESET', CLEAR_BUTTON.x + CLEAR_BUTTON.w / 2, CLEAR_BUTTON.y + 27);

    const challenge = CHALLENGES[state.challengeIndex];
    ctx.fillStyle = '#182740';
    roundRect(CHALLENGE_BUTTON.x, CHALLENGE_BUTTON.y, CHALLENGE_BUTTON.w, CHALLENGE_BUTTON.h, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`★ ${challenge.name}  ›`, CHALLENGE_BUTTON.x + CHALLENGE_BUTTON.w / 2, CHALLENGE_BUTTON.y + 27);

    // Mode + counts at top-right under the title.
    ctx.textAlign = 'right';
    ctx.fillStyle = playing ? PALETTE.good : PALETTE.accent;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(playing ? '● PHYSICS ON' : '● BUILD MODE', FIELD.width - 28, 82);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Parts: ${state.bodies.length}  ·  Pins: ${state.joints.length}  ·  Placed: ${state.partsUsed}`, FIELD.width - 28, 104);
    ctx.fillText('Space Play · R Rotate · Drag parts', FIELD.width - 28, 126);
    ctx.textAlign = 'left';
  }

  function drawHud(state) {
    const challenge = CHALLENGES[state.challengeIndex];
    // Goal banner at bottom-left, always readable.
    ctx.fillStyle = PALETTE.panel;
    roundRect(16, FIELD.height - 58, 560, 44, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`GOAL — ${challenge.name}:`, 28, FIELD.height - 36);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(challenge.goal, 28, FIELD.height - 18);

    if (state.won) {
      ctx.fillStyle = 'rgba(10,30,18,0.88)';
      roundRect(FIELD.width / 2 - 320, 300, 640, 110, 14); ctx.fill();
      ctx.strokeStyle = PALETTE.good; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = PALETTE.good;
      ctx.font = `bold 30px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('🏆 CHALLENGE COMPLETE!', FIELD.width / 2, 345);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(`${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}   ${state.partsUsed} parts used`, FIELD.width / 2, 382);
      ctx.textAlign = 'left';
    } else if (state.messageTimer > 0 && state.message) {
      ctx.fillStyle = 'rgba(16,24,40,0.85)';
      const w = Math.min(760, 40 + state.message.length * 8.2);
      roundRect(FIELD.width / 2 - w / 2, 164, w, 36, 8); ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge; ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 188);
      ctx.textAlign = 'left';
    }
  }

  function draw(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.sin(state.time * 90) * state.shake) : 0;
    const shakeY = state.shake > 0 ? (Math.cos(state.time * 77) * state.shake * 0.6) : 0;
    ctx.setTransform(viewScale, 0, 0, viewScale, viewOX + shakeX * viewScale, viewOY + shakeY * viewScale);
    drawBackdrop();
    drawGoal(state);
    for (const body of state.bodies) drawBody(body, state);
    drawJoints(state);
    drawGhost(state);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawToolbar(state);
    drawHud(state);
  }

  return { draw, toGame, resize };
}
