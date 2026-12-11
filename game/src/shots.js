// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot that flips a flipper when the ball is falling toward it,
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 12;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot: watch the lowest live ball, and hold the flipper on its side
 * while the ball is falling toward the flippers. `late` makes it react only
 * when the ball is almost on the flipper, so the end scene's player is caught
 * out the way a hurried player is.
 */
function makePilot(late) {
  let holdLeft = 0;
  let holdRight = 0;
  return function pilot(state) {
    let ball = null;
    for (const b of state.balls) {
      if (b.active && !b.inLane && (ball === null || b.y > ball.y)) ball = b;
    }
    // Flip when the ball is about one swing away from the flippers, so the
    // flipper is still moving up when the ball arrives (that is when the
    // kick fires), or when the ball is over a flipper and not moving up.
    // `late` reacts only when the ball is almost on the flipper, so the end
    // scene's player is caught out the way a hurried player is.
    const toFlipper = ball !== null && ball.vy > 50 ? (610 - ball.y) / ball.vy : 99;
    const window = late ? 0.04 : 0.06;
    const overLeft = ball !== null && ball.x > 515 && ball.x < 615 && ball.y > 560 && ball.y < 670 && ball.vy > -50;
    const overRight = ball !== null && ball.x > 665 && ball.x < 765 && ball.y > 560 && ball.y < 670 && ball.vy > -50;
    if (ball !== null && ((toFlipper < window && ball.y > 480) || overLeft || overRight)) {
      if (ball.x < 640) holdLeft = 0.14;
      else holdRight = 0.14;
    }
    const held = { left: holdLeft > 0, right: holdRight > 0, launch: false };
    holdLeft = Math.max(0, holdLeft - STEP);
    holdRight = Math.max(0, holdRight - STEP);
    return held;
  };
}

/** Launch the lane ball at a fixed power, the way a player would. */
function launchAt(world, power) {
  world.state.plungerPower = power;
  world.state.charging = true;
  world.step(STEP, { left: false, right: false, launch: false });
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 * The seed varies the launch power a little, so the same scene with a
 * different seed is a different moment of play, not the same frame twice.
 */
export function stageShot(name, world, seed = 0) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { left: false, right: false, launch: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  let h = (seed ^ 0x9E3779B9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x21F0AAAD);
  h = Math.imul(h ^ (h >>> 15), 0x735A2D97);
  h ^= h >>> 15;
  const u = (h >>> 0) / 4294967296;
  const late = name === 'end';
  const limit = late ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const pilot = makePilot(late);
  let charge = 0;
  launchAt(world, 0.88 + u * 0.1);
  for (let i = 0; i < limit / STEP; i += 1) {
    const held = pilot(world.state);
    // A fresh ball waits in the launch lane: hold the plunger to charge it,
    // then let go to launch it, the way a player would.
    const laneBall = world.state.balls.find((b) => b.active && b.inLane);
    if (laneBall !== undefined) {
      charge += STEP;
      held.launch = charge < 0.9 + u * 0.2;
    } else {
      charge = 0;
    }
    if (world.step(STEP, held) & EVENT_OVER) break;
  }
  const over = world.state.ballsLeft === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
