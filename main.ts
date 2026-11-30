// Nusa Bara — Survival on the Ember Isle (Node 22, standard library only).
// This program hands the entry in: it copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// The game itself is the static files under game/: index.html plus ES modules
// that draw a volcanic island in the browser with no network request at all.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DossierError, GAME_PATH_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with
  // the cap it is over, and exit 1. A local run is where you read this.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals ----
// Every refusal buildDossier would make of the output dir, one line each:
// a cap with the path over it and what was measured, or another rule a file
// breaks. Reads only directory listings and each screenshot's first 8 bytes.
function refusalReport(dir: string, caps: DossierCaps, first: DossierError): string[] {
  const found: string[] = [`dossier: ${first.message}`];
  const n = (v: number): number => v;
  void n;
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, shown: string): void => {
    let listing;
    try {
      listing = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return;
    }
    for (const e of listing) {
      const child = join(path, e.name);
      const rel = shown === 'game/' ? `game/${e.name}` : `${shown}${e.name}`;
      entries += 1;
      if (Buffer.byteLength(rel) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: ${rel} is a path of ${fmt(Buffer.byteLength(rel))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      const st = lstatSync(child);
      if (st.isDirectory()) walk(child, `${rel}/`);
      else if (st.isFile()) bytes += st.size;
      else found.push(`dossier: ${rel} is a symbolic link or special file`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir, 'game/');
  if (entries > (caps.game_max_files ?? Infinity)) {
    found.push(`dossier cap: game/ holds ${fmt(entries)} entries (max ${fmt(caps.game_max_files ?? 0)})`);
  }
  if (bytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`dossier cap: game/ holds ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 0)})`);
  }
  if (existsSync(shotsDir)) {
    for (const e of readdirSync(shotsDir, { withFileTypes: true })) {
      if (!e.isFile()) continue;
      const st = lstatSync(join(shotsDir, e.name));
      if (st.size > 262144) found.push(`dossier cap: screenshots/${e.name} is ${fmt(st.size)} bytes (max 262,144)`);
    }
  }
  void DOSSIER_MAX_BYTES;
  return found;
}
