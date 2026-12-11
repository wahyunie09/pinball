// The table's geometry: every wall, bumper, lantern target, rollover lane,
// ramp and slingshot, as plain data. The world moves the ball against these;
// the renderer draws them. Nothing here knows about score or screens.

import { BUMPER, RAMP, ROLLOVER, TARGET } from './config.js';

/** A wall segment the ball bounces off: { x1, y1, x2, y2, rest }. */
function wall(x1, y1, x2, y2, rest = 0.35) {
  return { x1, y1, x2, y2, rest };
}

/** Split an arc into straight segments the physics can collide with. */
function arcSegments(cx, cy, radius, fromAngle, toAngle, steps, rest) {
  const out = [];
  let px = cx + radius * Math.cos(fromAngle);
  let py = cy + radius * Math.sin(fromAngle);
  for (let i = 1; i <= steps; i += 1) {
    const a = fromAngle + ((toAngle - fromAngle) * i) / steps;
    const x = cx + radius * Math.cos(a);
    const y = cy + radius * Math.sin(a);
    out.push(wall(px, py, x, y, rest));
    px = x;
    py = y;
  }
  return out;
}

export function buildTable() {
  // The outer boundary, clockwise from the top-left curve. The drain mouth is
  // the open stretch of the bottom between the two bottom walls, right under
  // the gap between the flippers.
  const walls = [
    wall(70, 130, 150, 58),
    wall(50, 220, 70, 130),
    wall(150, 58, 1180, 58),
    // The lane's ceiling is one steep diagonal, so a launched ball is
    // thrown hard across the top of the table instead of bouncing back down.
    wall(1150, 58, 1230, 180),
    wall(1230, 160, 1230, 700),
    wall(1230, 700, 1150, 700),
    // The right floor wall runs from the divider's foot down-left and ends
    // above the right flipper's tip, so a ball rolling down it drops onto
    // the flipper instead of sliding past it into the lane mouth.
    wall(1150, 620, 770, 650),
    // The left floor wall mirrors it, ending above the left flipper's tip.
    wall(510, 650, 170, 600),
    wall(170, 600, 50, 470),
    wall(50, 470, 50, 220),
    // The launch lane's divider: the ball rides up the lane on its right.
    // Its top sits well below the ball's flight path over the lane's mouth,
    // so a launched ball clears it instead of clipping its corner. Its foot
    // meets the right floor wall, so no slot opens into the lane mouth.
    wall(1150, 620, 1150, 190),
    wall(1150, 190, 1130, 170),
    // The inlane guides, which hand the ball down onto the flippers: each
    // ends above its flipper's surface, so the ball drops onto the flipper
    // instead of sliding under its tip.
    wall(250, 470, 540, 550),
    wall(1030, 470, 740, 550),
    // The outlane backs: a ball in an outlane slides down and out, past the
    // flipper it cannot reach.
    wall(250, 470, 300, 560),
    wall(1030, 470, 980, 560),
  ];

  // Three pop bumpers in a row across the top of the table.
  const bumpers = [
    { x: 430, y: 205, r: BUMPER.radius, flash: 0 },
    { x: 590, y: 155, r: BUMPER.radius, flash: 0 },
    { x: 750, y: 205, r: BUMPER.radius, flash: 0 },
  ];

  // Five lantern targets in a shallow arc. Light all five for Festival mode.
  const targets = [
    { x: 200, y: 340, r: TARGET.radius, lit: false },
    { x: 320, y: 300, r: TARGET.radius, lit: false },
    { x: 470, y: 280, r: TARGET.radius, lit: false },
    { x: 620, y: 300, r: TARGET.radius, lit: false },
    { x: 740, y: 340, r: TARGET.radius, lit: false },
  ];

  // Three rollover lanes under the top wall, on the launch orbit's path:
  // a launched ball rolls over them on its way across the top. Light all
  // three for a bonus.
  const rollovers = [
    { x: 850, y: 100, r: ROLLOVER.radius, lit: false },
    { x: 980, y: 88, r: ROLLOVER.radius, lit: false },
    { x: 1110, y: 100, r: ROLLOVER.radius, lit: false },
  ];

  // Two ramps: curved walls the ball can climb when it is moving fast, each
  // with a sensor at its apex. The left ramp climbs up to the right, the
  // right ramp up to the left. They sit low enough that a ball orbiting the
  // top of the table passes above them.
  const ramps = [
    {
      name: 'Moon Ramp',
      segments: arcSegments(350, 480, 150, Math.PI, Math.PI * 1.53, 10, 0.15),
      apex: { x: 366, y: 330 },
      apexRadius: RAMP.apexRadius,
      flash: 0,
    },
    {
      name: 'Tide Ramp',
      segments: arcSegments(930, 480, 150, Math.PI * 1.47, Math.PI * 2, 10, 0.15),
      apex: { x: 914, y: 330 },
      apexRadius: RAMP.apexRadius,
      flash: 0,
    },
  ];

  // Slingshots just above the flippers' inner ends: a kick on the slanted
  // face, plain walls on the other two sides so the ball cannot pass through
  // the triangle. They sit inboard of the inlane guides, with a clear gap
  // between each sling's outer side and its guide's end, so a ball falling
  // there drops onto a flipper instead of wedging.
  const slings = [
    {
      face: wall(580, 550, 650, 580, 0.3),
      sides: [wall(580, 550, 580, 600, 0.3), wall(650, 580, 580, 600, 0.3)],
      kickX: 0.5,
      kickY: -0.86,
      flash: 0,
    },
    {
      face: wall(700, 550, 630, 580, 0.3),
      sides: [wall(700, 550, 700, 600, 0.3), wall(630, 580, 700, 600, 0.3)],
      kickX: -0.5,
      kickY: -0.86,
      flash: 0,
    },
  ];

  // The launch lane: the ball rests here on the plunger, at the lane's foot.
  const lane = { x: 1210, restY: 689, left: 1150, right: 1230 };

  return { walls, bumpers, targets, rollovers, ramps, slings, lane };
}
