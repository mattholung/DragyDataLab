import Phaser from 'phaser';

import { DragRaceScene, type RaceViewModel } from './DragRaceScene';

export function createRaceGame(parent: HTMLElement, viewModel: RaceViewModel): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 1280,
    height: 560,
    backgroundColor: '#04070c',
    scene: [new DragRaceScene(viewModel)],
    render: {
      antialias: true,
      pixelArt: false,
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1280,
      height: 560,
    },
  });
}
