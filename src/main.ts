import './style.css';

import { drawGapChart, drawSpeedChart } from './lib/charts';
import {
  createId,
  describeConfig,
  formatCarLengths,
  formatDistance,
  formatFeet,
  formatMph,
  formatSeconds,
} from './lib/format';
import { loadRunFromRaw } from './lib/parser';
import { ReplayController } from './lib/replayController';
import { simulateRace } from './lib/race';
import { loadGarageEntries, saveGarageEntry } from './lib/storage';
import type { LoadedRun, RaceConfig, SegmentMode, StartMode, StoredRunEntry, SurfaceMode } from './lib/types';
import { createRaceGame } from './game/createRaceGame';

const FRAME_RATE = 60;
const LANE_COLORS = {
  a: '#ff6258',
  b: '#46f0d6',
} as const;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('App root was not found.');
}

app.innerHTML = `
  <div class="app-shell">
    <header class="panel hero-panel">
      <div>
        <p class="eyebrow">Dragy Racing Application</p>
        <h1>DragyDataLab</h1>
        <p class="hero-copy">
          Turn real-world telemetry into a replayable browser race with upload, setup, side-by-side visualization,
          and finish-line analytics.
        </p>
        <div class="chip-row">
          <span class="chip">Upload</span>
          <span class="chip">Configure</span>
          <span class="chip">Race</span>
          <span class="chip">Analyze</span>
        </div>
      </div>
      <div class="hero-actions">
        <button id="load-demo" class="button button-primary">Load Demo Matchup</button>
        <button id="copy-summary" class="button button-secondary">Copy Race Summary</button>
      </div>
    </header>

    <aside class="panel control-panel">
      <div>
        <p class="eyebrow">Staging Tower</p>
        <h2 class="section-heading">Line up two runs</h2>
      </div>

      <section class="run-card run-card-a">
        <div class="run-card__header">
          <div>
            <p class="eyebrow">Lane A</p>
            <h3 id="run-a-name">Awaiting Run A</h3>
          </div>
          <span class="lane-chip lane-chip-a">A</span>
        </div>
        <p id="run-a-meta" class="run-meta">Upload a JSON or CSV telemetry export, or pull one from the garage.</p>
        <div class="run-actions">
          <label class="button button-ghost upload-button">
            <span>Upload Run A</span>
            <input id="run-a-file" type="file" accept=".json,.csv,.dragy,text/csv,application/json" hidden />
          </label>
          <select id="run-a-garage" class="select-field">
            <option value="">Garage runs</option>
          </select>
        </div>
      </section>

      <section class="run-card run-card-b">
        <div class="run-card__header">
          <div>
            <p class="eyebrow">Lane B</p>
            <h3 id="run-b-name">Awaiting Run B</h3>
          </div>
          <span class="lane-chip lane-chip-b">B</span>
        </div>
        <p id="run-b-meta" class="run-meta">Use the demo runs for a quick smoke test, then stage your own matchup.</p>
        <div class="run-actions">
          <label class="button button-ghost upload-button">
            <span>Upload Run B</span>
            <input id="run-b-file" type="file" accept=".json,.csv,.dragy,text/csv,application/json" hidden />
          </label>
          <select id="run-b-garage" class="select-field">
            <option value="">Garage runs</option>
          </select>
        </div>
      </section>

      <section class="setup-card">
        <div>
          <p class="eyebrow">Race Setup</p>
          <h3 class="section-heading">Dial the matchup</h3>
        </div>

        <label class="field">
          <span>Start type</span>
          <select id="start-mode" class="select-field">
            <option value="dig">Dig start</option>
            <option value="roll40">40 roll</option>
            <option value="roll60">60 roll</option>
          </select>
        </label>

        <label class="field">
          <span>Segment</span>
          <select id="segment-mode" class="select-field">
            <option value="full">Full pull</option>
            <option value="quarter-mile">Quarter-mile</option>
            <option value="60-130">60-130 mph</option>
          </select>
        </label>

        <label class="field">
          <span>Surface</span>
          <select id="surface-mode" class="select-field">
            <option value="street">Street</option>
            <option value="prep">Prep</option>
          </select>
        </label>

        <label class="field field-range">
          <span>Run B jump</span>
          <input id="jump-seconds" type="range" min="0" max="1.5" step="0.05" value="0.12" />
          <div class="range-meta">
            <span>0.00s</span>
            <output id="jump-output">0.12s</output>
            <span>1.50s</span>
          </div>
        </label>

        <label class="field">
          <span>Playback speed</span>
          <select id="playback-rate" class="select-field">
            <option value="0.75">0.75x</option>
            <option value="1" selected>1.00x</option>
            <option value="1.5">1.50x</option>
            <option value="2">2.00x</option>
          </select>
        </label>
      </section>

      <div class="control-actions">
        <button id="run-race" class="button button-primary">Run Race</button>
        <button id="toggle-play" class="button button-secondary">Pause Replay</button>
      </div>

      <p class="garage-note">Garage runs are stored in this browser so you can replay recent uploads without leaving the page.</p>
      <p id="status-message" class="status-message">Loading demo matchup...</p>
    </aside>

    <section class="panel stage-panel">
      <div class="stage-header">
        <div>
          <p class="eyebrow">Race Theater</p>
          <h2 id="matchup-title" class="section-heading">Stage the matchup</h2>
        </div>
        <div class="hud-strip">
          <div class="hud-pill">
            <span>Winner</span>
            <strong id="winner-pill">Standby</strong>
          </div>
          <div class="hud-pill">
            <span>Live gap</span>
            <strong id="gap-pill">0.00 car</strong>
          </div>
          <div class="hud-pill">
            <span>Delta</span>
            <strong id="delta-pill">0.00s</strong>
          </div>
        </div>
      </div>

      <div id="game-shell" class="game-shell"></div>

      <div class="lane-strip">
        <div class="lane-readout lane-readout-a">
          <span id="lane-a-label">Lane A</span>
          <strong id="lane-a-speed">0.0 mph</strong>
        </div>
        <div class="lane-readout lane-readout-b">
          <span id="lane-b-label">Lane B</span>
          <strong id="lane-b-speed">0.0 mph</strong>
        </div>
      </div>

      <div class="scrubber-panel">
        <label class="scrubber-label" for="timeline-scrubber">Replay scrub</label>
        <input id="timeline-scrubber" type="range" min="0" max="1000" value="0" />
        <div class="scrubber-meta">
          <span id="current-time-label">0.00s</span>
          <span id="config-label">Dig start · Full pull · street</span>
          <span id="duration-label">0.00s</span>
        </div>
      </div>
    </section>

    <aside class="panel insights-panel">
      <div>
        <p class="eyebrow">Analyze</p>
        <h2 class="section-heading">Finish-line breakdown</h2>
      </div>

      <div class="metric-grid">
        <article class="metric-card">
          <span>Winner</span>
          <strong id="metric-winner">Standby</strong>
        </article>
        <article class="metric-card">
          <span>Finish gap</span>
          <strong id="metric-gap">0.00 car lengths</strong>
        </article>
        <article class="metric-card">
          <span>Time delta</span>
          <strong id="metric-delta">0.00s</strong>
        </article>
        <article class="metric-card">
          <span>Peak gap</span>
          <strong id="metric-peak-gap">0.0 ft</strong>
        </article>
        <article class="metric-card">
          <span>Run A coverage</span>
          <strong id="metric-run-a-distance">0 ft</strong>
        </article>
        <article class="metric-card">
          <span>Run B coverage</span>
          <strong id="metric-run-b-distance">0 ft</strong>
        </article>
      </div>

      <section class="chart-block">
        <div class="chart-header">
          <span>Speed overlay</span>
          <strong id="speed-cursor-label">0 mph</strong>
        </div>
        <canvas id="speed-chart" class="chart-canvas"></canvas>
      </section>

      <section class="chart-block">
        <div class="chart-header">
          <span>Gap trace</span>
          <strong id="gap-cursor-label">Door to door</strong>
        </div>
        <canvas id="gap-chart" class="chart-canvas"></canvas>
      </section>

      <section class="notes-block">
        <div class="chart-header">
          <span>Replay notes</span>
          <strong id="peak-combined-speed">0.0 mph combined</strong>
        </div>
        <ul id="replay-notes" class="notes-list">
          <li>Load a matchup to generate the analytics deck.</li>
        </ul>
      </section>
    </aside>
  </div>
`;

function expectElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing expected element: ${selector}`);
  }

  return element;
}

const loadDemoButton = expectElement<HTMLButtonElement>('#load-demo');
const copySummaryButton = expectElement<HTMLButtonElement>('#copy-summary');
const runRaceButton = expectElement<HTMLButtonElement>('#run-race');
const togglePlayButton = expectElement<HTMLButtonElement>('#toggle-play');
const timelineScrubber = expectElement<HTMLInputElement>('#timeline-scrubber');
const startModeSelect = expectElement<HTMLSelectElement>('#start-mode');
const segmentModeSelect = expectElement<HTMLSelectElement>('#segment-mode');
const surfaceModeSelect = expectElement<HTMLSelectElement>('#surface-mode');
const jumpSecondsInput = expectElement<HTMLInputElement>('#jump-seconds');
const jumpOutput = expectElement<HTMLOutputElement>('#jump-output');
const playbackRateSelect = expectElement<HTMLSelectElement>('#playback-rate');
const statusMessage = expectElement<HTMLParagraphElement>('#status-message');
const runAFileInput = expectElement<HTMLInputElement>('#run-a-file');
const runBFileInput = expectElement<HTMLInputElement>('#run-b-file');
const runAGarageSelect = expectElement<HTMLSelectElement>('#run-a-garage');
const runBGarageSelect = expectElement<HTMLSelectElement>('#run-b-garage');
const runAName = expectElement<HTMLElement>('#run-a-name');
const runBName = expectElement<HTMLElement>('#run-b-name');
const runAMeta = expectElement<HTMLParagraphElement>('#run-a-meta');
const runBMeta = expectElement<HTMLParagraphElement>('#run-b-meta');
const matchupTitle = expectElement<HTMLElement>('#matchup-title');
const winnerPill = expectElement<HTMLElement>('#winner-pill');
const gapPill = expectElement<HTMLElement>('#gap-pill');
const deltaPill = expectElement<HTMLElement>('#delta-pill');
const laneALabel = expectElement<HTMLElement>('#lane-a-label');
const laneBLabel = expectElement<HTMLElement>('#lane-b-label');
const laneASpeed = expectElement<HTMLElement>('#lane-a-speed');
const laneBSpeed = expectElement<HTMLElement>('#lane-b-speed');
const currentTimeLabel = expectElement<HTMLElement>('#current-time-label');
const configLabel = expectElement<HTMLElement>('#config-label');
const durationLabel = expectElement<HTMLElement>('#duration-label');
const metricWinner = expectElement<HTMLElement>('#metric-winner');
const metricGap = expectElement<HTMLElement>('#metric-gap');
const metricDelta = expectElement<HTMLElement>('#metric-delta');
const metricPeakGap = expectElement<HTMLElement>('#metric-peak-gap');
const metricRunADistance = expectElement<HTMLElement>('#metric-run-a-distance');
const metricRunBDistance = expectElement<HTMLElement>('#metric-run-b-distance');
const speedCursorLabel = expectElement<HTMLElement>('#speed-cursor-label');
const gapCursorLabel = expectElement<HTMLElement>('#gap-cursor-label');
const peakCombinedSpeedLabel = expectElement<HTMLElement>('#peak-combined-speed');
const replayNotes = expectElement<HTMLUListElement>('#replay-notes');
const speedChart = expectElement<HTMLCanvasElement>('#speed-chart');
const gapChart = expectElement<HTMLCanvasElement>('#gap-chart');
const gameShell = expectElement<HTMLDivElement>('#game-shell');

const replayController = new ReplayController();
const phaserGame = createRaceGame(gameShell, {
  getRace: () => replayController.getRace(),
  getCurrentFrame: () => replayController.getCurrentFrame(),
});

const state: {
  runA: LoadedRun | null;
  runB: LoadedRun | null;
  garageEntries: StoredRunEntry[];
  summaryText: string;
  samples: { runA: LoadedRun; runB: LoadedRun } | null;
} = {
  runA: null,
  runB: null,
  garageEntries: loadGarageEntries(),
  summaryText: 'Race summary is not available yet.',
  samples: null,
};

function setStatus(message: string, tone: 'default' | 'error' | 'success' = 'default'): void {
  statusMessage.textContent = message;
  statusMessage.dataset.tone = tone;
}

function updateJumpOutput(): void {
  jumpOutput.textContent = `${Number(jumpSecondsInput.value).toFixed(2)}s`;
}

function getConfig(): RaceConfig {
  return {
    startMode: startModeSelect.value as StartMode,
    segmentMode: segmentModeSelect.value as SegmentMode,
    surfaceMode: surfaceModeSelect.value as SurfaceMode,
    jumpSeconds: Number(jumpSecondsInput.value),
    frameRate: FRAME_RATE,
  };
}

function summarizeLoadedRun(run: LoadedRun): string {
  const duration = run.points[run.points.length - 1]?.time ?? 0;
  const peakSpeed = Math.max(...run.points.map((point) => point.speedMph));
  return `${run.fileName} · ${run.points.length} samples · ${formatSeconds(duration)} · ${formatMph(peakSpeed)} peak`;
}

function renderGarageOptions(): void {
  const placeholder = '<option value="">Garage runs</option>';
  const optionsMarkup = state.garageEntries
    .map((entry) => `<option value="${entry.id}">${entry.name}</option>`)
    .join('');

  runAGarageSelect.innerHTML = `${placeholder}${optionsMarkup}`;
  runBGarageSelect.innerHTML = `${placeholder}${optionsMarkup}`;
}

function renderRunCards(): void {
  if (state.runA) {
    runAName.textContent = state.runA.label;
    runAMeta.textContent = summarizeLoadedRun(state.runA);
  } else {
    runAName.textContent = 'Awaiting Run A';
    runAMeta.textContent = 'Upload a JSON or CSV telemetry export, or pull one from the garage.';
  }

  if (state.runB) {
    runBName.textContent = state.runB.label;
    runBMeta.textContent = summarizeLoadedRun(state.runB);
  } else {
    runBName.textContent = 'Awaiting Run B';
    runBMeta.textContent = 'Use the demo runs for a quick smoke test, then stage your own matchup.';
  }
}

function persistRun(run: LoadedRun): void {
  state.garageEntries = saveGarageEntry({
    id: createId('garage'),
    name: run.label,
    fileName: run.fileName,
    format: run.format,
    raw: run.raw,
    createdAt: new Date().toISOString(),
  });
  renderGarageOptions();
}

function hydrateGarageRun(entry: StoredRunEntry, lane: 'a' | 'b'): LoadedRun {
  return loadRunFromRaw({
    fileName: entry.fileName,
    raw: entry.raw,
    color: LANE_COLORS[lane],
    labelOverride: entry.name,
  });
}

function renderRaceSnapshot(): void {
  const race = replayController.getRace();
  const frame = replayController.getCurrentFrame();
  const currentTime = replayController.getCurrentTime();

  togglePlayButton.textContent = replayController.getIsPlaying() ? 'Pause Replay' : 'Play Replay';
  timelineScrubber.value = String(Math.round(replayController.getProgress() * 1000));
  currentTimeLabel.textContent = formatSeconds(currentTime);

  if (!race || !frame) {
    laneALabel.textContent = 'Lane A';
    laneBLabel.textContent = 'Lane B';
    laneASpeed.textContent = '0.0 mph';
    laneBSpeed.textContent = '0.0 mph';
    gapPill.textContent = '0.00 car';
    return;
  }

  laneALabel.textContent = race.runA.run.label;
  laneBLabel.textContent = race.runB.run.label;
  laneASpeed.textContent = formatMph(frame.aSpeedMph);
  laneBSpeed.textContent = formatMph(frame.bSpeedMph);
  gapPill.textContent = `${Math.abs(frame.gapFt / 15).toFixed(2)} car`;
  speedCursorLabel.textContent = `${frame.aSpeedMph.toFixed(1)} / ${frame.bSpeedMph.toFixed(1)} mph`;
  gapCursorLabel.textContent =
    Math.abs(frame.gapFt) < 0.75
      ? 'Door to door'
      : `${Math.abs(frame.gapFt).toFixed(1)} ft ${frame.gapFt > 0 ? 'A' : 'B'}`;

  drawSpeedChart(speedChart, race, currentTime);
  drawGapChart(gapChart, race, currentTime);
}

function renderStaticRaceState(): void {
  const race = replayController.getRace();
  if (!race) {
    matchupTitle.textContent = 'Stage the matchup';
    winnerPill.textContent = 'Standby';
    deltaPill.textContent = '0.00s';
    metricWinner.textContent = 'Standby';
    metricGap.textContent = '0.00 car lengths';
    metricDelta.textContent = '0.00s';
    metricPeakGap.textContent = '0.0 ft';
    metricRunADistance.textContent = '0 ft';
    metricRunBDistance.textContent = '0 ft';
    peakCombinedSpeedLabel.textContent = '0.0 mph combined';
    replayNotes.innerHTML = '<li>Load a matchup to generate the analytics deck.</li>';
    configLabel.textContent = describeConfig(getConfig());
    durationLabel.textContent = '0.00s';
    return;
  }

  const winnerLabel =
    race.summary.winner === 'Tie'
      ? 'Photo finish'
      : race.summary.winner === 'Run A'
        ? race.runA.run.label
        : race.runB.run.label;

  matchupTitle.textContent = `${race.runA.run.label} vs ${race.runB.run.label}`;
  winnerPill.textContent = winnerLabel;
  deltaPill.textContent = formatSeconds(race.summary.timeDelta);
  metricWinner.textContent = winnerLabel;
  metricGap.textContent = formatCarLengths(race.summary.finishGapCarLengths);
  metricDelta.textContent = formatSeconds(race.summary.timeDelta);
  metricPeakGap.textContent = formatFeet(race.summary.maxGapFt);
  metricRunADistance.textContent = formatDistance(race.runA.distanceFt);
  metricRunBDistance.textContent = formatDistance(race.runB.distanceFt);
  peakCombinedSpeedLabel.textContent = `${race.summary.peakCombinedSpeed.toFixed(1)} mph combined`;
  configLabel.textContent = describeConfig(race.config);
  durationLabel.textContent = formatSeconds(race.duration);
  replayNotes.innerHTML = race.summary.notes.map((note) => `<li>${note}</li>`).join('');

  state.summaryText = [
    `${race.runA.run.label} vs ${race.runB.run.label}`,
    `Winner: ${winnerLabel}`,
    `Finish gap: ${formatCarLengths(race.summary.finishGapCarLengths)} (${formatFeet(race.summary.finishGapFt)})`,
    `Time delta: ${formatSeconds(race.summary.timeDelta)}`,
    `Setup: ${describeConfig(race.config)}`,
    ...race.summary.notes.map((note) => `- ${note}`),
  ].join('\n');
}

function runRace(): void {
  if (!state.runA || !state.runB) {
    setStatus('Load both runs before staging the race.', 'error');
    return;
  }

  try {
    const race = simulateRace(state.runA, state.runB, getConfig());
    replayController.loadRace(race);
    renderStaticRaceState();
    renderRaceSnapshot();
    setStatus(`Race staged: ${race.runA.run.label} vs ${race.runB.run.label}.`, 'success');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The race could not be simulated.';
    setStatus(message, 'error');
  }
}

async function loadSampleMatchup(): Promise<void> {
  if (!state.samples) {
    const [sampleRunARaw, sampleRunBRaw] = await Promise.all([
      fetch('/samples/sample-run-a.json').then((response) => response.text()),
      fetch('/samples/sample-run-b.csv').then((response) => response.text()),
    ]);

    state.samples = {
      runA: loadRunFromRaw({
        fileName: 'sample-run-a.json',
        raw: sampleRunARaw,
        color: LANE_COLORS.a,
        labelOverride: 'Atlas RS',
      }),
      runB: loadRunFromRaw({
        fileName: 'sample-run-b.csv',
        raw: sampleRunBRaw,
        color: LANE_COLORS.b,
        labelOverride: 'Nova GT',
      }),
    };
  }

  state.runA = state.samples.runA;
  state.runB = state.samples.runB;
  renderRunCards();
  runRace();
}

async function handleFileUpload(file: File, lane: 'a' | 'b'): Promise<void> {
  const raw = await file.text();
  const loadedRun = loadRunFromRaw({
    fileName: file.name,
    raw,
    color: LANE_COLORS[lane],
  });

  if (lane === 'a') {
    state.runA = loadedRun;
  } else {
    state.runB = loadedRun;
  }

  persistRun(loadedRun);
  renderRunCards();
  setStatus(`${loadedRun.label} is staged in lane ${lane.toUpperCase()}.`, 'success');
}

function handleGarageSelection(entryId: string, lane: 'a' | 'b'): void {
  const entry = state.garageEntries.find((candidate) => candidate.id === entryId);
  if (!entry) {
    return;
  }

  const loadedRun = hydrateGarageRun(entry, lane);
  if (lane === 'a') {
    state.runA = loadedRun;
    runAGarageSelect.value = '';
  } else {
    state.runB = loadedRun;
    runBGarageSelect.value = '';
  }

  renderRunCards();
  setStatus(`${loadedRun.label} pulled from the garage into lane ${lane.toUpperCase()}.`, 'success');
}

replayController.subscribe(() => {
  renderRaceSnapshot();
});

loadDemoButton.addEventListener('click', () => {
  void loadSampleMatchup();
});

copySummaryButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(state.summaryText);
    setStatus('Race summary copied to your clipboard.', 'success');
  } catch {
    setStatus('Clipboard access was blocked, so the summary could not be copied.', 'error');
  }
});

runRaceButton.addEventListener('click', () => {
  runRace();
});

togglePlayButton.addEventListener('click', () => {
  replayController.togglePlayback();
  renderRaceSnapshot();
});

timelineScrubber.addEventListener('input', () => {
  replayController.seek(Number(timelineScrubber.value) / 1000);
  renderRaceSnapshot();
});

jumpSecondsInput.addEventListener('input', () => {
  updateJumpOutput();
});

playbackRateSelect.addEventListener('change', () => {
  replayController.setPlaybackRate(Number(playbackRateSelect.value));
});

runAFileInput.addEventListener('change', () => {
  const [file] = Array.from(runAFileInput.files ?? []);
  if (!file) {
    return;
  }

  void handleFileUpload(file, 'a');
});

runBFileInput.addEventListener('change', () => {
  const [file] = Array.from(runBFileInput.files ?? []);
  if (!file) {
    return;
  }

  void handleFileUpload(file, 'b');
});

runAGarageSelect.addEventListener('change', () => {
  if (runAGarageSelect.value) {
    handleGarageSelection(runAGarageSelect.value, 'a');
  }
});

runBGarageSelect.addEventListener('change', () => {
  if (runBGarageSelect.value) {
    handleGarageSelection(runBGarageSelect.value, 'b');
  }
});

window.addEventListener('resize', () => {
  renderRaceSnapshot();
});

window.addEventListener('beforeunload', () => {
  replayController.dispose();
  phaserGame.destroy(true);
});

updateJumpOutput();
renderGarageOptions();
renderRunCards();
renderStaticRaceState();
replayController.setPlaybackRate(Number(playbackRateSelect.value));
void loadSampleMatchup();
