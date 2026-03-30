export type TelemetryPoint = {
  time: number;
  speedMph: number;
};

export type DistancePoint = TelemetryPoint & {
  distanceFt: number;
};

export type StartMode = 'dig' | 'roll40' | 'roll60';
export type SegmentMode = 'full' | 'quarter-mile' | '60-130';
export type SurfaceMode = 'street' | 'prep';

export type RaceConfig = {
  startMode: StartMode;
  segmentMode: SegmentMode;
  surfaceMode: SurfaceMode;
  jumpSeconds: number;
  frameRate: number;
};

export type LoadedRun = {
  id: string;
  label: string;
  fileName: string;
  color: string;
  raw: string;
  format: 'json' | 'csv';
  points: TelemetryPoint[];
};

export type PreparedRun = {
  run: LoadedRun;
  points: DistancePoint[];
  duration: number;
  distanceFt: number;
  peakSpeedMph: number;
  finishSpeedMph: number;
  startSpeedMph: number;
};

export type ReplayFrame = {
  time: number;
  aDistanceFt: number;
  bDistanceFt: number;
  aSpeedMph: number;
  bSpeedMph: number;
  gapFt: number;
};

export type RaceSummary = {
  winner: 'Run A' | 'Run B' | 'Tie';
  finishTimeA: number;
  finishTimeB: number;
  finishGapFt: number;
  finishGapCarLengths: number;
  timeDelta: number;
  maxGapFt: number;
  peakCombinedSpeed: number;
  segmentLabel: string;
  notes: string[];
};

export type SimulatedRace = {
  runA: PreparedRun;
  runB: PreparedRun;
  frames: ReplayFrame[];
  duration: number;
  config: RaceConfig;
  summary: RaceSummary;
};

export type StoredRunEntry = {
  id: string;
  name: string;
  fileName: string;
  format: 'json' | 'csv';
  raw: string;
  createdAt: string;
};
