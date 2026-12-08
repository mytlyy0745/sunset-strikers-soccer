// Sunset Strikers — the program that hands the game in.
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

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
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
