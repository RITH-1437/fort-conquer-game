import Phaser from 'phaser';
import type { BattleSession } from '@core/battle/session.ts';
import { BATTLE_SKILLS, BATTLE_SKILL_IDS } from '@core/battle/skills.ts';
import type { BattleSkillId } from '@core/types.ts';

export type SkillCastResult = 'ok' | 'coins' | 'cooldown' | 'over';

export interface SkillBarOptions {
  readonly session: BattleSession;
  /** Profile coins balance, read fresh on every sync. */
  readonly getCoins: () => number;
  /** Deducts the coin cost and queues the cast; returns why it failed. */
  readonly onCast: (skill: BattleSkillId) => SkillCastResult;
  readonly dockY?: number;
}

interface SkillButton {
  readonly id: BattleSkillId;
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly icon: Phaser.GameObjects.Text;
  readonly cost: Phaser.GameObjects.Text;
  readonly cooldownMask: Phaser.GameObjects.Rectangle;
  readonly cooldownText: Phaser.GameObjects.Text;
  readonly x: number;
  lastReady: boolean | null;
}

/**
 * Bottom-right coin skills: ⚡ Lightning (30 coins) and 🔥 Fireball (50 coins).
 *
 * Coins are the saved profile's meta currency: the host (BattleScene) checks
 * the balance, saves the deduction, then queues `{ type: 'castSkill' }`.
 * The simulation owns damage + cooldown; this bar only renders that state.
 */
export class SkillBar {
  private readonly scene: Phaser.Scene;
  private readonly session: BattleSession;
  private readonly getCoins: () => number;
  private readonly onCast: (skill: BattleSkillId) => SkillCastResult;
  private readonly buttons: SkillButton[] = [];
  private readonly toast: Phaser.GameObjects.Text;
  private readonly root: Phaser.GameObjects.Container;
  private toastTween: Phaser.Tweens.Tween | null = null;

  constructor(scene: Phaser.Scene, options: SkillBarOptions) {
    this.scene = scene;
    this.session = options.session;
    this.getCoins = options.getCoins;
    this.onCast = options.onCast;

    const dockY = options.dockY ?? 673;
    const width = 54;
    const height = 62;
    const { width: screenWidth } = scene.scale;
    const lanePanelWidth = 170;
    const lanePanelRightEdge = screenWidth - 13;
    const lanePanelLeftEdge = lanePanelRightEdge - lanePanelWidth;
    const skillGap = 8;
    const skillGroupWidth = width * BATTLE_SKILL_IDS.length + skillGap * (BATTLE_SKILL_IDS.length - 1);
    const skillGroupLeft = lanePanelLeftEdge - 14 - skillGroupWidth;
    const firstX = skillGroupLeft + width / 2;
    const gap = 8;

    this.root = scene.add.container(0, 0).setDepth(216);

    BATTLE_SKILL_IDS.forEach((id, idx) => {
      const def = BATTLE_SKILLS[id];
      const x = firstX + idx * (width + gap);
      const bg = scene.add
        .rectangle(x, dockY, width, height, 0x1e1b4b, 0.98)
        .setStrokeStyle(
          2,
          id === 'lightning' ? 0xfacc15 : id === 'fireball' ? 0xf97316 : 0xe2e8f0,
          0.95,
        )
        .setInteractive({ useHandCursor: true });

      const icon = scene.add
        .text(x, dockY - 12, def.icon, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '20px',
        })
        .setOrigin(0.5);

      const cost = scene.add
        .text(x, dockY + 18, `${def.coinCost}¢`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0.5);

      const cooldownMask = scene.add
        .rectangle(x - width / 2, dockY, 0, height, 0x020617, 0.72)
        .setOrigin(0, 0.5);
      const cooldownText = scene.add
        .text(x, dockY, '', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fde047',
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setVisible(false);

      bg.on('pointerover', () => bg.setScale(1.05));
      bg.on('pointerout', () => bg.setScale(1));
      bg.on('pointerdown', () => this.cast(id));

      this.root.add([bg, icon, cost, cooldownMask, cooldownText]);
      this.buttons.push({
        id,
        bg,
        icon,
        cost,
        cooldownMask,
        cooldownText,
        x,
        lastReady: null,
      });
    });

    this.toast = scene.add
      .text(firstX + 34, dockY - 52, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fcd34d',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(217)
      .setAlpha(0);

    this.sync();
  }

  private cast(id: BattleSkillId): void {
    const result = this.onCast(id);
    if (result === 'ok') return;
    if (result === 'coins') {
      this.showToast(`Need ${BATTLE_SKILLS[id].coinCost} coins`);
    } else if (result === 'cooldown') {
      this.showToast('Skill recharging');
    } else {
      this.showToast('Battle over');
    }
  }

  private showToast(message: string): void {
    this.toastTween?.stop();
    this.toast.setText(message).setAlpha(1);
    this.toastTween = this.scene.tweens.add({
      targets: this.toast,
      alpha: 0,
      y: this.toast.y - 10,
      delay: 700,
      duration: 350,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.toast.setY(this.toast.y + 10);
      },
    });
  }

  /** Refreshes cooldown curtains and the affordable/disabled look. */
  sync(): void {
    const state = this.session.state;
    const coins = this.getCoins();

    for (const button of this.buttons) {
      const def = BATTLE_SKILLS[button.id];
      const readyAt = state.skillReadyAtMs[button.id] ?? 0;
      const remainMs = Math.max(0, readyAt - state.timeMs);
      const ready = remainMs === 0 && state.outcome === 'ongoing';
      const affordable = coins >= def.coinCost;

      const frac = Math.min(1, remainMs / def.cooldownMs);
      button.cooldownMask.width = 54 * frac;
      button.cooldownText.setVisible(remainMs > 0);
      if (remainMs > 0) {
        button.cooldownText.setText(`${Math.ceil(remainMs / 1000)}s`);
      }

      // 0.45 alpha when unaffordable, full when ready, dimmer while cooling.
      button.bg.setAlpha(!affordable ? 0.45 : ready ? 1 : 0.72);
      button.icon.setAlpha(!affordable ? 0.5 : 1);
      button.cost.setColor(affordable ? '#fde047' : '#fb7185');

      if (buttonChanged(button, ready && affordable)) {
        this.scene.tweens.add({
          targets: button.bg,
          scale: 1.1,
          duration: 110,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      }
    }
  }

  destroy(): void {
    this.toastTween?.stop();
    this.root.destroy(true);
    this.toast.destroy();
  }
}

const buttonChanged = (button: SkillButton, ready: boolean): boolean => {
  const changed = button.lastReady !== null && button.lastReady !== ready;
  button.lastReady = ready;
  return changed;
};
