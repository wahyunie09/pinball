// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Lantern-festival art: a deep teal table,
// gold rails, amber lantern targets, red pop bumpers and a moon-bright ball.
// Text that holds a number is rebuilt only when the number changes, so a
// frame allocates nothing.
import { BALL, FIELD, FLIPPER, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 720, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function flipperTip(pivot, angle) {
  return {
    x: pivot.x + FLIPPER.length * Math.cos(angle),
    y: pivot.y + FLIPPER.length * Math.sin(angle),
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const ballLabel = cachedLabel('BALL ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    const key = `${size}|${baseline ?? 'alphabetic'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px system-ui, -apple-system, "Segoe UI", sans-serif`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function line(x1, y1, x2, y2, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function circle(x, y, radius, fill, stroke, strokeWidth) {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    if (stroke !== undefined) {
      context.strokeStyle = stroke;
      context.lineWidth = strokeWidth ?? 2;
      context.stroke();
    }
  }

  function drawTable(state, table) {
    // The felt: a deep teal gradient, darker toward the drain.
    const felt = context.createLinearGradient(0, 0, 0, FIELD.height);
    felt.addColorStop(0, PALETTE.felt);
    felt.addColorStop(1, PALETTE.feltDark);
    context.fillStyle = felt;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Faint paper lanterns drifting in the felt, for depth.
    context.fillStyle = 'rgba(255, 179, 71, 0.07)';
    const spots = [[180, 180, 26], [1020, 160, 30], [640, 420, 22], [960, 470, 24], [300, 560, 20]];
    for (const [x, y, r] of spots) {
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    }

    // Gold rails along every wall.
    for (const w of table.walls) line(w.x1, w.y1, w.x2, w.y2, 7, PALETTE.wallDark);
    for (const w of table.walls) line(w.x1, w.y1, w.x2, w.y2, 3, PALETTE.wall);

    // The ramps: broad blue arcs with chevrons showing the way up.
    for (const ramp of table.ramps) {
      context.strokeStyle = ramp.flash > 0 ? PALETTE.gold : PALETTE.ramp;
      context.lineWidth = 16;
      context.lineCap = 'round';
      context.beginPath();
      for (let i = 0; i < ramp.segments.length; i += 1) {
        const s = ramp.segments[i];
        if (i === 0) context.moveTo(s.x1, s.y1);
        context.lineTo(s.x2, s.y2);
      }
      context.stroke();
      context.fillStyle = PALETTE.text;
      context.font = 'bold 15px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('▲', ramp.apex.x, ramp.apex.y + 26);
    }

    // Rollover lanes under the top wall.
    for (const roll of table.rollovers) {
      circle(roll.x, roll.y, roll.r, roll.lit ? PALETTE.gold : '#1d3a4f', PALETTE.wall, 2);
      if (roll.lit) {
        context.fillStyle = '#5a3c00';
        context.font = 'bold 14px system-ui, sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('★', roll.x, roll.y + 1);
      }
    }

    // Pop bumpers: red rings, flashing gold when hit.
    for (const bumper of table.bumpers) {
      const lit = bumper.flash > 0;
      circle(bumper.x, bumper.y, bumper.r, lit ? PALETTE.bumperLit : PALETTE.bumper, PALETTE.gold, 3);
      circle(bumper.x, bumper.y, bumper.r - 10, lit ? '#fff3c4' : '#c73e3e');
      context.fillStyle = lit ? '#7a4a00' : '#ffd9d9';
      context.font = 'bold 20px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('100', bumper.x, bumper.y + 1);
    }

    // Lantern targets: little paper lanterns that light up when hit.
    for (const target of table.targets) {
      const lit = target.lit;
      context.fillStyle = lit ? PALETTE.lanternLit : PALETTE.lantern;
      context.beginPath();
      context.ellipse(target.x, target.y, target.r - 2, target.r + 3, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = lit ? '#fff3c4' : '#7a4a00';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = lit ? '#7a4a00' : '#5a2c00';
      context.fillRect(target.x - 5, target.y - target.r - 6, 10, 4);
      context.fillRect(target.x - 5, target.y + target.r + 2, 10, 4);
      if (lit) {
        context.fillStyle = 'rgba(255, 224, 138, 0.25)';
        context.beginPath();
        context.arc(target.x, target.y, target.r + 12, 0, Math.PI * 2);
        context.fill();
      }
    }

    // Slingshots: orange triangles that kick the ball away.
    for (const sling of table.slings) {
      const f = sling.face;
      context.fillStyle = sling.flash > 0 ? PALETTE.gold : PALETTE.flipper;
      context.beginPath();
      context.moveTo(f.x1, f.y1);
      context.lineTo(f.x2, f.y2);
      context.lineTo(f.x1, 600);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.wall;
      context.lineWidth = 2;
      context.stroke();
    }

    // The drain mouth, between the flippers: dark water the ball sinks into.
    context.fillStyle = '#05080f';
    context.fillRect(609, 690, 62, 22);
    context.fillStyle = PALETTE.danger;
    context.font = 'bold 13px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('▼ DRAIN ▼', 640, 701);
  }

  function drawFlipper(pivot, angle) {
    const tip = flipperTip(pivot, angle);
    line(pivot.x, pivot.y, tip.x, tip.y, 16, PALETTE.flipper);
    line(pivot.x, pivot.y, tip.x, tip.y, 8, '#ffc46b');
    circle(pivot.x, pivot.y, 9, PALETTE.gold, PALETTE.wallDark, 2);
  }

  function drawBall(ball) {
    const glow = context.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, BALL.radius + 6);
    glow.addColorStop(0, 'rgba(245, 240, 230, 0.9)');
    glow.addColorStop(0.6, 'rgba(245, 240, 230, 0.25)');
    glow.addColorStop(1, 'rgba(245, 240, 230, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius + 6, 0, Math.PI * 2);
    context.fill();
    circle(ball.x, ball.y, BALL.radius, PALETTE.ball, PALETTE.ballShade, 2);
    circle(ball.x - 3, ball.y - 4, 3.5, '#ffffff');
  }

  function drawPlunger(state, table) {
    const lane = table.lane;
    // The spring at the foot of the launch lane, under the ball: it sinks a
    // little as the plunger charges.
    line(lane.x, 699, lane.x, 694 + state.plungerPower * 4, 6, PALETTE.wall);
    circle(lane.x, 692 + state.plungerPower * 4, 5, PALETTE.gold, PALETTE.wallDark, 2);
    if (state.charging) {
      // The power meter beside the lane, with the skill-shot band in gold.
      const x = lane.right + 6;
      const y0 = 640;
      const h = 220;
      context.fillStyle = '#1d3a4f';
      context.fillRect(x, y0 - h, 14, h);
      context.fillStyle = PALETTE.gold;
      context.fillRect(x, y0 - h * 0.82, 14, h * 0.2);
      context.fillStyle = PALETTE.ramp;
      context.fillRect(x, y0 - h * state.plungerPower, 14, h * state.plungerPower);
      context.fillStyle = PALETTE.text;
      context.font = 'bold 13px system-ui, sans-serif';
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      context.fillText('POWER', x + 20, y0 - h + 8);
    }
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 14, 30, PALETTE.text, 'left', 'top');
    text(bestLabel(best), FIELD.width / 2, 14, 22, PALETTE.muted, 'center', 'top');
    const ballsLeft = state.ballsLeft;
    text(ballLabel(state.ballNumber), FIELD.width - 24, 14, 22, PALETTE.text, 'right', 'top');
    // Balls left, as little moons.
    for (let i = 0; i < ballsLeft; i += 1) {
      circle(FIELD.width - 120 - i * 26, 52, 8, PALETTE.gold, PALETTE.wallDark, 1);
    }
    if (state.multiplier > 1) {
      context.fillStyle = PALETTE.gold;
      context.font = 'bold 22px system-ui, sans-serif';
      context.textAlign = 'left';
      context.textBaseline = 'top';
      context.fillText(`x${state.multiplier} FESTIVAL`, 24, 52);
    }
    if (state.messageTimer > 0 && state.message !== '') {
      context.font = 'bold 26px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const w = context.measureText(state.message).width + 36;
      context.fillStyle = 'rgba(10, 16, 32, 0.85)';
      context.fillRect((FIELD.width - w) / 2, 84, w, 44);
      context.fillStyle = PALETTE.gold;
      context.fillText(state.message, FIELD.width / 2, 107);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 16, 32, 0.72)';
    context.fillRect(x - 12, y - 12, PANEL.width + 24, height + 24);
    context.fillStyle = PALETTE.panelSolid;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.gold, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.lantern, 'center');
  }

  const TITLE_LINES = [
    'A lantern festival on the river — keep the moon-ball alive.',
    'Light all five lanterns for Festival: score x2, extra ball.',
    'Bumpers 100 · Lanterns 150 · Ramps 250 · Full tide 1000',
    'Flippers: ← → or Z / — mouse: press a side of the table.',
    'Launch: hold Space (or press the lane), release in the gold band.',
    '',
  ];
  const PAUSED_LINES = ['The lanterns will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the table, then the HUD or a panel for the screen. */
  function draw(state, table, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTable(state, table);
    drawFlipper(FLIPPER.leftPivot, state.leftAngle);
    drawFlipper(FLIPPER.rightPivot, state.rightAngle);
    for (const ball of state.balls) if (ball.active) drawBall(ball);
    drawPlunger(state, table);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('Lantern Tide Pinball', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = scoreLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
