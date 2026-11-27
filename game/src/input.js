// Keyboard and mouse, nothing else: which keys are held, the stick the pilot
// is asking for, and one-shot actions (start, pause, camera, mission, mute).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CAMERA = 4;
export const ACTION_MUTE = 8;
export const ACTION_MISSION_1 = 16;
export const ACTION_MISSION_2 = 32;
export const ACTION_MISSION_3 = 64;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyC: ACTION_CAMERA,
  KeyM: ACTION_MUTE,
  Digit1: ACTION_MISSION_1,
  Digit2: ACTION_MISSION_2,
  Digit3: ACTION_MISSION_3,
  Numpad1: ACTION_MISSION_1,
  Numpad2: ACTION_MISSION_2,
  Numpad3: ACTION_MISSION_3,
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouseX = 0.5;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      actions |= action;
      event.preventDefault();
    }
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    actions |= ACTION_CONFIRM;
    mouseX = event.clientX / window.innerWidth;
  }

  function onMouseMove(event) {
    mouseX = event.clientX / window.innerWidth;
  }

  /** The stick this frame: turn -1..1, pitch -1..1 (up is positive), throttle -1..1. */
  function stick() {
    const left = held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0;
    const right = held.has('ArrowRight') || held.has('KeyD') ? 1 : 0;
    const up = held.has('ArrowUp') || held.has('KeyW') ? 1 : 0;
    const down = held.has('ArrowDown') || held.has('KeyS') ? 1 : 0;
    // The mouse steers too: hold the button and she banks toward the cursor.
    const mouseTurn = held.has('MouseSteer') ? (mouseX - 0.5) * 2 : 0;
    const throttleUp = held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyE') ? 1 : 0;
    const throttleDown = held.has('ControlLeft') || held.has('KeyQ') ? 1 : 0;
    return {
      turn: Math.max(-1, Math.min(1, right - left + mouseTurn)),
      pitch: up - down,
      throttle: throttleUp - throttleDown,
    };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', () => held.add('MouseSteer'));
  window.addEventListener('mouseup', () => held.delete('MouseSteer'));

  return { stick, takeActions };
}
