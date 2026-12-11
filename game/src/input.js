// Keyboard and pointer input. Held keys give the flippers; one-shot presses
// (start, restart, pause, plunger) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted
// twice. The mouse plays too: press the left half of the table for the left
// flipper, the right half for the right flipper, and hold on the launch lane
// to charge the plunger.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_LAUNCH_RELEASE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyZ', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'Slash', 'KeyL']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, laneLeft) {
  let left = false;
  let right = false;
  let launchHeld = false;
  let actions = 0;
  let pointerSide = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        launchHeld = true;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (CONFIRM.has(event.code)) {
      launchHeld = false;
      actions |= ACTION_LAUNCH_RELEASE;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    launchHeld = false;
    pointerSide = 0;
  });

  function pointerFlipper(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    if (x >= laneLeft) return 'lane';
    return x < 0.5 ? 'left' : 'right';
  }

  canvas.addEventListener('pointerdown', (event) => {
    const side = pointerFlipper(event);
    if (side === 'lane') {
      launchHeld = true;
      return;
    }
    pointerSide = side === 'left' ? -1 : 1;
    if (side === 'left') left = true;
    else right = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (launchHeld) {
      launchHeld = false;
      actions |= ACTION_LAUNCH_RELEASE;
    }
    if (pointerSide !== 0) {
      if (pointerSide < 0) left = false;
      else right = false;
      pointerSide = 0;
    }
  });
  canvas.addEventListener('pointercancel', () => {
    left = false;
    right = false;
    launchHeld = false;
    pointerSide = 0;
  });

  return {
    /** The flippers held down right now, and whether the plunger is held. */
    held() {
      return { left, right, launch: launchHeld };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
