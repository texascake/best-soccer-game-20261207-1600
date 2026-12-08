// MONSOON DERBY — physics.js
// One job: how things move on a wet pitch — ball friction, puddles, shots,
// player motion, collisions, and the xG of every shot. No rules, no drawing.

import { PITCH, GOAL_HALF, PUDDLES } from './config.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const lerp = (a, b, t) => a + (b - a) * t;

// Puddle under a point (pitch fractions), or null.
export function puddleAt(fx, fy) {
  for (const p of PUDDLES) {
    const dx = (fx - p.x) * PITCH.w;
    const dy = (fy - p.y) * PITCH.h;
    if ((dx * dx) / (p.rx * p.rx) + (dy * dy) / (p.ry * p.ry) <= 1) return p;
  }
  return null;
}

function inPuddlePx(x, y) {
  const fx = (x - PITCH.x) / PITCH.w;
  const fy = (y - PITCH.y) / PITCH.h;
  return puddleAt(fx, fy) !== null;
}

// Advance the ball one frame (dt in seconds, 60 fps base). Returns an event:
// 'goal-left' | 'goal-right' | 'out' | null. z is the ball's height (rising shots).
export function updateBall(ball, dt) {
  const f = Math.pow(0.6, dt); // rolling friction on wet grass
  ball.vx *= f;
  ball.vy *= f;
  if (inPuddlePx(ball.x, ball.y)) {
    ball.vx *= Math.pow(0.5, dt); // puddles kill the roll
    ball.vy *= Math.pow(0.5, dt);
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Rising shot: z rises then falls under gravity; shadow stays on the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 620 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 6) { ball.vx = 0; ball.vy = 0; }

  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF;
  if (ball.x <= PITCH.x) {
    if (inMouth && ball.z < 34) return 'goal-left';
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * 0.45;
  }
  if (ball.x >= PITCH.x + PITCH.w) {
    if (inMouth && ball.z < 34) return 'goal-right';
    ball.x = PITCH.x + PITCH.w;
    ball.vx = -Math.abs(ball.vx) * 0.45;
  }
  if (ball.y <= PITCH.y) { ball.y = PITCH.y; ball.vy = Math.abs(ball.vy) * 0.45; }
  if (ball.y >= PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h; ball.vy = -Math.abs(ball.vy) * 0.45; }
  return null;
}

// Move a player toward a target at their pace (px/s), with stamina-scaled speed.
// Returns nothing; mutates the player.
export function movePlayerToward(p, tx, ty, dt, paceScale) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) return;
  const sp = p.speed * (paceScale ?? 1) * (0.55 + 0.45 * (p.stamina / 100));
  const step = Math.min(d, sp * dt);
  p.vx = ((tx - p.x) / d) * step / dt;
  p.vy = ((ty - p.y) / d) * step / dt;
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
  p.facing = Math.atan2(ty - p.y, tx - p.x);
}

// Keep two players from overlapping (soft push apart).
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0.01 && d < 15) {
        const push = (15 - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// Expected goals for a shot from (x, y) at the goal the shooter attacks.
// Near + central = high; far + tight angle = low. 0.02 .. 0.78.
export function shotXG(x, y, attackRight) {
  const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const d = dist(x, y, gx, cy);
  const angle = Math.atan2(GOAL_HALF, Math.max(20, d));
  const angleFactor = clamp(angle / 0.55, 0.15, 1);
  const distFactor = Math.exp(-d / 260);
  return clamp(0.78 * distFactor * angleFactor + 0.02, 0.02, 0.78);
}

// Where a pass from (x, y) toward (tx, ty) should land: lead the receiver.
export function leadTarget(receiver, tx, ty) {
  return { x: tx + receiver.vx * 0.25, y: ty + receiver.vy * 0.25 };
}
