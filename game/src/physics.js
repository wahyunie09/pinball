// Collision helpers, pure math with no game state in them: a circle against a
// line segment, a circle against another circle, and the bounce off a segment.
// Everything here works in playfield coordinates; the world decides what to do
// when a hit happens.

/**
 * The closest point on segment (x1,y1)-(x2,y2) to (px,py), and how far away it
 * is. Returns { x, y, distSq, t } where t is 0 at the first end and 1 at the
 * second.
 */
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const x = x1 + dx * t;
  const y = y1 + dy * t;
  const ox = px - x;
  const oy = py - y;
  return { x, y, distSq: ox * ox + oy * oy, t };
}

/**
 * Push a circle of `radius` at (px,py) out of a segment it overlaps, and bounce
 * its velocity (vx,vy) off the segment with `restitution`. Returns the new
 * position and velocity, plus true when a hit happened. The segment's normal is
 * taken from the side the circle is on, so a ball never sticks inside a wall.
 */
export function collideSegment(px, py, vx, vy, radius, x1, y1, x2, y2, restitution) {
  const c = closestOnSegment(px, py, x1, y1, x2, y2);
  if (c.distSq >= radius * radius) return { x: px, y: py, vx, vy, hit: false };
  let dist = Math.sqrt(c.distSq);
  let nx;
  let ny;
  if (dist < 0.0001) {
    // Dead centre on the segment: push along the segment's normal.
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    nx = -dy / len;
    ny = dx / len;
    dist = 0;
  } else {
    nx = (px - c.x) / dist;
    ny = (py - c.y) / dist;
  }
  const push = radius - dist;
  const x = px + nx * push;
  const y = py + ny * push;
  const vn = vx * nx + vy * ny;
  if (vn >= 0) return { x, y, vx, vy, hit: true };
  const j = -(1 + restitution) * vn;
  return { x, y, vx: vx + j * nx, vy: vy + j * ny, hit: true };
}

/**
 * Push a circle out of a fixed circle (a bumper or a target) and bounce off it.
 * Returns the new position and velocity, plus true when a hit happened.
 */
export function collideCircle(px, py, vx, vy, radius, cx, cy, cr, restitution) {
  const dx = px - cx;
  const dy = py - cy;
  const min = radius + cr;
  const distSq = dx * dx + dy * dy;
  if (distSq >= min * min || distSq < 0.0001) return { x: px, y: py, vx, vy, hit: false };
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const push = min - dist;
  const x = px + nx * push;
  const y = py + ny * push;
  const vn = vx * nx + vy * ny;
  if (vn >= 0) return { x, y, vx, vy, hit: true };
  const j = -(1 + restitution) * vn;
  return { x, y, vx: vx + j * nx, vy: vy + j * ny, hit: true };
}

/** True when a point is within `radius` of (cx,cy): the rollover and ramp sensors. */
export function insideSensor(px, py, cx, cy, radius) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= radius * radius;
}
