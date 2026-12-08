// The match state: two teams, a ball, a clock and the score.
// world.js only builds state and resets it — physics.js moves it,
// ai.js decides for it, render.js draws it.

import { AWAY, BALL, CENTRE, GOAL, HOME, MATCH, PITCH } from './config.js';

// Formation spots, as fractions of the pitch from the team's own goal.
const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5, num: 1 },
  { role: 'DF', x: 0.28, y: 0.28, num: 2 },
  { role: 'DF', x: 0.28, y: 0.72, num: 3 },
  { role: 'FW', x: 0.58, y: 0.3, num: 9 },
  { role: 'FW', x: 0.58, y: 0.7, num: 10 },
];

function makePlayer(team, slot, attackingRight) {
  const fx = attackingRight ? slot.x : 1 - slot.x;
  const x = PITCH.x + fx * PITCH.w;
  const y = PITCH.y + slot.y * PITCH.h;
  return {
    team: team.key,
    role: slot.role,
    num: slot.num,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    stamina: 100,
    kickTimer: 0,
    think: 0,
    sprinting: false,
    moving: false,
  };
}

export function makeMatch() {
  const home = FORMATION.map((slot) => makePlayer(HOME, slot, true));
  const away = FORMATION.map((slot) => makePlayer(AWAY, slot, false));
  return {
    home,
    away,
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, lastTouch: 'home', height: 0 },
    score: { home: 0, away: 0 },
    clock: MATCH.seconds,
    phase: 'title', // title | play | goal | fulltime
    phaseTime: 0,
    goalScorer: null,
    goalTeam: null,
    controlled: home[3],
    excitement: 0.25,
    particles: [],
    crowdWave: 0,
    message: '',
    messageTime: 0,
    shots: { home: 0, away: 0 },
  };
}

function lineUp(team, attackingRight) {
  team.forEach((player, i) => {
    const slot = FORMATION[i];
    const fx = attackingRight ? slot.x : 1 - slot.x;
    player.x = PITCH.x + fx * PITCH.w;
    player.y = PITCH.y + slot.y * PITCH.h;
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.max(player.stamina, 55);
  });
}

// Kickoff: teams to their halves, the ball on the spot, possession to
// the team that conceded (or the home side to start the match).
export function resetKickoff(match, possessingTeam) {
  lineUp(match.home, true);
  lineUp(match.away, false);
  match.ball.x = CENTRE.x;
  match.ball.y = CENTRE.y;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.height = 0;
  const takers = possessingTeam === 'away' ? match.away : match.home;
  match.ball.owner = takers[3];
  match.ball.lastTouch = possessingTeam;
  match.controlled = possessingTeam === 'away' ? match.away[3] : match.home[3];
  match.phaseTime = 0;
}

export function goalMouthY() {
  return { top: CENTRE.y - GOAL.mouth / 2, bottom: CENTRE.y + GOAL.mouth / 2 };
}

export function teamOf(match, key) {
  return key === 'home' ? match.home : match.away;
}

export function allPlayers(match) {
  return [...match.home, ...match.away];
}

export function ballOwnerTeam(match) {
  return match.ball.owner ? match.ball.owner.team : null;
}

export { BALL };
