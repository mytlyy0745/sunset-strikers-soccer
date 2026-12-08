// Keyboard and mouse state, read once per frame by main.js.
// WASD or arrows move, Space shoots (hold to charge), X or a click
// passes, Shift sprints. Enter starts, R restarts, M mutes.

const KEYS = new Set();
let click = null; // {x, y} in canvas pixels, consumed by main.js
let pressed = new Set(); // keys pressed since the last frame was read

export function installInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    KEYS.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    KEYS.delete(event.code);
  });
  window.addEventListener('blur', () => {
    KEYS.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
}

// Movement direction from the keys held, as a unit-ish vector.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) x -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) x += 1;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) y -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function sprintHeld() {
  return KEYS.has('ShiftLeft') || KEYS.has('ShiftRight');
}

export function shootHeld() {
  return KEYS.has('Space');
}

export function shootPressed() {
  return pressed.has('Space');
}

// Was a key pressed since the last frame? Consumed on read.
export function wasPressed(code) {
  return pressed.has(code);
}

export function passPressed() {
  return pressed.has('KeyX') || pressed.has('KeyP');
}

export function takeClick() {
  const c = click;
  click = null;
  return c;
}

// Call at the end of every frame so edge-triggered keys fire once.
export function endFrame() {
  pressed = new Set();
}
