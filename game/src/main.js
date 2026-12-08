// Sunset Strikers — the game loop and match flow (v3).
// main.js owns the frame: it reads input, steps the match, and asks
// render.js to draw it. The rules live in physics.js, the brains in
// ai.js, the pictures in render.js. v3 switches control the instant
// possession changes (no more half-second lag after a pass) and shows
// a PAUSED card while the tab is hidden.

import { BALL, CANVAS, MATCH, PITCH } from './config.js';
import { ensureAudio, playCheer, playClick, playKick, playWhistle } from './audio.js';
import { aiMove } from './ai.js';
import { endFrame, installInput, moveVector, passPressed, shootHeld, sprintHeld, takeClick, wasPressed } from './input.js';
import { dribbleBall, passTo, separatePlayers, shoot, stepBall, stepPlayer } from './physics.js';
import { buildCrowd, render, spawnConfetti } from './render.js';
import { makeMatch, resetKickoff } from './world.js';
import { stageShot } from './shots.js';
import { makeRng } from './random.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

buildCrowd(seed);
installInput(canvas);

let match = makeMatch();
let time = 0;
let charge = 0;
let charging = false;
let controlTimer = 0;
let muted = false;
let paused = false;
const rng = makeRng(seed * 7919 + 13);

function beep(fn) {
  if (!muted) fn();
}

// The human always controls a blue shirt. The carrier, the moment
// Azure win the ball, otherwise the nearest blue shirt to where the
// ball is heading. Possession changes switch at once; loose balls
// re-pick their chaser a few times a second.
function updateControlled() {
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 'home') {
    match.controlled = ball.owner;
    return;
  }
  const targetX = ball.owner ? ball.owner.x : ball.x + ball.vx * 0.25;
  const targetY = ball.owner ? ball.owner.y : ball.y + ball.vy * 0.25;
  let best = null;
  let bestD = Infinity;
  for (const player of match.home) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - targetX, player.y - targetY);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

function onGoal(scorer) {
  match.score[scorer] += 1;
  match.goalTeam = scorer;
  match.goalScorer = scorer;
  match.phase = 'goal';
  match.phaseTime = 0;
  match.excitement = 1;
  match.crowdWave = 1;
  const goalX = scorer === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(match, goalX, 360, rng);
  beep(playCheer);
  beep(() => playWhistle(false));
}

function startMatch() {
  match = makeMatch();
  resetKickoff(match, 'home');
  match.phase = 'kickoff';
  match.phaseTime = 0;
  charge = 0;
  charging = false;
  beep(playClick);
  beep(() => playWhistle(false));
}

function endMatch() {
  match.phase = 'fulltime';
  match.phaseTime = 0;
  match.clock = 0;
  beep(() => playWhistle(true));
}

function humanTurn(dt) {
  const ball = match.ball;
  const me = match.controlled;
  const move = moveVector();
  const hasBall = ball.owner === me;
  stepPlayer(me, move.x * 300, move.y * 300, dt, { hasBall, sprint: sprintHeld() });

  // Shooting: hold Space to charge, release to shoot. A tap is a
  // quick low shot; a full hold is a rising rocket. Passing cancels
  // a charge instead of wasting it.
  if (hasBall && me.kickTimer <= 0) {
    if (shootHeld()) {
      charging = true;
      charge = Math.min(1, charge + dt / BALL.chargeSeconds);
    } else if (charging) {
      const aimY = move.y !== 0 ? move.y * 0.85 : (rng() - 0.5) * 0.9;
      shoot(match, me, 0.25 + charge * 0.75, aimY);
      beep(() => playKick(charge));
      charging = false;
      charge = 0;
    }
  } else if (!shootHeld()) {
    charging = false;
    charge = 0;
  }

  // Passing: X passes in the run direction; a click passes toward
  // the point clicked.
  if (hasBall && me.kickTimer <= 0) {
    const click = takeClick();
    if (passPressed()) {
      charging = false;
      charge = 0;
      const dirX = move.x !== 0 || move.y !== 0 ? move.x : 1;
      if (passTo(match, me, dirX, move.y)) beep(() => playKick(0.25));
    } else if (click) {
      charging = false;
      charge = 0;
      if (passTo(match, me, click.x - me.x, click.y - me.y)) beep(() => playKick(0.25));
    }
  } else {
    takeClick();
  }
  return me;
}

function stepPlay(dt) {
  const ball = match.ball;
  const before = ball.owner;
  controlTimer -= dt;
  if (controlTimer <= 0) {
    updateControlled();
    controlTimer = 0.4;
  }

  const me = humanTurn(dt);

  // Everyone else thinks for themselves.
  for (const player of [...match.home, ...match.away]) {
    if (player === me) continue;
    const mv = aiMove(match, player, me, dt, rng);
    stepPlayer(player, mv.x, mv.y, dt, { hasBall: ball.owner === player, sprint: false });
  }
  separatePlayers(match);
  if (ball.owner) dribbleBall(match, dt);
  const scorer = stepBall(match, dt);
  if (scorer) {
    onGoal(scorer);
    return;
  }
  // Possession changed hands this step: hand the human the new
  // carrier (or the nearest chaser) right away, not next tick.
  if (ball.owner !== before) updateControlled();
  match.clock -= dt;
  if (match.clock <= 0) endMatch();
}

function stepGoal(dt) {
  match.phaseTime += dt;
  for (const piece of match.particles) {
    piece.vy += 320 * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.spin * dt;
    piece.life -= dt;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  if (match.phaseTime >= MATCH.goalCelebrationSeconds) {
    resetKickoff(match, match.goalTeam === 'home' ? 'away' : 'home');
    match.phase = 'kickoff';
    match.phaseTime = 0;
  }
}

function step(dt) {
  time += dt;
  match.excitement = Math.max(0.2, match.excitement - 0.12 * dt);
  match.crowdWave = Math.max(0, match.crowdWave - 0.3 * dt);

  if (match.phase === 'title') {
    if (wasPressed('Enter') || wasPressed('Space') || takeClick()) {
      ensureAudio();
      startMatch();
    }
    return;
  }
  if (match.phase === 'kickoff') {
    match.phaseTime += dt;
    if (match.phaseTime >= MATCH.kickoffPauseSeconds) {
      match.phase = 'play';
      match.phaseTime = 0;
    }
    return;
  }
  if (match.phase === 'goal') {
    stepGoal(dt);
    return;
  }
  if (match.phase === 'fulltime') {
    if (wasPressed('KeyR') || wasPressed('Enter') || takeClick()) {
      ensureAudio();
      startMatch();
    }
    return;
  }
  stepPlay(dt);
}

// Screenshot mode: stage one frozen frame and stop — no loop, no
// input, no sound. The frame is whatever the real match reached.
if (shotName) {
  match = stageShot(shotName, seed);
  render(ctx, match, 1.6, STEP, 0);
  document.title = `Sunset Strikers — ${shotName}`;
} else {
  // The match pauses when the tab hides, so the clock never runs
  // while nobody is watching. M mutes the synthesized crowd.
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
  });
  window.addEventListener('blur', () => {
    paused = true;
  });
  window.addEventListener('focus', () => {
    paused = false;
  });
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (wasPressed('KeyM')) muted = !muted;
    match.paused = paused;
    if (!paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    render(ctx, match, time, STEP, charging ? charge : 0);
    endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('pointerdown', ensureAudio, { once: true });
  document.addEventListener('keydown', ensureAudio, { once: true });
}
