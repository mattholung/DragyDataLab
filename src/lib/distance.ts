import type { DistancePoint, TelemetryPoint } from './types';

const FEET_PER_MILE = 5280;
const SECONDS_PER_HOUR = 3600;

export function mphToFeetPerSecond(speedMph: number): number {
  return (speedMph * FEET_PER_MILE) / SECONDS_PER_HOUR;
}

export function annotateDistance(points: TelemetryPoint[]): DistancePoint[] {
  if (points.length === 0) {
    return [];
  }

  const annotated: DistancePoint[] = [
    {
      ...points[0],
      distanceFt: 0,
    },
  ];

  for (let index = 1; index < points.length; index += 1) {
    const previousPoint = annotated[index - 1];
    const currentPoint = points[index];
    const deltaTime = Math.max(0, currentPoint.time - previousPoint.time);
    const previousSpeed = mphToFeetPerSecond(previousPoint.speedMph);
    const currentSpeed = mphToFeetPerSecond(currentPoint.speedMph);
    const segmentDistance = ((previousSpeed + currentSpeed) / 2) * deltaTime;

    annotated.push({
      ...currentPoint,
      distanceFt: previousPoint.distanceFt + segmentDistance,
    });
  }

  return annotated;
}
