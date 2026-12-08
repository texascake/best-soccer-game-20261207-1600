// MONSOON DERBY — main.js
// One job: wire everything together — the game loop, menu clicks, screen
// transitions, demo autoplay, camera switching, and the ?shot= presets the
// screenshots use. Screenshots are real renders of this code in a browser,
// never edited.

import { VIEW_W, VIEW_H, FORMATIONS } from './config.js';
import { createMatch, startMatch, updateMatch, showBanner, pushCommentary, minuteLabel, doPass, trailPush } from './match.js';
import { updateBall } from './physics.js';
import { draw, setContext, menuButtons, cameraButtons } from './render.js';
import { setCamera, cycleCamera, updateCamera } from './camera.js';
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
  state.attackRight = [false, true]; // LIGHTNING attacks left in the 2nd half
  // Spread the players around a live midfield battle; LIGHTNING midfielder on the ball.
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
  // A pass is already travelling: D. Storm feeds R. Frost with a real
  // doPass, so the still shows a genuine pass in flight — the ball trail
  // records its path instead of a static ball at the carrier's feet.
  state.ballOwner = 1; // D. Storm, LIGHTNING defender, has the ball
  state.ball.x = state.players[1].x;
  state.ball.y = state.players[1].y;
  doPass(state, 1, 4, false);
  state.controlled = 4; // R. Frost receives it
  state.stats.shots = [5, 3];
  state.stats.onTarget = [3, 1];
  state.stats.xg = [0.86, 0.41];
  state.stats.passes = [34, 29];
  state.stats.tackles = [6, 4];
  state.stats.fouls = [1, 2];
  state.stats.saves = [1, 0];
  state.stats.possession = [62, 40];
  // The xG minute comes from the same clock the scoreboard shows.
  state.lastXG = { value: 0.24, team: 0, minute: minuteLabel(state) };
  pushCommentary(state, 'LIGHTNING lead 1-0 — R. Frost drives at the STORM back line!');
  pushCommentary(state, 'The rain is heavier now. The ball is skidding off the wet turf.');
  setCamera(state, 3, true); // TACTICAL WIDE for the gameplay shot — whole pitch + both goal mouths in one frame, no cropping
}

function presetGoal() {
  presetPlay();
  state.score = [2, 1];
  state.clock = 38;
  state.celebrate = 2.6;
  state.scorer = state.players[6]; // G. Carter, the striker
  state.scorer.goals = 2;
  state.scorer.rating = 8.9;
  state.lastScorerTeam = 0;
  state.ball.x = 96 + 1088 - 40;
  state.ball.y = 106 + 516 / 2;
  state.ballOwner = -1;
  state.ball.vx = 0; state.ball.vy = 0;
  // Celebration in frame: the scorer and two teammates mob the goal mouth
  // so the Replay Cam shows the celebration, not an empty net.
  const gx = 96 + 1088;
  const gy = 106 + 516 / 2;
  state.players[6].x = gx - 110; state.players[6].y = gy + 46; state.players[6].facing = 0;
  state.players[4].x = gx - 190; state.players[4].y = gy - 60; state.players[4].facing = 0;
  state.players[5].x = gx - 230; state.players[5].y = gy + 90; state.players[5].facing = 0;
  state.players[13].x = gx - 90; state.players[13].y = gy - 110; state.players[13].facing = Math.PI;
  // The shot that beat the keeper: simulate it with the real ball physics
  // (updateBall) from the scorer's boot to the ball's spot in the net, and
  // keep its path as the ball trail — so the still shows the rising shot
  // arcing in, not a static ball behind the banner. The celebration freeze
  // holds the trail untouched until the screenshot is taken.
  {
    const shooter = state.players[6];
    const sim = { x: shooter.x, y: shooter.y, vx: 0, vy: 0, z: 0, vz: 0 };
    const sd = Math.hypot(gx - sim.x, gy - sim.y);
    const speed = 420 + 0.7 * 520; // same charged-shot speed as doShoot
    sim.vx = ((gx - sim.x) / sd) * speed;
    sim.vy = ((gy - sim.y) / sd) * speed;
    sim.vz = 50 + 0.7 * 130; // same lift as doShoot
    for (let i = 0; i < 90 && sim.x < state.ball.x; i++) {
      updateBall(sim, 1 / 60);
      trailPush(state.ballTrail, sim.x, sim.y, sim.z);
    }
    // The ball's own spot closes the trail, so the arc lands on the ball.
    trailPush(state.ballTrail, state.ball.x, state.ball.y, state.ball.z);
  }
  for (const c of state.crowd) c.excite = 1;
  // Goal broadcast: slow motion + Replay Cam on the goal mouth. The scorer
  // minute comes from the same clock the scoreboard shows (2nd half, 00:38
  // left = 4th minute) — never a hardcoded number.
  state.timeScale = 0.45;
  state.camGoal = { x: 96 + 1088, y: 106 + 516 / 2 };
  state.camReturn = 1;
  setCamera(state, 8, true); // REPLAY CAM
  state.camToast = '9 · REPLAY CAM';
  state.camToastT = 1.8;
  showBanner(state, 'GOAL!', `LIGHTNING FC — G. Carter ${minuteLabel(state)}'`, '#f5c518');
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
  setCamera(state, 3, true); // TACTICAL WIDE for the full-time shot
}

const shot = params.get('shot');
if (shot === 'play') presetPlay();
else if (shot === 'goal') presetGoal();
else if (shot === 'fulltime') presetFulltime();
else if (state.demo) startMatch(state);

// ?cam=N overrides the preset (used by screenshots and the demo video).
const camParam = params.get('cam');
if (camParam !== null) {
  const n = Number(camParam);
  if (Number.isInteger(n)) setCamera(state, n, true);
}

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
      } else if (b.id.startsWith('cam-')) {
        setCamera(state, Number(b.id.slice(4)), false);
      } else if (b.id === 'kickoff') {
        unlockAudio();
        startMatch(state);
      }
      return;
    }
  }
}

// Camera panel clicks during play: consume the click so it never becomes a
// pass or a shot.
function hitCameraPanel() {
  if (!input.mouseClicked()) return false;
  const m = input.mouseState();
  for (const b of cameraButtons(state)) {
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) {
      playClick();
      setCamera(state, Number(b.id.slice(4)), false);
      input.consumeClick();
      return true;
    }
  }
  return false;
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
  pushCommentary(state, 'Second half underway — LIGHTNING now attack the left-hand goal.');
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
  // C cycles the broadcast camera on every screen.
  if (input.wasPressed('camera')) {
    cycleCamera(state);
    playClick();
  }
  updateCamera(state, dt);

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
    // Demo autoplay cycles the camera so the video shows the presets.
    if (state.demo && state.celebrate <= 0) {
      state.demoCamTimer = (state.demoCamTimer || 0) + dt;
      if (state.demoCamTimer > 9) {
        state.demoCamTimer = 0;
        cycleCamera(state);
      }
    }
    hitCameraPanel();
    // Goal slow motion scales the simulation clock.
    const simDt = dt * state.speed * (state.timeScale || 1);
    // Sub-step at high speed so physics stays stable.
    const steps = state.speed > 1 ? Math.ceil(state.speed) : 1;
    for (let i = 0; i < steps; i++) updateMatch(state, simDt / steps, input);
  }
  draw(state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
