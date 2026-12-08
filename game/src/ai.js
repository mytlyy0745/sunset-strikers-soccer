// The brains of the eleven players the human does not control.
// Every AI player re-decides a few times a second: chase the ball,
// carry it, pass under pressure, shoot in range, or hold shape.
// Goalkeepers guard their line and rush loose balls near the box.

import { AI, BALL, CENTRE, GOAL, PITCH, PLAYER } from './config.js';
import { passTo, shoot } from './physics.js';
import { allPlayers } from './world.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Where a player stands when their team does not have the ball:
// their formation spot, shifted toward the ball so the shape stays
// compact instead of spread across the whole pitch.
function shapeSpot(player, ball, attackingRight) {
  const fx = attackingRight ? 0.5 : 0.5;
  void fx;
  const shiftX = (ball.x - CENTRE.x) * 0.22;
  const shiftY = (ball.y - CENTRE.y) * 0.3;
  return { x: clamp(player.homeX + shiftX, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(player.homeY + shiftY, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

// The nearest rival to a point, and how far away they are.
function nearestRival(match, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of allPlayers(match)) {
    if (p.team === team) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}

// Steer a player toward a target at full pace; returns the velocity
// the physics step should aim for.
function seek(player, tx, ty) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { x: 0, y: 0 };
  const speed = PLAYER.maxSpeed * 0.92;
  return { x: (dx / d) * speed, y: (dy / d) * speed };
}

// The player carrying the ball: dribble at goal, shoot in range,
// pass when a rival closes in. Shooting and passing are decisions,
// made a few times a second — not every frame — so the carrier
// dribbles into space first and does not fire at the first sight
// of the goal.
function carryBall(match, carrier, dt, rng) {
  const goalX = carrier.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = CENTRE.y;
  const dGoal = dist(carrier.x, carrier.y, goalX, goalY);
  const angle = Math.abs(Math.atan2(goalY - carrier.y, goalX - carrier.x));
  const pressure = nearestRival(match, carrier.team, carrier.x, carrier.y);
  const inShootingLane = angle < AI.shootAngle || dGoal < 190;

  carrier.think -= dt;
  if (carrier.think <= 0) {
    carrier.think = AI.reaction + rng() * 0.15;
    if (carrier.kickTimer <= 0 && dGoal < AI.shootRange && inShootingLane && rng() < 0.75) {
      // Aim at a corner, but not every shot is on target: the
      // widest aims fly past the post instead of in.
      const aimY = (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.65);
      shoot(match, carrier, 0.55 + rng() * 0.4, aimY);
      return { x: 0, y: 0 };
    }
    if (carrier.kickTimer <= 0 && pressure.distance < AI.passUnderPressure && rng() < 0.4) {
      // Pass upfield, away from the pressing rival.
      const dirX = carrier.team === 'home' ? 1 : -1;
      const dirY = pressure.player ? (carrier.y < pressure.player.y ? -0.7 : 0.7) : 0;
      if (passTo(match, carrier, dirX, dirY)) return { x: 0, y: 0 };
    }
  }
  // Dribble: at the goal, but bend around the nearest rival.
  let tx = goalX;
  let ty = goalY + (carrier.y - goalY) * 0.4;
  if (pressure.player && pressure.distance < 90) {
    const away = carrier.y < pressure.player.y ? -1 : 1;
    ty = clamp(carrier.y + away * 120, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    // Sidestep around the rival, but keep advancing at the goal —
    // never dribble into the corner boards.
  }
  return seek(carrier, tx, ty);
}

// A goalkeeper: hold the line at the ball's height, come out for a
// loose ball in the box, and clear it upfield when they catch one.
function keeperBrain(match, keeper, dt, rng) {
  const ball = match.ball;
  const ownGoalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const mouthTop = CENTRE.y - GOAL.mouth / 2;
  const mouthBottom = CENTRE.y + GOAL.mouth / 2;
  if (ball.owner === keeper) {
    if (keeper.kickTimer <= 0) {
      const dirX = keeper.team === 'home' ? 1 : -1;
      passTo(match, keeper, dirX, (rng() - 0.5) * 1.2);
    }
    return { x: 0, y: 0 };
  }
  const ballNear = dist(ball.x, ball.y, ownGoalX, CENTRE.y) < 260;
  if (!ball.owner && ballNear && Math.abs(ball.x - ownGoalX) < AI.keeperRush + 60) {
    return seek(keeper, ball.x, ball.y);
  }
  // Shot stopping: a fast ball heading for our goal gets its crossing
  // point predicted, and the keeper dives for it.
  if (!ball.owner) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const towardGoal = keeper.team === 'home' ? ball.vx < -380 : ball.vx > 380;
    if (ballSpeed > 380 && towardGoal) {
      const t = (ownGoalX - ball.x) / ball.vx;
      if (t > 0 && t < 0.45) {
        const crossY = ball.y + ball.vy * t;
        if (Math.abs(crossY - CENTRE.y) < GOAL.mouth / 2 + 34) {
          const diveX = ownGoalX + (keeper.team === 'home' ? 30 : -30);
          return seek(keeper, diveX, clamp(crossY, mouthTop + 8, mouthBottom - 8));
        }
      }
    }
  }
  const guardX = ownGoalX + (keeper.team === 'home' ? 26 : -26);
  const guardY = clamp(ball.y, mouthTop + 12, mouthBottom - 12);
  return seek(keeper, guardX, guardY);
}

// One AI decision for one player. `controlled` is the human's player:
// the AI never steers them.
export function aiMove(match, player, controlled, dt, rng) {
  if (player === controlled) return { x: 0, y: 0 };
  const ball = match.ball;
  const attackingRight = player.team === 'home';
  if (player.role === 'GK') return keeperBrain(match, player, dt, rng);
  if (ball.owner === player) return carryBall(match, player, dt, rng);

  const ownerTeam = ball.owner ? ball.owner.team : null;
  if (!ball.owner) {
    // Loose ball: the nearest of the team chases it, the rest hold
    // their shape instead of swarming it.
    const mates = (player.team === 'home' ? match.home : match.away).filter((p) => p.role !== 'GK');
    const ranked = mates.map((p) => ({ p, d: dist(p.x, p.y, ball.x, ball.y) })).sort((a, b) => a.d - b.d);
    const chasing = ranked[0] && ranked[0].p === player;
    if (chasing) return seek(player, ball.x, ball.y);
    const spot = shapeSpot(player, ball, attackingRight);
    return seek(player, spot.x, spot.y);
  }
  if (ownerTeam === player.team) {
    // Our ball: forwards run into space ahead of the carrier, the rest
    // spread out to offer a pass.
    if (player.role === 'FW') {
      const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
      const runX = clamp(ball.x + (attackingRight ? 170 : -170), PITCH.x + 40, PITCH.x + PITCH.w - 40);
      const runY = clamp(player.homeY + (player.num === 9 ? -70 : 70), PITCH.y + 30, PITCH.y + PITCH.h - 30);
      void goalX;
      return seek(player, runX, runY);
    }
    const spot = shapeSpot(player, ball, attackingRight);
    return seek(player, spot.x, spot.y);
  }
  // Their ball: the nearest outfield player presses, the next cuts the
  // passing lane toward our goal, the rest hold shape.
  const mates = (player.team === 'home' ? match.home : match.away).filter((p) => p.role !== 'GK');
  const ranked = mates.map((p) => ({ p, d: dist(p.x, p.y, ball.owner.x, ball.owner.y) })).sort((a, b) => a.d - b.d);
  if (ranked[0] && ranked[0].p === player) return seek(player, ball.owner.x, ball.owner.y);
  if (ranked[1] && ranked[1].p === player) {
    const goalX = attackingRight ? PITCH.x : PITCH.x + PITCH.w;
    const midX = (ball.owner.x + goalX) / 2;
    const midY = (ball.owner.y + CENTRE.y) / 2;
    return seek(player, midX, midY);
  }
  const spot = shapeSpot(player, ball, attackingRight);
  return seek(player, spot.x, spot.y);
}

// The human's team also needs an autopilot for screenshots: the same
// brains, with the controlled player driven by a simple policy that
// chases the ball and shoots in range.
export function autopilotMove(match, player, dt, rng) {
  const ball = match.ball;
  if (player.role === 'GK') return keeperBrain(match, player, dt, rng);
  if (ball.owner === player) return carryBall(match, player, dt, rng);
  if (!ball.owner) return seek(player, ball.x, ball.y);
  if (ball.owner.team === player.team) {
    if (player.role === 'FW') {
      const dir = player.team === 'home' ? 1 : -1;
      return seek(player, clamp(ball.x + dir * 150, PITCH.x + 40, PITCH.x + PITCH.w - 40), player.homeY);
    }
    const spot = shapeSpot(player, ball, player.team === 'home');
    return seek(player, spot.x, spot.y);
  }
  const d = dist(player.x, player.y, ball.owner.x, ball.owner.y);
  if (d < AI.pressDistance) return seek(player, ball.owner.x, ball.owner.y);
  const spot = shapeSpot(player, ball, player.team === 'home');
  return seek(player, spot.x, spot.y);
}

export { BALL };
