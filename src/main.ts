import Phaser from 'phaser';
import { BattleScene } from '@rendering/scenes/index.ts';
import { HomeScene } from '@ui/home/HomeScene.ts';
import { LabScene } from '@ui/lab/LabScene.ts';
import { PauseScene } from '@ui/pause/PauseScene.ts';
import { StageSelectScene } from '@ui/stages/index.ts';
import { StoreScene } from '@ui/store/StoreScene.ts';
import { StorageScene } from '@ui/store/StorageScene.ts';

new Phaser.Game({
  scene: [HomeScene, StageSelectScene, LabScene, StoreScene, StorageScene, BattleScene, PauseScene],
});
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#11151c',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // The first scene in the list starts first: the home page.
  scene: [HomeScene, StageSelectScene, LabScene, StoreScene, BattleScene, PauseScene],
});
