import Phaser from 'phaser';
import { BattleScene } from '@rendering/scenes/index.ts';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#11151c',
  scene: [BattleScene],
});
