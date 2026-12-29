// Aurora Curling — make.fun entry program (Node 22, standard library only).
//
// The game itself is the static site under game/ (game/index.html plus its
// ES modules; no build step, no library, no network request). This program
// hands it in: it copies game/ and screenshots/ from beside this file to
// /output and writes /output/dossier.json, the summary the judge reads,
// using buildDossier from the vendored make.fun library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally by serving game/ with any static server, e.g.
//   npx serve game        (or: python3 -m http.server -d game 8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: at most 4 screenshots of 256 KiB, at most 993 files and
// 48 MiB under game/, paths under game/ at most 1000 bytes, and the dossier
// text the judge reads capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly here, where the maker can read it, rather than handing the
// grader an entry with no playable page or no screenshots of the game.
function preflight() {
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing: there is no game to hand in');
  }
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) {
    throw new Error('vendor/makefun-game.ts is missing: cannot build the dossier');
  }
}

function copyEntry() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

preflight();
copyEntry();
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Aurora Curling handed in: game/, screenshots/ and dossier.json are in ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
