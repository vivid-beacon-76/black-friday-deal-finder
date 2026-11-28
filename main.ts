// Honest Friday — entry program for the make.fun Black Friday deal finder
// bounty (Node, standard library only).
//
// The site itself is the static app/ folder next to this file: plain HTML,
// CSS and ES modules with no build step, and its deal data in its own files.
// Nothing the site runs, styles or shows is loaded over the network; the only
// outbound links are the store links on each deal card.
//
// This program hands the site in: it copies app/ and screenshots/ into the
// output directory and writes dossier.json there with the kit's vendored
// buildDossier library, exactly as the scorer expects. vendor/
// makefun-frontend.ts is the kit's copy and is deliberately left unchanged,
// because the scorer rebuilds the dossier with its own copy and compares.
//
// Run it the way the grader does, or locally with an output override:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's published caps for this competition: at most 4 screenshots of
// 256 KiB each, at most 993 files and 16 MiB under app/, dossier text capped
// at 160 KiB. Passing them to buildDossier makes a local run refuse anything
// the scorer would refuse, instead of finding out after submitting.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function copySiteIntoOutput() {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, "app"), join(outputDir, "app"), { recursive: true });
  const screenshotsDir = join(repoRoot, "screenshots");
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(outputDir, "screenshots"), { recursive: true });
  }
}

function writeDossier() {
  const dossier = buildDossier(outputDir, DOSSIER_LIMITS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}

copySiteIntoOutput();
writeDossier();
