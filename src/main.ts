import Phaser from 'phaser';
import { LANE_COUNT } from '@core/types.ts';

/**
 * Minimal boot scene. AGY replaces this with the real battlefield scene
 * in src/rendering/scenes/ (Task 07).
 */
class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const { width, height } = this.scale;
    const laneHeight = height / LANE_COUNT;

    for (let lane = 0; lane < LANE_COUNT; lane++) {
      this.add
        .rectangle(width / 2, laneHeight * lane + laneHeight / 2, width, laneHeight - 4, 0x1e2733)
        .setStrokeStyle(1, 0x2f3d4f);
    }

    this.add
      .text(width / 2, height / 2, 'Fort Conquer Rebuild', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '32px',
        color: '#e8eef5',
      })
      .setOrigin(0.5);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#11151c',
  scene: [BootScene],
});
