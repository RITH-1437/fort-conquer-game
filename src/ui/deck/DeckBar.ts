import Phaser from 'phaser';
import type { BattleSession } from '@core/battle/session.ts';
import { generatorRate, nextUpgradeCost } from '@core/economy/generator.ts';
import { MAX_GENERATOR_LEVEL, type GeneratorLevel, type LaneIndex, type MonsterCatalog, type MonsterId } from '@core/types.ts';
import { monsterTextureKey } from '@rendering/entities/monsterSprites.ts';
import { addMonsterCard, type MonsterCard } from '@ui/common/monsterCard.ts';

export interface DeckBarOptions {
  readonly session: BattleSession;
  readonly catalog: MonsterCatalog;
  readonly deck: readonly MonsterId[];
  readonly getSelectedLane: () => LaneIndex;
  readonly dockY?: number;
  /** Lane under a screen point, or null (enables drag-to-lane). */
  readonly laneAt?: (x: number, y: number) => LaneIndex | null;
  /** Called while a dragged card hovers a lane (e.g. to highlight it). */
  readonly onDragOverLane?: (lane: LaneIndex) => void;
}

interface DeckCardView {
  readonly monsterId: MonsterId;
  readonly width: number;
  readonly card: MonsterCard;
  readonly cooldownMask: Phaser.GameObjects.Rectangle;
  readonly cooldownText: Phaser.GameObjects.Text;
}

const CARD_KEYS = ['Q', 'W', 'E', 'R', 'T', 'Y'] as const;
const formatRate = (rate: number): string => (Number.isInteger(rate) ? `${rate}` : rate.toFixed(1));

/**
 * Bottom Battle Deck & Point Generator Upgrade bar (Task 05).
 *
 * Strictly read-only on `session.state`; sends player input exclusively through
 * `session.queue({ type: 'summon', monsterId, lane })` and
 * `session.queue({ type: 'upgradeGenerator' })`.
 */
export class DeckBar {
  private readonly scene: Phaser.Scene;
  private readonly session: BattleSession;
  private readonly catalog: MonsterCatalog;
  private readonly deck: readonly MonsterId[];
  private readonly getSelectedLane: () => LaneIndex;
  private readonly laneAt?: (x: number, y: number) => LaneIndex | null;
  private readonly onDragOverLane?: (lane: LaneIndex) => void;
  /** Picture + placement reticle that follows the pointer while a card is dragged. */
  private ghost: Phaser.GameObjects.Container | null = null;
  private ghostRing: Phaser.GameObjects.Arc | null = null;
  private readonly root: Phaser.GameObjects.Container;
  private readonly cards: DeckCardView[] = [];
  private readonly upgradeBg: Phaser.GameObjects.Rectangle;
  private readonly upgradeFill: Phaser.GameObjects.Rectangle;
  private readonly upgradeTitle: Phaser.GameObjects.Text;
  private readonly upgradeSub: Phaser.GameObjects.Text;
  private readonly laneBadgeText: Phaser.GameObjects.Text;
  private readonly dockY: number;
  private readonly keyHandlers: Array<{ readonly event: string; readonly fn: () => void }> = [];

  constructor(scene: Phaser.Scene, options: DeckBarOptions) {
    this.scene = scene;
    this.session = options.session;
    this.catalog = options.catalog;
    this.deck = options.deck;
    this.getSelectedLane = options.getSelectedLane;
    this.laneAt = options.laneAt;
    this.onDragOverLane = options.onDragOverLane;

    const { width } = scene.scale;
    const dockY = options.dockY ?? 673;
    this.dockY = dockY;

    this.root = scene.add.container(0, 0).setDepth(215);

    // Command dock backdrop + subtle cyan hairline glow along top edge.
    const dockBg = scene.add
      .rectangle(width / 2, dockY, width, 88, 0x090f19, 0.98)
      .setStrokeStyle(1, 0x1e293b);
    const dockGlow = scene.add.rectangle(width / 2, dockY - 43, width, 2, 0x38bdf8, 0.35);
    this.root.add([dockBg, dockGlow]);

    // 1. Point Generator Upgrade button (left) with live charge bar.
    const upgX = 78;
    const upgW = 126;
    this.upgradeBg = scene.add
      .rectangle(upgX, dockY, upgW, 62, 0x0e4f66)
      .setStrokeStyle(2, 0x38bdf8, 0.95)
      .setInteractive({ useHandCursor: true });
    this.upgradeFill = scene.add
      .rectangle(upgX - upgW / 2 + 4, dockY + 26, 0, 5, 0x38bdf8, 0.9)
      .setOrigin(0, 0.5);
    this.upgradeBg.on('pointerover', () => this.upgradeBg.setScale(1.02));
    this.upgradeBg.on('pointerout', () => this.upgradeBg.setScale(1));
    this.upgradeBg.on('pointerdown', () => {
      this.session.queue({ type: 'upgradeGenerator' });
    });

    this.upgradeTitle = scene.add
      .text(upgX, dockY - 12, `GEN LV 1/${MAX_GENERATOR_LEVEL} • 1/s`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0.5);

    this.upgradeSub = scene.add
      .text(upgX, dockY + 9, '[U] → 1.2/s (6 pts)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5);

    this.root.add([this.upgradeBg, this.upgradeFill, this.upgradeTitle, this.upgradeSub]);

    // 2. Monster Deck Cards (center).
    // Reserve 400 px on the right for three skill controls and the TARGET LANE panel.
    const cardW = Math.max(82, Math.min(136, Math.floor((width - 400 - 220 - 40) / 6)));
    const cardH = 62;
    const gap = 8;
    const startX = 220;

    this.deck.slice(0, 6).forEach((monsterId, idx) => {
      const def = this.catalog[monsterId];
      if (!def) return;

      const cx = startX + idx * (cardW + gap);
      const card = addMonsterCard(scene, cx, dockY, cardW, cardH, def, { hotkey: CARD_KEYS[idx] });
      this.bindCardInput(card, monsterId);

      // Cooldown curtain sweeping left-to-right as cooldown finishes.
      const cooldownMask = scene.add
        .rectangle(cx - cardW / 2, dockY, 0, cardH, 0x020617, 0.72)
        .setOrigin(0, 0.5);

      const cooldownText = scene.add
        .text(cx, dockY, '', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#fde047',
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setVisible(false);

      this.root.add([card.container, cooldownMask, cooldownText]);
      this.cards.push({ monsterId, width: cardW, card, cooldownMask, cooldownText });
    });

    // 3. Selected lane indicator + keyboard legend (right).
    const rightX = width - 98;
    const lanePanel = scene.add
      .rectangle(rightX, dockY, 170, 62, 0x0f172a, 0.95)
      .setStrokeStyle(1.5, 0x334155, 0.9);

    this.laneBadgeText = scene.add
      .text(rightX, dockY - 12, `TARGET LANE: ${this.getSelectedLane() + 1}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5);

    const hintText = scene.add
      .text(rightX, dockY + 12, '1–5 Lane • Q–Y or drag card\n[U] Gen  •  [Space] Retry', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '10px',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5);

    this.root.add([lanePanel, this.laneBadgeText, hintText]);

    this.bindKeyboard();
    this.sync();
  }

  /**
   * Click a card to summon into the selected lane, or drag it onto a lane to
   * summon there. Input only goes through `session.queue`.
   */
  private bindCardInput(card: MonsterCard, monsterId: MonsterId): void {
    const scene = this.scene;
    const summon = (lane: LaneIndex): void => this.session.queue({ type: 'summon', monsterId, lane });
    let dragged = false;

    card.bg.setInteractive({ useHandCursor: true, draggable: this.laneAt !== undefined });
    // A small move threshold keeps plain clicks as clicks.
    scene.input.dragDistanceThreshold = Math.max(scene.input.dragDistanceThreshold, 8);

    card.bg.on('pointerover', () => {
      card.container.setY(this.dockY - 3);
    });
    card.bg.on('pointerout', () => {
      card.container.setY(this.dockY);
    });
    card.bg.on('pointerdown', () => {
      dragged = false;
    });
    card.bg.on('pointerup', () => {
      if (!dragged) summon(this.getSelectedLane());
    });
    if (!this.laneAt) return;

    card.bg.on('dragstart', (pointer: Phaser.Input.Pointer) => {
      dragged = true;
      this.ghost?.destroy(true);
      const container = scene.add.container(pointer.x, pointer.y).setDepth(400);
      const ring = scene.add.circle(0, 12, 26, 0x38bdf8, 0.16).setStrokeStyle(2, 0x38bdf8, 0.9);
      const key = monsterTextureKey(monsterId);
      const pic = scene.textures.exists(key)
        ? scene.add.image(0, 0, key)
        : scene.add.circle(0, 0, 18, 0xe2e8f0);
      if (pic instanceof Phaser.GameObjects.Image) {
        pic.setScale(Math.min(64 / Math.max(1, pic.width), 64 / Math.max(1, pic.height)));
      }
      pic.setAlpha(0.9);
      container.add([ring, pic]);
      this.ghost = container;
      this.ghostRing = ring;
    });
    card.bg.on('drag', (pointer: Phaser.Input.Pointer) => {
      this.ghost?.setPosition(pointer.x, pointer.y);
      const lane = this.laneAt?.(pointer.x, pointer.y) ?? null;
      if (this.ghostRing) {
        const valid = lane !== null;
        this.ghostRing
          .setFillStyle(valid ? 0x38bdf8 : 0xf43f5e, valid ? 0.18 : 0.14)
          .setStrokeStyle(2, valid ? 0x7dd3fc : 0xfb7185, 0.95);
      }
      if (lane !== null) this.onDragOverLane?.(lane);
    });
    card.bg.on('dragend', (pointer: Phaser.Input.Pointer) => {
      this.ghost?.destroy(true);
      this.ghost = null;
      this.ghostRing = null;
      const lane = this.laneAt?.(pointer.x, pointer.y) ?? null;
      if (lane !== null) summon(lane);
    });
  }

  private bindKeyboard(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;

    CARD_KEYS.forEach((key, index) => {
      const event = `keydown-${key}`;
      const fn = (): void => {
        const monsterId = this.deck[index];
        if (monsterId) {
          this.session.queue({
            type: 'summon',
            monsterId,
            lane: this.getSelectedLane(),
          });
        }
      };
      kb.on(event, fn);
      this.keyHandlers.push({ event, fn });
    });

    const upgFn = (): void => this.session.queue({ type: 'upgradeGenerator' });
    kb.on('keydown-U', upgFn);
    this.keyHandlers.push({ event: 'keydown-U', fn: upgFn });
  }

  /** Refresh card affordability, cooldown meters, upgrade button, and selected lane from read-only state. */
  sync(): void {
    const { state } = this.session;
    const level = state.economy.generatorLevel;
    const rate = generatorRate(level);
    const nextCost = nextUpgradeCost(state);
    const ongoing = state.outcome === 'ongoing';

    // Update generator upgrade control (supports any MAX_GENERATOR_LEVEL & fractional rates).
    this.upgradeTitle.setText(`GEN LV ${level}/${MAX_GENERATOR_LEVEL}  •  ${formatRate(rate)}/s`);
    if (nextCost === null) {
      this.upgradeBg.setFillStyle(0x1e293b);
      this.upgradeBg.setStrokeStyle(1.5, 0x475569, 0.7);
      this.upgradeBg.setAlpha(0.7);
      this.upgradeFill.width = 118;
      this.upgradeFill.fillColor = 0x22c55e;
      this.upgradeSub.setText('MAX LEVEL');
      this.upgradeSub.setColor('#86efac');
    } else {
      const nextLevel = (level + 1) as GeneratorLevel;
      const nextRate = generatorRate(nextLevel);
      const affordable = ongoing && state.economy.points >= nextCost;
      const ratio = nextCost > 0 ? Phaser.Math.Clamp(state.economy.points / nextCost, 0, 1) : 1;
      this.upgradeBg.setFillStyle(affordable ? 0x0e7490 : 0x16202e);
      this.upgradeBg.setStrokeStyle(affordable ? 2 : 1.5, affordable ? 0x38bdf8 : 0x475569, 0.95);
      this.upgradeBg.setAlpha(affordable ? 1 : 0.78);
      this.upgradeFill.width = 118 * ratio;
      this.upgradeFill.fillColor = affordable ? 0xfacc15 : 0x38bdf8;
      this.upgradeSub.setText(`[U] → ${formatRate(nextRate)}/s (${nextCost} pts)`);
      this.upgradeSub.setColor(affordable ? '#fef08a' : '#94a3b8');
    }

    // Update monster cards & cooldown meters.
    for (const card of this.cards) {
      const def = this.catalog[card.monsterId];
      if (!def) continue;

      const readyAt = state.cardReadyAtMs[def.id] ?? 0;
      const remainingMs = Math.max(0, readyAt - state.timeMs);
      const cdRatio =
        def.summonCooldownMs > 0 ? Phaser.Math.Clamp(remainingMs / def.summonCooldownMs, 0, 1) : 0;
      const affordable = state.economy.points >= def.cost;
      const ready = ongoing && affordable && remainingMs === 0;

      card.cooldownMask.width = card.width * cdRatio;
      if (remainingMs > 0) {
        card.cooldownText.setText(`${(remainingMs / 1000).toFixed(1)}s`);
        card.cooldownText.setVisible(true);
      } else {
        card.cooldownText.setVisible(false);
      }

      card.card.setReady(ready);
    }

    // Update selected lane badge.
    this.laneBadgeText.setText(`TARGET LANE: ${this.getSelectedLane() + 1}`);
  }

  destroy(): void {
    const kb = this.scene.input.keyboard;
    if (kb) {
      for (const h of this.keyHandlers) {
        kb.off(h.event, h.fn);
      }
    }
    this.keyHandlers.length = 0;
    this.ghost?.destroy(true);
    this.ghost = null;
    this.ghostRing = null;
    this.root.destroy(true);
  }
}
