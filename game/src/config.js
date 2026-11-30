// Ember Clash — every tuning number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800, groundY: 700 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the fighter with more health left wins on time. */
export const ROUND_SECONDS = 60;

/** Rounds to win the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

export const GRAVITY = 2200;
export const JUMP_SPEED = 820;

/**
 * One move's data: frames of startup (before it can hit), active frames (it can
 * hit), recovery frames (vulnerable after it whiffs), reach in pixels from the
 * fighter's front, damage, knockback speed, hitstun frames and the meter it builds.
 */
export const MOVES = {
  jab:    { startup: 4,  active: 3,  recovery: 8,  reach: 78,  damage: 4,  knock: 140, hitstun: 12, meter: 8,  height: 26, label: 'JAB!' },
  kick:   { startup: 9,  active: 4,  recovery: 15, reach: 112, damage: 8,  knock: 260, hitstun: 18, meter: 12, height: 30, label: 'HEAVY KICK!' },
  sweep:  { startup: 11, active: 4,  recovery: 20, reach: 100, damage: 6,  knock: 320, hitstun: 26, meter: 12, height: 18, knockdown: true, label: 'SWEEP!' },
  blast:  { startup: 13, active: 2,  recovery: 18, reach: 0,   damage: 10, knock: 300, hitstun: 20, meter: 0,  height: 30, projectile: true, cost: 50, label: 'EMBER BLAST!' },
};

/** Hitstop: frames the whole fight freezes when a blow lands (feel). */
export const HITSTOP = { light: 3, heavy: 6, ko: 14 };

export const FIGHTERS = {
  kira: {
    name: 'KIRA',
    title: 'Ember Blade',
    primary: '#e5484d',
    dark: '#8f1d22',
    accent: '#ffb454',
    skin: '#f2c89b',
    hair: '#2b2118',
    walk: 330,
    jump: 860,
    width: 92,
    height: 212,
    damageTaken: 1.0,
  },
  bram: {
    name: 'BRAM',
    title: 'Tide Hammer',
    primary: '#2f9e8f',
    dark: '#14524a',
    accent: '#7fe3d0',
    skin: '#c98d5f',
    hair: '#101820',
    walk: 285,
    jump: 780,
    width: 108,
    height: 232,
    damageTaken: 0.9,
  },
};

export const PALETTE = {
  backdrop: '#171019',
  skyTop: '#2b1a3d',
  skyMid: '#7a2e4d',
  skyLow: '#e2703a',
  sun: '#ffd166',
  hillFar: '#4a2350',
  hillNear: '#33203f',
  ground: '#241a2e',
  groundLine: '#3d2c4d',
  torii: '#8c2f39',
  panel: '#1d1424',
  panelEdge: '#4a2c5a',
  text: '#f5efe6',
  muted: '#b9a8c4',
  gold: '#ffd166',
  healthFull: '#7ee787',
  healthLow: '#ff6b5e',
  healthBack: '#3a2333',
  meter: '#58c4ff',
  spark: '#ffe066',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The keys each player uses: move, jump, block, jab, kick, sweep, blast. */
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', sweep: 'KeyV', blast: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyK', kick: 'KeyL', sweep: 'Comma', blast: 'Semicolon' },
};

/** Which keys start / restart / pause the game. */
export const CONFIRM_KEYS = new Set(['Space', 'Enter']);
export const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
/** Toggle Player 2 between a human and the CPU autopilot. */
export const CPU_KEY = 'KeyC';
