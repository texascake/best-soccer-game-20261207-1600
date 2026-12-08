// MONSOON DERBY — config.js
// One job: every constant, team, formation and player that the match is built from.
// Nothing here reads the network, touches the DOM, or changes at run time.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// HUD top bar, pitch, crowd stands, commentary ticker at the bottom.
export const HUD_H = 62;
export const TICKER_H = 40;
export const PITCH = { x: 96, y: 106, w: 1088, h: 516 };
export const GOAL_HALF = 78; // half-height of the goal mouth, in pitch px
export const GOAL_DEPTH = 26;

export const HALF_SECONDS = 120; // 2 x 2-minute halves
export const TEAM_SIZE = 7;

// Rain: heavy tropical downpour. Puddles slow the ball and spray on slides.
export const RAIN_DROPS = 260;
export const PUDDLES = [
  { x: 0.22, y: 0.30, rx: 74, ry: 20 },
  { x: 0.55, y: 0.62, rx: 92, ry: 24 },
  { x: 0.78, y: 0.22, rx: 66, ry: 18 },
  { x: 0.40, y: 0.82, rx: 58, ry: 16 },
  { x: 0.88, y: 0.68, rx: 70, ry: 19 },
];

export const TEAMS = [
  {
    name: 'LIGHTNING FC',
    short: 'LIGHTNING',
    colour: '#f5c518', // lightning yellow
    trim: '#111111',
    keeperColour: '#ff5a3c',
    players: [
      { num: 1, name: 'A. Bolt', role: 'GK' },
      { num: 2, name: 'D. Storm', role: 'DF' },
      { num: 3, name: 'S. Gale', role: 'DF' },
      { num: 4, name: 'B. Blaze', role: 'DF' },
      { num: 5, name: 'R. Frost', role: 'MF' },
      { num: 6, name: 'F. Reed', role: 'MF' },
      { num: 7, name: 'G. Carter', role: 'FW' },
    ],
  },
  {
    name: 'STORM UNITED',
    short: 'STORM',
    colour: '#14b8a6', // storm teal
    trim: '#f8fafc',
    keeperColour: '#f97316',
    players: [
      { num: 1, name: 'T. Rivers', role: 'GK' },
      { num: 2, name: 'H. Hayes', role: 'DF' },
      { num: 3, name: 'O. Marsh', role: 'DF' },
      { num: 4, name: 'M. Fox', role: 'DF' },
      { num: 5, name: 'J. Cole', role: 'MF' },
      { num: 6, name: 'K. Drake', role: 'MF' },
      { num: 7, name: 'P. Morgan', role: 'FW' },
    ],
  },
];

// Formation spots, as fractions of the pitch from the team's own goal (x) and
// top touchline (y). Each formation holds 1 GK + 6 outfield players.
export const FORMATIONS = [
  {
    name: '2-3-1',
    tag: 'BALANCED',
    short: '2 DF · 3 MF · 1 FW',
    desc: 'Two at the back, three in midfield, one up top. Safe and flexible.',
    spots: [
      [0.05, 0.5], // GK
      [0.24, 0.24], [0.24, 0.76], // DF
      [0.47, 0.2], [0.47, 0.5], [0.47, 0.8], // MF
      [0.74, 0.5], // FW
    ],
  },
  {
    name: '3-2-1',
    tag: 'DEFENSIVE',
    short: '3 DF · 2 MF · 1 FW',
    desc: 'Three defenders sit deep. Hard to break down, fast on the counter.',
    spots: [
      [0.05, 0.5],
      [0.22, 0.18], [0.22, 0.5], [0.22, 0.82],
      [0.48, 0.3], [0.48, 0.7],
      [0.74, 0.5],
    ],
  },
  {
    name: '1-3-2',
    tag: 'ATTACKING',
    short: '1 DF · 3 MF · 2 FW',
    desc: 'One sweeper, three midfielders, two strikers. All-out monsoon attack.',
    spots: [
      [0.05, 0.5],
      [0.2, 0.5],
      [0.46, 0.2], [0.46, 0.5], [0.46, 0.8],
      [0.74, 0.3], [0.74, 0.7],
    ],
  },
];

export const PRESSING = [
  { name: 'LOW BLOCK', desc: 'Sit deep, invite them on, hit on the break.' },
  { name: 'BALANCED', desc: 'Press in midfield, hold the shape.' },
  { name: 'HIGH PRESS', desc: 'Hunt in packs high up the pitch. Drains stamina.' },
];

export const TEMPO = [
  { name: 'PATIENT', desc: 'Keep the ball, wait for the opening.' },
  { name: 'BALANCED', desc: 'Mix it up: short passes, quick breaks.' },
  { name: 'DIRECT', desc: 'Long balls, early shots, chaos in the rain.' },
];

// Player pace / shooting / stamina, per shirt number (same shape for both clubs).
export const PLAYER_SKILL = [
  { pace: 3.1, shoot: 0.55, stamina: 96 }, // GK
  { pace: 3.4, shoot: 0.55, stamina: 92 },
  { pace: 3.5, shoot: 0.58, stamina: 94 },
  { pace: 3.3, shoot: 0.52, stamina: 90 },
  { pace: 3.9, shoot: 0.72, stamina: 88 },
  { pace: 4.0, shoot: 0.76, stamina: 86 },
  { pace: 4.3, shoot: 0.92, stamina: 84 }, // FW
];

export const COMMENTARY_OPENERS = [
  'The rain is hammering down at the Monsoon Arena — floodlights on, puddles everywhere.',
  'LIGHTNING FC in yellow and black, STORM UNITED in teal and white. Seven a side, two halves of two minutes.',
  'A wet ball skids faster than the players expect tonight. First touch will decide everything.',
];

export const COMMENTARY_GOAL = [
  'GOAL! The crowd erupts — umbrellas everywhere in the stands!',
  'GOAL! A thunderbolt through the rain! The keeper had no chance!',
  'GOAL! Pure monsoon football — the wet ball skids in off the post!',
];

export const COMMENTARY_SAVE = [
  'What a save! The keeper flies through the spray and claws it away!',
  'Denied! The keeper dives full stretch and the rain does the rest!',
];

export const COMMENTARY_GENERIC = [
  'The ball skids across a puddle and dies — the rain is a twelfth player tonight.',
  'A crunching slide tackle sprays water ten metres. The crowd loves it.',
  'LIGHTNING recycle possession. The tempo drops, the rain does not.',
  'STORM press high — three shirts around the ball carrier.',
  'A through ball splits the line! The striker is in behind!',
  'The floodlights catch the rain like silver threads over the pitch.',
];
