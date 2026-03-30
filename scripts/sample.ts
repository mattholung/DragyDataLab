import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadRunFromRaw } from '../src/lib/parser';
import { simulateRace } from '../src/lib/race';

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDirectory, '..');

async function main(): Promise<void> {
  const [sampleRunARaw, sampleRunBRaw] = await Promise.all([
    readFile(resolve(repoRoot, 'public/samples/sample-run-a.json'), 'utf8'),
    readFile(resolve(repoRoot, 'public/samples/sample-run-b.csv'), 'utf8'),
  ]);

  const runA = loadRunFromRaw({
    fileName: 'sample-run-a.json',
    raw: sampleRunARaw,
    color: '#ff6258',
    labelOverride: 'Atlas RS',
  });

  const runB = loadRunFromRaw({
    fileName: 'sample-run-b.csv',
    raw: sampleRunBRaw,
    color: '#46f0d6',
    labelOverride: 'Nova GT',
  });

  const race = simulateRace(runA, runB, {
    startMode: 'dig',
    segmentMode: 'full',
    surfaceMode: 'street',
    jumpSeconds: 0.12,
    frameRate: 60,
  });

  console.log(JSON.stringify({
    winner: race.summary.winner,
    finishTimeA: Number(race.summary.finishTimeA.toFixed(3)),
    finishTimeB: Number(race.summary.finishTimeB.toFixed(3)),
    finishGapFt: Number(race.summary.finishGapFt.toFixed(2)),
    frameCount: race.frames.length,
    segment: race.summary.segmentLabel,
    notes: race.summary.notes,
  }, null, 2));
}

void main();
