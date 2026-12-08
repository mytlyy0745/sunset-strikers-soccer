// Screenshot scenes (?shot=kickoff|attack|goal|fulltime). Each one plays
// the real match forward from a fresh world with the autopilot driving
// both teams, at fixed 60 Hz steps, and freezes the frame at the
// moment the scene wants — so every screenshot is a real render of
// the game's own code, and the same seed always gives the same frame.

import { BALL, CENTRE, MATCH, PITCH } from './config.js';
import { makeRng } from './random.js';
import { autopilotMove } from './ai.js';
import { separatePlayers, shoot, stepBall, stepPlayer } from './physics.js';
import { makeMatch, resetKickoff } from './world.js';
import { spawnConfetti } from './render.js';

const STEP = 1 / 60;
const clone = (state) => JSON.parse(JSON.stringify(state));

// One fixed step of a match with nobody at the keyboard: every player
// runs the autopilot, the clock runs, goals are scored and celebrated.
function simStep(match, rng) {
  const ball = match.ball;
  for (const player of [...match.home, ...match.away]) {
    const move = autopilotMove(match, player, STEP, rng);
    const hasBall = ball.owner === player;
    stepPlayer(player, move.x, move.y, STEP, { hasBall, sprint: false });
  }
  separatePlayers(match);
  const scorer = stepBall(match, STEP);
  if (scorer) {
    match.score[scorer] += 1;
    match.goalTeam = scorer;
    match.goalScorer = scorer;
    match.excitement = 1;
    match.crowdWave = 1;
    const goalX = scorer === 'home' ? 1160 : 120;
    spawnConfetti(match, goalX, 360, rng);
    // No kickoff reset here: the caller decides — the goal scene
    // freezes the celebration, the full-time scene plays on.
    return scorer;
  }
  if (match.clock > 0) match.clock -= STEP;
  match.excitement = Math.max(0.2, match.excitement - 0.05 * STEP);
  match.crowdWave = Math.max(0, match.crowdWave - 0.3 * STEP);
  return null;
}

// Let confetti fall and the crowd bounce while the goal banner is up.
function celebrate(match, rng, seconds) {
  match.phase = 'goal';
  for (let t = 0; t < seconds; t += STEP) {
    for (const piece of match.particles) {
      piece.vy += 320 * STEP;
      piece.x += piece.vx * STEP;
      piece.y += piece.vy * STEP;
      piece.rot += piece.spin * STEP;
      piece.life -= STEP;
    }
    match.particles = match.particles.filter((p) => p.life > 0);
    match.phaseTime += STEP;
  }
}

function kickoffScene(seed) {
  const rng = makeRng(seed);
  const match = makeMatch();
  resetKickoff(match, 'home');
  match.phase = 'play';
  for (let t = 0; t < 0.4; t += STEP) simStep(match, rng);
  match.phase = 'play';
  return match;
}

function attackScene(seed) {
  const rng = makeRng(seed);
  const match = makeMatch();
  resetKickoff(match, 'home');
  match.phase = 'play';
  let best = null;
  let bestScore = -Infinity;
  for (let t = 0; t < 75; t += STEP) {
    const scorer = simStep(match, rng);
    if (scorer) break; // a goal ended the attack; keep the shot frame
    const ball = match.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (!ball.owner && speed > 520) {
      // A shot in flight: the best frame is mid-range — close
      // enough to read as danger, far enough to see the shooter
      // and the keeper set — and travelling toward a goal.
      const nearGoal = Math.min(Math.abs(ball.x - 96), Math.abs(ball.x - 1184));
      const towardGoal = (ball.x < 640 && ball.vx < 0) || (ball.x > 640 && ball.vx > 0);
      // Reject freeze-frames that read as a scrum or a touchline
      // scramble: 3+ players within ~55 px of the ball, or the ball
      // within ~60 px of any touchline.
      const nearBall = [...match.home, ...match.away].filter(
        (p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 55,
      ).length;
      const nearLine = Math.min(
        ball.x - PITCH.x,
        PITCH.x + PITCH.w - ball.x,
        ball.y - PITCH.y,
        PITCH.y + PITCH.h - ball.y,
      );
      // The shooter should still be near the ball, so the frame
      // shows who struck it.
      const shooterNear = [...match.home, ...match.away].some(
        (p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 130,
      );
      if (towardGoal && nearGoal > 120 && nearGoal < 650 && nearBall < 3 && nearLine >= 60 && shooterNear) {
        const score = speed - Math.abs(nearGoal - 350) * 0.5 - nearBall * 15;
        if (score > bestScore) {
          bestScore = score;
          best = clone(match);
        }
      }
    }
    if (match.clock <= 0) break;
  }
  if (best) {
    best.phase = 'play';
    return best;
  }
  // No shot happened: stage one by hand from open play and let it fly.
  const retry = makeMatch();
  resetKickoff(retry, 'home');
  retry.phase = 'play';
  for (let t = 0; t < 20; t += STEP) simStep(retry, rng);
  const carrier = retry.ball.owner ?? retry.home[3];
  retry.ball.owner = carrier;
  retry.ball.x = carrier.x;
  retry.ball.y = carrier.y;
  shoot(retry, carrier, 0.85, 0.7);
  for (let t = 0; t < 0.35; t += STEP) stepBall(retry, STEP);
  retry.phase = 'play';
  return retry;
}

// After a goal, spread the players out for the celebration freeze:
// the scorer stays by the goal, the keepers stay on their lines, and
// everyone else drifts back toward their formation spot — so the
// frozen frame never shows a goal-mouth pile-up. Several separation
// passes then resolve any remaining overlaps.
function scatterCelebration(match) {
  const goalX = match.goalTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const team = match.goalTeam === 'home' ? match.home : match.away;
  let scorer = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - goalX, p.y - CENTRE.y);
    if (d < bestD) {
      bestD = d;
      scorer = p;
    }
  }
  for (const p of [...match.home, ...match.away]) {
    if (p === scorer || p.role === 'GK') continue;
    p.x += (p.homeX - p.x) * 0.7;
    p.y += (p.homeY - p.y) * 0.7;
  }
  for (let i = 0; i < 8; i += 1) separatePlayers(match);
}

function goalScene(seed) {
  const rng = makeRng(seed);
  const match = makeMatch();
  resetKickoff(match, 'home');
  match.phase = 'play';
  let scorer = null;
  for (let t = 0; t < MATCH.seconds; t += STEP) {
    scorer = simStep(match, rng);
    if (scorer) break;
    if (match.clock <= 0) break;
  }
  if (!scorer) {
    // A goalless sim: put the ball on the spot in front of an open
    // goal and let the physics score it, so the scene still shows a
    // real goal rather than a staged picture.
    const retry = makeMatch();
    resetKickoff(retry, 'home');
    retry.phase = 'play';
    retry.ball.owner = null;
    retry.ball.x = 980;
    retry.ball.y = 340;
    retry.ball.vx = 700;
    retry.ball.vy = 40;
    for (let t = 0; t < 2; t += STEP) {
      const s = stepBall(retry, STEP);
      if (s) {
        scorer = s;
        retry.score[s] += 1;
        retry.goalTeam = s;
        retry.excitement = 1;
        retry.crowdWave = 1;
        spawnConfetti(retry, 1160, 360, rng);
        break;
      }
    }
    // Freeze the celebration early (~0.6 s), before the players can
    // converge into a pile-up at the goal mouth, and scatter the
    // non-scorers back toward their shape.
    scatterCelebration(retry);
    celebrate(retry, rng, 0.6);
    retry.phase = 'goal';
    return retry;
  }
  scatterCelebration(match);
  celebrate(match, rng, 0.6);
  match.phase = 'goal';
  return match;
}

function fulltimeScene(seed) {
  const rng = makeRng(seed);
  const match = makeMatch();
  resetKickoff(match, 'home');
  match.phase = 'play';
  for (let t = 0; t < MATCH.seconds + 2; t += STEP) {
    const scorer = simStep(match, rng);
    if (scorer) resetKickoff(match, scorer === 'home' ? 'away' : 'home');
    if (match.clock <= 0) break;
  }
  match.clock = 0;
  // Tidy the pitch for the final frame: back to formation, ball on
  // the spot, so the full-time overlay sits over a calm scene. The
  // ball sits low on the grass, clear of the overlay text, so it
  // stays visible in the frame.
  resetKickoff(match, 'home');
  match.ball.x = CENTRE.x;
  match.ball.y = 480;
  match.clock = 0;
  match.phase = 'fulltime';
  return match;
}

export function stageShot(name, seed) {
  if (name === 'attack') return attackScene(seed);
  if (name === 'goal') return goalScene(seed);
  if (name === 'fulltime') return fulltimeScene(seed);
  return kickoffScene(seed);
}

export { BALL };
