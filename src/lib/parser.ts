import { createId, prettifyFileName } from './format';
import type { LoadedRun, TelemetryPoint } from './types';

const PREFERRED_ARRAY_KEYS = [
  'points',
  'data',
  'telemetry',
  'records',
  'samples',
  'entries',
  'run',
  'series',
];

const TIME_KEYS = [
  'time',
  'timestamp',
  'elapsed',
  'seconds',
  'sec',
  't',
  'timems',
  'elapsedms',
  'timestampms',
  'milliseconds',
];

const SPEED_KEYS = [
  'speed',
  'mph',
  'speedmph',
  'speed_mph',
  'velocity',
  'kph',
  'kmh',
  'speedkph',
];

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function parseMaybeNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const sanitized = value.replace(/,/g, '').trim();
    if (!sanitized) {
      return null;
    }

    const numericValue = Number.parseFloat(sanitized);
    return Number.isFinite(numericValue) ? numericValue : null;
  }

  return null;
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let currentValue = '';
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (character === '"') {
      const nextCharacter = line[index + 1];
      if (insideQuotes && nextCharacter === '"') {
        currentValue += '"';
        index += 1;
        continue;
      }

      insideQuotes = !insideQuotes;
      continue;
    }

    if (character === ',' && !insideQuotes) {
      values.push(currentValue.trim());
      currentValue = '';
      continue;
    }

    currentValue += character;
  }

  values.push(currentValue.trim());
  return values;
}

function detectFormat(fileName: string, raw: string): 'json' | 'csv' {
  const loweredFileName = fileName.toLowerCase();
  if (loweredFileName.endsWith('.json') || loweredFileName.endsWith('.dragy')) {
    return 'json';
  }

  const trimmed = raw.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return 'json';
  }

  return 'csv';
}

function isTelemetryLike(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length >= 2 && parseMaybeNumber(value[0]) !== null && parseMaybeNumber(value[1]) !== null;
  }

  if (!value || typeof value !== 'object') {
    return false;
  }

  const keys = Object.keys(value as Record<string, unknown>).map(normalizeToken);
  return keys.some((key) => TIME_KEYS.includes(key)) && keys.some((key) => SPEED_KEYS.includes(key));
}

function findTelemetryRows(value: unknown): unknown[] | null {
  if (Array.isArray(value)) {
    if (value.some((entry) => isTelemetryLike(entry))) {
      return value;
    }

    for (const entry of value) {
      const nestedResult = findTelemetryRows(entry);
      if (nestedResult) {
        return nestedResult;
      }
    }

    return null;
  }

  if (!value || typeof value !== 'object') {
    return null;
  }

  const record = value as Record<string, unknown>;

  for (const preferredKey of PREFERRED_ARRAY_KEYS) {
    if (preferredKey in record) {
      const nestedResult = findTelemetryRows(record[preferredKey]);
      if (nestedResult) {
        return nestedResult;
      }
    }
  }

  for (const nestedValue of Object.values(record)) {
    const nestedResult = findTelemetryRows(nestedValue);
    if (nestedResult) {
      return nestedResult;
    }
  }

  return null;
}

function normalizePointList(points: TelemetryPoint[]): TelemetryPoint[] {
  const sorted = [...points]
    .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.speedMph))
    .sort((left, right) => left.time - right.time);

  const deduped: TelemetryPoint[] = [];

  for (const point of sorted) {
    if (deduped.length === 0) {
      deduped.push(point);
      continue;
    }

    const previousPoint = deduped[deduped.length - 1];
    if (Math.abs(previousPoint.time - point.time) < 1e-6) {
      deduped[deduped.length - 1] = point;
      continue;
    }

    deduped.push(point);
  }

  if (deduped.length < 2) {
    throw new Error('Expected at least two telemetry points after parsing.');
  }

  const firstTime = deduped[0].time;
  const rebased = deduped
    .map((point) => ({
      time: Math.max(0, point.time - firstTime),
      speedMph: Math.max(0, point.speedMph),
    }))
    .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.speedMph));

  const maxTime = rebased[rebased.length - 1]?.time ?? 0;
  if (maxTime > 240) {
    return rebased.map((point) => ({
      time: point.time / 1000,
      speedMph: point.speedMph,
    }));
  }

  return rebased;
}

function parseJsonTelemetry(raw: string): TelemetryPoint[] {
  const parsed = JSON.parse(raw) as unknown;
  const rows = findTelemetryRows(parsed);

  if (!rows) {
    throw new Error('Could not locate telemetry rows inside the JSON payload.');
  }

  const points: TelemetryPoint[] = [];

  for (const row of rows) {
    if (Array.isArray(row)) {
      const time = parseMaybeNumber(row[0]);
      const speed = parseMaybeNumber(row[1]);
      if (time === null || speed === null) {
        continue;
      }

      points.push({
        time,
        speedMph: speed,
      });
      continue;
    }

    if (!row || typeof row !== 'object') {
      continue;
    }

    const entries = Object.entries(row as Record<string, unknown>);
    const timeEntry = entries.find(([key]) => TIME_KEYS.includes(normalizeToken(key)));
    const speedEntry = entries.find(([key]) => SPEED_KEYS.includes(normalizeToken(key)));

    if (!timeEntry || !speedEntry) {
      continue;
    }

    const [timeKey, timeValue] = timeEntry;
    const [speedKey, speedValue] = speedEntry;

    const parsedTime = parseMaybeNumber(timeValue);
    const parsedSpeed = parseMaybeNumber(speedValue);

    if (parsedTime === null || parsedSpeed === null) {
      continue;
    }

    const normalizedTimeKey = normalizeToken(timeKey);
    const normalizedSpeedKey = normalizeToken(speedKey);
    const timeInSeconds = normalizedTimeKey.includes('ms') ? parsedTime / 1000 : parsedTime;
    const speedInMph = normalizedSpeedKey.includes('kph') || normalizedSpeedKey.includes('kmh')
      ? parsedSpeed * 0.621371
      : parsedSpeed;

    points.push({
      time: timeInSeconds,
      speedMph: speedInMph,
    });
  }

  return normalizePointList(points);
}

function parseCsvTelemetry(raw: string): TelemetryPoint[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV input needs a header row and at least one data row.');
  }

  const headers = parseCsvLine(lines[0]);
  const normalizedHeaders = headers.map(normalizeToken);
  const timeIndex = normalizedHeaders.findIndex((header) => TIME_KEYS.includes(header));
  const speedIndex = normalizedHeaders.findIndex((header) => SPEED_KEYS.includes(header));

  if (timeIndex === -1 || speedIndex === -1) {
    throw new Error('CSV input must include a time column and a speed column.');
  }

  const timeHeader = normalizedHeaders[timeIndex];
  const speedHeader = normalizedHeaders[speedIndex];

  const points = lines.slice(1).flatMap((line) => {
    const values = parseCsvLine(line);
    const parsedTime = parseMaybeNumber(values[timeIndex]);
    const parsedSpeed = parseMaybeNumber(values[speedIndex]);

    if (parsedTime === null || parsedSpeed === null) {
      return [];
    }

    return [
      {
        time: timeHeader.includes('ms') ? parsedTime / 1000 : parsedTime,
        speedMph: speedHeader.includes('kph') || speedHeader.includes('kmh')
          ? parsedSpeed * 0.621371
          : parsedSpeed,
      },
    ];
  });

  return normalizePointList(points);
}

export function loadRunFromRaw(options: {
  fileName: string;
  raw: string;
  color: string;
  labelOverride?: string;
}): LoadedRun {
  const format = detectFormat(options.fileName, options.raw);
  const points = format === 'json' ? parseJsonTelemetry(options.raw) : parseCsvTelemetry(options.raw);

  if (points.length < 3) {
    throw new Error('Need at least three telemetry points to simulate a race.');
  }

  return {
    id: createId('run'),
    label: options.labelOverride ?? prettifyFileName(options.fileName),
    fileName: options.fileName,
    color: options.color,
    raw: options.raw,
    format,
    points,
  };
}
