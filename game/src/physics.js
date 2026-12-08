// Ball and player physics: dribbling, trapping, shooting, passing,
// post bounces and goal detection. No rendering here — this file only
// moves numbers, so the same step runs in play and in screenshots.

import { BALL, CENTRE, GOAL, PITCH, PLAYER } from './config.js';
import { goalMouthY } from './world.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Move one player toward a desired velocity, with acceleration and a
// speed cap that sprinting and dribbling both modify.
export function stepPlayer(player, wantX, wantY, dt, opts = {}) {
  const sprinting = Boolean(opts.sprint) && player.stamina > 1;
  let top = sprinting ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
  if (opts.hasBall) top *= PLAYER.dribbleSpeed;
  const want = Math.hypot(wantX, wantY);
  if (want > 0.01) {
    const nx = wantX / want;
    const ny = wantY / want;
    player.vx += nx * PLAYER.accel * dt;
    player.vy += ny * PLAYER.accel * dt;
  } else {
    // No input: strong braking so players stop crisply.
    player.vx *= Math.max(0, 1 - 10 * dt);
    player.vy *= Math.max(0, 1 - 10 * dt);
  }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > top) {
    player.vx = (player.vx / speed) * top;
    player.vy = (player.vy / speed) * top;
  }
  player.x = clamp(player.x + player.vx * dt, PITCH.x - 6, PITCH.x + PITCH.w + 6);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 6, PITCH.y + PITCH.h + 6);
  player.moving = speed > 30;
  player.sprinting = sprinting && player.moving;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.sprintRegen * dt);
  if (player.kickTimer > 0) player.kickTimer -= dt;
}

// The ball rides a step ahead of its owner's run, so dribbling reads
// as the ball at the player's feet rather than glued to their chest.
export function dribbleBall(match, dt) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner) return;
  const speed = Math.hypot(owner.vx, owner.vy);
  const nx = speed > 20 ? owner.vx / speed : owner.team === 'home' ? 1 : -1;
  const ny = speed > 20 ? owner.vy / speed : 0;
  ball.x = owner.x + nx * (PLAYER.radius + BALL.radius + 2);
  ball.y = owner.y + ny * (PLAYER.radius + BALL.radius + 2);
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.height = Math.max(0, ball.height - 60 * dt);
}

// A free ball rolls, slows on the grass, bounces off posts and the
// touchlines, and is trapped by the first player it reaches gently.
// Returns 'home' | 'away' when a goal is scored, else null.
export function stepBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    dribbleBall(match, dt);
    return null;
  }
  const decay = Math.exp(-BALL.friction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.height = Math.max(0, ball.height - 90 * dt);
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;

  // Goal lines: inside the mouth the ball flies in; outside it, the
  // post and the goal frame turn it back.
  if (ball.x < PITCH.x - BALL.radius) {
    if (inMouth) return 'away'; // away scored in the home (left) goal
    ball.x = PITCH.x - BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.w + BALL.radius) {
    if (inMouth) return 'home';
    ball.x = PITCH.x + PITCH.w + BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  // Behind the goal line but inside the net: keep it in the net.
  if (ball.x < PITCH.x - GOAL.depth) ball.x = PITCH.x - GOAL.depth;
  if (ball.x > PITCH.x + PITCH.w + GOAL.depth) ball.x = PITCH.x + PITCH.w + GOAL.depth;
  // Touchlines.
  if (ball.y < PITCH.y + BALL.radius) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.5;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL.radius) {
    ball.y = PITCH.y + PITCH.h - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.5;
  }
  // The two posts: small hard circles that ping the ball away.
  for (const postY of [mouth.top, mouth.bottom]) {
    for (const postX of [PITCH.x, PITCH.x + PITCH.w]) {
      const d = dist(ball.x, ball.y, postX, postY);
      if (d < BALL.radius + 4 && d > 0.01) {
        const nx = (ball.x - postX) / d;
        const ny = (ball.y - postY) / d;
        const into = ball.vx * nx + ball.vy * ny;
        if (into < 0) {
          ball.vx -= 2 * into * nx;
          ball.vy -= 2 * into * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
        }
        ball.x = postX + nx * (BALL.radius + 4);
        ball.y = postY + ny * (BALL.radius + 4);
      }
    }
  }

  // Trapping: a slow ball near a player sticks to their feet. A
  // goalkeeper parries a hard shot instead: the ball is punched away
  // from their own goal, never allowed through. Keepers reach further
  // and hold harder shots than outfield players.
  for (const player of [...match.home, ...match.away]) {
    const d = dist(ball.x, ball.y, player.x, player.y);
    const speed = Math.hypot(ball.vx, ball.vy);
    const trapRadius = player.role === 'GK' ? 30 : PLAYER.trapRadius;
    const trapMax = player.role === 'GK' ? 430 : PLAYER.trapMaxSpeed;
    if (d < trapRadius + BALL.radius) {
      if (speed < trapMax) {
        ball.owner = player;
        ball.lastTouch = player.team;
        ball.vx = 0;
        ball.vy = 0;
        return null;
      }
      if (player.role === 'GK') {
        const awayX = player.team === 'home' ? 1 : -1;
        const side = ball.y < CENTRE.y ? -1 : 1;
        ball.vx = awayX * speed * 0.6;
        ball.vy = side * speed * 0.45;
        ball.x = player.x + awayX * (trapRadius + BALL.radius);
        ball.y = player.y + side * (trapRadius + BALL.radius);
        return null;
      }
      // A hard shot rattles off an outfield player instead.
      const nx = (ball.x - player.x) / (d || 1);
      const ny = (ball.y - player.y) / (d || 1);
      ball.vx = nx * speed * 0.45;
      ball.vy = ny * speed * 0.45;
      ball.x = player.x + nx * (trapRadius + BALL.radius);
      ball.y = player.y + ny * (trapRadius + BALL.radius);
      return null;
    }
  }
  return null;
}

// Shoot toward the opponent's goal. `power` 0..1 sets the speed and
// how high the ball lifts; `aimY` bends the shot toward a corner.
export function shoot(match, shooter, power, aimY) {
  const goalX = shooter.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2 + aimY * (GOAL.mouth / 2 - 14);
  const dx = goalX - shooter.x;
  const dy = goalY - shooter.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotMinSpeed + power * (BALL.shotMaxSpeed - BALL.shotMinSpeed);
  match.ball.owner = null;
  match.ball.vx = (dx / d) * speed;
  match.ball.vy = (dy / d) * speed;
  match.ball.height = 4 + power * 16;
  match.ball.lastTouch = shooter.team;
  shooter.kickTimer = PLAYER.kickCooldown;
  match.shots[shooter.team] += 1;
}

// Pass to the teammate best placed in direction (dx, dy): the one
// furthest along that line without being too far off it.
export function passTo(match, passer, dx, dy) {
  const teammates = (passer.team === 'home' ? match.home : match.away).filter((p) => p !== passer);
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    const rx = mate.x - passer.x;
    const ry = mate.y - passer.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(rx * uy - ry * ux);
    if (along < 20) continue;
    const score = along - across * 1.6;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the receiver: aim where they will be, not where they are.
  const flight = dist(passer.x, passer.y, best.x, best.y) / BALL.passSpeed;
  const tx = best.x + best.vx * flight;
  const ty = best.y + best.vy * flight;
  const tdx = tx - passer.x;
  const tdy = ty - passer.y;
  const td = Math.hypot(tdx, tdy) || 1;
  match.ball.owner = null;
  match.ball.vx = (tdx / td) * BALL.passSpeed;
  match.ball.vy = (tdy / td) * BALL.passSpeed;
  match.ball.height = 0;
  match.ball.lastTouch = passer.team;
  passer.kickTimer = PLAYER.kickCooldown;
  return true;
}

// Keep outfield players from crowding the goalkeeper's box or each other.
// Separation never pushes a player off the pitch: every push ends in a
// clamp, or a player pinned in a corner stays pinned forever.
export function separatePlayers(match) {
  const players = [...match.home, ...match.away];
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      // Keep a visible gap between shirts: the old 24 px minimum let
      // the 13 px-radius circles overlap on screen, which read as a
      // scrum in still frames. 28 px clears the 26 px diameter.
      const min = PLAYER.radius * 2 + 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of players) {
    p.x = Math.min(PITCH.x + PITCH.w + 6, Math.max(PITCH.x - 6, p.x));
    p.y = Math.min(PITCH.y + PITCH.h + 6, Math.max(PITCH.y - 6, p.y));
  }
}
