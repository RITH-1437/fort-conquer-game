import Phaser from 'phaser';
import { BattleScene } from '@rendering/scenes/index.ts';
import { HomeScene } from '@ui/home/HomeScene.ts';
import { LabScene } from '@ui/lab/LabScene.ts';
import { PauseScene } from '@ui/pause/PauseScene.ts';
import { StageSelectScene } from '@ui/stages/index.ts';
import { StoreScene } from '@ui/store/StoreScene.ts';
import { StorageScene } from '@ui/store/StorageScene.ts';
import { WeeklyChallengeScene } from '@ui/challenge/WeeklyChallengeScene.ts';
import { setupMobile } from './mobile.ts';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#11151c',
  scale: {
    mode: Phaser.Scale.FIT,
    // index.html centres the canvas with flexbox inside the safe area.
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  input: {
    // Allow multi-touch so a second finger never cancels the first tap.
    activePointers: 3,
  },
  // Long-press on touch screens must not open the browser menu over the game.
  disableContextMenu: true,
  // The first scene in the list starts first: the home page.
  scene: [HomeScene, StageSelectScene, LabScene, StoreScene, StorageScene, WeeklyChallengeScene, BattleScene, PauseScene],
});

setupMobile(game);
