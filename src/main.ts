import Phaser from 'phaser';
import { HomeScene } from '@ui/home/HomeScene.ts';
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
  // Boot with Home only. Secondary scenes are registered after the first frame
  // so Lab, Store, Battle and pause code do not block initial menu paint.
  scene: [HomeScene],
});

setupMobile(game);

const registerSecondaryScenes = async (): Promise<void> => {
  const [
    { StageSelectScene },
    { LabScene },
    { StoreScene },
    { StorageScene },
    { BattleScene },
    { PauseScene },
  ] = await Promise.all([
    import('@ui/stages/index.ts'),
    import('@ui/lab/LabScene.ts'),
    import('@ui/store/StoreScene.ts'),
    import('@ui/store/StorageScene.ts'),
    import('@rendering/scenes/index.ts'),
    import('@ui/pause/PauseScene.ts'),
  ]);

  game.scene.add('stages', StageSelectScene, false);
  game.scene.add('lab', LabScene, false);
  game.scene.add('store', StoreScene, false);
  game.scene.add('storage', StorageScene, false);
  game.scene.add('battle', BattleScene, false);
  game.scene.add('pause', PauseScene, false);
};

game.events.once(Phaser.Core.Events.READY, () => {
  document.getElementById('fc-boot-splash')?.remove();

  const schedule =
    'requestIdleCallback' in window
      ? (callback: () => void) => window.requestIdleCallback(callback, { timeout: 1200 })
      : (callback: () => void) => window.setTimeout(callback, 80);
  schedule(() => {
    void registerSecondaryScenes();
  });
});
