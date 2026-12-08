// Sunset Strikers — configuration: pitch, teams, match rules, physics tuning.
// One place for every number a designer would tweak, so the rest of the
// code reads like rules instead of magic constants.

export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands. Goals open on the left and right ends.
export const PITCH = { x: 96, y: 116, w: 1088, h: 488 };
export const GOAL = { depth: 30, mouth: 150 };
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Match rules.
export const MATCH = {
  seconds: 90, // a full match, short enough to finish in one sitting
  playersPerTeam: 5, // goalkeeper + 2 defenders + 2 forwards
  goalCelebrationSeconds: 2.8,
  kickoffPauseSeconds: 0.9,
};

// Teams: home attacks right, away attacks left.
export const HOME = {
  key: 'home',
  name: 'AZURE FC',
  short: 'AZU',
  jersey: '#2563eb',
  trim: '#bfdbfe',
  shorts: '#1e3a8a',
  attackX: PITCH.x + PITCH.w, // goal they shoot at
};
export const AWAY = {
  key: 'away',
  name: 'EMBER ROVERS',
  short: 'EMB',
  jersey: '#ea580c',
  trim: '#fed7aa',
  shorts: '#7c2d12',
  attackX: PITCH.x,
};

// Player and ball physics (pixels, seconds).
export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 255,
  sprintSpeed: 335,
  sprintDrain: 34, // stamina per second while sprinting
  sprintRegen: 16, // stamina per second while resting
  dribbleSpeed: 0.88, // fraction of max speed while carrying the ball
  trapRadius: 22, // how close a loose ball must be to be trapped
  trapMaxSpeed: 330, // a ball faster than this bounces off instead
  kickCooldown: 0.35,
};
export const BALL = {
  radius: 7,
  friction: 0.55, // velocity lost per second on grass (exponential)
  maxSpeed: 980,
  passSpeed: 470,
  shotMinSpeed: 480,
  shotMaxSpeed: 860,
  chargeSeconds: 0.9, // hold shoot this long for a full-power shot
};

// How the AI behaves.
export const AI = {
  shootRange: 340, // shoot when this close to the goal
  shootAngle: 0.8, // and the angle to goal is this good (radians off straight)
  passUnderPressure: 100, // pass instead of dribbling when a rival is this close
  pressDistance: 200, // defenders chase a carrier inside this range
  keeperRush: 130, // goalkeeper comes off the line inside this range
  reaction: 0.12, // seconds between AI decisions
};

// Presentation.
export const CROWD = { rows: 3, gap: 15, excitementDecay: 0.25 };
export const CONFETTI = 160;
