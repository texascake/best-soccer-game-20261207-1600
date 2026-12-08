// MONSOON DERBY — render.js
// One job: everything the eye sees — pitch, rain, crowd, players, HUD,
// menus, banners and the full-time breakdown. No rules, no sound.

import { VIEW_W, VIEW_H, HUD_H, TICKER_H, PITCH, GOAL_HALF, GOAL_DEPTH, TEAMS, FORMATIONS, PRESSING, TEMPO, PUDDLES } from './config.js';
import { clamp, dist } from './physics.js';
import { clockLabel, minuteLabel } from './match.js';

let ctx = null;
export function setContext(c) { ctx = c; }

// --- small drawing helpers ---------------------------------------------------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(str, x, y, size, colour, align, weight, font) {
  ctx.fillStyle = colour;
  ctx.font = `${weight || 700} ${size}px ${font || 'Arial, sans-serif'}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function shadowText(str, x, y, size, colour, align, weight) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  text(str, x, y, size, colour, align, weight);
  ctx.restore();
}

// --- pitch -------------------------------------------------------------------
function drawPitch(state) {
  const { x, y, w, h } = PITCH;
  // Wet grass: mowing stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d7a37' : '#1a6e31';
    ctx.fillRect(x + (i * w) / 12, y, w / 12 + 1, h);
  }
  // Floodlight glow: soft radial pools of light.
  const glow = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, 60, x + w * 0.5, y + h * 0.5, 720);
  glow.addColorStop(0, 'rgba(255,244,180,0.14)');
  glow.addColorStop(1, 'rgba(255,244,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);
  // Puddles: dark reflective ellipses with a bright rim.
  for (const p of PUDDLES) {
    const px = x + p.x * w;
    const py = y + p.y * h;
    ctx.fillStyle = 'rgba(10,30,45,0.55)';
    ctx.beginPath();
    ctx.ellipse(px, py, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,220,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(px, py, p.rx, p.ry, 0, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
  // Boxes + penalty spots + arcs.
  for (const left of [true, false]) {
    const bx = left ? x : x + w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(left ? x : x + w - 150, y + h / 2 - 120, 150, 240);
    ctx.strokeRect(left ? x : x + w - 62, y + h / 2 - 62, 62, 124);
    ctx.beginPath();
    ctx.arc(bx + dir * 104, y + h / 2, 52, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + dir * 104, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Goals: white frames + net hatch.
  for (const left of [true, false]) {
    const gx = left ? x - GOAL_DEPTH : x + w;
    const gy = y + h / 2 - GOAL_HALF;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(gx, gy, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL_DEPTH * i) / 5, gy);
      ctx.lineTo(gx + (GOAL_DEPTH * i) / 5, gy + GOAL_HALF * 2);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL_HALF * 2 * i) / 7);
      ctx.lineTo(gx + GOAL_DEPTH, gy + (GOAL_HALF * 2 * i) / 7);
      ctx.stroke();
    }
  }
  // Corner flags.
  ctx.fillStyle = '#f5c518';
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrowd(state) {
  for (const c of state.crowd) {
    const bounce = c.excite * (4 + 5 * Math.abs(Math.sin(state.elapsed * 9 + c.ph)));
    const sway = Math.sin(state.elapsed * 2 + c.ph) * 1.5;
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.55 + c.excite * 0.45;
    ctx.fillRect(c.x + sway, c.baseY - bounce, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawRain(state) {
  ctx.strokeStyle = 'rgba(190,215,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of state.rain) {
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x - 4, r.y + r.len);
  }
  ctx.stroke();
  // Splashes where drops hit the pitch.
  ctx.fillStyle = 'rgba(200,225,255,0.25)';
  for (let i = 0; i < state.rain.length; i += 7) {
    const r = state.rain[i];
    if (r.y > PITCH.y && r.y < PITCH.y + PITCH.h && r.y % 47 < 3) {
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 4, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- players & ball ------------------------------------------------------------
function drawPlayers(state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const isControlled = state.players[state.controlled] === p;
    // Slide tackle: stretched body + water spray.
    if (p.sliding > 0) {
      ctx.fillStyle = 'rgba(200,225,255,0.5)';
      for (let i = 0; i < 10; i++) {
        const a = p.tackleDir + (Math.random() - 0.5) * 1.2;
        const d = 12 + Math.random() * 26;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 2 + Math.random() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring.
    if (isControlled && state.screen === 'playing') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26);
      ctx.lineTo(p.x - 6, p.y - 34);
      ctx.lineTo(p.x + 6, p.y - 34);
      ctx.closePath();
      ctx.fill();
    }
    // Body: kit colour, trim ring, number.
    const bodyR = p.role === 'GK' ? 13 : 12;
    ctx.fillStyle = p.role === 'GK' ? team.keeperColour : team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, bodyR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(String(p.num), p.x, p.y + 0.5, 11, p.role === 'GK' ? '#ffffff' : '#111111', 'center', 800);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * 16, p.y + Math.sin(p.facing) * 16);
    ctx.stroke();
    // Diving keeper: stretched pose.
    if (p.diving > 0) {
      ctx.strokeStyle = team.keeperColour;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (state.ball.y > p.y ? 0 : 0), p.y + (state.ball.y > p.y ? 22 : -22));
      ctx.stroke();
    }
    // Stamina arc under the controlled player.
    if (isControlled && state.screen === 'playing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.stamina > 35 ? '#4ade80' : '#ff5a3c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(state) {
  const b = state.ball;
  // Shadow on the ground (shrinks as the ball rises).
  const shScale = Math.max(0.4, 1 - b.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 8, 7 * shScale, 3 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(b.x, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(b.x - 1.5, by - 1, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 2.5, by + 2, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

// --- HUD -----------------------------------------------------------------------
function drawScoreboard(state) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  // Centre score bug.
  const cx = VIEW_W / 2;
  ctx.fillStyle = '#111827';
  rr(cx - 260, 8, 520, 46, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text('KILAT FC', cx - 250, 31, 17, '#f5c518', 'left', 800);
  text('BADAI UTD', cx + 250, 31, 17, '#14b8a6', 'right', 800);
  text(`${state.score[0]} — ${state.score[1]}`, cx, 31, 26, '#ffffff', 'center', 900);
  text(state.half === 1 ? '1ST HALF' : '2ND HALF', cx - 128, 31, 12, '#9ca3af', 'center', 700);
  text(clockLabel(state), cx + 128, 31, 15, '#ffffff', 'center', 800);
  // Match clock label + rain tag on the left.
  text('MONSOON DERBY', 24, 22, 15, '#ffffff', 'left', 900);
  text('7v7 · HEAVY RAIN · FLOODLIT NIGHT', 24, 44, 11, '#93c5fd', 'left', 700);
  // xG chip on the right.
  const xg0 = state.stats.xg[0].toFixed(2);
  const xg1 = state.stats.xg[1].toFixed(2);
  text(`xG  ${xg0} — ${xg1}`, VIEW_W - 24, 22, 14, '#e5e7eb', 'right', 700);
  text(`SHOTS ${state.stats.shots[0]} — ${state.stats.shots[1]}`, VIEW_W - 24, 44, 11, '#9ca3af', 'right', 700);
}

function drawTacticsPanel(state) {
  const x = 14;
  const y = HUD_H + 14;
  const w = 196;
  ctx.fillStyle = 'rgba(8,18,32,0.82)';
  rr(x, y, w, 208, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text('TACTICS — KILAT FC', x + 12, y + 18, 12, '#f5c518', 'left', 800);
  text(`FORMATION  ${FORMATIONS[state.formations[0]].name}`, x + 12, y + 42, 12, '#ffffff', 'left', 700);
  text(`PRESSING  ${PRESSING[state.tactics[0].pressing].name}`, x + 12, y + 62, 12, '#ffffff', 'left', 700);
  text(`TEMPO  ${TEMPO[state.tactics[0].tempo].name}`, x + 12, y + 82, 12, '#ffffff', 'left', 700);
  // Stamina bars: controlled player + team average.
  const ctrl = state.players[state.controlled];
  text('STAMINA', x + 12, y + 108, 11, '#9ca3af', 'left', 800);
  if (ctrl) {
    text(`${ctrl.name}  #${ctrl.num}`, x + 12, y + 126, 11, '#ffffff', 'left', 700);
    bar(x + 12, y + 136, 172, 8, ctrl.stamina / 100, ctrl.stamina > 35 ? '#4ade80' : '#ff5a3c');
    text(`TEAM AVG  ${Math.round(avgStamina(state, 0))}%`, x + 12, y + 158, 11, '#ffffff', 'left', 700);
    bar(x + 12, y + 168, 172, 8, avgStamina(state, 0) / 100, '#4ade80');
    text(`BADAI AVG  ${Math.round(avgStamina(state, 1))}%`, x + 12, y + 190, 11, '#9ca3af', 'left', 700);
    bar(x + 12, y + 198, 172, 6, avgStamina(state, 1) / 100, '#14b8a6');
  }
}

function avgStamina(state, team) {
  const ps = state.players.filter((p) => p.team === team);
  if (!ps.length) return 0;
  return ps.reduce((s, p) => s + p.stamina, 0) / ps.length;
}

function bar(x, y, w, h, frac, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rr(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    rr(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }
}

function drawPowerMeter(state) {
  if (!state.charging) return;
  const p = state.players[state.controlled];
  if (!p) return;
  const w = 120;
  const x = p.x - w / 2;
  const y = p.y - 52;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  rr(x - 4, y - 4, w + 8, 22, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#f5c518');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * state.power, 14);
  text(`SHOT POWER ${Math.round(state.power * 100)}%`, x + w / 2, y - 12, 11, '#ffffff', 'center', 800);
}

function drawXGChip(state) {
  if (!state.lastXG) return;
  const x = VIEW_W - 214;
  const y = HUD_H + 14;
  ctx.fillStyle = 'rgba(8,18,32,0.82)';
  rr(x, y, 200, 52, 10);
  ctx.fill();
  text('LAST SHOT — xG', x + 12, y + 16, 11, '#9ca3af', 'left', 800);
  text(`${state.lastXG.value.toFixed(2)}  ·  ${state.lastXG.minute}'`, x + 12, y + 36, 16, '#f5c518', 'left', 800);
}

function drawBanner(state) {
  if (!state.banner) return;
  const b = state.banner;
  const alpha = clamp(b.t / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  const scale = 1 + (2.2 - Math.min(2.2, b.t)) * 0.06;
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(scale, scale);
  shadowText(b.text, 0, 0, 84, b.colour, 'center', 900);
  if (b.sub) shadowText(b.sub, 0, 58, 20, '#ffffff', 'center', 700);
  ctx.restore();
}

function drawTicker(state) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, VIEW_H - TICKER_H, VIEW_W, TICKER_H);
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(0, VIEW_H - TICKER_H, VIEW_W, 2);
  const line = state.commentary[state.commentary.length - 1] || '';
  text('LIVE', 18, VIEW_H - TICKER_H / 2, 13, '#f5c518', 'left', 800);
  text(line, 62, VIEW_H - TICKER_H / 2 + 1, 14, '#e5e7eb', 'left', 600);
  text('WASD move · SPACE hold = shoot · X pass · SHIFT sprint · S slide · CLICK pass/shoot', VIEW_W - 16, VIEW_H - TICKER_H / 2 + 1, 11, '#6b7280', 'right', 600);
}

// --- menu ----------------------------------------------------------------------
export function menuButtons(state) {
  const btns = [];
  // Formation cards.
  for (let i = 0; i < 3; i++) {
    btns.push({ id: `formation-${i}`, x: 300 + i * 232, y: 452, w: 212, h: 74 });
  }
  for (let i = 0; i < 3; i++) {
    btns.push({ id: `pressing-${i}`, x: 300 + i * 232, y: 548, w: 212, h: 34 });
  }
  btns.push({ id: 'kickoff', x: 490, y: 606, w: 300, h: 54 });
  btns.push({ id: 'team-0', x: 300, y: 330, w: 320, h: 100 });
  btns.push({ id: 'team-1', x: 660, y: 330, w: 320, h: 100 });
  return btns;
}

function drawMenu(state) {
  // Night sky + rain behind the menu.
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawRain(state);
  // Floodlight beams.
  const beam = ctx.createLinearGradient(0, 0, 0, 260);
  beam.addColorStop(0, 'rgba(255,244,180,0.20)');
  beam.addColorStop(1, 'rgba(255,244,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(180, 0); ctx.lineTo(420, 0); ctx.lineTo(700, 260); ctx.lineTo(60, 260);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(860, 0); ctx.lineTo(1100, 0); ctx.lineTo(1220, 260); ctx.lineTo(580, 260);
  ctx.closePath(); ctx.fill();

  shadowText('MONSOON DERBY', VIEW_W / 2, 96, 64, '#f5c518', 'center', 900);
  shadowText('7v7 TROPICAL STORM SOCCER', VIEW_W / 2, 152, 24, '#ffffff', 'center', 800);
  text('A night match under floodlights, in heavy tropical rain. Wet ball. Wet boots. No excuses.', VIEW_W / 2, 186, 15, '#93c5fd', 'center', 600);

  // Headline numbers — the depth, printed loud.
  const nums = ['7v7', '3 FORMATIONS', '14 PLAYERS', '2 × 2 MIN', 'HEAVY RAIN'];
  let nx = VIEW_W / 2 - (nums.length * 150) / 2;
  for (const n of nums) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(nx, 214, 140, 44, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,197,24,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(n, nx + 70, 237, 15, '#f5c518', 'center', 800);
    nx += 150;
  }

  // Team cards.
  for (let t = 0; t < 2; t++) {
    const team = TEAMS[t];
    const x = 300 + t * 360;
    const y = 330;
    const selected = state.userTeam === t;
    ctx.fillStyle = selected ? 'rgba(245,197,24,0.14)' : 'rgba(255,255,255,0.06)';
    rr(x, y, 320, 100, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f5c518' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(x + 34, y + 50, 22, 0, Math.PI * 2);
    ctx.fill();
    text('7', x + 34, y + 51, 16, '#111111', 'center', 900);
    text(team.name, x + 68, y + 36, 20, '#ffffff', 'left', 800);
    text(selected ? '★ YOUR TEAM — click to switch' : 'Click to play as this team', x + 68, y + 62, 12, selected ? '#f5c518' : '#9ca3af', 'left', 700);
    text(`Formation ${FORMATIONS[state.formations[t]].name}`, x + 68, y + 84, 12, '#9ca3af', 'left', 600);
  }

  // Formation cards.
  text('PICK YOUR SHAPE', VIEW_W / 2, 442, 13, '#9ca3af', 'center', 800);
  for (let i = 0; i < 3; i++) {
    const f = FORMATIONS[i];
    const x = 300 + i * 232;
    const y = 452;
    const selected = state.formations[state.userTeam] === i;
    ctx.fillStyle = selected ? 'rgba(245,197,24,0.16)' : 'rgba(255,255,255,0.06)';
    rr(x, y, 212, 74, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f5c518' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    text(f.name, x + 106, y + 20, 20, '#ffffff', 'center', 900);
    text(f.tag, x + 106, y + 44, 11, '#f5c518', 'center', 800);
    text(f.short, x + 106, y + 62, 11, '#9ca3af', 'center', 600);
  }
  // Pressing row.
  for (let i = 0; i < 3; i++) {
    const x = 300 + i * 232;
    const y = 548;
    const selected = state.tactics[state.userTeam].pressing === i;
    ctx.fillStyle = selected ? 'rgba(20,184,166,0.25)' : 'rgba(255,255,255,0.06)';
    rr(x, y, 212, 34, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#14b8a6' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    text(`PRESSING: ${PRESSING[i].name}`, x + 106, y + 18, 11, selected ? '#ffffff' : '#9ca3af', 'center', 800);
  }
  // Kick off.
  ctx.fillStyle = '#f5c518';
  rr(490, 606, 300, 54, 12);
  ctx.fill();
  text('KICK OFF', 640, 634, 22, '#111111', 'center', 900);
  text('WASD / arrows move · SPACE hold to shoot · X pass · SHIFT sprint · S slide tackle · CLICK pass or shoot', VIEW_W / 2, 686, 12, '#6b7280', 'center', 600);
}

// --- half-time -------------------------------------------------------------------
function drawHalftime(state) {
  drawPitch(state);
  drawPlayers(state);
  ctx.fillStyle = 'rgba(6,12,24,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  shadowText('HALF-TIME', VIEW_W / 2, 150, 56, '#f5c518', 'center', 900);
  text(`${TEAMS[0].name} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].name}`, VIEW_W / 2, 210, 24, '#ffffff', 'center', 800);
  text('Change your shape for the second half — then press ENTER to restart.', VIEW_W / 2, 250, 15, '#93c5fd', 'center', 600);
  for (let i = 0; i < 3; i++) {
    const f = FORMATIONS[i];
    const x = 300 + i * 232;
    const y = 300;
    const selected = state.formations[state.userTeam] === i;
    ctx.fillStyle = selected ? 'rgba(245,197,24,0.18)' : 'rgba(255,255,255,0.06)';
    rr(x, y, 212, 96, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f5c518' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    text(f.name, x + 106, y + 26, 22, '#ffffff', 'center', 900);
    text(f.tag, x + 106, y + 54, 12, '#f5c518', 'center', 800);
    text(f.short, x + 106, y + 78, 11, '#9ca3af', 'center', 600);
  }
  // Half-time stats strip.
  text(`SHOTS  ${state.stats.shots[0]} — ${state.stats.shots[1]}     xG  ${state.stats.xg[0].toFixed(2)} — ${state.stats.xg[1].toFixed(2)}     PASSES  ${state.stats.passes[0]} — ${state.stats.passes[1]}`, VIEW_W / 2, 460, 16, '#e5e7eb', 'center', 700);
  text('Press ENTER to start the second half', VIEW_W / 2, 520, 15, '#f5c518', 'center', 800);
}

// --- full-time ---------------------------------------------------------------------
function drawFulltime(state) {
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawRain(state);
  const winner = state.score[0] > state.score[1] ? 0 : state.score[0] < state.score[1] ? 1 : -1;
  shadowText('FULL-TIME', VIEW_W / 2, 84, 52, '#f5c518', 'center', 900);
  const result = winner === -1 ? 'A RAIN-SOAKED DRAW' : `${TEAMS[winner].name} WIN THE MONSOON DERBY`;
  text(result, VIEW_W / 2, 132, 20, '#ffffff', 'center', 800);
  text(`${TEAMS[0].name}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1].name}`, VIEW_W / 2, 176, 30, '#ffffff', 'center', 900);

  // Match breakdown table.
  const x = 180;
  const y = 214;
  const w = 500;
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  rr(x, y, w, 300, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();
  text('MATCH BREAKDOWN', x + 20, y + 26, 14, '#f5c518', 'left', 800);
  const rows = [
    ['SHOTS', state.stats.shots[0], state.stats.shots[1]],
    ['SHOTS ON TARGET', state.stats.onTarget[0], state.stats.onTarget[1]],
    ['EXPECTED GOALS (xG)', state.stats.xg[0].toFixed(2), state.stats.xg[1].toFixed(2)],
    ['PASSES', state.stats.passes[0], state.stats.passes[1]],
    ['TACKLES WON', state.stats.tackles[0], state.stats.tackles[1]],
    ['FOULS', state.stats.fouls[0], state.stats.fouls[1]],
    ['SAVES', state.stats.saves[0], state.stats.saves[1]],
    ['POSSESSION', `${possPct(state, 0)}%`, `${possPct(state, 1)}%`],
  ];
  rows.forEach((r, i) => {
    const ry = y + 56 + i * 30;
    text(r[0], x + 20, ry, 13, '#9ca3af', 'left', 700);
    text(String(r[1]), x + w / 2 - 30, ry, 14, '#f5c518', 'center', 800);
    text(String(r[2]), x + w / 2 + 90, ry, 14, '#14b8a6', 'center', 800);
  });
  // Shot log (xG per shot).

  // MOTM card.
  const mx = 720;
  const my = 214;
  const mw = 380;
  ctx.fillStyle = 'rgba(245,197,24,0.12)';
  rr(mx, my, mw, 300, 12);
  ctx.fill();
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 2;
  ctx.stroke();
  text('★ MAN OF THE MATCH ★', mx + mw / 2, my + 30, 15, '#f5c518', 'center', 800);
  const m = state.motm;
  if (m) {
    const team = TEAMS[m.team];
    ctx.fillStyle = m.role === 'GK' ? team.keeperColour : team.colour;
    ctx.beginPath();
    ctx.arc(mx + mw / 2, my + 96, 34, 0, Math.PI * 2);
    ctx.fill();
    text(String(m.num), mx + mw / 2, my + 97, 26, '#111111', 'center', 900);
    text(m.name, mx + mw / 2, my + 152, 22, '#ffffff', 'center', 800);
    text(`${team.name}  ·  ${m.role}`, mx + mw / 2, my + 180, 13, '#9ca3af', 'center', 700);
    text(`GOALS ${m.goals}   SHOTS ${m.shots}   PASSES ${m.passes}   TACKLES ${m.tackles}`, mx + mw / 2, my + 214, 13, '#e5e7eb', 'center', 700);
    text(`RATING ${m.rating.toFixed(1)} / 10`, mx + mw / 2, my + 246, 16, '#f5c518', 'center', 800);
  }
  text('Press ENTER for a rematch — same rain, same floodlights.', VIEW_W / 2, 580, 15, '#93c5fd', 'center', 700);
  text('MONSOON DERBY · KILAT FC vs BADAI UNITED · 7v7 · 2 × 2 MIN · HEAVY RAIN', VIEW_W / 2, 616, 12, '#6b7280', 'center', 600);
}

function possPct(state, team) {
  const total = state.stats.possession[0] + state.stats.possession[1];
  if (total < 1) return 50;
  return Math.round((state.stats.possession[team] / total) * 100);
}

// --- top-level draw ------------------------------------------------------------------
export function draw(state) {
  if (!ctx) return;
  if (state.screen === 'menu') {
    drawMenu(state);
    return;
  }
  if (state.screen === 'fulltime') {
    drawFulltime(state);
    return;
  }
  // Shared match view: stands, pitch, players, ball, rain.
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(state);
  drawPitch(state);
  drawPlayers(state);
  drawBall(state);
  drawRain(state);
  drawScoreboard(state);
  drawTacticsPanel(state);
  drawPowerMeter(state);
  drawXGChip(state);
  drawBanner(state);
  drawTicker(state);
  if (state.screen === 'halftime') drawHalftime(state);
}
