// MONSOON DERBY — main.js
// One job: wire everything together — the game loop, menu clicks, screen
// transitions, demo autoplay, and the ?shot= presets the screenshots use.
// Screenshots are real renders of this code in a browser, never edited.

import { VIEW_W, VIEW_H, FORMATIONS } from './config.js';
import { createMatch, startMatch, updateMatch, showBanner, pushCommentary } from './match.js';
import { draw, setContext, menuButtons } from './render.js';
import * as input from './input.js';
import { unlockAudio, toggleMute, playClick, playWhistle } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
setContext(ctx);
input.initInput(canvas);

const state = createMatch();
window.__MONSOON__ = state; // test hook: headless checks read the live state

const params = new URLSearchParams(location.search);
state.demo = params.get('demo') === '1';
state.speed = Math.min(8, Math.max(1, Number(params.get('speed') || 1) || 1));

// ---- screenshot presets: real renders of a mid-match state -----------------
function presetPlay() {
  startMatch(state);
  state.half = 2;
  state.clock = 47;
  state.score = [1, 0];
  state.attackRight = [false, true]; // KILAT attacks left in the 2nd half
  state.stats.shots = [5, 3];
  state.stats.onTarget = [3, 1];
  state.stats.xg = [0.86, 0.41];
  state.stats.passes = [34, 29];
  state.stats.tackles = [6, 4];
  state.stats.fouls = [1, 2];
  state.stats.saves = [1, 0];
  state.stats.possession = [62, 40];
  state.lastXG = { value: 0.24, team: 0, minute: '02:41' };
  // Spread the players around a live midfield battle; KILAT midfielder on the ball.
  const spots = [
    [0.9, 0.5], [0.3, 0.22], [0.3, 0.78], [0.34, 0.5],
    [0.52, 0.3], [0.56, 0.55], [0.72, 0.42],
    [0.1, 0.5], [0.72, 0.2], [0.72, 0.8], [0.66, 0.5],
    [0.5, 0.68], [0.44, 0.35], [0.3, 0.5],
  ];
  state.players.forEach((p, i) => {
    const s = spots[i];
    p.x = 96 + s[0] * 1088;
    p.y = 106 + s[1] * 516;
    p.stamina = 42 + ((i * 37) % 55);
    p.facing = p.team === 0 ? Math.PI : 0;
  });
  state.ballOwner = 4; // KILAT midfielder R. Petir on the ball
  state.controlled = 4;
  state.ball.x = state.players[4].x + 14;
  state.ball.y = state.players[4].y;
  pushCommentary(state, 'KILAT lead 1-0 — R. Petir drives at the BADAI back line!');
  pushCommentary(state, 'The rain is heavier now. The ball is skidding off the wet turf.');
}

function presetGoal() {
  presetPlay();
  state.score = [2, 1];
  state.clock = 38;
  state.celebrate = 2.6;
  state.scorer = state.players[6]; // G. Surya, the striker
  state.scorer.goals = 2;
  state.scorer.rating = 8.9;
  state.lastScorerTeam = 0;
  state.ball.x = 96 + 1088 - 40;
  state.ball.y = 106 + 516 / 2;
  state.ballOwner = -1;
  state.ball.vx = 0; state.ball.vy = 0;
  for (const c of state.crowd) c.excite = 1;
  showBanner(state, 'GOAL!', 'KILAT FC — G. Surya 78\'', '#f5c518');
  state.banner.t = 5; // hold the call for the screenshot
  pushCommentary(state, 'GOAL! The crowd erupts — umbrellas everywhere in the stands!');
}

function presetFulltime() {
  presetPlay();
  state.screen = 'fulltime';
  state.score = [2, 1];
  state.stats.shots = [9, 6];
  state.stats.onTarget = [5, 2];
  state.stats.xg = [1.64, 0.73];
  state.stats.passes = [58, 47];
  state.stats.tackles = [11, 8];
  state.stats.fouls = [3, 4];
  state.stats.saves = [1, 3];
  state.stats.possession = [54, 46];
  const m = state.players[6];
  m.goals = 2; m.shots = 4; m.passes = 18; m.tackles = 2; m.rating = 8.7;
  state.motm = m;
}

const shot = params.get('shot');
if (shot === 'play') presetPlay();
else if (shot === 'goal') presetGoal();
else if (shot === 'fulltime') presetFulltime();
else if (state.demo) startMatch(state);

// ---- menu / screen input ------------------------------------------------------
function hitMenuButtons() {
  if (!input.mouseClicked()) return;
  const m = input.mouseState();
  for (const b of menuButtons(state)) {
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
      playClick();
      if (b.id.startsWith('formation-')) {
        state.formations[state.userTeam] = Number(b.id.slice(10));
      } else if (b.id.startsWith('pressing-')) {
        state.tactics[state.userTeam].pressing = Number(b.id.slice(9));
      } else if (b.id.startsWith('team-')) {
        state.userTeam = Number(b.id.slice(5));
      } else if (b.id === 'kickoff') {
        unlockAudio();
        startMatch(state);
      }
      return;
    }
  }
}

function restartSecondHalf() {
  // Second half: re-place players in the (possibly new) formation.
  const keepScore = state.score;
  const keepStats = state.stats;
  const keepShotLog = state.shotLog;
  const keepCommentary = state.commentary;
  const keepLastXG = state.lastXG;
  startMatch(state);
  state.score = keepScore;
  state.stats = keepStats;
  state.shotLog = keepShotLog;
  state.commentary = keepCommentary;
  state.lastXG = keepLastXG;
  state.half = 2;
  state.attackRight = [false, true];
  state.screen = 'playing';
  state.clock = 120;
  playWhistle(false);
  pushCommentary(state, 'Second half underway — KILAT now attack the left-hand goal.');
}

function halftimeInput(dt) {
  // Demo autoplay never waits for a key: restart after a short breather.
  if (state.demo) {
    state.halftimeTimer = (state.halftimeTimer || 0) + dt;
    if (state.halftimeTimer > 2.5) {
      state.halftimeTimer = 0;
      restartSecondHalf();
    }
    return;
  }
  if (input.wasPressed('enter')) {
    restartSecondHalf();
    return;
  }
  if (input.mouseClicked()) {
    const m = input.mouseState();
    for (let i = 0; i < 3; i++) {
      const x = 300 + i * 232;
      const y = 300;
      if (m.x >= x && m.x <= x + 212 && m.y >= y && m.y <= y + 96) {
        state.formations[state.userTeam] = i;
        playClick();
      }
    }
  }
}

// ---- main loop ------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  unlockAudio();
  if (input.wasPressed('mute')) state.muted = toggleMute();

  if (state.screen === 'menu') {
    hitMenuButtons();
    updateMatch(state, dt, input); // rain + crowd keep moving behind the menu
  } else if (state.screen === 'halftime') {
    halftimeInput(dt);
    updateMatch(state, dt, input);
  } else if (state.screen === 'fulltime') {
    if (input.wasPressed('enter')) {
      state.screen = 'menu';
      playClick();
    }
    updateMatch(state, dt, input);
  } else {
    const simDt = dt * state.speed;
    // Sub-step at high speed so physics stays stable.
    const steps = state.speed > 1 ? Math.ceil(state.speed) : 1;
    for (let i = 0; i < steps; i++) updateMatch(state, simDt / steps, input);
  }
  draw(state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
