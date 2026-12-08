// Sunset Strikers — the program that hands the game in.
//
// The game it submits is a 5-a-side HTML5 soccer match ("Golden Hour
// Derby": Azure FC vs Ember Rovers), built as plain ES modules under
// game/src/ with no build step and no assets beyond code:
//
//   Match structure — title screen -> kickoff pause (0.9 s) -> 90-second
//     match clock -> goal celebration (2.8 s, confetti + crowd roar) ->
//     full-time card; R or Enter restarts. The clock pauses while the
//     tab is hidden, so it never runs unwatched.
//   Controls — WASD or arrows move, hold Space to charge a shot and
//     release to shoot, X passes in the run direction, a click passes
//     toward the clicked point, Shift sprints (stamina drains and
//     regens), M mutes, Enter starts. Control switches to the ball
//     carrier the instant possession changes.
//   AI — every player the human does not control re-decides about
//     eight times a second (ai.js): chase the ball, carry it, pass
//     under pressure, shoot inside range and angle, or hold shape;
//     goalkeepers guard their line and rush loose balls near the box.
//   Rendering — Canvas 2D at 1280x720 (render.js): sunset stands with
//     a bouncing crowd, a striped marked pitch, readable kits, a ball
//     that lifts on hard shots, confetti on goals, and the scoreboard.
//     render.js only draws; it never moves the match.
//   Physics — physics.js moves the numbers (dribbling, trapping,
//     shooting, passing, post bounces, goal detection); world.js only
//     builds the match state and resets it for kickoffs.
//   Audio — all sound is synthesized with WebAudio (audio.js: whistle,
//     boot thump, crowd roar, UI clicks); no audio files are shipped,
//     and nothing plays until the player first interacts.
//   Determinism — random.js is a seeded mulberry32 generator, so the
//     screenshot scenes in shots.js (?shot=kickoff|attack|goal|
//     fulltime) play the real match forward at fixed 60 Hz steps and
//     freeze the same frame for the same seed every time.
//
// The grader runs this file with Node 22 in a sandbox: it copies
// game/ and screenshots/ from beside this file into /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes the dossier
// the judge reads, using the kit's vendored library. Standard
// library only, no network, no writes outside the output dir.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader bind-mounts an empty directory at /output: copy into it,
// never remove it (removing the mount point fails the run).
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Submission limits for this competition, mirrored from the kit's
// dossier caps: at most 160 KiB of source text, 3–4 screenshots of at
// most 256 KiB each, and the game tree capped at 993 files / 48 MiB.
// buildDossier enforces these; the values below must stay in step
// with the competition's own limits or the entry is refused.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Build the dossier, check it is complete, and only then write it —
// a dossier missing a required field must fail loudly here, never be
// handed to the judge as a silent partial entry.
try {
  const dossier = buildDossier(out, caps);
  assertDossier(dossier);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: dossier refused:');
    for (const line of listProblems(out)) console.error(`  ${line}`);
    console.error(`  (buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Guard: the dossier the judge reads must carry the v1 schema, the
// full source text, 3–4 complete screenshots, and a cover index that
// points at one of them. Anything less is a broken submission, so
// throw instead of writing it.
function assertDossier(bytes) {
  const dossier = JSON.parse(new TextDecoder().decode(bytes));
  const problems = [];
  if (dossier.schema !== 'makefun/dossier/v1') problems.push(`schema is ${JSON.stringify(dossier.schema)}`);
  if (typeof dossier.text !== 'string' || dossier.text.length === 0) problems.push('text is missing or empty');
  const images = dossier.images;
  if (!Array.isArray(images) || images.length < 3 || images.length > 4) {
    problems.push(`images has ${Array.isArray(images) ? images.length : 'no'} entries (need 3 or 4)`);
  } else {
    for (const image of images) {
      for (const field of ['name', 'media_type', 'base64', 'sha256']) {
        if (typeof image[field] !== 'string' || image[field].length === 0) {
          problems.push(`image ${image.name ?? '?'} is missing ${field}`);
        }
      }
    }
    if (typeof dossier.cover !== 'number' || dossier.cover < 0 || dossier.cover >= images.length) {
      problems.push(`cover index ${JSON.stringify(dossier.cover)} is out of range`);
    }
  }
  if (problems.length) {
    throw new Error(`main.ts: dossier failed its pre-write check:\n  ${problems.join('\n  ')}`);
  }
}

// Every problem buildDossier could refuse this output for, so a local
// run prints them all at once instead of one at a time.
function listProblems(dir) {
  const problems = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) bytes += statSync(full).size;
      else problems.push(`game/${entry.name} is not a plain file`);
    }
  };
  if (!existsSync(gameDir)) problems.push('game/ is missing');
  else walk(gameDir);
  if (entries > 993) problems.push(`game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 50331648)`);
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  // Screenshots: the entry needs 3 or 4, each a sensibly named file
  // under the 256 KiB cap.
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name} has an invalid name`);
    }
  }
  return problems;
}
