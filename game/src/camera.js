// MONSOON DERBY — camera.js
// One job: the 12 broadcast camera presets and the pseudo-perspective
// projection every preset shares. The camera NEVER changes the match —
// it only changes how the same world reaches the screen.
//
// Projection: the pitch is a trapezoid, not a flat map. Each world point has
// a depth coordinate v (0 = far end, 1 = near end) and a lateral coordinate.
// Depth compresses toward the far end (tilt) and widens toward the near end,
// so the eye reads distance from the trapezoid + shadows, like a TV broadcast.
// Players are drawn with height + shadows, the ball with height (z) + shadow.
// Two axis modes: 'y' (camera on the side, depth runs down the pitch) and
// 'x' (camera behind a goal, depth runs along the pitch).

import { PITCH } from './config.js';
import { clamp } from './physics.js';

// Each preset is one tuple: (tilt, zoom, axis, anchor, follow, screen anchor).
// tilt 0 = flat, higher = steeper trapezoid. zoom scales the whole view.
// anchor = what the camera tracks; follow = tracking speed (0 = locked).
// sx/sy = where the anchor sits on screen.
export const CAMERAS = [
  { name: 'BROADCAST', short: 'BROADCAST', tilt: 0.42, zoom: 0.92, axis: 'y', anchor: 'ball', follow: 2.2, sx: 640, sy: 400, desc: 'Modern TV broadcast' },
  { name: 'SIDELINE LOW', short: 'SIDELINE', tilt: 0.55, zoom: 0.81, axis: 'y', anchor: 'ball', follow: 3.0, sx: 640, sy: 280, desc: 'Ground-level drama' }, // zoom/sy frame BOTH goals with the ball near midfield (zoom > 0.80 keeps the wide name tags off)
  { name: 'BEHIND GOAL', short: 'BEHIND GOAL', tilt: 0.50, zoom: 1.05, axis: 'x', anchor: 'goal', follow: 1.6, sx: 640, sy: 350, desc: 'From behind the goal' },
  { name: 'TACTICAL WIDE', short: 'TACTICAL', tilt: 0.28, zoom: 0.62, axis: 'y', anchor: 'center', follow: 0, sx: 640, sy: 360, desc: 'Whole pitch, read the shape' },
  { name: 'CLOSE-UP FOLLOW', short: 'CLOSE-UP', tilt: 0.50, zoom: 1.65, axis: 'y', anchor: 'carrier', follow: 4.0, sx: 640, sy: 430, desc: 'Tight on the ball carrier' },
  { name: 'END-TO-END', short: 'END-TO-END', tilt: 0.60, zoom: 0.55, axis: 'x', anchor: 'ball', follow: 1.8, sx: 640, sy: 380, desc: 'Down the length of the pitch' },
  { name: 'CORNER CAM', short: 'CORNER', tilt: 0.58, zoom: 1.35, axis: 'y', anchor: 'corner', follow: 2.6, sx: 640, sy: 430, desc: 'From the corner flag' },
  { name: 'KEEPER CAM', short: 'KEEPER', tilt: 0.50, zoom: 1.30, axis: 'x', anchor: 'keeper', follow: 3.2, sx: 640, sy: 410, desc: 'Over the keeper’s shoulder' },
  { name: 'REPLAY CAM', short: 'REPLAY', tilt: 0.60, zoom: 1.45, axis: 'x', anchor: 'goal', follow: 2.4, sx: 640, sy: 410, desc: 'Goal replay angle' },
  { name: 'AERIAL LOW', short: 'AERIAL', tilt: 0.16, zoom: 0.80, axis: 'y', anchor: 'ball', follow: 1.0, sx: 640, sy: 360, desc: 'High above the pitch' },
  { name: 'DUGOUT', short: 'DUGOUT', tilt: 0.52, zoom: 1.15, axis: 'y', anchor: 'dugout', follow: 1.4, sx: 640, sy: 450, desc: 'From the technical area' },
  { name: 'CROWD CAM', short: 'CROWD', tilt: 0.34, zoom: 0.72, axis: 'y', anchor: 'center', follow: 0.5, sx: 640, sy: 330, desc: 'From the stands' },
];

export function presetLabel(state) {
  const p = CAMERAS[state.cam] || CAMERAS[0];
  return `${state.cam + 1} · ${p.name}`;
}

// Depth (0..1) and lateral (world px) of a world point under an axis.
function depthOfAxis(axis, wx, wy) {
  return axis === 'x' ? (wx - PITCH.x) / PITCH.w : (wy - PITCH.y) / PITCH.h;
}
function lateralOfAxis(axis, wx, wy) {
  return axis === 'x' ? wy : wx;
}

// World point from (lateral px, depth 0..1) under an axis.
export function worldFrom(axis, lat, depth) {
  if (axis === 'x') return { x: PITCH.x + depth * PITCH.w, y: lat };
  return { x: lat, y: PITCH.y + depth * PITCH.h };
}

// Where a preset wants to look, in world px (depth + lateral of its axis).
function anchorTarget(state, preset) {
  const b = state.ball;
  const axis = preset.axis;
  const toDL = (wx, wy) => ({ depth: axis === 'x' ? wx : wy, lat: axis === 'x' ? wy : wx });
  const lead = (wx, wy, vx, vy) => ({
    x: clamp(wx + (vx || 0) * 0.22, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(wy + (vy || 0) * 0.22, PITCH.y + 20, PITCH.y + PITCH.h - 20),
  });
  switch (preset.anchor) {
    case 'center':
      return toDL(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    case 'carrier': {
      const owner = state.ballOwner >= 0 ? state.players[state.ballOwner] : null;
      const p = lead(owner ? owner.x : b.x, owner ? owner.y : b.y, owner ? owner.vx : b.vx, owner ? owner.vy : b.vy);
      return toDL(p.x, p.y);
    }
    case 'goal': {
      // The goal the ball is heading for: the one the possessing team attacks,
      // or the goal nearest the ball when loose, or the last goal scored.
      // Anchor halfway between the ball and that goal mouth, so a tight
      // behind-goal shot still keeps the ball in frame.
      if (state.camGoal) {
        return toDL(state.camGoal.x, state.camGoal.y);
      }
      const team = state.ballOwner >= 0 ? state.players[state.ballOwner].team : state.userTeam;
      const attackRight = state.attackRight ? state.attackRight[team] : true;
      const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
      const gy = PITCH.y + PITCH.h / 2;
      return toDL((b.x + gx) / 2, (b.y + gy) / 2);
    }
    case 'corner': {
      const cx = b.x < PITCH.x + PITCH.w / 2 ? PITCH.x : PITCH.x + PITCH.w;
      const cy = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y : PITCH.y + PITCH.h;
      return toDL(cx, cy);
    }
    case 'keeper': {
      let best = null;
      let bd = 1e9;
      for (const p of state.players) {
        if (p.role !== 'GK') continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < bd) { bd = d; best = p; }
      }
      const p = best || { x: PITCH.x, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0 };
      const led = lead(p.x, p.y, p.vx, p.vy);
      return toDL(led.x, led.y);
    }
    case 'dugout':
      return toDL(clamp(b.x, PITCH.x + 60, PITCH.x + PITCH.w - 60), PITCH.y + PITCH.h - 12);
    case 'ball':
    default: {
      const p = lead(b.x, b.y, b.vx, b.vy);
      return toDL(p.x, p.y);
    }
  }
}

// Smoothed camera view the renderer reads: { axis, tilt, zoom, depth, lat, sx, sy }.
export function ensureCamView(state) {
  if (state.camView) return state.camView;
  const preset = CAMERAS[state.cam] || CAMERAS[0];
  const t = anchorTarget(state, preset);
  state.camView = {
    axis: preset.axis, tilt: preset.tilt, zoom: preset.zoom,
    depth: t.depth, lat: t.lat, sx: preset.sx, sy: preset.sy,
  };
  return state.camView;
}

// Switch to a preset. Snaps the anchor to the new target (no cross-pitch
// swoop), lets zoom/tilt glide to the new values, shows the name on screen.
export function setCamera(state, idx, silent) {
  const n = ((idx % CAMERAS.length) + CAMERAS.length) % CAMERAS.length;
  state.cam = n;
  const preset = CAMERAS[n];
  const view = ensureCamView(state);
  const t = anchorTarget(state, preset);
  view.axis = preset.axis;
  view.depth = t.depth;
  view.lat = t.lat;
  view.sx = preset.sx;
  view.sy = preset.sy;
  if (!silent) {
    state.camToast = presetLabel(state);
    state.camToastT = 1.8;
  }
  return preset;
}

export function cycleCamera(state) {
  return setCamera(state, state.cam + 1, false);
}

// Ease the smoothed view toward its preset target every frame.
export function updateCamera(state, dt) {
  const preset = CAMERAS[state.cam] || CAMERAS[0];
  const view = ensureCamView(state);
  view.axis = preset.axis;
  view.sx = preset.sx;
  view.sy = preset.sy;
  const t = anchorTarget(state, preset);
  if (preset.follow === 0) {
    view.depth = t.depth;
    view.lat = t.lat;
  } else {
    const k = 1 - Math.exp(-preset.follow * dt);
    view.depth += (t.depth - view.depth) * k;
    view.lat += (t.lat - view.lat) * k;
  }
  const g = 1 - Math.exp(-3 * dt);
  view.zoom += (preset.zoom - view.zoom) * g;
  view.tilt += (preset.tilt - view.tilt) * g;
  if (state.camToastT > 0) state.camToastT -= dt;
}

// World (wx, wy) -> screen { x, y, s } where s is the local scale at that depth.
export function project(state, wx, wy) {
  const view = ensureCamView(state);
  const axis = view.axis;
  const span = axis === 'x' ? PITCH.w : PITCH.h;
  const v = depthOfAxis(axis, wx, wy);
  // The anchor's own depth coordinate (stored in world px of this axis).
  const vAnchor = axis === 'x' ? (view.depth - PITCH.x) / PITCH.w : (view.depth - PITCH.y) / PITCH.h;
  const lat = lateralOfAxis(axis, wx, wy);
  const s = view.zoom * (1 - view.tilt + 2 * view.tilt * v);
  const y = view.sy
    + span * view.zoom * ((1 - view.tilt) * v + view.tilt * v * v)
    - span * view.zoom * ((1 - view.tilt) * vAnchor + view.tilt * vAnchor * vAnchor);
  const x = view.sx + (lat - view.lat) * s;
  return { x, y, s };
}

// Depth value used to sort entities far -> near (larger depth = nearer).
export function sortDepth(state, wx, wy) {
  const view = ensureCamView(state);
  return view.axis === 'x' ? wx : wy;
}

// Edge markers for the ball and both goal mouths when they fall outside the
// visible play area — the HUD carries what a tight preset cannot show.
export function offscreenMarkers(state, top, bottom) {
  const markers = [];
  const cy = PITCH.y + PITCH.h / 2;
  const points = [
    { wx: state.ball.x, wy: state.ball.y, label: 'BALL', colour: '#f8fafc' },
    { wx: PITCH.x, wy: cy, label: 'GOAL', colour: '#f5c518' },
    { wx: PITCH.x + PITCH.w, wy: cy, label: 'GOAL', colour: '#14b8a6' },
  ];
  for (const p of points) {
    const q = project(state, p.wx, p.wy);
    if (q.x >= 30 && q.x <= 1250 && q.y >= top + 10 && q.y <= bottom - 10) continue;
    const ex = clamp(q.x, 30, 1250);
    const ey = clamp(q.y, top + 16, bottom - 16);
    markers.push({ x: ex, y: ey, angle: Math.atan2(q.y - ey, q.x - ex), label: p.label, colour: p.colour });
  }
  return markers;
}
