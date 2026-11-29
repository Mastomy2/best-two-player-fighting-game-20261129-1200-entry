// Keyboard and mouse input for two players sharing one keyboard.
// Held keys steer and block; attack keys queue one-shot presses so a press
// between two frames is never lost and never counted twice. The mouse clicks
// on-screen buttons: START on the title screen, REMATCH at the end, and the
// attack buttons at the bottom corners during a fight.

import { CONFIRM_KEYS, CPU_KEY, KEYS, PAUSE_KEYS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CPU = 4;

/** Buttons the renderer draws and the pointer can press; set by main.js. */
export const BUTTONS = {
  start: null,
  rematch: null,
  p1: { jab: null, kick: null, sweep: null, blast: null },
  p2: { jab: null, kick: null, sweep: null, blast: null },
};

function blankPad() {
  return { left: false, right: false, jump: false, block: false, jab: 0, kick: 0, sweep: 0, blast: 0 };
}

export function createInput(canvas) {
  const pads = { p1: blankPad(), p2: blankPad() };
  let actions = 0;

  function padFor(code) {
    if (Object.values(KEYS.p1).includes(code)) return pads.p1;
    if (Object.values(KEYS.p2).includes(code)) return pads.p2;
    return null;
  }

  function keyOf(pad, code) {
    const map = pad === pads.p1 ? KEYS.p1 : KEYS.p2;
    for (const key of Object.keys(map)) if (map[key] === code) return key;
    return null;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    if (event.code === CPU_KEY) {
      if (!event.repeat) actions |= ACTION_CPU;
      return;
    }
    const pad = padFor(event.code);
    if (pad === null) return;
    const key = keyOf(pad, event.code);
    if (key === null) return;
    if (key === 'jab' || key === 'kick' || key === 'sweep' || key === 'blast') {
      if (!event.repeat) pad[key] += 1;
    } else {
      pad[key] = true;
    }
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const pad = padFor(event.code);
    if (pad === null) return;
    const key = keyOf(pad, event.code);
    if (key !== null && key !== 'jab' && key !== 'kick' && key !== 'sweep' && key !== 'blast') pad[key] = false;
  });

  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    pads.p1 = blankPad();
    pads.p2 = blankPad();
  });

  function hitButton(x, y) {
    const inside = (rect) => rect !== null && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
    if (inside(BUTTONS.start) || inside(BUTTONS.rematch)) return 'confirm';
    for (const side of ['p1', 'p2']) {
      for (const move of ['jab', 'kick', 'sweep', 'blast']) {
        if (inside(BUTTONS[side][move])) return { side, move };
      }
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    // Convert device pixels back to logical field coordinates.
    const scale = Math.min(canvas.width / 1280, canvas.height / 800);
    const lx = (x - (canvas.width - 1280 * scale) / 2) / scale;
    const ly = (y - (canvas.height - 800 * scale) / 2) / scale;
    const hit = hitButton(lx, ly);
    if (hit === 'confirm') actions |= ACTION_CONFIRM;
    else if (hit !== null) pads[hit.side][hit.move] += 1;
    else actions |= ACTION_CONFIRM;
  });

  return {
    pads,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Consume one queued attack press for a pad; 0 when none was pressed. */
    takeAttack(pad, move) {
      const n = pad[move];
      if (n > 0) pad[move] -= 1;
      return n;
    },
  };
}
