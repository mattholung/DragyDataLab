import { annotateDistance } from './distance';
import type {
  DistancePoint,
  LoadedRun,
  PreparedRun,
  RaceConfig,
  RaceSummary,
  ReplayFrame,
  SimulatedRace,
} from './types';

const CAR_LENGTH_FT = 15;
const QUARTER_MILE_FT = 1320;

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

function rebase(points: DistancePoint[]): DistancePoint[] {
  const origin = points[0];

  return points.map((point) => ({
    time: point.time - origin.time,
    speedMph: point.speedMph,
    distanceFt: point.distanceFt - origin.distanceFt,
  }));
}

function sliceFromSpeed(points: DistancePoint[], targetSpeed: number, label: string): DistancePoint[] {
  if (targetSpeed <= 0) {
    return rebase(points);
  }

  if (points[0].speedMph >= targetSpeed) {
    return rebase(points);
  }

  for (let index = 1; index < points.length; index += 1) {
    const previousPoint = points[index - 1];
    const currentPoint = points[index];

    if (currentPoint.speedMph < targetSpeed) {
      continue;
    }

    const ratio = (targetSpeed - previousPoint.speedMph) / (currentPoint.speedMph - previousPoint.speedMph || 1);
    const crossing: DistancePoint = {
      time: lerp(previousPoint.time, currentPoint.time, ratio),
      speedMph: targetSpeed,
      distanceFt: lerp(previousPoint.distanceFt, currentPoint.distanceFt, ratio),
    };

    return rebase([crossing, ...points.slice(index)]);
  }

  throw new Error(`${label} never reaches ${targetSpeed} mph for the selected race mode.`);
}

function sliceBetweenSpeeds(
  points: DistancePoint[],
  startSpeed: number,
  endSpeed: number,
  label: string,
): DistancePoint[] {
  const startAligned = sliceFromSpeed(points, startSpeed, label);

  for (let index = 1; index < startAligned.length; index += 1) {
    const previousPoint = startAligned[index - 1];
    const currentPoint = startAligned[index];

    if (currentPoint.speedMph < endSpeed) {
      continue;
    }

    const ratio = (endSpeed - previousPoint.speedMph) / (currentPoint.speedMph - previousPoint.speedMph || 1);
    const crossing: DistancePoint = {
      time: lerp(previousPoint.time, currentPoint.time, ratio),
      speedMph: endSpeed,
      distanceFt: lerp(previousPoint.distanceFt, currentPoint.distanceFt, ratio),
    };

    return rebase([...startAligned.slice(0, index), crossing]);
  }

  throw new Error(`${label} does not reach ${endSpeed} mph, so the 60-130 segment is incomplete.`);
}

function sliceToDistance(points: DistancePoint[], targetDistance: number, label: string): DistancePoint[] {
  const lastPoint = points[points.length - 1];
  if (lastPoint.distanceFt < targetDistance) {
    throw new Error(`${label} only covers ${lastPoint.distanceFt.toFixed(0)} ft, so it cannot finish a quarter-mile segment.`);
  }

  for (let index = 1; index < points.length; index += 1) {
    const previousPoint = points[index - 1];
    const currentPoint = points[index];

    if (currentPoint.distanceFt < targetDistance) {
      continue;
    }

    const ratio = (targetDistance - previousPoint.distanceFt) / (currentPoint.distanceFt - previousPoint.distanceFt || 1);
    const crossing: DistancePoint = {
      time: lerp(previousPoint.time, currentPoint.time, ratio),
      speedMph: lerp(previousPoint.speedMph, currentPoint.speedMph, ratio),
      distanceFt: targetDistance,
    };

    return rebase([...points.slice(0, index), crossing]);
  }

  return rebase(points);
}

function prepareRun(run: LoadedRun, config: RaceConfig): PreparedRun {
  let points = rebase(annotateDistance(run.points));

  if (config.startMode === 'roll40') {
    points = sliceFromSpeed(points, 40, run.label);
  }

  if (config.startMode === 'roll60') {
    points = sliceFromSpeed(points, 60, run.label);
  }

  if (config.segmentMode === '60-130') {
    points = sliceBetweenSpeeds(points, 60, 130, run.label);
  }

  if (config.segmentMode === 'quarter-mile') {
    points = sliceToDistance(points, QUARTER_MILE_FT, run.label);
  }

  const lastPoint = points[points.length - 1];
  const peakSpeedMph = points.reduce((maxSpeed, point) => Math.max(maxSpeed, point.speedMph), 0);

  return {
    run,
    points,
    duration: lastPoint.time,
    distanceFt: lastPoint.distanceFt,
    peakSpeedMph,
    finishSpeedMph: lastPoint.speedMph,
    startSpeedMph: points[0].speedMph,
  };
}

function findPointAtTime(points: DistancePoint[], time: number): DistancePoint {
  if (time <= 0) {
    return {
      time: 0,
      speedMph: points[0].speedMph,
      distanceFt: 0,
    };
  }

  const lastPoint = points[points.length - 1];
  if (time >= lastPoint.time) {
    return lastPoint;
  }

  let low = 0;
  let high = points.length - 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const currentPoint = points[middle];

    if (currentPoint.time === time) {
      return currentPoint;
    }

    if (currentPoint.time < time) {
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  const leftPoint = points[Math.max(0, high)];
  const rightPoint = points[Math.min(points.length - 1, low)];
  const ratio = (time - leftPoint.time) / (rightPoint.time - leftPoint.time || 1);

  return {
    time,
    speedMph: lerp(leftPoint.speedMph, rightPoint.speedMph, ratio),
    distanceFt: lerp(leftPoint.distanceFt, rightPoint.distanceFt, ratio),
  };
}

function createFrames(runA: PreparedRun, runB: PreparedRun, config: RaceConfig): ReplayFrame[] {
  const finishTimeA = runA.duration;
  const finishTimeB = runB.duration + config.jumpSeconds;
  const duration = Math.max(finishTimeA, finishTimeB);
  const totalFrames = Math.max(2, Math.ceil(duration * config.frameRate));
  const frames: ReplayFrame[] = [];

  for (let frameIndex = 0; frameIndex <= totalFrames; frameIndex += 1) {
    const time = frameIndex === totalFrames ? duration : frameIndex / config.frameRate;
    const pointA = findPointAtTime(runA.points, time);
    const pointB = time < config.jumpSeconds
      ? { time: 0, speedMph: 0, distanceFt: 0 }
      : findPointAtTime(runB.points, time - config.jumpSeconds);

    frames.push({
      time,
      aDistanceFt: pointA.distanceFt,
      bDistanceFt: pointB.distanceFt,
      aSpeedMph: pointA.speedMph,
      bSpeedMph: pointB.speedMph,
      gapFt: pointA.distanceFt - pointB.distanceFt,
    });
  }

  return frames;
}

function createSummary(runA: PreparedRun, runB: PreparedRun, config: RaceConfig, frames: ReplayFrame[]): RaceSummary {
  const finishTimeA = runA.duration;
  const finishTimeB = runB.duration + config.jumpSeconds;
  const timeDelta = Math.abs(finishTimeA - finishTimeB);

  let winner: RaceSummary['winner'] = 'Tie';
  if (timeDelta > 0.02) {
    winner = finishTimeA < finishTimeB ? 'Run A' : 'Run B';
  }

  const evaluationTime =
    winner === 'Run A' ? finishTimeA : winner === 'Run B' ? finishTimeB : Math.max(finishTimeA, finishTimeB);

  const frameAtFinish = frames.reduce((closestFrame, candidateFrame) => {
    const closestDelta = Math.abs(closestFrame.time - evaluationTime);
    const candidateDelta = Math.abs(candidateFrame.time - evaluationTime);
    return candidateDelta < closestDelta ? candidateFrame : closestFrame;
  }, frames[0]);

  const signedGapFt = frameAtFinish.gapFt;
  const finishGapFt = Math.abs(signedGapFt);

  const notes: string[] = [];
  notes.push(
    config.startMode === 'dig'
      ? 'Both runs leave from a dig start.'
      : config.startMode === 'roll40'
        ? 'Both runs are aligned at the first 40 mph crossing.'
        : 'Both runs are aligned at the first 60 mph crossing.',
  );

  notes.push(
    config.segmentMode === 'full'
      ? 'The replay covers the full shared pull available in each run.'
      : config.segmentMode === 'quarter-mile'
        ? 'The replay is clipped at 1,320 ft for a quarter-mile result.'
        : 'The replay only compares the 60-130 mph window.',
  );

  if (config.jumpSeconds > 0) {
    notes.push(`Run B gives up ${config.jumpSeconds.toFixed(2)}s of reaction time.`);
  }

  notes.push('Surface changes the presentation layer in this MVP without altering the telemetry outcome.');

  return {
    winner,
    finishTimeA,
    finishTimeB,
    finishGapFt,
    finishGapCarLengths: finishGapFt / CAR_LENGTH_FT,
    timeDelta,
    maxGapFt: Math.max(...frames.map((frame) => Math.abs(frame.gapFt))),
    peakCombinedSpeed: Math.max(...frames.map((frame) => frame.aSpeedMph + frame.bSpeedMph)),
    segmentLabel:
      config.segmentMode === 'full'
        ? 'Full pull'
        : config.segmentMode === 'quarter-mile'
          ? 'Quarter-mile'
          : '60-130 mph',
    notes,
  };
}

export function simulateRace(runA: LoadedRun, runB: LoadedRun, config: RaceConfig): SimulatedRace {
  const preparedRunA = prepareRun(runA, config);
  const preparedRunB = prepareRun(runB, config);
  const frames = createFrames(preparedRunA, preparedRunB, config);

  return {
    runA: preparedRunA,
    runB: preparedRunB,
    frames,
    duration: frames[frames.length - 1].time,
    config,
    summary: createSummary(preparedRunA, preparedRunB, config, frames),
  };
}
