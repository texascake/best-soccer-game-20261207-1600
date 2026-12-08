// MONSOON DERBY — ai.js
// One job: the brains of every player the user does not control — positioning,
// pressing, marking, through-ball runs, and the keeper's dives. No rules, no drawing.

import { PITCH, GOAL_HALF } from './config.js';
import { clamp, dist, movePlayerToward } from './physics.js';

// Home spot of a player, flipped when their team attacks left.
export function homeSpot(p, attackRight) {
  const fx = attackRight ? p.hx : 1 - p.hx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + p.hy * PITCH.h };
}

// Second-last defender's x (attacking direction) for the offside line.
export function offsideLineX(players, defendingTeam, attackRight) {
  const defs = players
    .filter((p) => p.team === defendingTeam)
    .map((p) => (attackRight ? p.x : -p.x))
    .sort((a, b) => b - a);
  const v = defs.length > 1 ? defs[1] : defs[0];
  return attackRight ? v : -v;
}

// Keeper: guard the line between ball and goal centre, dive at fast shots.
export function keeperAI(p, ball, dt, attackRight) {
  const gx = attackRight ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  // Stand on the line from ball to goal centre, a few px off the line.
  const targetX = gx + (attackRight ? 14 : -14);
  const targetY = clamp(cy + (ball.y - cy) * 0.32, cy - GOAL_HALF - 10, cy + GOAL_HALF + 10);
  movePlayerToward(p, targetX, targetY, dt, 1.15);
  // Dive: a fast ball heading at the goal pulls the keeper sideways hard.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingAtGoal = attackRight ? ball.vx < -260 : ball.vx > 260;
  if (ballSpeed > 260 && headingAtGoal && Math.abs(ball.x - gx) < 340) {
    p.diving = 0.45;
    const diveDir = ball.y > p.y ? 1 : -1;
    p.y += diveDir * 420 * dt;
    p.x += (attackRight ? -1 : 1) * 120 * dt;
  }
}

// Pick the best pass target for the carrier: most open teammate ahead.
export function choosePassTarget(state, carrier) {
  const mates = state.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  const attackRight = state.attackRight[carrier.team];
  let best = null;
  let bestScore = -1e9;
  for (const m of mates) {
    const forward = attackRight ? m.x - carrier.x : carrier.x - m.x;
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40) continue;
    // Openness: distance to the nearest opponent.
    let nearestOpp = 1e9;
    for (const o of state.players) {
      if (o.team !== carrier.team) nearestOpp = Math.min(nearestOpp, dist(m.x, m.y, o.x, o.y));
    }
    const score = forward * 0.6 + nearestOpp * 1.4 - d * 0.25;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// One AI tick for a single outfield player (not the user-controlled one).
export function aiTick(p, state, dt) {
  const ball = state.ball;
  const hasBall = state.ballOwner === state.players.indexOf(p);
  const teamHasBall = state.ballOwner >= 0 && state.players[state.ballOwner].team === p.team;
  const attackRight = state.attackRight[p.team];
  const home = homeSpot(p, attackRight);
  const pressing = state.tactics[p.team].pressing; // 0 low, 1 balanced, 2 high
  const tempo = state.tactics[p.team].tempo;

  if (hasBall) {
    // Dribble at the goal, but pass when closed down or when a lane opens.
    const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    let nearestOpp = 1e9;
    let nearestOppObj = null;
    for (const o of state.players) {
      if (o.team !== p.team) {
        const d = dist(p.x, p.y, o.x, o.y);
        if (d < nearestOpp) { nearestOpp = d; nearestOppObj = o; }
      }
    }
    const inRange = dist(p.x, p.y, gx, cy) < 260;
    if (inRange && Math.random() < dt * 0.18) {
      state.aiShoot = state.players.indexOf(p); // match.js turns this into a shot
      return;
    }
    if (nearestOpp < 42 && Math.random() < dt * 1.5) {
      const target = choosePassTarget(state, p);
      if (target) state.aiPass = { from: state.players.indexOf(p), to: state.players.indexOf(target) };
      return;
    }
    // Dribble: toward goal, veering away from the nearest opponent.
    let tx = gx;
    let ty = cy + (p.hy - 0.5) * 130;
    if (nearestOpp < 90 && nearestOppObj) {
      ty += p.y < nearestOppObj.y ? -70 : 70;
    }
    movePlayerToward(p, tx, ty, dt, 0.92);
    return;
  }

  if (teamHasBall) {
    // Support: hold shape but drift into space ahead of the ball.
    const ballX = ball.x;
    const push = attackRight ? 60 : -60;
    const spread = (p.hy - 0.5) * 60;
    const tx = clamp(home.x + push * (0.5 + tempo * 0.25), PITCH.x + 20, PITCH.x + PITCH.w - 20);
    const ty = clamp(home.y + spread, PITCH.y + 16, PITCH.y + PITCH.h - 16);
    // Make a through-ball run when the carrier is a midfielder and we are a forward.
    if (p.role === 'FW' && state.ballOwner >= 0) {
      const carrier = state.players[state.ballOwner];
      if (carrier.role === 'MF' && Math.random() < dt * 0.3) {
        state.aiThroughBall = { from: state.ballOwner, to: state.players.indexOf(p) };
      }
    }
    movePlayerToward(p, tx, ty, dt, 0.7);
    return;
  }

  // Defending: press or hold shape.
  const rank = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .map((q) => ({ q, d: dist(q.x, q.y, ball.x, ball.y) }))
    .sort((a, b) => a.d - b.d);
  const pressCount = pressing === 2 ? 3 : pressing === 1 ? 2 : 1;
  const myRank = rank.findIndex((r) => r.q === p);
  if (myRank >= 0 && myRank < pressCount && state.ballOwner >= 0) {
    // Press the carrier, aiming slightly goal-side to cut the lane.
    const carrier = state.players[state.ballOwner];
    const gx = attackRight ? PITCH.x : PITCH.x + PITCH.w;
    const tx = carrier.x + (gx - carrier.x) * 0.12;
    movePlayerToward(p, tx, carrier.y, dt, 1.05);
    // Slide in when right on top of the carrier.
    if (dist(p.x, p.y, carrier.x, carrier.y) < 46 && Math.random() < dt * 0.35) {
      state.aiTackle = state.players.indexOf(p);
    }
  } else if (state.ballOwner === -1) {
    // Loose ball: nearest two chase it.
    if (myRank === 0 || myRank === 1) movePlayerToward(p, ball.x, ball.y, dt, 1.05);
    else movePlayerToward(p, home.x, home.y, dt, 0.7);
  } else {
    // Mark: stay goal-side of the nearest opponent, near home.
    let mark = null;
    let md = 1e9;
    for (const o of state.players) {
      if (o.team === p.team) continue;
      const d = dist(home.x, home.y, o.x, o.y);
      if (d < md) { md = d; mark = o; }
    }
    if (mark && md < 220) {
      const gx = attackRight ? PITCH.x : PITCH.x + PITCH.w;
      const tx = mark.x + (gx - mark.x) * 0.18;
      movePlayerToward(p, tx, mark.y, dt, 0.9);
    } else {
      movePlayerToward(p, home.x, home.y, dt, 0.7);
    }
  }
}
