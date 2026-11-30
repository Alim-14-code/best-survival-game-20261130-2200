// input.js — keyboard + mouse, in one small object the game loop reads.
// Arrow keys and WASD both move; E gathers, C crafts, F sleeps, Space
// attacks, Shift sprints, M mutes, R restarts after game over.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false, gatherHeld: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    // One-shot actions, consumed by the game loop each frame.
    pressed: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyE: 'gatherHeld',
  };

  function sync() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.gatherHeld = keys.has('KeyE') || input.mouseDown;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code);
    sync();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    sync();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    sync();
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    input.mouseDown = true;
    input.pressed.add('MouseClick');
    sync();
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
    sync();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch: one finger drags the same gather/attack as the mouse.
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    input.mouseX = t.clientX - r.left;
    input.mouseY = t.clientY - r.top;
    input.mouseDown = true;
    input.pressed.add('MouseClick');
    sync();
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    input.mouseX = t.clientX - r.left;
    input.mouseY = t.clientY - r.top;
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    input.mouseDown = false;
    sync();
  });

  input.consume = (code) => {
    if (input.pressed.has(code)) {
      input.pressed.delete(code);
      return true;
    }
    return false;
  };
  input.clearPressed = () => input.pressed.clear();

  return input;
}
