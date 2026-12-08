# sunset-strikers-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mytlyy0745/sunset-strikers-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mytlyy0745/sunset-strikers-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunset Strikers — a 5-a-side soccer game played under a golden-hour sky. Azure FC vs Ember Rovers, 90 seconds, one winner. You control the blue shirts: dribble, pass, charge a shot and beat a goalkeeper who reads your shots and dives for them. The crowd bounces, the confetti flies, and the match ends at the final whistle.

## Play it

WASD / arrows — move · SPACE (hold) — charge a shot, release to shoot · X or click — pass · SHIFT — sprint (drains stamina) · M — mute · R — play again

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is static files under `game/`.

## How it is built

- `game/src/config.js` — pitch, teams, rules and tuning in one place
- `game/src/world.js` — match state and kickoff resets
- `game/src/physics.js` — dribbling, trapping, shooting, passing, posts and goals
- `game/src/ai.js` — opponent and teammate brains, goalkeeper shot-stopping
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — sunset stands, crowd, pitch, players, ball, scoreboard
- `game/src/audio.js` — synthesized whistle, kicks and crowd (WebAudio, no files)
- `game/src/shots.js` — staged screenshot scenes: each plays the real match forward with the autopilot and freezes the frame (`?shot=kickoff|attack|goal|fulltime&seed=7`)
- `game/src/main.js` — the game loop and match flow
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by `shots.js` and taken in a desktop browser: kickoff, a shot in flight, a goal celebration, and full time (Azure FC 2 — 1 Ember Rovers).

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
