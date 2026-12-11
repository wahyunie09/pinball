// The game's rules and state, with no drawing and no browser in it: the balls,
// the flippers, the plunger, the bumpers and targets, the ramps, the score and
// the balls left. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.
import {
  BALL,
  BALLS_PER_GAME,
  BUMPER,
  FIELD,
  FLIPPER,
  PLUNGER,
  RAMP,
  ROLLOVER,
  SLING,
  TARGET,
} from './config.js';
import { collideCircle, collideSegment, insideSensor } from './physics.js';
import { buildTable } from './table.js';

export const EVENT_BUMPER = 1;
export const EVENT_TARGET = 2;
export const EVENT_RAMP = 4;
export const EVENT_DRAIN = 8;
export const EVENT_OVER = 16;
export const EVENT_FESTIVAL = 32;
export const EVENT_LAUNCH = 64;
export const EVENT_ROLLOVER = 128;
export const EVENT_SLING = 256;
export const EVENT_SKILL = 512;

const REST_ANGLE_LEFT = Math.PI + FLIPPER.restAngle;
const ACTIVE_ANGLE_LEFT = Math.PI - FLIPPER.activeAngle;
const REST_ANGLE_RIGHT = -FLIPPER.restAngle;
const ACTIVE_ANGLE_RIGHT = FLIPPER.activeAngle;
const SWING_SPEED = Math.abs(ACTIVE_ANGLE_LEFT - REST_ANGLE_LEFT) / FLIPPER.swingSeconds;

function flipperTip(pivot, angle) {
  return {
    x: pivot.x + FLIPPER.length * Math.cos(angle),
    y: pivot.y + FLIPPER.length * Math.sin(angle),
  };
}

export function createWorld(random) {
  const table = buildTable();
  const balls = [];
  for (let i = 0; i < 4; i += 1) {
    balls.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, inLane: false, still: 0, lastX: 0, lastY: 0, fresh: false });
  }
  const state = {
    balls,
    score: 0,
    ballNumber: 1,
    ballsLeft: BALLS_PER_GAME,
    multiplier: 1,
    festival: false,
    charging: false,
    plungerPower: 0,
    message: '',
    messageTimer: 0,
    leftAngle: REST_ANGLE_LEFT,
    rightAngle: REST_ANGLE_RIGHT,
    leftOmega: 0,
    rightOmega: 0,
  };

  function litTargets() {
    let n = 0;
    for (const t of table.targets) if (t.lit) n += 1;
    return n;
  }

  function litRollovers() {
    let n = 0;
    for (const r of table.rollovers) if (r.lit) n += 1;
    return n;
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function addScore(points) {
    state.score += points * state.multiplier;
  }

  function freeBall() {
    for (const b of balls) if (!b.active) return b;
    return null;
  }

  function loadBallInLane() {
    const ball = freeBall();
    if (ball === null) return;
    ball.active = true;
    ball.x = table.lane.x;
    ball.y = table.lane.restY;
    ball.lastX = ball.x;
    ball.lastY = ball.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.inLane = true;
    ball.fresh = true;
    ball.still = 0;
    state.charging = false;
    state.plungerPower = 0;
  }

  function resetTableLights() {
    for (const t of table.targets) t.lit = false;
    for (const r of table.rollovers) r.lit = false;
    for (const b of table.bumpers) b.flash = 0;
    for (const r of table.ramps) r.flash = 0;
    for (const s of table.slings) s.flash = 0;
  }

  function reset() {
    for (const b of balls) b.active = false;
    state.score = 0;
    state.ballNumber = 1;
    state.ballsLeft = BALLS_PER_GAME;
    state.multiplier = 1;
    state.festival = false;
    state.message = '';
    state.messageTimer = 0;
    state.leftAngle = REST_ANGLE_LEFT;
    state.rightAngle = REST_ANGLE_RIGHT;
    resetTableLights();
    loadBallInLane();
  }

  function startFestival() {
    state.festival = true;
    state.multiplier = 2;
    showMessage('FESTIVAL! All lanterns lit — score x2, extra ball!', 3);
    resetTableLights();
    // The extra ball drops in from the top of the table.
    const ball = freeBall();
    if (ball !== null) {
      ball.active = true;
      ball.x = 640;
      ball.y = 110;
      ball.lastX = ball.x;
      ball.lastY = ball.y;
      ball.vx = (random() - 0.5) * 120;
      ball.vy = 60;
      ball.inLane = false;
      ball.still = 0;
    }
  }

  function launch() {
    const ball = balls.find((b) => b.active && b.inLane);
    if (ball === undefined) return 0;
    const power = state.plungerPower;
    ball.vy = -(PLUNGER.minPower + (PLUNGER.maxPower - PLUNGER.minPower) * power);
    ball.vx = 0;
    ball.inLane = false;
    state.charging = false;
    state.plungerPower = 0;
    let events = EVENT_LAUNCH;
    // The Perfect Launch bonus is for a fresh ball's first launch only: a
    // ball that fell back into the lane and is launched again earns none.
    if (ball.fresh && power >= PLUNGER.skillLow && power <= PLUNGER.skillHigh) {
      state.score += PLUNGER.skillPoints;
      showMessage(`Perfect launch! +${PLUNGER.skillPoints}`, 2);
      events |= EVENT_SKILL;
    }
    ball.fresh = false;
    return events;
  }

  function drainBall(ball) {
    ball.active = false;
    const bonus = litTargets() * 100 + litRollovers() * 50 + (state.festival ? 250 : 0);
    let events = EVENT_DRAIN;
    if (bonus > 0) {
      state.score += bonus;
      showMessage(`Ball bonus +${bonus}`, 2);
    }
    resetTableLights();
    state.ballsLeft -= 1;
    if (state.ballsLeft <= 0) {
      events |= EVENT_OVER;
      return events;
    }
    state.ballNumber += 1;
    loadBallInLane();
    return events;
  }

  function stepFlipper(dt, held, angle, target, omega) {
    const next = angle + Math.sign(target - angle) * SWING_SPEED * dt;
    const clamped = target > angle ? Math.min(next, target) : Math.max(next, target);
    return { angle: clamped, omega: (clamped - angle) / dt };
  }

  function hitFlipper(ball, pivot, angle, omega, swingingUp, inward) {
    const tip = flipperTip(pivot, angle);
    const r = collideSegment(
      ball.x, ball.y, ball.vx, ball.vy, BALL.radius,
      pivot.x, pivot.y, tip.x, tip.y, 0.25,
    );
    if (!r.hit) return false;
    ball.x = r.x;
    ball.y = r.y;
    ball.vx = r.vx;
    ball.vy = r.vy;
    if (swingingUp && Math.abs(omega) > 1 && ball.y < pivot.y + 10) {
      // The flipper is snapping up and the ball is on top of it: throw the
      // ball up and toward the middle of the table. A hit near the tip goes
      // more sideways, a hit near the pivot more straight up — that is what
      // makes aiming with the flippers work.
      const dx = ball.x - pivot.x;
      const dy = ball.y - pivot.y;
      const frac = Math.min(1, Math.sqrt(dx * dx + dy * dy) / FLIPPER.length);
      const speed = BALL.flipperKick * (0.75 + 0.25 * frac);
      // A hit near the pivot goes almost straight up (toward the bumpers);
      // a hit near the tip goes flat and fast sideways (toward the ramps).
      const along = 0.15 + 0.55 * frac;
      const up = Math.sqrt(Math.max(0.2, 1 - along * along));
      ball.vx = inward * along * speed;
      ball.vy = -up * speed;
    }
    return true;
  }

  function stepBallOnce(dt, ball) {
    let events = 0;
    ball.vy += BALL.gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }

    for (const w of table.walls) {
      const r = collideSegment(ball.x, ball.y, ball.vx, ball.vy, BALL.radius, w.x1, w.y1, w.x2, w.y2, w.rest);
      if (r.hit) {
        ball.x = r.x;
        ball.y = r.y;
        ball.vx = r.vx;
        ball.vy = r.vy;
      }
    }
    for (const ramp of table.ramps) {
      for (const s of ramp.segments) {
        const r = collideSegment(ball.x, ball.y, ball.vx, ball.vy, BALL.radius, s.x1, s.y1, s.x2, s.y2, s.rest);
        if (r.hit) {
          ball.x = r.x;
          ball.y = r.y;
          ball.vx = r.vx;
          ball.vy = r.vy;
        }
      }
      if (ramp.flash <= 0 && insideSensor(ball.x, ball.y, ramp.apex.x, ramp.apex.y, ramp.apexRadius)) {
        const v = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        if (v > 250) {
          ramp.flash = 0.6;
          addScore(RAMP.points);
          showMessage(`${ramp.name}! +${RAMP.points * state.multiplier}`, 1.5);
          events |= EVENT_RAMP;
        }
      }
    }
    for (const bumper of table.bumpers) {
      const r = collideCircle(ball.x, ball.y, ball.vx, ball.vy, BALL.radius, bumper.x, bumper.y, bumper.r, 0.9);
      if (r.hit) {
        const nx = (ball.x - bumper.x) / Math.max(1, Math.hypot(ball.x - bumper.x, ball.y - bumper.y));
        const ny = (ball.y - bumper.y) / Math.max(1, Math.hypot(ball.x - bumper.x, ball.y - bumper.y));
        ball.x = r.x;
        ball.y = r.y;
        ball.vx = r.vx + nx * BUMPER.kick;
        ball.vy = r.vy + ny * BUMPER.kick;
        bumper.flash = BUMPER.flashSeconds;
        addScore(BUMPER.points);
        events |= EVENT_BUMPER;
      }
    }
    // The lantern targets are flat lights on the table, not posts: the ball
    // passes over one to light it, so a shot through the lanterns keeps its
    // line toward the flippers instead of bouncing away to an outlane.
    for (const target of table.targets) {
      if (!target.lit && insideSensor(ball.x, ball.y, target.x, target.y, target.r + BALL.radius)) {
        target.lit = true;
        addScore(TARGET.points);
        events |= EVENT_TARGET;
        if (litTargets() === table.targets.length) startFestival();
      }
    }
    for (const sling of table.slings) {
      const r = collideSegment(ball.x, ball.y, ball.vx, ball.vy, BALL.radius, sling.face.x1, sling.face.y1, sling.face.x2, sling.face.y2, sling.face.rest);
      if (r.hit) {
        ball.x = r.x;
        ball.y = r.y;
        ball.vx = r.vx + sling.kickX * SLING.kick;
        ball.vy = r.vy + sling.kickY * SLING.kick;
        sling.flash = 0.25;
        addScore(SLING.points);
        events |= EVENT_SLING;
      }
      for (const side of sling.sides) {
        const s = collideSegment(ball.x, ball.y, ball.vx, ball.vy, BALL.radius, side.x1, side.y1, side.x2, side.y2, side.rest);
        if (s.hit) {
          ball.x = s.x;
          ball.y = s.y;
          ball.vx = s.vx;
          ball.vy = s.vy;
        }
      }
    }
    // Flippers: the ball can only reach them from above, and only once it is
    // out of the launch lane.
    if (!ball.inLane) {
      hitFlipper(ball, FLIPPER.leftPivot, state.leftAngle, state.leftOmega, state.leftOmega > 0, 1);
      hitFlipper(ball, FLIPPER.rightPivot, state.rightAngle, state.rightOmega, state.rightOmega < 0, -1);
    }
    for (const roll of table.rollovers) {
      if (!roll.lit && insideSensor(ball.x, ball.y, roll.x, roll.y, roll.r + BALL.radius)) {
        roll.lit = true;
        addScore(ROLLOVER.points);
        events |= EVENT_ROLLOVER;
        if (litRollovers() === table.rollovers.length) {
          state.score += ROLLOVER.setBonus;
          showMessage(`Full tide! +${ROLLOVER.setBonus}`, 2);
        }
      }
    }
    // A ball that has left the lane through the top can never come back in:
    // the divider's top is the lane's mouth, and the ball is over it now.
    if (ball.inLane && ball.y < 130) ball.inLane = false;
    // A ball that fell back down the lane and came to rest on its floor is
    // back in the lane: the player can launch it again.
    if (!ball.inLane && ball.x > 1152 && ball.y > 640 && Math.hypot(ball.vx, ball.vy) < 120) {
      ball.inLane = true;
      ball.still = 0;
    }

    // (A stuck ball is freed by the position-based wedge check in step(),
    // which also catches a ball that jitters without ever quite stopping.)

    if (ball.y > FIELD.drainY) return events | drainBall(ball);
    return events;
  }

  /**
   * One fixed step for one ball, substepped so a fast ball moves at most
   * about 7 px between collision checks and can never tunnel through a wall.
   */
  function stepBall(dt, ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const sub = Math.max(1, Math.ceil((speed * dt) / 7));
    const h = dt / sub;
    let events = 0;
    for (let i = 0; i < sub; i += 1) {
      events |= stepBallOnce(h, ball);
      if (!ball.active) break;
    }
    return events;
  }

  function stepBalls(dt) {
    let events = 0;
    const active = balls.filter((b) => b.active);
    for (const ball of active) events |= stepBall(dt, ball);
    // Ball against ball: equal masses, swap the normal components.
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        const a = active[i];
        const b = active[j];
        if (!a.active || !b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = BALL.radius * 2;
        const distSq = dx * dx + dy * dy;
        if (distSq >= min * min || distSq < 0.0001) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const push = (min - dist) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const jx = -vn * nx * 0.9;
          const jy = -vn * ny * 0.9;
          a.vx -= jx;
          a.vy -= jy;
          b.vx += jx;
          b.vy += jy;
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `held` is { left, right } flipper keys, `charging` holds
   * the plunger down. Returns the event flags for this step.
   */
  function step(dt, held) {
    let events = 0;
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);
    for (const b of table.bumpers) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
    for (const r of table.ramps) if (r.flash > 0) r.flash = Math.max(0, r.flash - dt);
    for (const s of table.slings) if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);

    const left = stepFlipper(dt, held.left, state.leftAngle, held.left ? ACTIVE_ANGLE_LEFT : REST_ANGLE_LEFT);
    state.leftAngle = left.angle;
    state.leftOmega = left.omega;
    const right = stepFlipper(dt, held.right, state.rightAngle, held.right ? ACTIVE_ANGLE_RIGHT : REST_ANGLE_RIGHT);
    state.rightAngle = right.angle;
    state.rightOmega = right.omega;

    const laneBall = balls.find((b) => b.active && b.inLane);
    if (laneBall !== undefined) {
      if (held.launch) {
        state.charging = true;
        state.plungerPower = Math.min(1, state.plungerPower + dt / 1.1);
      } else if (state.charging) {
        events |= launch();
      }
    }

    events |= stepBalls(dt);

    // Position-based wedge check: a ball jittering between two walls never
    // quite stops, so velocity alone cannot tell it is stuck. If its
    // position has barely moved for a while, nudge it free.
    for (const ball of balls) {
      if (!ball.active || ball.inLane || ball.y >= 690) continue;
      const moved = Math.hypot(ball.x - ball.lastX, ball.y - ball.lastY);
      if (moved < 3) {
        ball.still += dt;
        if (ball.still > 1.5) {
          ball.vx += (random() - 0.5) * 240;
          ball.vy -= 160;
          ball.still = 0;
        }
      } else {
        ball.still = 0;
      }
      ball.lastX = ball.x;
      ball.lastY = ball.y;
    }

    return events;
  }

  reset();
  return { state, table, reset, step, launch };
}
