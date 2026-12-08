// Monsoon Derby — game data (v2 rewrite).
// 7v7 tropical storm soccer: two teams, three shapes, heavy rain.
// All positions are fractions of the pitch (0..1) unless noted.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 64;
export const TICKER_H = 30;

// The pitch, in world units. Goals sit on the left (x) and right (x + w)
// touchlines; the centre spot is (640, 364).
export const PITCH = {
  x: 96,
  y: 106,
  w: 1088,
  h: 516,
  corners: [
    [96, 106],
    [1184, 106],
    [1184, 622],
    [96, 622],
  ],
};
export const GOAL_HALF = 64;
// Shallow net (v6): the goal must read as ON the goal line, not jutting
// out into the stands. 30 was a deep box floating outside the pitch;
// 12 is a real net depth (~1.2 m) that sits on the line.
export const GOAL_DEPTH = 12;

export const HALF_SECONDS = 120;
export const TEAM_SIZE = 7;
export const MATCH = { halves: 2, halfSeconds: 120, totalSeconds: 240 };

// Base skill table by role. Match ratings are jittered around 6.0-6.8
// at kick-off; these are the reference points the labels are built from.
export const PLAYER_SKILL = { GK: 6.2, DF: 6.3, MF: 6.5, FW: 6.4 };

export const TEAMS = [
  {
    name: 'LIGHTNING FC',
    short: 'LIGHTNING',
    colour: '#f5c518',
    keeperColour: '#f97316',
    players: [
      { name: 'D. Storm', num: 1, role: 'GK', rating: 6.5 },
      { name: 'B. Blaze', num: 2, role: 'DF', rating: 6.5 },
      { name: 'M. Fox', num: 3, role: 'DF', rating: 6.0 },
      { name: 'J. Cole', num: 4, role: 'MF', rating: 6.7 },
      { name: 'R. Frost', num: 5, role: 'MF', rating: 6.5 },
      { name: 'K. Drake', num: 6, role: 'MF', rating: 6.5 },
      { name: 'G. Carter', num: 7, role: 'FW', rating: 6.2 },
    ],
  },
  {
    name: 'STORM UNITED',
    short: 'STORM',
    colour: '#14b8a6',
    keeperColour: '#fb7185',
    players: [
      { name: 'T. Rivers', num: 1, role: 'GK', rating: 6.2 },
      { name: 'H. Hayes', num: 2, role: 'DF', rating: 6.2 },
      { name: 'O. Marsh', num: 3, role: 'DF', rating: 6.5 },
      { name: 'F. Reed', num: 4, role: 'MF', rating: 6.1 },
      { name: 'S. Gale', num: 5, role: 'MF', rating: 6.5 },
      { name: 'A. Bolt', num: 6, role: 'MF', rating: 6.0 },
      { name: 'R. Tempest', num: 7, role: 'FW', rating: 6.3 },
    ],
  },
];

// Shapes. spots[0] is the keeper, then defenders, midfielders, forward.
// The away side mirrors the shape horizontally.
export const FORMATIONS = [
  {
    name: '2-3-1',
    short: '2 DF · 3 MF · 1 FW',
    tag: 'BALANCED',
    line: '2 DF · 3 MF · 1 FW',
    spots: [
      [0.05, 0.5],
      [0.24, 0.24],
      [0.24, 0.76],
      [0.47, 0.2],
      [0.47, 0.5],
      [0.47, 0.8],
      [0.74, 0.5],
    ],
  },
  {
    name: '3-2-1',
    short: '3 DF · 2 MF · 1 FW',
    tag: 'DEFENSIVE',
    line: '3 DF · 2 MF · 1 FW',
    spots: [
      [0.05, 0.5],
      [0.24, 0.2],
      [0.24, 0.5],
      [0.24, 0.8],
      [0.5, 0.3],
      [0.5, 0.7],
      [0.76, 0.5],
    ],
  },
  {
    name: '1-3-2',
    short: '1 DF · 3 MF · 2 FW',
    tag: 'ATTACKING',
    line: '1 DF · 3 MF · 2 FW',
    spots: [
      [0.05, 0.5],
      [0.26, 0.5],
      [0.48, 0.2],
      [0.48, 0.5],
      [0.48, 0.8],
      [0.74, 0.3],
      [0.74, 0.7],
    ],
  },
];

export const PRESSING = [
  { name: 'LOW BLOCK' },
  { name: 'BALANCED' },
  { name: 'HIGH PRESS' },
];

export const TEMPO = [
  { name: 'SLOW' },
  { name: 'BALANCED' },
  { name: 'QUICK' },
];

// Standing water on the pitch, in world units. The ball skids and
// slows through these, and the render draws them as dark ellipses.
export const PUDDLES = [
  { x: 300, y: 205, rx: 72, ry: 26 },
  { x: 860, y: 455, rx: 92, ry: 30 },
  { x: 610, y: 305, rx: 58, ry: 22 },
  { x: 1050, y: 225, rx: 76, ry: 26 },
  { x: 450, y: 520, rx: 82, ry: 28 },
];

export const RAIN_DROPS = 200;

// Match commentary. All English, written for a wet night derby.
export const COMMENTARY_OPENERS = [
  'Rain hammers down on the Monsoon Arena — floodlights on, puddles everywhere, and the derby is under way.',
  'A night match under floodlights, in heavy tropical rain. Wet ball, wet boots, no excuses.',
  'The crowd is under umbrellas and the pitch is under water. Welcome to the Monsoon Derby.',
  'Seven against seven, two minutes a half, one storm. Kick-off in the rain.',
];

export const COMMENTARY_GENERIC = [
  'LIGHTNING recycle possession. The tempo drops, the rain does not.',
  'STORM press high and the ball squirts loose in a puddle.',
  'A slide tackle sends up a sheet of spray — the crowd loves it.',
  'The keeper gathers a skidding ball at the second attempt.',
  'Rain on the lens, rain on the turf, and neither side slowing down.',
  'LIGHTNING work it wide. The cross hangs in the wet air.',
  'A heavy touch in the mud and STORM win it back.',
  'The floodlights catch the spray as the ball fizzes across the turf.',
];

export const COMMENTARY_GOAL = [
  'GOAL! The crowd erupts — umbrellas everywhere in the stands!',
  'GOAL! A finish through the rain and the net bulges!',
  'GOAL! The derby turns on a wet, skidding strike!',
  'GOAL! The keeper had no chance — top corner, through the storm!',
];

export const COMMENTARY_SAVE = [
  'What a save! The keeper tips it over in the downpour.',
  'Saved! A strong hand in the wet keeps it out.',
  'The keeper smothers it at the second attempt.',
  'Off the line! Cleared through the spray.',
];
