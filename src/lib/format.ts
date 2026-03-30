import type { RaceConfig } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatSeconds(value: number): string {
  return `${value.toFixed(2)}s`;
}

export function formatMph(value: number): string {
  return `${value.toFixed(1)} mph`;
}

export function formatFeet(value: number): string {
  return `${value.toFixed(1)} ft`;
}

export function formatCarLengths(value: number): string {
  return `${value.toFixed(2)} car lengths`;
}

export function formatDistance(value: number): string {
  if (value >= 1320) {
    return `${(value / 1320).toFixed(2)} x 1/4 mi`;
  }

  return `${value.toFixed(0)} ft`;
}

export function prettifyFileName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function describeConfig(config: RaceConfig): string {
  const startLabel =
    config.startMode === 'dig'
      ? 'Dig start'
      : config.startMode === 'roll40'
        ? '40 roll'
        : '60 roll';

  const segmentLabel =
    config.segmentMode === 'full'
      ? 'Full pull'
      : config.segmentMode === 'quarter-mile'
        ? 'Quarter-mile'
        : '60-130 mph';

  return `${startLabel} · ${segmentLabel} · ${config.surfaceMode}`;
}

export function createId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}
