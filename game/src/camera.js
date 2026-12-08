// Monsoon Derby — cameras (v2 rewrite).
// Twelve presets over one pseudo-perspective projection. The pitch is
// viewed from the side: world x runs along the pitch, world y across it.
// A camera view is { axis, tilt, zoom, depth, lat, sx, sy }:
//   axis  — which world axis is "depth" (perspective runs along it)
//   depth — world coordinate of the anchor along the depth axis
//   lat   — world coordinate of the anchor across the pitch
//   sx,sy — screen position the anchor maps to
//   tilt  — perspective strength; zoom — base scale.
// Projection: f = 1 + tilt * d / half, fy = 1 + (tilt / 2) * d / half,
// where d is the signed distance from the anchor along the depth axis.

import { PITCH, VIEW_W, VIEW_H, HUD_H, TICKER_H } from './config.js';
import { clamp, lerp } from './physics.js';

export const CAMERAS = [
  { name: 'Broadcast', short: 'BROADCAST', axis: 'y', tilt: 0.42, zoom: 0.70, sy: 400, anchor: 'ball', desc: 'The classic wide view' },
  { name: 'Sideline Low', short: 'SIDELINE', axis: 'y', tilt: 0.55, zoom: 0.81, sy: 280, anchor: 'ball', desc: 'Low and tight on the touchline' },
  { name: 'Behind Goal', short: 'BEHIND GOAL', axis: 'x', tilt: 0.50, zoom: 1.05, sy: 350, anchor: 'goal', desc: 'Straight down the barrel' },
  { name: 'Tactical Wide', short: 'TACTICAL', axis: 'y', tilt: 0.28, zoom: 0.62, sy: 360, anchor: 'ball', desc: 'Whole pitch, read the shape' },
  { name: 'Close-Up Follow', short: 'CLOSE-UP', axis: 'y', tilt: 0.50, zoom: 1.65, sy: 430, anchor: 'controlled', desc: 'Glued to your player' },
  { name: 'End-to-End', short: 'END-TO-END', axis: 'x', tilt: 0.60, zoom: 0.55, sy: 380, anchor: 'ball', desc: 'The full length of the storm' },
  { name: 'Corner Cam', short: 'CORNER', axis: 'y', tilt: 0.58, zoom: 1.35, sy: 430, anchor: 'corner', desc: 'From the corner flag' },
  { name: 'Keeper Cam', short: 'KEEPER', axis: 'x', tilt: 0.50, zoom: 1.30, sy: 410, anchor: 'keeper', desc: 'Through the keeper’s eyes' },
  { name: 'Replay Cam', short: 'REPLAY', axis: 'x', tilt: 0.50, zoom: 2.05, sy: 400, anchor: 'goal', desc: 'Goal cam — every finish, up close' },
  { name: 'Aerial Low', short: 'AERIAL', axis: 'y', tilt: 0.16, zoom: 0.80, sy: 360, anchor: 'ball', desc: 'High above the rain' },
  { name: 'Dugout', short: 'DUGOUT', axis: 'y', tilt: 0.52, zoom: 1.15, sy: 450, anchor: 'dugout', desc: 'From the bench' },
  { name: 'Crowd Cam', short: 'CROWD', axis: 'y', tilt: 0.34, zoom: 0.72, sy: 330, anchor: 'ball', desc: 'Among the umbrellas' },
];

// The view most recently built by ensureCamView; worldFrom() reads it.
let current = null;

function anchorPoint(state, preset) {
  // Staging override (set by presetGoal): a fixed anchor, independent of
  // the preset's own anchor rule.
  if (state.camAnchor) return state.camAnchor;
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const ball = state.ball || { x: cx, y: cy };
  switch (preset.anchor) {
    case 'controlled': {
      const p = state.players && state.players[state.controlled];
      return p ? { x: p.x, y: p.y } : { x: ball.x, y: ball.y };
    }
    case 'keeper': {
      const k = state.players && state.players.find((p) => p.team === 1 && p.role === 'GK');
      return k ? { x: k.x, y: k.y } : { x: PITCH.x + PITCH.w - 54, y: cy };
    }
    case 'corner':
      return { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h };
    case 'goal':
      // Frame the ball and the goal it is heading for: midway between
      // the ball and the right-hand goal mouth.
      return { x: (ball.x + PITCH.x + PITCH.w) / 2, y: cy };
    case 'dugout':
      return { x: cx, y: PITCH.y + PITCH.h - 12 };
    case 'ball':
    default:
      return { x: ball.x, y: ball.y };
  }
}

function viewTargets(state, preset) {
  const a = anchorPoint(state, preset);
  const depth = preset.axis === 'x' ? a.x : a.y;
  const lat = preset.axis === 'x' ? a.y : a.x;
  return {
    axis: preset.axis,
    tilt: preset.tilt,
    zoom: preset.zoom,
    depth,
    lat,
    sx: VIEW_W / 2,
    sy: preset.sy,
  };
}

// Build (or rebuild after a camera switch) the live view for the
// state's current camera. Cheap and idempotent; the render calls it
// for every frame.
export function ensureCamView(state) {
  const preset = CAMERAS[clamp(state.cam || 0, 0, CAMERAS.length - 1)];
  if (!state.camView || state.camView.cam !== state.cam) {
    const t = viewTargets(state, preset);
    state.camView = { ...t, cam: state.cam };
  }
  current = state.camView;
  return state.camView;
}

// Ease the live view toward its preset targets and the moving anchor.
// dt seconds since the last frame; safe to call with no dt.
export function updateCamera(state, dt) {
  const step = typeof dt === 'number' && dt > 0 && dt < 1 ? dt : 0.016;
  const view = ensureCamView(state);
  const preset = CAMERAS[clamp(state.cam || 0, 0, CAMERAS.length - 1)];
  const t = viewTargets(state, preset);
  const k = 1 - Math.exp(-3.5 * step);
  view.axis = t.axis;
  view.tilt = preset.tilt;
  view.zoom = preset.zoom;
  view.sx = VIEW_W / 2;
  view.sy = preset.sy;
  view.depth = lerp(view.depth, t.depth, k);
  view.lat = lerp(view.lat, t.lat, k);
  current = view;
  return view;
}

export function setCamera(state, index, announce) {
  const i = clamp(Math.round(index), 0, CAMERAS.length - 1);
  state.cam = i;
  state.camView = null;
  ensureCamView(state);
  if (announce) {
    state.camToast = presetLabel(state);
    state.camToastTag = CAMERAS[i].tag;
    state.camToastT = 2.4;
  }
  return state.cam;
}

export function cycleCamera(state) {
  return setCamera(state, ((state.cam || 0) + 1) % CAMERAS.length, true);
}

export function presetLabel(state) {
  const i = clamp(state.cam || 0, 0, CAMERAS.length - 1);
  return `${i + 1} · ${CAMERAS[i].name.toUpperCase()}`;
}

// Map a pitch point to screen pixels. Returns { x, y, s } where s is
// the perspective scale at that depth (for sizing players and the ball).
export function project(state, x, y) {
  const v = ensureCamView(state);
  const along = v.axis === 'x' ? x : y;
  const across = v.axis === 'x' ? y : x;
  const half = v.axis === 'x' ? PITCH.w / 2 : PITCH.h / 2;
  const d = along - v.depth;
  const f = Math.max(0.12, 1 + (v.tilt * d) / half);
  const fy = Math.max(0.12, 1 + ((v.tilt / 2) * d) / half);
  return {
    x: v.sx + (across - v.lat) * v.zoom * f,
    y: v.sy + d * v.zoom * fy,
    s: v.zoom * f,
  };
}

// World point on the pitch plane: `coord` is the world coordinate
// along the other axis, and t is the fraction along `axis` (t = 1 far
// edge, t = 0 near edge; just outside [0, 1] is the stands, where the
// crowd stands). Returned as an object with .x/.y and [0]/[1], so
// callers can use whichever form they expect.
export function worldFrom(axis, coord, t) {
  let x, y;
  if (axis === 'y') {
    x = coord;
    y = PITCH.y + (1 - t) * PITCH.h;
  } else {
    x = PITCH.x + (1 - t) * PITCH.w;
    y = coord;
  }
  return { x, y, 0: x, 1: y };
}

// Depth key for one pitch point: its projected screen height. The
// render sorts entities by this (far/top first, near last).
export function sortDepth(state, x, y) {
  try {
    return project(state, x, y).y;
  } catch (e) {
    return y;
  }
}

// Markers for the ball and players currently outside the frame, so the
// render can point at them from the screen edge.
export function offscreenMarkers(state, top, bottom) {
  // Edge indicators for the ball/players outside the play area: the
  // strip between the HUD (top) and the ticker (bottom). Callers pass
  // top = HUD_H and bottom = VIEW_H - TICKER_H.
  const topY = typeof top === 'number' ? top : HUD_H;
  const botY = typeof bottom === 'number' ? bottom : VIEW_H - TICKER_H;
  const margin = 24;
  const out = [];
  const items = [];
  if (state.ball) items.push({ x: state.ball.x, y: state.ball.y, label: 'BALL' });
  for (const p of state.players || []) items.push({ x: p.x, y: p.y, label: p.name });
  for (const it of items) {
    let s;
    try {
      s = project(state, it.x, it.y);
    } catch (e) {
      continue;
    }
    if (s.x >= -margin && s.x <= VIEW_W + margin && s.y >= topY - margin && s.y <= botY + margin) continue;
    let side = 'left';
    if (s.x > VIEW_W + margin) side = 'right';
    else if (s.y < topY - margin) side = 'top';
    else if (s.y > botY + margin) side = 'bottom';
    out.push({
      x: clamp(s.x, 16, VIEW_W - 16),
      y: clamp(s.y, topY + 8, botY - 8),
      side,
      label: it.label,
    });
  }
  return out;
}
