// Turquoise Island Hopper — the entry's hand-in program.
//
// It copies the game and its screenshots out of this repository into the
// output directory the grader provides, then writes the dossier the scorer
// compares byte for byte: buildDossier from vendor/makefun-game.ts, over the
// game and the screenshots in that output directory.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output; with neither
// set the program writes to ./out next to the repository root.
//
// Node 22, standard library only; no network, no install, no build step.

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  if (!existsSync(from)) throw new Error(`hand-in: ${name}/ is missing from the repository`);
  cpSync(from, to, { recursive: true });
}

function handIn(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`hand-in: game/ and screenshots/ copied to ${outputDir}; dossier.json written (${dossier.length} bytes)`);
}

handIn();
