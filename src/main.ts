import Phaser from 'phaser';
import { BattleScene } from '@rendering/scenes/index.ts';
import { HomeScene } from '@ui/home/HomeScene.ts';
import { LabScene } from '@ui/lab/LabScene.ts';
import { PauseScene } from '@ui/pause/PauseScene.ts';
import { StoreScene } from '@ui/store/StoreScene.ts';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#11151c',
  // The first scene in the list starts first: the home page.
  scene: [HomeScene, LabScene, StoreScene, BattleScene, PauseScene],
});
