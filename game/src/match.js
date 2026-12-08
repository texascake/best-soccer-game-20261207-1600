// MONSOON DERBY — match.js
// One job: the match itself — state machine, clock, goals, offside, fouls,
// xG, statistics, commentary and the full-time breakdown. No drawing.

import { PITCH, GOAL_HALF, HALF_SECONDS, TEAMS, FORMATIONS, PRESSING, TEMPO, COMMENTARY_OPENERS, COMMENTARY_GOAL, COMMENTARY_SAVE, COMMENTARY_GENERIC } from './config.js';
import { clamp, dist, shotXG, updateBall, separatePlayers } from './physics.js';
import { aiTick, keeperAI, choosePassTarget, offsideLineX, homeSpot } from './ai.js';
import { playWhistle, playKick, playCheer } from './audio.js';

export function makePlayer(team, idx, formation) {
  const def = TEAMS[team].players[idx];
  const spot = FORMATIONS[formation].spots[idx];
  return {
    team, idx, num: def.num, name: def.name, role: def.role,
    hx: spot[0], hy: spot[1],
    x: 0, y: 0, vx: 0, vy: 0, facing: team === 0 ? 0 : Math.PI,
    stamina: 88 + Math.random() * 12, speed: 175 + idx * 6,
    sliding: 0, diving: 0, rating: 6.0 + Math.random() * 0.8,
    goals: 0, shots: 0, passes: 0, tackles: 0,
  };
}

export function createMatch() {
  const state = {
    screen: 'menu', // menu | playing | halftime | fulltime
    half: 1,
    clock: HALF_SECONDS, // counts down
    score: [0, 0],
    userTeam: 0,
    attackRight: [true, false], // LIGHTNING attacks right in half 1
    formations: [0, 0],
    tactics: [
      { pressing: 1, tempo: 1 },
      { pressing: 1, tempo: 1 },
    ],
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0 },
    // Ball motion trail: the ball's last recorded spots ({ x, y, z }),
    // distance-spaced, newest last. Visual only — it never moves the ball
    // and never feeds any rule; render.js draws it so a pass travelling
    // or a shot rising reads in a still frame.
    ballTrail: [],
    ballOwner: -1,
    controlled: 6, // index into players (user's forward at kickoff)
    power: 0, charging: false,
    banner: null, // { text, sub, t, colour }
    bannerQueue: [],
    commentary: [...COMMENTARY_OPENERS],
    stats: {
      shots: [0, 0], onTarget: [0, 0], xg: [0, 0],
      passes: [0, 0], passDone: [0, 0], tackles: [0, 0],
      fouls: [0, 0], possession: [0, 0], saves: [0, 0],
      corners: [0, 0],
    },
    shotLog: [], // { team, xg, scored, minute }
    lastXG: null,
    celebrate: 0, // seconds left of goal celebration freeze
    scorer: null,
    rain: [],
    crowd: [],
    demo: false,
    speed: 1,
    elapsed: 0,
    motm: null,
    kickoffFreeze: 0,
    aiPass: null, aiShoot: null, aiThroughBall: null,
    muted: false,
    // Broadcast camera (camera.js): preset index, where to return after a
    // goal replay, the smoothed view, toast, and the goal being replayed.
    cam: 0,
    camReturn: 0,
    camView: null,
    camToast: '',
    camToastT: 0,
    camGoal: null,
    timeScale: 1,
  };
  for (let i = 0; i < 200; i++) {
    state.rain.push({ x: Math.random() * 1280, y: Math.random() * 720, len: 14 + Math.random() * 14, sp: 620 + Math.random() * 260 });
  }
  // Crowd: dots in the stands around the pitch. Stored as fractions so the
  // renderer can place them against the projected pitch: fx runs along a
  // stand, side picks the stand (0 top, 1 bottom, 2 left, 3 right), v is the
  // offset out from the pitch edge.
  for (let i = 0; i < 420; i++) {
    const side = i % 4;
    state.crowd.push({ fx: Math.random(), side, v: Math.random(), c: ['#f5c518', '#14b8a6', '#f8fafc', '#ff5a3c', '#f97316'][i % 5], ph: Math.random() * 6.28, excite: 0 });
  }
  return state;
}

export function placePlayers(state, fresh) {
  if (fresh) {
    state.players = [];
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < 7; i++) {
        state.players.push(makePlayer(t, i, state.formations[t]));
      }
    }
  }
  // Reposition only: a kickoff reset must NOT wipe the players' match stats
  // (goals, shots, passes, tackles, rating) — they feed the MOTM award.
  for (const p of state.players) {
    const spot = homeSpot(p, state.attackRight[p.team]);
    p.x = spot.x; p.y = spot.y;
    p.vx = 0; p.vy = 0;
    p.sliding = 0; p.diving = 0;
  }
}

export function startMatch(state) {
  placePlayers(state, true);
  state.screen = 'playing';
  state.half = 1;
  state.clock = HALF_SECONDS;
  state.elapsed = 0;
  state.score = [0, 0];
  state.attackRight = [true, false];
  state.ball = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0 };
  state.ballTrail = [];
  state.ballOwner = 6; // LIGHTNING forward takes kickoff
  state.controlled = 6;
  state.stats = {
    shots: [0, 0], onTarget: [0, 0], xg: [0, 0],
    passes: [0, 0], passDone: [0, 0], tackles: [0, 0],
    fouls: [0, 0], possession: [0, 0], saves: [0, 0], corners: [0, 0],
  };
  state.shotLog = [];
  state.lastXG = null;
  state.celebrate = 0;
  state.scorer = null;
  state.banner = null;
  state.timeScale = 1;
  state.camGoal = null;
  state.commentary = [...COMMENTARY_OPENERS];
  state.kickoffFreeze = 0.8;
  state.motm = null;
  playWhistle(false);
  pushCommentary(state, 'Kick-off! LIGHTNING FC get us underway in the pouring rain.');
}

// Ball trail: at most 12 spots, one per ~14 px the ball travels (or a sharp
// rise in z). Distance spacing keeps the trail the same length at any speed,
// so a pass and a shot both leave a readable arc behind the ball.
export const BALL_TRAIL_MAX = 12;
export const BALL_TRAIL_GAP = 14;
export function trailPush(trail, x, y, z) {
  const last = trail[trail.length - 1];
  if (last && Math.hypot(x - last.x, y - last.y) < BALL_TRAIL_GAP && Math.abs(z - last.z) < 12) return;
  trail.push({ x, y, z });
  if (trail.length > BALL_TRAIL_MAX) trail.shift();
}

// Record the ball's current spot in the trail (visual only — no physics,
// no rules read it). Called once per update, after the ball has moved.
function recordBallTrail(state) {
  if (!state.ballTrail) state.ballTrail = [];
  const b = state.ball;
  trailPush(state.ballTrail, b.x, b.y, b.z);
}

// Match minute of the current moment, as a plain minute number ('1'..'4').
// It is derived from the SAME clock value the scoreboard shows: the clock
// counts down from HALF_SECONDS, so the time played is
// (half - 1) * HALF_SECONDS + (HALF_SECONDS - clock). A goal scored while
// the scoreboard reads 00:38 in the 2nd half is in the 4th minute — never
// a number from anywhere else. See tests/goal-minute.test.mjs.
export function minuteLabel(state) {
  const played = (state.half - 1) * HALF_SECONDS + (HALF_SECONDS - state.clock);
  const m = Math.floor(played / 60) + 1;
  return String(m);
}

export function clockLabel(state) {
  const s = Math.max(0, Math.ceil(state.clock));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function pushCommentary(state, line) {
  state.commentary.push(line);
  if (state.commentary.length > 6) state.commentary.shift();
}

export function showBanner(state, text, sub, colour) {
  state.banner = { text, sub: sub || '', t: 2.2, colour: colour || '#f5c518' };
}

function crowdExcite(state, amount) {
  for (const c of state.crowd) c.excite = Math.min(1, c.excite + amount);
}

// ---- actions ---------------------------------------------------------------

export function doPass(state, fromIdx, targetIdx, through) {
  const from = state.players[fromIdx];
  const to = state.players[targetIdx];
  if (!from || !to || state.ballOwner !== fromIdx) return false;
  // Offside check: receiver beyond the second-last defender, ahead of the ball.
  const attackRight = state.attackRight[from.team];
  const lineX = offsideLineX(state.players, 1 - from.team, attackRight);
  const aheadOfBall = attackRight ? to.x > state.ball.x + 4 : to.x < state.ball.x - 4;
  const beyondLine = attackRight ? to.x > lineX + 4 : to.x < lineX - 4;
  if (through && aheadOfBall && beyondLine) {
    state.ballOwner = -1;
    state.ball.vx = 0; state.ball.vy = 0;
    showBanner(state, 'OFFSIDE', `${to.name} was beyond the last defender`, '#ff5a3c');
    pushCommentary(state, `Offside! ${to.name} timed the run a fraction too early.`);
    playWhistle(false);
    giveFreeKick(state, 1 - from.team, state.ball.x, state.ball.y);
    return false;
  }
  const tx = to.x + to.vx * 0.22;
  const ty = to.y + to.vy * 0.22;
  const d = dist(from.x, from.y, tx, ty);
  const speed = through ? 460 : 380;
  state.ballTrail = []; // a new kick starts a fresh trail
  state.ball.x = from.x; state.ball.y = from.y;
  state.ball.vx = ((tx - from.x) / d) * speed;
  state.ball.vy = ((ty - from.y) / d) * speed;
  state.ballOwner = -1;
  state.passTarget = targetIdx;
  state.stats.passes[from.team]++;
  from.passes++;
  playKick(0.3);
  return true;
}

export function doShoot(state, fromIdx, power, tx, ty) {
  const from = state.players[fromIdx];
  if (!from || state.ballOwner !== fromIdx) return false;
  const attackRight = state.attackRight[from.team];
  const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const aimX = tx !== undefined ? tx : gx;
  const aimY = ty !== undefined ? ty : cy + (Math.random() - 0.5) * GOAL_HALF * 1.7;
  const d = dist(from.x, from.y, aimX, aimY);
  const speed = 420 + power * 520;
  state.ballTrail = []; // a new kick starts a fresh trail
  state.ball.x = from.x; state.ball.y = from.y;
  state.ball.vx = ((aimX - from.x) / d) * speed;
  state.ball.vy = ((aimY - from.y) / d) * speed;
  state.ball.z = 0;
  state.ball.vz = 50 + power * 130; // charged shots lift off the wet turf, but stay under the bar
  state.ballOwner = -1;
  state.passTarget = -1;
  const xg = shotXG(from.x, from.y, attackRight);
  state.lastXG = { value: xg, team: from.team, minute: minuteLabel(state) };
  state.shotLog.push({ team: from.team, xg, scored: false, minute: minuteLabel(state) });
  state.lastShot = { team: from.team, t: state.elapsed };
  state.stats.shots[from.team]++;
  state.stats.xg[from.team] += xg;
  from.shots++;
  playKick(power);
  return true;
}

export function doSlideTackle(state, pIdx) {
  const p = state.players[pIdx];
  if (!p || p.sliding > 0) return;
  p.sliding = 0.55;
  p.tackleDir = p.facing;
  // Spray water particles are drawn by render.js from p.sliding.
  const carrier = state.ballOwner >= 0 ? state.players[state.ballOwner] : null;
  if (!carrier || carrier.team === p.team) return;
  const d = dist(p.x, p.y, carrier.x, carrier.y);
  if (d > 46) return;
  state.stats.tackles[p.team]++;
  p.tackles++;
  if (Math.random() < 0.68) {
    // Clean tackle: ball breaks loose toward the tackler's team.
    state.ballOwner = -1;
    state.ball.vx = Math.cos(p.facing) * 260;
    state.ball.vy = Math.sin(p.facing) * 260;
    pushCommentary(state, `${p.name} slides in — clean as a whistle, water everywhere!`);
    if (Math.random() < 0.3) showBanner(state, 'COUNTER ATTACK', 'Ball won high — go!', '#14b8a6');
  } else {
    state.stats.fouls[p.team]++;
    showBanner(state, 'FOUL', `${p.name} caught the man, not the ball`, '#ff5a3c');
    pushCommentary(state, `Foul! ${p.name} is late on the slide — free kick given.`);
    playWhistle(false);
    giveFreeKick(state, carrier.team, carrier.x, carrier.y);
  }
}

function giveFreeKick(state, team, x, y) {
  // Nearest outfield player of the awarded team takes it.
  let best = -1;
  let bd = 1e9;
  state.players.forEach((p, i) => {
    if (p.team !== team || p.role === 'GK') return;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) return;
  const p = state.players[best];
  p.x = clamp(x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  p.y = clamp(y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  state.ballTrail = []; // the ball teleports to the taker
  state.ball.x = p.x; state.ball.y = p.y;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ballOwner = best;
  state.kickoffFreeze = 0.6;
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  const scorer = state.ballOwner >= 0 ? state.players[state.ballOwner] : state.players[scoringTeam * 7 + 6];
  if (state.shotLog.length > 0) state.shotLog[state.shotLog.length - 1].scored = true;
  scorer.goals++;
  scorer.rating += 0.9;
  state.scorer = scorer;
  state.lastScorerTeam = scoringTeam;
  state.celebrate = 3.2;
  crowdExcite(state, 1);
  // Broadcast treatment: slow motion + cut to the Replay Cam on the goal
  // mouth, then back to the viewer's preset at the restart kickoff.
  state.timeScale = 0.45;
  const gx = state.attackRight[scoringTeam] ? PITCH.x + PITCH.w : PITCH.x;
  state.camGoal = { x: gx, y: PITCH.y + PITCH.h / 2 };
  state.camReturn = state.cam;
  state.cam = 8; // REPLAY CAM
  state.camToast = '9 · REPLAY CAM';
  state.camToastT = 1.8;
  showBanner(state, 'GOAL!', `${TEAMS[scoringTeam].name} — ${scorer.name} ${minuteLabel(state)}'`, '#f5c518');
  pushCommentary(state, COMMENTARY_GOAL[Math.floor(Math.random() * COMMENTARY_GOAL.length)]);
  playCheer(true);
  playWhistle(false);
}

function resetKickoff(state, concedingTeam) {
  placePlayers(state, false);
  state.ball = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0 };
  state.ballTrail = [];
  state.ballOwner = concedingTeam * 7 + 6;
  state.controlled = state.userTeam * 7 + 6;
  state.kickoffFreeze = 0.8;
  state.celebrate = 0;
  state.scorer = null;
  // End of the goal broadcast: full speed again, camera back to the
  // viewer's preset, replay anchor cleared.
  state.timeScale = 1;
  state.cam = state.camReturn;
  state.camGoal = null;
}

function computeMOTM(state) {
  let best = null;
  let bestScore = -1e9;
  for (const p of state.players) {
    const score = p.rating + p.goals * 1.2 + p.shots * 0.15 + p.passes * 0.05 + p.tackles * 0.1;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  state.motm = best;
}

function endHalf(state) {
  if (state.half === 1) {
    state.half = 2;
    state.clock = HALF_SECONDS;
    state.attackRight = [!state.attackRight[0], !state.attackRight[1]];
    state.screen = 'halftime';
    playWhistle(true);
    pushCommentary(state, 'Half-time. Time to change the shape — pick a formation for the second half.');
  } else {
    state.screen = 'fulltime';
    computeMOTM(state);
    playWhistle(true);
    playCheer(true);
    pushCommentary(state, 'Full-time at the Monsoon Arena! What a night in the rain.');
  }
}

// ---- per-frame update -------------------------------------------------------

export function updateMatch(state, dt, input) {
  // Rain always falls; crowd excitement always decays.
  for (const r of state.rain) {
    r.y += r.sp * dt;
    r.x += 130 * dt;
    if (r.y > 720) { r.y = -20; r.x = Math.random() * 1280; }
    if (r.x > 1300) r.x = -20;
  }
  for (const c of state.crowd) c.excite = Math.max(0, c.excite - dt * 0.25);
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.screen !== 'playing') return;

  state.elapsed += dt;
  if (state.celebrate > 0) {
    state.celebrate -= dt;
    if (state.celebrate <= 0) resetKickoff(state, 1 - state.lastScorerTeam);
    // During celebration players jog toward the scorer; ball is dead.
    if (state.scorer) {
      for (const p of state.players) {
        if (p.team === state.scorer.team && p !== state.scorer) {
          const d = dist(p.x, p.y, state.scorer.x, state.scorer.y);
          if (d > 60) {
            p.x += ((state.scorer.x - p.x) / d) * 60 * dt;
            p.y += ((state.scorer.y - p.y) / d) * 60 * dt;
          }
        }
      }
    }
    return;
  }

  // Clock.
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endHalf(state);
    return;
  }

  // Possession time.
  if (state.ballOwner >= 0) state.stats.possession[state.players[state.ballOwner].team] += dt;

  // --- user / demo control of the controlled player -------------------------
  const controlled = state.players[state.controlled];
  const userControls = !state.demo && controlled && controlled.team === state.userTeam;
  if (state.kickoffFreeze > 0) state.kickoffFreeze -= dt;

  if (userControls && state.kickoffFreeze <= 0) {
    const axis = input.moveAxis();
    const sprinting = input.isDown('sprint') && (axis.x !== 0 || axis.y !== 0) && controlled.stamina > 5;
    const pace = sprinting ? 1.55 : 1;
    if (axis.x !== 0 || axis.y !== 0) {
      controlled.facing = Math.atan2(axis.y, axis.x);
      controlled.x = clamp(controlled.x + axis.x * controlled.speed * pace * dt, PITCH.x + 8, PITCH.x + PITCH.w - 8);
      controlled.y = clamp(controlled.y + axis.y * controlled.speed * pace * dt, PITCH.y + 8, PITCH.y + PITCH.h - 8);
      controlled.vx = axis.x * controlled.speed * pace;
      controlled.vy = axis.y * controlled.speed * pace;
    } else {
      controlled.vx = 0; controlled.vy = 0;
    }
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - 26 * dt);
    else controlled.stamina = Math.min(100, controlled.stamina + 7 * dt);

    // Shoot: hold to charge, release to fire.
    if (input.isDown('shoot') && state.ballOwner === state.controlled) {
      state.charging = true;
      state.power = Math.min(1, state.power + dt * 0.9);
    } else if (state.charging) {
      state.charging = false;
      const aim = input.mouseClicked() ? { x: input.mouseState().x, y: input.mouseState().y } : null;
      doShoot(state, state.controlled, Math.max(0.25, state.power), aim ? aim.x : undefined, aim ? aim.y : undefined);
      state.power = 0;
    }
    if (input.wasPressed('pass') && state.ballOwner === state.controlled) {
      const target = choosePassTarget(state, controlled);
      if (target) doPass(state, state.controlled, state.players.indexOf(target), false);
    }
    // S = slide tackle, only when an opponent has the ball or it is loose.
    const carrierTeam = state.ballOwner >= 0 ? state.players[state.ballOwner].team : -1;
    if (input.wasPressed('tackle') && carrierTeam !== state.userTeam) doSlideTackle(state, state.controlled);
    if (input.mouseClicked() && state.ballOwner === state.controlled) {
      const m = input.mouseState();
      const dGoal = dist(m.x, m.y, state.attackRight[state.userTeam] ? PITCH.x + PITCH.w : PITCH.x, PITCH.y + PITCH.h / 2);
      const dBall = dist(m.x, m.y, controlled.x, controlled.y);
      if (dGoal < 320 && dBall > 60) doShoot(state, state.controlled, 0.7, m.x, m.y);
      else {
        const target = choosePassTarget(state, controlled);
        if (target) doPass(state, state.controlled, state.players.indexOf(target), false);
      }
    }
  } else if (state.demo || !userControls) {
    // Demo mode (or AI fill-in): the controlled player is AI-driven too.
    if (controlled && controlled.role !== 'GK' && state.kickoffFreeze <= 0) {
      aiTick(controlled, state, dt);
      const spd = Math.hypot(controlled.vx, controlled.vy);
      controlled.stamina = clamp(controlled.stamina + (spd > 190 ? -9 : 4.5) * dt, 0, 100);
    }
  }

  // --- AI for everyone else -------------------------------------------------
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (i === state.controlled && (userControls || state.demo)) continue;
    if (p.sliding > 0) p.sliding -= dt;
    if (p.diving > 0) p.diving -= dt;
    if (p.role === 'GK') {
      keeperAI(p, state.ball, dt, state.attackRight[p.team]);
    } else {
      aiTick(p, state, dt);
    }
    // Stamina: sprinting to press drains it, jogging recovers it.
    const spd = Math.hypot(p.vx, p.vy);
    p.stamina = clamp(p.stamina + (spd > 190 ? -9 : 4.5) * dt, 0, 100);
  }
  // AI-triggered actions from aiTick.
  if (state.aiTackle !== null && state.aiTackle !== undefined) {
    const idx = state.aiTackle;
    state.aiTackle = null;
    doSlideTackle(state, idx);
  }
  if (state.aiPass) {
    const { from, to } = state.aiPass;
    state.aiPass = null;
    doPass(state, from, to, false);
  }
  if (state.aiShoot !== null && state.aiShoot !== undefined) {
    const idx = state.aiShoot;
    state.aiShoot = null;
    if (state.ballOwner === idx) doShoot(state, idx, 0.45 + Math.random() * 0.4);
  }
  if (state.aiThroughBall) {
    const { from, to } = state.aiThroughBall;
    state.aiThroughBall = null;
    if (state.ballOwner === from) doPass(state, from, to, true);
  }

  // --- ball -----------------------------------------------------------------
  if (state.ballOwner >= 0) {
    const owner = state.players[state.ballOwner];
    const bx = owner.x + Math.cos(owner.facing) * 14;
    const by = owner.y + Math.sin(owner.facing) * 14;
    state.ball.x = bx;
    state.ball.y = by;
    state.ball.vx = 0; state.ball.vy = 0;
    // A keeper who collects the ball distributes it to a defender after a beat.
    if (owner.role === 'GK') {
      state.gkHold = (state.gkHold || 0) + dt;
      if (state.gkHold > 1.0) {
        state.gkHold = 0;
        const mates = state.players.filter((p) => p.team === owner.team && p.role === 'DF');
        if (mates.length > 0) doPass(state, state.ballOwner, state.players.indexOf(mates[0]), false);
      }
    } else {
      state.gkHold = 0;
    }
    // Auto-switch control to the teammate nearest the ball.
    if (owner.team === state.userTeam && !state.demo) {
      let best = state.controlled;
      let bd = 1e9;
      state.players.forEach((p, i) => {
        if (p.team !== state.userTeam || p.role === 'GK') return;
        const d = dist(p.x, p.y, state.ball.x, state.ball.y);
        if (d < bd) { bd = d; best = i; }
      });
      if (best !== state.controlled && state.ballOwner === best) state.controlled = best;
    }
    // Tackles / interceptions: a nearby opponent steals a loose dribble.
    for (const p of state.players) {
      if (p.team === owner.team || p.sliding > 0) continue;
      if (dist(p.x, p.y, owner.x, owner.y) < 13 && Math.random() < 0.005) {
        state.ballOwner = state.players.indexOf(p);
        state.controlled = state.ballOwner;
        pushCommentary(state, `${p.name} nicks it off ${owner.name}!`);
        break;
      }
    }
  } else {
    const ev = updateBall(state.ball, dt);
    if (ev === 'goal-left' || ev === 'goal-right') {
      const scoringTeam = ev === 'goal-right' ? (state.attackRight[0] ? 0 : 1) : (state.attackRight[0] ? 1 : 0);
      onGoal(state, scoringTeam);
      return;
    }
    // Loose ball: first player to reach it takes possession — except the
    // shooting team for a beat after a shot, so a shot cannot be chased
    // down and re-collected by its own shooter. A fast ball (shot or firm
    // pass) flies past outfield players: only the keeper can stop it, or
    // the pass's intended receiver can trap it.
    const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (state.lastShot && state.elapsed - state.lastShot.t < 0.6 && p.team === state.lastShot.team) continue;
      if (p.role === 'GK' && state.ball.z > 26) continue; // high ball over the keeper
      if (ballSpeed > 260 && p.role !== 'GK' && state.passTarget !== i) continue;
      if (dist(p.x, p.y, state.ball.x, state.ball.y) < 15) {
        // Keeper save: a fast shot stopped inside the box — but a keeper
        // beaten for pace can only parry it on (40% of the time it goes in).
        // After any keeper touch on a fast ball, a short lock stops the same
        // ball being counted as save after save on the rebound.
        if (p.role === 'GK' && Math.hypot(state.ball.vx, state.ball.vy) > 240) {
          if (state.saveLock && state.elapsed < state.saveLock) continue;
          state.saveLock = state.elapsed + 0.8;
          p.diving = 0.5;
          if (Math.random() < 0.6) {
            state.stats.saves[p.team]++;
            state.stats.onTarget[1 - p.team]++;
            showBanner(state, 'SAVE!', `${p.name} dives and turns it away`, '#14b8a6');
            pushCommentary(state, COMMENTARY_SAVE[Math.floor(Math.random() * COMMENTARY_SAVE.length)]);
            state.ball.vx = -state.ball.vx * 0.3 + (Math.random() - 0.5) * 160;
            state.ball.vy = -state.ball.vy * 0.3 + (Math.random() - 0.5) * 160;
            state.ball.x = p.x; state.ball.y = p.y;
            state.ballOwner = -1;
          } else {
            // Parried on: the ball keeps most of its pace toward the goal.
            state.ball.vx *= 0.75;
            state.ball.vy *= 0.75;
            state.ball.x += state.ball.vx * 0.03;
            state.ball.y += state.ball.vy * 0.03;
            pushCommentary(state, `${p.name} gets a hand to it but cannot hold it!`);
          }
          continue;
        }
        if (state.passTarget === i) state.stats.passDone[p.team]++;
        state.ballOwner = i;
        state.passTarget = -1;
        if (p.team === state.userTeam) state.controlled = i;
        break;
      }
    }
    // Ball dead slow in the middle of nowhere: nearest player collects it.
    if (state.ballOwner < 0 && Math.hypot(state.ball.vx, state.ball.vy) < 8) {
      let best = -1;
      let bd = 1e9;
      state.players.forEach((p, i) => {
        const d = dist(p.x, p.y, state.ball.x, state.ball.y);
        if (d < bd) { bd = d; best = i; }
      });
      if (bd < 60) {
        state.ballOwner = best;
        if (state.players[best].team === state.userTeam) state.controlled = best;
      }
    }
  }

  // Trail: record where the ball is now (owned dribble or loose flight) —
  // the still frames read the motion from this, not from the ball alone.
  recordBallTrail(state);

  // Out of bounds (touchline) while loose: throw-in to the other team.
  if (state.ballOwner < 0) {
    const outX = state.ball.x <= PITCH.x + 2 || state.ball.x >= PITCH.x + PITCH.w - 2;
    const outY = state.ball.y <= PITCH.y + 2 || state.ball.y >= PITCH.y + PITCH.h - 2;
    if ((outX || outY) && Math.hypot(state.ball.vx, state.ball.vy) < 30) {
      const team = Math.random() < 0.5 ? 0 : 1;
      giveFreeKick(state, team, state.ball.x, state.ball.y);
    }
  }

  separatePlayers(state.players);

  // Ambient commentary, sparingly.
  if (Math.random() < dt * 0.02) {
    pushCommentary(state, COMMENTARY_GENERIC[Math.floor(Math.random() * COMMENTARY_GENERIC.length)]);
  }
}


