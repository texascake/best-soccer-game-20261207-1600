// MONSOON DERBY — input.js
// One job: keyboard and mouse state, with edge detection (pressed this frame).
// The game reads this; nothing here knows about soccer rules.

const keys = new Set();
const pressed = new Set();
const mouse = { x: 0, y: 0, clicked: false, down: false };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'shoot', KeyZ: 'shoot',
  KeyX: 'pass',
  KeyC: 'camera', // C cycles the broadcast camera (camera.js)
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyM: 'mute',
  Enter: 'enter',
  Escape: 'escape',
};

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    if (!keys.has(name)) pressed.add(name);
    keys.add(name);
    // KeyS doubles as the slide tackle (brief: S = slide). Edge only.
    if (e.code === 'KeyS' && !pressed.has('tackle')) pressed.add('tackle');
    if (name === 'shoot' || name === 'up' || name === 'down' || name === 'left' || name === 'right' || name === 'pass') {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) keys.delete(name);
  });
  // Slide tackle is KeyS in the brief, but S is also "down" on WASD.
  // Resolve it in match.js: tackle fires only when S is tapped while the
  // ball is loose or an opponent has it, never while dribbling.
  window.addEventListener('blur', () => { keys.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  // Touch: tap = click toward that point.
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    mouse.x = (t.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (t.clientY - r.top) * (canvas.height / r.height);
    mouse.clicked = true;
    e.preventDefault();
  }, { passive: false });
}

export function isDown(name) { return keys.has(name); }
export function wasPressed(name) { return pressed.has(name); }
export function mouseState() { return mouse; }
export function mouseClicked() { return mouse.clicked; }
// Swallow a click the UI already used (camera panel), so the match never
// reads it as a pass or a shot.
export function consumeClick() { mouse.clicked = false; }

// Call once at the end of every frame: edges live for exactly one frame.
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
}

// Movement axis from WASD / arrows, normalised.
export function moveAxis() {
  let x = 0;
  let y = 0;
  if (isDown('left')) x -= 1;
  if (isDown('right')) x += 1;
  if (isDown('up')) y -= 1;
  if (isDown('down')) y += 1;
  if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
  return { x, y };
}
