// Monsoon Derby — boot, game loop and staging presets (v2 rewrite).
// The render owns all drawing; this file owns the loop, the input
// wiring and the frozen staged states used for screenshots.

import * as input from './input.js';
import {
  createMatch,
  startMatch,
  updateMatch,
  doPass,
  doShoot,
  doSlideTackle,
  showBanner,
  minuteLabel,
  trailPush,
} from './match.js';
import { draw, setContext, menuButtons, cameraButtons } from './render.js';
import { setCamera, cycleCamera, updateCamera } from './camera.js';
import { unlockAudio, playClick, playWhistle, toggleMute } from './audio.js';
import { VIEW_W, VIEW_H } from './config.js';
import { clamp, dist } from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
setContext(ctx);
input.initInput(canvas);

let state = createMatch();
let frozen = false;
let presetMode = null;
let prevScreen = state.screen;
let lastTime = performance.now();

function findPlayer(s, name) {
  return s.players.find((p) => p.name === name);
}

function placeAt(s, name, x, y) {
  const p = findPlayer(s, name);
  if (p) {
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.facing = x > 640 ? Math.PI : 0;
  }
  return p;
}

function setStamina(s, team, values) {
  const members = s.players.filter((p) => p.team === team);
  members.forEach((p, i) => {
    p.stamina = values[i % values.length];
  });
}

function convergeCamera(s, steps) {
  for (let i = 0; i < (steps || 120); i++) updateCamera(s, 0.016);
}

// 2nd half, 00:47 left, LIGHTNING 1-0 STORM, CAM 1 Broadcast (v3:
// the live-play shot is the TV broadcast angle, both goals in frame).
// The ball has just left R. Frost's boot, mid-pass, trail behind it.
export function presetPlay(s) {
  startMatch(s);
  s.screen = 'playing';
  s.half = 2;
  s.clock = 47;
  s.score = [1, 0];
  s.formations = [0, 0];
  s.tactics = [
    { pressing: 1, tempo: 1 },
    { pressing: 1, tempo: 1 },
  ];
  s.stats.shots = [5, 3];
  s.stats.onTarget = [3, 1];
  s.stats.xg = [0.86, 0.41];
  s.stats.passes = [34, 22];
  s.stats.tackles = [6, 5];
  s.stats.fouls = [2, 2];
  s.stats.saves = [1, 2];
  s.stats.possession = [61, 39];
  s.lastXG = { value: 0.24, minute: 4 };
  s.power = 0;
  s.charging = false;
  s.banner = null;
  s.celebrate = 0;
  s.kickoffFreeze = 0;

  placeAt(s, 'D. Storm', 150, 364);
  placeAt(s, 'B. Blaze', 380, 230);
  placeAt(s, 'M. Fox', 380, 500);
  placeAt(s, 'J. Cole', 600, 290);
  placeAt(s, 'R. Frost', 640, 340);
  placeAt(s, 'K. Drake', 620, 440);
  placeAt(s, 'G. Carter', 850, 340);
  placeAt(s, 'T. Rivers', 1130, 364);
  placeAt(s, 'H. Hayes', 900, 230);
  placeAt(s, 'O. Marsh', 900, 500);
  placeAt(s, 'F. Reed', 700, 430);
  placeAt(s, 'S. Gale', 480, 470);
  placeAt(s, 'A. Bolt', 950, 340);
  placeAt(s, 'R. Tempest', 800, 300);

  // Team stamina averages land on 62% (LIGHTNING) and 68% (STORM);
  // R. Frost, the controlled man, is still fresh.
  setStamina(s, 0, [70, 60, 58, 64, 88, 52, 42]);
  setStamina(s, 1, [74, 70, 66, 64, 70, 68, 64]);

  const frost = findPlayer(s, 'R. Frost');
  s.controlled = s.players.indexOf(frost);
  s.ballOwner = s.controlled;
  s.ball.x = 705;
  s.ball.y = 318;
  s.ball.z = 0;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.vz = 0;
  s.ballTrail = [];
  trailPush(s.ballTrail, 645, 338, 0);
  trailPush(s.ballTrail, 665, 330, 0);
  trailPush(s.ballTrail, 685, 324, 0);
  trailPush(s.ballTrail, 705, 318, 0);

  s.commentary = ['LIGHTNING recycle possession. The tempo drops, the rain does not.'];
  setCamera(s, 0, false);
  convergeCamera(s, 120);
  frozen = true;
  presetMode = 'play';
  return s;
}

// 2nd half, 00:38 left, LIGHTNING 2-1 STORM. G. Carter has just
// scored; the ball is on a rising arc into the goal, the crowd erupts,
// CAM 1 Broadcast (v3: the goal shot is the TV angle, not Replay Cam).
export function presetGoal(s) {
  presetPlay(s);
  s.clock = 38;
  s.score = [2, 1];
  // Two more goals since the play shot (1-0 -> 2-1), so the numbers
  // must move with the score: shots 5-3 -> 6-4, xG 0.86-0.41 ->
  // 1.12-0.68, possession 61%-39% -> 59%-41%, last shot 0.24/4' ->
  // 0.31/4'. (On-target 3-1 -> 4-2 and passes 34-22 -> 36-24 move
  // with the two goals as well; all still below the full-time totals.)
  s.stats.shots = [6, 4];
  s.stats.onTarget = [4, 2];
  s.stats.xg = [1.12, 0.68];
  s.stats.passes = [36, 24];
  s.stats.possession = [59, 41];
  s.lastXG = { value: 0.31, minute: 4 };
  s.celebrate = 1;
  for (const c of s.crowd) c.excite = 1;

  // Goalmouth scramble: everyone who matters is in the box, the keeper
  // is on his line, the scorer is beside the ball.
  placeAt(s, 'G. Carter', 1075, 300);
  placeAt(s, 'T. Rivers', 1130, 385);
  // D. Storm's label clipped at the left screen edge from x=150; pull
  // the keeper inside the box (still on his line's side) so the tag
  // reads fully.
  placeAt(s, 'D. Storm', 235, 364);
  placeAt(s, 'R. Tempest', 1045, 335);
  placeAt(s, 'H. Hayes', 1105, 265);
  placeAt(s, 'R. Frost', 1015, 385);
  placeAt(s, 'K. Drake', 1065, 430);
  placeAt(s, 'A. Bolt', 995, 445);
  // S. Gale's tag overlapped H. Hayes' tag at (1025, 275) — only 80
  // world units away, so the pills collided on screen. Move Gale well
  // clear (900, 235): ~185 from Hayes, ~175 from Carter.
  placeAt(s, 'S. Gale', 900, 235);

  // A goal later, legs are heavier: team averages 59% / 66%.
  setStamina(s, 0, [66, 57, 55, 60, 84, 49, 42]);
  setStamina(s, 1, [71, 68, 63, 61, 67, 66, 66]);

  const carter = findPlayer(s, 'G. Carter');
  s.scorer = carter;
  s.ball.x = 1150;
  s.ball.y = 350;
  s.ball.z = 26;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.vz = 0;
  s.ballTrail = [];
  trailPush(s.ballTrail, 950, 300, 0);
  trailPush(s.ballTrail, 1010, 315, 8);
  trailPush(s.ballTrail, 1080, 330, 18);
  trailPush(s.ballTrail, 1150, 350, 26);

  showBanner(s, 'GOAL!', `LIGHTNING FC — G. Carter ${minuteLabel(s)}'`, '#f5c518');
  s.commentary = ['GOAL! The crowd erupts — umbrellas everywhere in the stands!'];
  setCamera(s, 0, false);
  // Anchor between mid-pitch and the right goal so the right goal frames
  // in the right third of the screen and the whole pitch fits the frame.
  s.camAnchor = { x: 750, y: 364 };
  convergeCamera(s, 120);
  frozen = true;
  presetMode = 'goal';
  return s;
}

// Full-time: LIGHTNING win the Monsoon Derby 2-1. Breakdown, man of
// the match (G. Carter), rematch prompt.
export function presetFulltime(s) {
  presetPlay(s);
  s.screen = 'fulltime';
  s.half = 2;
  s.clock = 0;
  s.score = [2, 1];
  s.stats.shots = [9, 6];
  s.stats.onTarget = [5, 2];
  s.stats.xg = [1.64, 0.73];
  s.stats.passes = [58, 47];
  s.stats.tackles = [11, 8];
  s.stats.fouls = [3, 4];
  s.stats.saves = [1, 3];
  s.stats.possession = [54, 46];
  s.banner = null;
  s.celebrate = 0;

  const carter = findPlayer(s, 'G. Carter');
  if (carter) {
    carter.goals = 2;
    carter.shots = 4;
    carter.passes = 18;
    carter.tackles = 2;
  }
  s.motm = {
    name: 'G. Carter',
    team: 0,
    num: 7,
    role: 'FW',
    goals: 2,
    shots: 4,
    passes: 18,
    tackles: 2,
    rating: 8.7,
  };
  setCamera(s, 3, false);
  convergeCamera(s, 120);
  frozen = true;
  presetMode = 'fulltime';
  return s;
}

// Staging entry points: ?shot=play|goal|fulltime on the URL, or the
// window hooks below (used by the screenshot harness).
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'play') presetPlay(state);
else if (shot === 'goal') presetGoal(state);
else if (shot === 'fulltime') presetFulltime(state);

window.__presets = {
  play: () => presetPlay(state),
  goal: () => presetGoal(state),
  fulltime: () => presetFulltime(state),
  menu: () => {
    state = createMatch();
    frozen = false;
    presetMode = null;
    return state;
  },
};
window.__game = () => state;

function onKickoff() {
  frozen = false;
  presetMode = null;
  playWhistle(1);
}

function bestPassTarget(me, wx, wy) {
  let best = null;
  let bestScore = Infinity;
  for (const p of state.players) {
    if (p.team !== me.team || p === me) continue;
    const d = dist(wx, wy, p.x, p.y);
    const ahead = p.x - me.x;
    const score = d - Math.max(0, ahead) * 0.5;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function hitButton(buttons, m) {
  if (!buttons || !m) return null;
  for (const b of buttons) {
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) return b.id;
  }
  return null;
}

function handlePlayClick(m) {
  const wx = worldFrom('x', m.y, m.x / VIEW_W);
  const wy = worldFrom('y', m.x, m.y / VIEW_H);
  const me = state.players[state.controlled];
  if (!me) return;
  // A click deep in the attacking third is a shot; anywhere else is a pass.
  if (wx > 1020 && me.x > 700) {
    doShoot(state, me, 0.9, 1184, clamp(wy, 310, 418));
  } else {
    const mate = bestPassTarget(me, wx, wy);
    if (mate) doPass(state, me, mate, 1);
  }
}

function tick(dt) {
  if (state.screen === 'menu') {
    frozen = false;
    presetMode = null;
    const ms = input.mouseState();
    if (ms.clicked) {
      unlockAudio();
      const hit = hitButton(menuButtons(state), ms);
      if (hit) {
        if (hit === 'kickoff') {
          startMatch(state);
          onKickoff();
        } else if (hit.startsWith('team-')) {
          state.userTeam = Number(hit.slice(5));
          playClick();
        } else if (hit.startsWith('formation-')) {
          state.formations[state.userTeam] = Number(hit.slice(10));
          playClick();
        } else if (hit.startsWith('pressing-')) {
          state.tactics[state.userTeam].pressing = Number(hit.slice(9));
          playClick();
        } else if (hit.startsWith('cam-')) {
          setCamera(state, Number(hit.slice(4)), false);
          playClick();
        }
      }
      input.consumeClick();
    }
    updateCamera(state, dt);
  } else if (state.screen === 'playing') {
    if (!frozen) updateMatch(state, dt, input);
    else state.elapsed += dt;
    updateCamera(state, dt);
    const ms = input.mouseState();
    if (ms.clicked) {
      unlockAudio();
      const hit = hitButton(cameraButtons(state), ms);
      if (hit && hit.startsWith('cam-')) {
        setCamera(state, Number(hit.slice(4)), true);
        playClick();
      } else {
        handlePlayClick(ms);
      }
      input.consumeClick();
    }
    if (state.screen !== 'playing' && prevScreen === 'playing') {
      playWhistle(1);
    }
  } else if (state.screen === 'fulltime') {
    updateCamera(state, dt);
    if (input.mouseState().clicked) {
      unlockAudio();
      state = createMatch();
      startMatch(state);
      onKickoff();
      input.consumeClick();
    }
  }
  prevScreen = state.screen;
}

function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  tick(dt);
  draw(state);
  input.endFrame();
requestAnimationFrame(frame);
}

  // Keyboard shortcuts the input module does not surface (its
// wasPressed/isDown never fire for keys; movement, shooting and passing
// are read by updateMatch itself). Ignore auto-repeat so holding C
// cycles once per press.
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyC') {
    if (state.screen === 'menu' || state.screen === 'playing') cycleCamera(state);
  } else if (e.code === 'Enter') {
    if (state.screen === 'menu') {
      unlockAudio();
      startMatch(state);
      onKickoff();
    } else if (state.screen === 'fulltime') {
      unlockAudio();
      state = createMatch();
      startMatch(state);
      onKickoff();
    }
  } else if (e.code === 'KeyM') {
    if (state.screen === 'playing') toggleMute();
  } else if (e.code === 'KeyS') {
    if (state.screen === 'playing' && !frozen) {
      const me = state.players[state.controlled];
      if (me) doSlideTackle(state, me);
    }
  }
});


requestAnimationFrame(frame);
