// Lantern Tide Pinball: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, drainY: 712 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const BALL = {
  radius: 11,
  /** Downward acceleration. Low enough that a launched ball stays high
   * long enough to travel across the top of the table to the bumpers. */
  gravity: 1100,
  maxSpeed: 1500,
  bumperKick: 480,
  slingKick: 420,
  /** How hard a flipper throws the ball. Must clear the targets (y ~300) from
   * the flippers (y ~600): that needs about 1100 px/s upward. */
  flipperKick: 1400,
};

export const BALLS_PER_GAME = 3;

/** Flippers: at rest the tips sit up and out, so a ball on a flipper rolls
 * toward the pivot (the drain gap) instead of off the tip. Flipping swings
 * the tip up and inward, throwing the ball up toward the middle. */
export const FLIPPER = {
  length: 130,
  restAngle: 0.52,
  activeAngle: -1.05,
  swingSeconds: 0.05,
  leftPivot: { x: 620, y: 620 },
  rightPivot: { x: 660, y: 620 },
};

export const BUMPER = {
  radius: 32,
  points: 100,
  kick: 620,
  flashSeconds: 0.18,
};

export const TARGET = {
  radius: 16,
  points: 150,
};

export const RAMP = {
  points: 250,
  apexRadius: 34,
};

export const ROLLOVER = {
  radius: 15,
  points: 50,
  setBonus: 1000,
};

export const SLING = {
  points: 50,
  kick: 520,
};

export const PLUNGER = {
  minPower: 620,
  maxPower: 2000,
  /** The charge window that earns the Perfect Launch bonus. A full-power
   * launch is what carries the ball across the top of the table, so the
   * skill window sits near the top of the charge. */
  skillLow: 0.85,
  skillHigh: 0.95,
  skillPoints: 500,
};

/** How many balls can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 4;

export const PALETTE = {
  backdrop: '#0b1020',
  felt: '#12283a',
  feltDark: '#0e2030',
  wall: '#e8b64c',
  wallDark: '#8a6a2a',
  rail: '#2c4a63',
  bumper: '#ff5d5d',
  bumperLit: '#ffd166',
  lantern: '#ffb347',
  lanternLit: '#ffe08a',
  target: '#7fe3c0',
  targetLit: '#ffe08a',
  ramp: '#4fc3f7',
  ball: '#f5f0e6',
  ballShade: '#c9b896',
  flipper: '#ff8c42',
  text: '#f2ead8',
  muted: '#9db4c6',
  panel: '#16283acc',
  panelSolid: '#16283a',
  danger: '#ff5d5d',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-tide-pinball.best';
