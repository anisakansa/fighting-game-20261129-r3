// input.js — keyboard and mouse input.
// One job: turn raw keys and clicks into per-fighter intents the game loop
// reads once a frame. P1 plays on the left hand, P2 on the arrows; the mouse
// only starts the fight and rematches. No input is read from the network.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], block: ['KeyS'],
  jab: ['KeyF'], kick: ['KeyV'], heavy: ['KeyG'], projectile: ['KeyH'], special: ['KeyJ'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], block: ['ArrowDown'],
  jab: ['Comma', 'Digit1'], kick: ['Digit2'], heavy: ['Period', 'Digit3'], projectile: ['Slash'], special: ['ShiftRight'],
};

export function createInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!input.held.has(e.code)) input.pressed.add(e.code);
    input.held.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  window.addEventListener('blur', () => { input.held.clear(); });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
  });
}

function anyHeld(input, codes) {
  return codes.some((c) => input.held.has(c));
}
function anyPressed(input, codes) {
  return codes.some((c) => input.pressed.has(c));
}

// Intent for one fighter this frame: held directions plus edge-triggered attacks.
export function fighterIntent(input, keys) {
  return {
    left: anyHeld(input, keys.left),
    right: anyHeld(input, keys.right),
    jump: anyPressed(input, keys.jump),
    // Dash is a double-tap of a direction; main.js fills this in.
    dash: false, dashDir: 0,
    blockHeld: anyHeld(input, keys.block),
    jab: anyPressed(input, keys.jab),
    kick: anyPressed(input, keys.kick),
    heavy: anyPressed(input, keys.heavy),
    projectile: anyPressed(input, keys.projectile),
    special: anyPressed(input, keys.special),
  };
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function startPressed(input) {
  if (input.pressed.has('Enter') || input.pressed.has('Space')) return true;
  if (input.mouse.clicked) {
    const { x, y } = input.mouse;
    // START button (title) and REMATCH button (match end) share this zone.
    if (x >= 520 && x <= 780 && ((y >= 520 && y <= 584) || (y >= 420 && y <= 484))) return true;
  }
  return false;
}
