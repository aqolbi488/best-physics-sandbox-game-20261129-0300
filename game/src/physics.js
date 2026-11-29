// GravForge custom 2D rigid-body engine: gravity, oriented boxes and circles,
// impulse collisions with friction and bounce, stacking, and pin joints.
// No library: every line here is the game's own simulation.
import { FIELD, GRAVITY, MATERIALS, SOLVER_ITERATIONS } from './config.js';

let nextId = 1;

export function createBody(options) {
  const material = MATERIALS[options.material] || MATERIALS.wood;
  const w = options.w || 50;
  const h = options.h || 50;
  const area = options.shape === 'circle' ? Math.PI * (w / 2) * (w / 2) : w * h;
  const mass = options.static ? Infinity : Math.max(0.2, (area / 2500) * material.density);
  const inertia = options.shape === 'circle'
    ? 0.5 * mass * (w / 2) * (w / 2)
    : (mass * (w * w + h * h)) / 12;
  return {
    id: nextId++,
    shape: options.shape || 'box',
    x: options.x, y: options.y,
    w, h, radius: w / 2,
    angle: options.angle || 0,
    vx: options.vx || 0, vy: options.vy || 0,
    angularVelocity: options.angularVelocity || 0,
    mass, invMass: options.static ? 0 : 1 / mass,
    inertia, invInertia: options.static ? 0 : 1 / Math.max(1, inertia),
    friction: material.friction,
    restitution: material.restitution,
    material: options.material || 'wood',
    isStatic: !!options.static,
    isTarget: !!options.isTarget,
    isPayload: !!options.isPayload,
    held: false,
    asleep: false,
    sleepTimer: 0,
    hitFlash: 0,
  };
}

export function resetBodyIds() { nextId = 1; }

function cornersOf(body) {
  const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
  const hw = body.w / 2, hh = body.h / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({ x: body.x + lx * cos - ly * sin, y: body.y + lx * sin + ly * cos }));
}

function axesOf(body) {
  const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
  return [{ x: cos, y: sin }, { x: -sin, y: cos }];
}

function projectPoints(points, axis) {
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function overlapOnAxis(aPts, bPts, axis) {
  const a = projectPoints(aPts, axis);
  const b = projectPoints(bPts, axis);
  return Math.min(a.max, b.max) - Math.max(a.min, b.min);
}

function collideBoxBox(a, b) {
  const aPts = cornersOf(a), bPts = cornersOf(b);
  const axes = [...axesOf(a), ...axesOf(b)];
  let best = Infinity, bestAxis = null;
  for (const axis of axes) {
    const ov = overlapOnAxis(aPts, bPts, axis);
    if (ov <= 0) return null;
    if (ov < best) { best = ov; bestAxis = axis; }
  }
  let nx = bestAxis.x, ny = bestAxis.y;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: deepest corner of each box toward the other centre.
  let contact = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let deepest = -Infinity;
  for (const p of aPts) {
    const d = p.x * nx + p.y * ny;
    if (d > deepest) { deepest = d; contact = p; }
  }
  return { nx, ny, depth: best, contact };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const sum = a.radius + b.radius;
  if (dist >= sum || dist === 0) return null;
  return { nx: dx / dist, ny: dy / dist, depth: sum - dist, contact: { x: a.x + (dx / dist) * a.radius, y: a.y + (dy / dist) * a.radius } };
}

function collideCircleBox(circle, box, flip) {
  const cos = Math.cos(-box.angle), sin = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx)), cy = Math.max(-hh, Math.min(hh, ly));
  const ddx = lx - cx, ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > circle.radius * circle.radius) return null;
  const cosB = Math.cos(box.angle), sinB = Math.sin(box.angle);
  let nx, ny, depth;
  if (distSq < 1e-9) {
    // Centre inside box: push out along smallest exit.
    const ex = hw - Math.abs(lx), ey = hh - Math.abs(ly);
    if (ex < ey) { nx = Math.sign(lx) || 1; ny = 0; depth = ex + circle.radius; }
    else { nx = 0; ny = Math.sign(ly) || 1; depth = ey + circle.radius; }
  } else {
    const dist = Math.sqrt(distSq);
    nx = ddx / dist; ny = ddy / dist; depth = circle.radius - dist;
  }
  const wx = nx * cosB - ny * sinB, wy = nx * sinB + ny * cosB;
  const contactLocal = { x: cx, y: cy };
  const contact = { x: box.x + contactLocal.x * cosB - contactLocal.y * sinB, y: box.y + contactLocal.x * sinB + contactLocal.y * cosB };
  // Normal must point from first body (a) to second (b) for the solver.
  if (flip) return { nx: -wx, ny: -wy, depth, contact };
  return { nx: wx, ny: wy, depth, contact };
}

export function collidePair(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'box' && b.shape === 'box') return collideBoxBox(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return collideCircleBox(a, b, false);
  return collideCircleBox(b, a, true);
}

function applyImpulse(body, jx, jy, rx, ry) {
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  body.angularVelocity += (rx * jy - ry * jx) * body.invInertia;
}

function resolveContact(a, b, hit, events) {
  const { nx, ny, depth, contact } = hit;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional correction (split by inverse mass) keeps stacks from sinking.
  const percent = 0.8;
  const corr = (Math.max(depth - 0.5, 0) / totalInv) * percent;
  if (!a.isStatic && !a.held) { a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass; }
  if (!b.isStatic && !b.held) { b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass; }

  const rax = contact.x - a.x, ray = contact.y - a.y;
  const rbx = contact.x - b.x, rby = contact.y - b.y;
  const vax = a.vx - a.angularVelocity * ray, vay = a.vy + a.angularVelocity * rax;
  const vbx = b.vx - b.angularVelocity * rby, vby = b.vy + b.angularVelocity * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  const restitution = Math.min(a.restitution, b.restitution);
  const raCrossN = rax * ny - ray * nx, rbCrossN = rbx * ny - rby * nx;
  const denom = totalInv + raCrossN * raCrossN * a.invInertia + rbCrossN * rbCrossN * b.invInertia;
  const j = (-(1 + restitution) * velAlongNormal) / Math.max(denom, 1e-9);
  applyImpulse(a, -j * nx, -j * ny, rax, ray);
  applyImpulse(b, j * nx, j * ny, rbx, rby);

  // Friction along the tangent.
  const tx = -ny, ty = nx;
  const vax2 = a.vx - a.angularVelocity * ray, vay2 = a.vy + a.angularVelocity * rax;
  const vbx2 = b.vx - b.angularVelocity * rby, vby2 = b.vy + b.angularVelocity * rbx;
  const velAlongTangent = (vbx2 - vax2) * tx + (vby2 - vay2) * ty;
  const raCrossT = rax * ty - ray * tx, rbCrossT = rbx * ty - rby * tx;
  const denomT = totalInv + raCrossT * raCrossT * a.invInertia + rbCrossT * rbCrossT * b.invInertia;
  let jt = -velAlongTangent / Math.max(denomT, 1e-9);
  const mu = Math.sqrt(a.friction * b.friction);
  jt = Math.max(-j * mu, Math.min(j * mu, jt));
  applyImpulse(a, -jt * tx, -jt * ty, rax, ray);
  applyImpulse(b, jt * tx, jt * ty, rbx, rby);

  const impact = Math.abs(velAlongNormal);
  if (impact > 180) {
    a.hitFlash = Math.min(1, impact / 900);
    b.hitFlash = Math.min(1, impact / 900);
    events.push({ type: 'impact', x: contact.x, y: contact.y, strength: impact });
  }
  a.asleep = false; b.asleep = false;
  a.sleepTimer = 0; b.sleepTimer = 0;
}

export function createJoint(a, b, anchorX, anchorY) {
  const toLocal = (body) => {
    const cos = Math.cos(-body.angle), sin = Math.sin(-body.angle);
    const dx = anchorX - body.x, dy = anchorY - body.y;
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  };
  return { aId: a.id, bId: b.id, localA: toLocal(a), localB: toLocal(b) };
}

function solveJoint(joint, byId) {
  const a = byId.get(joint.aId), b = byId.get(joint.bId);
  if (!a || !b) return;
  const worldOf = (body, local) => {
    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    return { x: body.x + local.x * cos - local.y * sin, y: body.y + local.x * sin + local.y * cos };
  };
  const pa = worldOf(a, joint.localA), pb = worldOf(b, joint.localB);
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) return;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const nx = dx / dist, ny = dy / dist;
  const corr = (dist / totalInv) * 0.6;
  if (!a.isStatic && !a.held) { a.x += nx * corr * a.invMass; a.y += ny * corr * a.invMass; }
  if (!b.isStatic && !b.held) { b.x -= nx * corr * b.invMass; b.y -= ny * corr * b.invMass; }
  // Damp relative velocity at the anchor so pinned parts move as one build.
  const rax = pa.x - a.x, ray = pa.y - a.y, rbx = pb.x - b.x, rby = pb.y - b.y;
  const vax = a.vx - a.angularVelocity * ray, vay = a.vy + a.angularVelocity * rax;
  const vbx = b.vx - b.angularVelocity * rby, vby = b.vy + b.angularVelocity * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const damp = 0.25 / totalInv;
  if (!a.isStatic && !a.held) { a.vx += rvx * damp * a.invMass; a.vy += rvy * damp * a.invMass; }
  if (!b.isStatic && !b.held) { b.vx -= rvx * damp * b.invMass; b.vy -= rvy * damp * b.invMass; }
}

export function stepPhysics(bodies, joints, dt, events) {
  for (const body of bodies) {
    if (body.isStatic || body.held) continue;
    body.vy += GRAVITY * dt;
    body.vx *= 0.999;
    body.angularVelocity *= 0.995;
  }
  const byId = new Map(bodies.map((b) => [b.id, b]));
  for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
    for (const joint of joints) solveJoint(joint, byId);
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        const hit = collidePair(a, b);
        if (hit) resolveContact(a, b, hit, events);
      }
    }
  }
  for (const body of bodies) {
    if (body.isStatic || body.held) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angularVelocity * dt;
    // Ground and walls.
    const halfH = body.shape === 'circle' ? body.radius : Math.abs(Math.sin(body.angle)) * (body.w / 2) + Math.abs(Math.cos(body.angle)) * (body.h / 2);
    if (body.y + halfH > FIELD.groundY) {
      body.y = FIELD.groundY - halfH;
      if (body.vy > 0) {
        if (body.vy > 220) events.push({ type: 'impact', x: body.x, y: FIELD.groundY, strength: body.vy });
        body.vy = -body.vy * body.restitution;
        if (Math.abs(body.vy) < 30) body.vy = 0;
      }
      body.vx *= 1 - body.friction * 0.12;
      body.angularVelocity *= 0.9;
    }
    const halfW = body.shape === 'circle' ? body.radius : Math.abs(Math.cos(body.angle)) * (body.w / 2) + Math.abs(Math.sin(body.angle)) * (body.h / 2);
    if (body.x - halfW < FIELD.wallLeft) { body.x = FIELD.wallLeft + halfW; body.vx = Math.abs(body.vx) * body.restitution; }
    if (body.x + halfW > FIELD.wallRight) { body.x = FIELD.wallRight - halfW; body.vx = -Math.abs(body.vx) * body.restitution; }
    if (body.y < -400) { body.y = -400; body.vy = Math.max(body.vy, 0); }
    // Sleep when nearly still so tall stacks stay calm. Bodies resting on the
    // ground or on another body get extra damping so towers hold their pose.
    const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angularVelocity) * 30;
    if (speed < 22) {
      body.sleepTimer += dt;
      if (body.sleepTimer > 0.45) { body.vx *= 0.7; body.vy *= 0.7; body.angularVelocity *= 0.7; }
    } else body.sleepTimer = 0;
    body.hitFlash = Math.max(0, body.hitFlash - dt * 3);
  }
}

export function pointInBody(body, x, y) {
  if (body.shape === 'circle') return Math.hypot(x - body.x, y - body.y) <= body.radius;
  const cos = Math.cos(-body.angle), sin = Math.sin(-body.angle);
  const dx = x - body.x, dy = y - body.y;
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}

export function topmostY(bodies) {
  let top = Infinity;
  for (const body of bodies) {
    if (body.isStatic) continue;
    const halfH = body.shape === 'circle' ? body.radius : Math.abs(Math.sin(body.angle)) * (body.w / 2) + Math.abs(Math.cos(body.angle)) * (body.h / 2);
    top = Math.min(top, body.y - halfH);
  }
  return top;
}
