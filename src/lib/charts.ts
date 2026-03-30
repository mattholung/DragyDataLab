import type { SimulatedRace } from './types';

const PADDING = {
  top: 24,
  right: 18,
  bottom: 28,
  left: 42,
};

function setupCanvas(canvas: HTMLCanvasElement): {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
} | null {
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height || 220);
  const devicePixelRatio = window.devicePixelRatio || 1;

  canvas.width = Math.floor(width * devicePixelRatio);
  canvas.height = Math.floor(height * devicePixelRatio);

  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }

  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);

  return {
    context,
    width,
    height,
  };
}

function xForTime(time: number, maxTime: number, width: number): number {
  const usableWidth = width - PADDING.left - PADDING.right;
  return PADDING.left + (time / Math.max(maxTime, 0.0001)) * usableWidth;
}

function yForValue(value: number, maxValue: number, height: number): number {
  const usableHeight = height - PADDING.top - PADDING.bottom;
  return height - PADDING.bottom - (value / Math.max(maxValue, 0.0001)) * usableHeight;
}

function drawFrame(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = 'rgba(6, 9, 14, 0.92)';
  context.fillRect(0, 0, width, height);

  context.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  context.lineWidth = 1;

  for (let step = 0; step < 5; step += 1) {
    const y = PADDING.top + ((height - PADDING.top - PADDING.bottom) / 4) * step;
    context.beginPath();
    context.moveTo(PADDING.left, y);
    context.lineTo(width - PADDING.right, y);
    context.stroke();
  }

  context.beginPath();
  context.moveTo(PADDING.left, PADDING.top);
  context.lineTo(PADDING.left, height - PADDING.bottom);
  context.lineTo(width - PADDING.right, height - PADDING.bottom);
  context.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  context.stroke();
}

function drawSeries(
  context: CanvasRenderingContext2D,
  values: Array<{ time: number; value: number }>,
  maxTime: number,
  maxValue: number,
  width: number,
  height: number,
  color: string,
): void {
  if (values.length === 0) {
    return;
  }

  context.beginPath();
  values.forEach((point, index) => {
    const x = xForTime(point.time, maxTime, width);
    const y = yForValue(point.value, maxValue, height);
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.lineWidth = 3;
  context.strokeStyle = color;
  context.shadowBlur = 12;
  context.shadowColor = color;
  context.stroke();
  context.shadowBlur = 0;
}

function drawCursor(
  context: CanvasRenderingContext2D,
  currentTime: number,
  maxTime: number,
  width: number,
  height: number,
  label: string,
): void {
  const x = xForTime(currentTime, maxTime, width);
  context.beginPath();
  context.moveTo(x, PADDING.top);
  context.lineTo(x, height - PADDING.bottom);
  context.strokeStyle = 'rgba(255, 191, 60, 0.9)';
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = 'rgba(255, 191, 60, 0.12)';
  context.fillRect(x - 20, PADDING.top, 40, height - PADDING.top - PADDING.bottom);

  context.fillStyle = '#ffd57d';
  context.font = '12px Space Grotesk, sans-serif';
  context.fillText(label, Math.min(width - 110, x + 8), PADDING.top - 6);
}

function drawLabels(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  values: number[],
  formatter: (value: number) => string,
): void {
  context.fillStyle = 'rgba(240, 236, 228, 0.74)';
  context.font = '12px Space Grotesk, sans-serif';

  values.forEach((value) => {
    const y = yForValue(value, values[values.length - 1], height);
    context.fillText(formatter(value), 6, y + 4);
  });

  context.textAlign = 'right';
  context.fillText('0s', width - PADDING.right, height - 8);
  context.textAlign = 'left';
}

export function drawSpeedChart(canvas: HTMLCanvasElement, race: SimulatedRace, currentTime: number): void {
  const prepared = setupCanvas(canvas);
  if (!prepared) {
    return;
  }

  const { context, width, height } = prepared;
  drawFrame(context, width, height);

  const maxSpeed = Math.max(
    ...race.frames.map((frame) => Math.max(frame.aSpeedMph, frame.bSpeedMph)),
    10,
  );
  const topSpeed = Math.ceil(maxSpeed / 10) * 10;

  drawSeries(
    context,
    race.frames.map((frame) => ({ time: frame.time, value: frame.aSpeedMph })),
    race.duration,
    topSpeed,
    width,
    height,
    race.runA.run.color,
  );

  drawSeries(
    context,
    race.frames.map((frame) => ({ time: frame.time, value: frame.bSpeedMph })),
    race.duration,
    topSpeed,
    width,
    height,
    race.runB.run.color,
  );

  drawCursor(context, currentTime, race.duration, width, height, `${currentTime.toFixed(2)}s`);
  drawLabels(context, width, height, [0, topSpeed / 2, topSpeed], (value) => `${value.toFixed(0)} mph`);
}

export function drawGapChart(canvas: HTMLCanvasElement, race: SimulatedRace, currentTime: number): void {
  const prepared = setupCanvas(canvas);
  if (!prepared) {
    return;
  }

  const { context, width, height } = prepared;
  drawFrame(context, width, height);

  const maxGap = Math.max(...race.frames.map((frame) => Math.abs(frame.gapFt)), 5);
  const topGap = Math.ceil(maxGap / 5) * 5;
  const centerY = height / 2;
  const usableHeight = (height - PADDING.top - PADDING.bottom) / 2;

  context.beginPath();
  context.moveTo(PADDING.left, centerY);
  context.lineTo(width - PADDING.right, centerY);
  context.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  context.lineWidth = 1;
  context.stroke();

  context.beginPath();
  race.frames.forEach((frame, index) => {
    const x = xForTime(frame.time, race.duration, width);
    const y = centerY - (frame.gapFt / Math.max(topGap, 0.0001)) * usableHeight;
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = '#ffbf3c';
  context.lineWidth = 3;
  context.shadowBlur = 12;
  context.shadowColor = '#ffbf3c';
  context.stroke();
  context.shadowBlur = 0;

  drawCursor(context, currentTime, race.duration, width, height, `${currentTime.toFixed(2)}s`);

  context.fillStyle = 'rgba(240, 236, 228, 0.74)';
  context.font = '12px Space Grotesk, sans-serif';
  context.fillText(`${topGap.toFixed(0)} ft A`, 6, PADDING.top + 4);
  context.fillText('Door to door', 6, centerY + 4);
  context.fillText(`${topGap.toFixed(0)} ft B`, 6, height - PADDING.bottom + 4);
}
