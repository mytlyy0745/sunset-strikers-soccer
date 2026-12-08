// Everything the eye sees: sunset stands and a bouncing crowd, a
// striped pitch with marked areas, two goals, readable kits, a ball
// that lifts on hard shots, confetti, and the scoreboard. render.js
// only draws — it never moves the match.

import { AWAY, CANVAS, CENTRE, GOAL, HOME, MATCH, PITCH, PLAYER } from './config.js';
import { makeRng } from './random.js';
import { goalMouthY } from './world.js';

// Muted stand colours: the crowd should read as rows of fans, not
// confetti noise, so the palette stays desaturated and warm.
const CROWD_COLORS = ['#e2e8f0', '#cbd5e1', '#94a3b8', '#fbbf24', '#fca5a5', '#86efac', '#93c5fd', '#f9a8d4', '#fde68a', '#d6d3d1'];

let crowd = [];
let confettiColors = ['#fbbf24', '#f472b6', '#34d399', '#38bdf8', '#f8fafc', '#fb923c'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A fixed crowd, one dot per seat, in clear horizontal rows so the
// stands read as a stand. Fewer, slightly larger, muted dots than
// before: the old dense confetti speckle drowned the sky band.
export function buildCrowd(seed) {
  const rng = makeRng(seed);
  crowd = [];
  const bands = [
    { x: 24, y: 70, w: CANVAS.width - 48, h: 40 },
    { x: 24, y: 614, w: CANVAS.width - 48, h: 40 },
    { x: 24, y: 116, w: 56, h: 488 },
    { x: 1200, y: 116, w: 56, h: 488 },
  ];
  const stepX = 22;
  const stepY = 18;
  for (const band of bands) {
    const cols = Math.floor(band.w / stepX);
    const rows = Math.floor(band.h / stepY);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (rng() < 0.06) continue; // a few empty seats
        crowd.push({
          x: band.x + stepX / 2 + c * stepX + (rng() - 0.5) * 4,
          y: band.y + stepY / 2 + r * stepY + (rng() - 0.5) * 3,
          r: 4.2 + rng() * 0.9,
          color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
          phase: rng() * Math.PI * 2,
          speed: 2 + rng() * 3,
        });
      }
    }
  }
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  sky.addColorStop(0, '#312e81');
  sky.addColorStop(0.35, '#7c2d12');
  sky.addColorStop(0.62, '#c2410c');
  sky.addColorStop(1, '#451a03');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Low sun, sinking behind the far stand.
  const sun = ctx.createRadialGradient(640, 66, 4, 640, 66, 170);
  sun.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
  sun.addColorStop(0.4, 'rgba(251, 191, 36, 0.55)');
  sun.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(440, 0, 400, 260);
  // The sun disc itself, just under the scoreboard.
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(640, 66, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.beginPath();
  ctx.arc(640, 66, 15, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight glow in the corners.
  for (const x of [70, 1210]) {
    const glow = ctx.createRadialGradient(x, 60, 2, x, 60, 120);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 120, 0, 240, 180);
  }
}

function drawCrowd(ctx, match, time) {
  const excitement = match.excitement;
  for (const fan of crowd) {
    const bounce = Math.sin(time * fan.speed + fan.phase) * (1 + excitement * 5);
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - Math.max(0, bounce), fan.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 8, PITCH.y, PITCH.w / 8 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE.y - 110, 150, 220);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE.y - 62, 62, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, CENTRE.y, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const cx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const mouth = goalMouthY();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net: white mesh on a dark frame.
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), mouth.top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(x0, x0 + dir * GOAL.depth), mouth.top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= GOAL.depth; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * gx, mouth.top);
      ctx.lineTo(x0 + dir * gx, mouth.bottom);
      ctx.stroke();
    }
    for (let gy = mouth.top; gy <= mouth.bottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x0 + dir * GOAL.depth), gy);
      ctx.lineTo(Math.max(x0, x0 + dir * GOAL.depth), gy);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    for (const py of [mouth.top, mouth.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, player, controlled, time) {
  const team = player.team === 'home' ? HOME : AWAY;
  // Long golden-hour shadow, cast toward the camera (down-screen).
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x + 7, player.y + 15, PLAYER.radius * 1.15, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (player === controlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius + 6 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER.radius - 14);
    ctx.lineTo(player.x - 6, player.y - PLAYER.radius - 22);
    ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 22);
    ctx.closePath();
    ctx.fill();
  }
  // Jersey.
  ctx.fillStyle = team.jersey;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Sprint: a little motion streak behind the run.
  if (player.sprinting && player.moving) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x - player.vx * 0.06, player.y - player.vy * 0.06);
    ctx.lineTo(player.x - player.vx * 0.12, player.y - player.vy * 0.12);
    ctx.stroke();
  }
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), player.x, player.y + 0.5);
}

function drawBall(ctx, match, time) {
  const ball = match.ball;
  const lift = ball.height;
  // Drawn bigger than the physics radius on purpose: the ball is a
  // render-only 10.5 px so it stays readable at contact-sheet scale.
  // BALL.radius in config.js (physics) is untouched.
  const R = 10.5;
  const speed = Math.hypot(ball.vx, ball.vy);
  const by = ball.y - lift;
  // Motion trail: fading dots along the velocity, so a shot in flight
  // reads even in a still frame.
  if (speed > 200) {
    const ux = ball.vx / speed;
    const uy = ball.vy / speed;
    for (let i = 1; i <= 6; i += 1) {
      const fade = 1 - i / 7;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * fade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ball.x - ux * i * 10, by - uy * i * 10, Math.max(1.5, R * 0.75 * fade), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Faint pulsing ring, so the eye finds the ball at a glance.
  const pulse = 1 + Math.sin(time * 4) * 0.12;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, by, (R + 5) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  // Long shadow on the grass, cast toward the camera; the ball lifts
  // above it on hard shots.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 6, ball.y + 13, R * (1 - lift / 120), R * 0.5 * (1 - lift / 120), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, R + lift * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Pentagon patches, rotating as the ball rolls.
  ctx.fillStyle = '#1e293b';
  const spin = time * (speed / 60) + ball.x * 0.02;
  for (let i = 0; i < 3; i += 1) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.8, by + Math.sin(a) * 4.8, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, match, dt) {
  for (const piece of match.particles) {
    piece.vy += 320 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
    if (piece.life <= 0) continue;
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = Math.min(1, piece.life * 2);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function spawnConfetti(match, x, y, rng) {
  for (let i = 0; i < 26; i += 1) {
    match.particles.push({
      x: x + (rng() - 0.5) * 60,
      y: y + (rng() - 0.5) * 100,
      vx: (rng() - 0.5) * 260,
      vy: -120 - rng() * 180,
      rot: rng() * Math.PI,
      spin: (rng() - 0.5) * 12,
      life: 1.6 + rng() * 1.2,
      color: confettiColors[Math.floor(rng() * confettiColors.length)],
    });
  }
  if (match.particles.length > 400) match.particles.splice(0, match.particles.length - 400);
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const w = 640;
  const x = (CANVAS.width - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  roundRect(ctx, x, y, w, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = HOME.jersey;
  roundRect(ctx, x + 12, y + 9, 26, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(HOME.short, x + 25, y + 27);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(HOME.name, x + 48, y + 27);
  // Score, left of centre.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home} — ${match.score.away}`, x + 250, y + 27);
  // Clock, right of centre, with its label beneath.
  ctx.fillStyle = match.clock <= 10 && match.phase === 'play' ? '#f87171' : '#fde047';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clockText(match.clock), x + 400, y + 22);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(match.phase === 'fulltime' ? 'FULL TIME' : '90 SEC', x + 400, y + 42);
  // Away side.
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(AWAY.name, x + w - 48, y + 27);
  ctx.fillStyle = AWAY.jersey;
  roundRect(ctx, x + w - 38, y + 9, 26, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(AWAY.short, x + w - 25, y + 27);
}

function drawStamina(ctx, match) {
  const player = match.controlled;
  const x = 24;
  const y = CANVAS.height - 44;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  roundRect(ctx, x, y, 210, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPRINT', x + 10, y + 15);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  roundRect(ctx, x + 62, y + 10, 132, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
  roundRect(ctx, x + 62, y + 10, 132 * (player.stamina / 100), 10, 5);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · SPACE shoot · X pass · SHIFT sprint', CANVAS.width - 24, CANVAS.height - 28);
}

function drawCharge(ctx, match, charge) {
  if (charge <= 0) return;
  const player = match.controlled;
  const w = 64;
  const x = player.x - w / 2;
  const y = player.y - PLAYER.radius - 34;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
  roundRect(ctx, x - 3, y - 3, w + 6, 12, 6);
  ctx.fill();
  ctx.fillStyle = charge < 0.5 ? '#facc15' : charge < 0.85 ? '#fb923c' : '#ef4444';
  roundRect(ctx, x, y, w * charge, 6, 3);
  ctx.fill();
}

function drawBanner(ctx, title, subtitle, color) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fillRect(0, 250, CANVAS.width, 130);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, CANVAS.width / 2, 300);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(subtitle, CANVAS.width / 2, 348);
}

export function render(ctx, match, time, dt, charge) {
  drawSky(ctx, time);
  drawCrowd(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const player of match.away) drawPlayer(ctx, player, match.controlled, time);
  for (const player of match.home) drawPlayer(ctx, player, match.controlled, time);
  drawBall(ctx, match, time);
  drawConfetti(ctx, match, dt);
  drawScoreboard(ctx, match);
  drawStamina(ctx, match);
  drawCharge(ctx, match, charge);

  if (match.phase === 'title') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET STRIKERS', CANVAS.width / 2, 250);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('Golden Hour Derby — Azure FC vs Ember Rovers', CANVAS.width / 2, 312);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 19px system-ui, sans-serif';
    ctx.fillText('First to the final whistle wins. 90 seconds, 5-a-side, one golden sky.', CANVAS.width / 2, 352);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS.width / 2, 420);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move    SPACE (hold) — charge a shot    X — pass    SHIFT — sprint', CANVAS.width / 2, 462);
  } else if (match.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK-OFF', CANVAS.width / 2, 130);
  } else if (match.phase === 'goal') {
    const team = match.goalTeam === 'home' ? HOME : AWAY;
    drawBanner(ctx, 'GOAL!', `${team.name} score — ${match.score.home} : ${match.score.away}`, team.jersey === HOME.jersey ? '#60a5fa' : '#fb923c');
  } else if (match.phase === 'fulltime') {
    const winner = match.score.home === match.score.away ? null : match.score.home > match.score.away ? HOME : AWAY;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', CANVAS.width / 2, 240);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${HOME.name} ${match.score.home} — ${match.score.away} ${AWAY.name}`, CANVAS.width / 2, 312);
    ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(
      winner ? `${winner.name} take the Golden Hour Derby!` : 'Dead level under the sunset — a derby to remember.',
      CANVAS.width / 2,
      362,
    );
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText(`Shots — Azure ${match.shots.home} · Ember ${match.shots.away}      Press R to play again`, CANVAS.width / 2, 412);
  }
  if (match.paused) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', CANVAS.width / 2, 330);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 19px system-ui, sans-serif';
    ctx.fillText('Click the window to resume', CANVAS.width / 2, 378);
  }
}

export { MATCH };
