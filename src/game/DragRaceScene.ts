import Phaser from 'phaser';

import type { ReplayFrame, SimulatedRace } from '../lib/types';

export type RaceViewModel = {
  getRace(): SimulatedRace | null;
  getCurrentFrame(): ReplayFrame | null;
};

type CarParts = {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Rectangle;
  glow: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
};

export class DragRaceScene extends Phaser.Scene {
  private readonly viewModel: RaceViewModel;
  private trackGraphics!: Phaser.GameObjects.Graphics;
  private markerGraphics!: Phaser.GameObjects.Graphics;
  private leaderText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private surfaceGlow!: Phaser.GameObjects.Rectangle;
  private finishText!: Phaser.GameObjects.Text;
  private carA: CarParts | null = null;
  private carB: CarParts | null = null;
  private lastRace: SimulatedRace | null = null;
  private markerLabels: Phaser.GameObjects.Text[] = [];
  private startX = 170;
  private pixelsPerFoot = 1;

  constructor(viewModel: RaceViewModel) {
    super('drag-race-scene');
    this.viewModel = viewModel;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#04070c');
    this.add.rectangle(640, 280, 1280, 560, 0x060a10, 1);
    this.add.rectangle(640, 280, 1120, 360, 0x0a111a, 0.85).setStrokeStyle(1, 0x32404f, 0.35);

    this.surfaceGlow = this.add.rectangle(640, 280, 1120, 320, 0xff9b45, 0.08);
    this.surfaceGlow.setBlendMode(Phaser.BlendModes.ADD);

    this.trackGraphics = this.add.graphics();
    this.markerGraphics = this.add.graphics();

    this.leaderText = this.add
      .text(640, 44, 'Stage two runs to light the board.', {
        fontFamily: 'Teko, sans-serif',
        fontSize: '30px',
        color: '#f7efe4',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.infoText = this.add
      .text(640, 82, 'Full pull · Dig start · street surface', {
        fontFamily: 'Space Grotesk, sans-serif',
        fontSize: '14px',
        color: '#a6b4c6',
      })
      .setOrigin(0.5);

    this.finishText = this.add
      .text(1114, 136, 'FINISH', {
        fontFamily: 'Teko, sans-serif',
        fontSize: '26px',
        color: '#ffd57d',
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.drawIdleTrack();
  }

  update(): void {
    const race = this.viewModel.getRace();
    if (race !== this.lastRace) {
      this.lastRace = race;
      this.syncRacePresentation(race);
    }

    if (!race || !this.carA || !this.carB) {
      return;
    }

    const frame = this.viewModel.getCurrentFrame();
    if (!frame) {
      return;
    }

    this.carA.container.x = this.distanceToX(frame.aDistanceFt);
    this.carB.container.x = this.distanceToX(frame.bDistanceFt);

    this.carA.glow.alpha = Phaser.Math.Clamp(frame.aSpeedMph / 190, 0.12, 0.72);
    this.carB.glow.alpha = Phaser.Math.Clamp(frame.bSpeedMph / 190, 0.12, 0.72);

    const leaderText =
      Math.abs(frame.gapFt) < 0.75
        ? 'Door to door'
        : frame.gapFt > 0
          ? `${race.runA.run.label} ahead`
          : `${race.runB.run.label} ahead`;

    this.leaderText.setText(leaderText);
  }

  private drawIdleTrack(): void {
    this.trackGraphics.clear();
    this.markerGraphics.clear();
    this.clearMarkerLabels();

    this.trackGraphics.fillStyle(0x0f151d, 0.95);
    this.trackGraphics.fillRoundedRect(120, 150, 1040, 220, 28);
    this.trackGraphics.lineStyle(2, 0x2a323f, 0.8);
    this.trackGraphics.strokeRoundedRect(120, 150, 1040, 220, 28);

    this.trackGraphics.lineStyle(2, 0x6d7482, 0.4);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(150, 260);
    this.trackGraphics.lineTo(1130, 260);
    this.trackGraphics.strokePath();

    this.trackGraphics.lineStyle(3, 0xe7c26f, 0.75);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(this.startX, 150);
    this.trackGraphics.lineTo(this.startX, 370);
    this.trackGraphics.strokePath();

    this.finishText.setPosition(1114, 136);
  }

  private syncRacePresentation(race: SimulatedRace | null): void {
    if (!race) {
      this.leaderText.setText('Stage two runs to light the board.');
      this.infoText.setText('Load demo data or upload your own Dragy-style exports.');
      this.destroyCars();
      this.drawIdleTrack();
      return;
    }

    const longestDistance = Math.max(race.runA.distanceFt, race.runB.distanceFt, 200);
    const usableWidth = 920;
    this.pixelsPerFoot = usableWidth / longestDistance;
    const finishX = this.startX + longestDistance * this.pixelsPerFoot;

    this.trackGraphics.clear();
    this.markerGraphics.clear();
    this.clearMarkerLabels();

    this.trackGraphics.fillStyle(0x0f151d, 0.96);
    this.trackGraphics.fillRoundedRect(120, 150, 1040, 220, 28);
    this.trackGraphics.lineStyle(2, 0x283140, 0.9);
    this.trackGraphics.strokeRoundedRect(120, 150, 1040, 220, 28);

    this.trackGraphics.lineStyle(2, 0xffffff, 0.08);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(140, 260);
    this.trackGraphics.lineTo(1140, 260);
    this.trackGraphics.strokePath();

    this.trackGraphics.lineStyle(4, 0xf3d596, 0.9);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(this.startX, 150);
    this.trackGraphics.lineTo(this.startX, 370);
    this.trackGraphics.strokePath();

    this.trackGraphics.lineStyle(4, 0xfff2c0, 1);
    this.trackGraphics.beginPath();
    this.trackGraphics.moveTo(finishX, 150);
    this.trackGraphics.lineTo(finishX, 370);
    this.trackGraphics.strokePath();

    const markerCount = race.config.segmentMode === 'quarter-mile' ? 4 : 5;
    for (let markerIndex = 1; markerIndex <= markerCount; markerIndex += 1) {
      const markerDistance = (longestDistance / markerCount) * markerIndex;
      const x = this.startX + markerDistance * this.pixelsPerFoot;
      this.markerGraphics.lineStyle(1, 0xffffff, 0.18);
      this.markerGraphics.beginPath();
      this.markerGraphics.moveTo(x, 150);
      this.markerGraphics.lineTo(x, 370);
      this.markerGraphics.strokePath();

      const label = this.add
        .text(x, 382, `${markerDistance.toFixed(0)} ft`, {
          fontFamily: 'Space Grotesk, sans-serif',
          fontSize: '12px',
          color: '#8994a8',
        })
        .setOrigin(0.5);

      this.markerLabels.push(label);
    }

    this.surfaceGlow.setFillStyle(race.config.surfaceMode === 'prep' ? 0x40f2d4 : 0xffa34c, 0.08);
    this.infoText.setText(
      `${race.summary.segmentLabel} · ${this.describeStartMode(race.config.startMode)} · ${race.config.surfaceMode}`,
    );
    this.finishText.setPosition(finishX, 136);

    this.destroyCars();
    this.carA = this.createCar(race.runA.run.color, race.runA.run.label, 205);
    this.carB = this.createCar(race.runB.run.color, race.runB.run.label, 315);
  }

  private createCar(color: string, label: string, y: number): CarParts {
    const glow = this.add.rectangle(-14, 0, 110, 18, Phaser.Display.Color.HexStringToColor(color).color, 0.3);
    const body = this.add.rectangle(0, 0, 88, 30, Phaser.Display.Color.HexStringToColor(color).color, 1);
    body.setStrokeStyle(2, 0xf7efe4, 0.55);
    const windshield = this.add.rectangle(8, -2, 22, 12, 0xeff4fb, 0.75);
    const tireOne = this.add.rectangle(-22, 16, 18, 6, 0x04070c, 0.95);
    const tireTwo = this.add.rectangle(18, 16, 18, 6, 0x04070c, 0.95);
    const labelText = this.add.text(0, -28, label.toUpperCase(), {
      fontFamily: 'Teko, sans-serif',
      fontSize: '21px',
      color: '#f5efe7',
      letterSpacing: 1.4,
    }).setOrigin(0.5);

    const container = this.add.container(this.startX, y, [glow, body, windshield, tireOne, tireTwo, labelText]);
    return {
      container,
      body,
      glow,
      label: labelText,
    };
  }

  private distanceToX(distanceFt: number): number {
    return this.startX + distanceFt * this.pixelsPerFoot;
  }

  private destroyCars(): void {
    this.carA?.container.destroy();
    this.carB?.container.destroy();
    this.carA = null;
    this.carB = null;
  }

  private clearMarkerLabels(): void {
    this.markerLabels.forEach((label) => label.destroy());
    this.markerLabels = [];
  }

  private describeStartMode(startMode: SimulatedRace['config']['startMode']): string {
    if (startMode === 'dig') {
      return 'Dig start';
    }

    if (startMode === 'roll40') {
      return '40 roll';
    }

    return '60 roll';
  }
}
