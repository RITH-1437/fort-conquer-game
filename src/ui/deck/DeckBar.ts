import Phaser from 'phaser';
import type { BattleSession } from '@core/battle/session.ts';
import { generatorRate, nextUpgradeCost } from '@core/economy/generator.ts';
import type { GeneratorLevel, LaneIndex, MonsterCatalog, MonsterId } from '@core/types.ts';
import { addTierCardBorder, elementHex, strengthTierOf, type TierCardBorder } from '@rendering/constants.ts';
import { monsterTextureKey } from '@rendering/entities/monsterSprites.ts';

export interface DeckBarOptions {
  readonly session: BattleSession;
  readonly catalog: MonsterCatalog;
  readonly deck: readonly MonsterId[];
  readonly getSelectedLane: () => LaneIndex;
  readonly dockY?: number;
}

interface DeckCardView {
  readonly monsterId: MonsterId;
  readonly width: number;
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly tierFrame: TierCardBorder;
  readonly accentBar: Phaser.GameObjects.Rectangle;
  readonly portrait: Phaser.GameObjects.Image | null;
  readonly nameText: Phaser.GameObjects.Text;
  readonly metaText: Phaser.GameObjects.Text;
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
  private readonly root: Phaser.GameObjects.Container;
  private readonly cards: DeckCardView[] = [];
  private readonly upgradeBg: Phaser.GameObjects.Rectangle;
  private readonly upgradeTitle: Phaser.GameObjects.Text;
  private readonly upgradeSub: Phaser.GameObjects.Text;
  private readonly laneBadgeText: Phaser.GameObjects.Text;
  private readonly keyHandlers: Array<{ readonly event: string; readonly fn: () => void }> = [];

  constructor(scene: Phaser.Scene, options: DeckBarOptions) {
    this.scene = scene;
    this.session = options.session;
    this.catalog = options.catalog;
    this.deck = options.deck;
    this.getSelectedLane = options.getSelectedLane;

    const { width } = scene.scale;
    const dockY = options.dockY ?? 673;

    this.root = scene.add.container(0, 0).setDepth(215);

    // Command dock backdrop.
    const dockBg = scene.add
      .rectangle(width / 2, dockY, width, 88, 0x0a1019, 0.97)
      .setStrokeStyle(1, 0x1e293b);
    this.root.add(dockBg);

    // 1. Point Generator Upgrade button (left).
    const upgX = 114;
    this.upgradeBg = scene.add
      .rectangle(upgX, dockY, 198, 62, 0x0e4f66)
      .setStrokeStyle(2, 0x38bdf8, 0.95)
      .setInteractive({ useHandCursor: true });
    this.upgradeBg.on('pointerdown', () => {
      this.session.queue({ type: 'upgradeGenerator' });
    });

    this.upgradeTitle = scene.add
      .text(upgX, dockY - 12, 'GEN LV 1 • 2/s', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0.5);

    this.upgradeSub = scene.add
      .text(upgX, dockY + 11, '[U] Upgrade → 3/s (8 pts)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5);

    this.root.add([this.upgradeBg, this.upgradeTitle, this.upgradeSub]);

    // 2. Monster Deck Cards (center).
    const cardW = 136;
    const cardH = 62;
    const gap = 10;
    const startX = 294;

    this.deck.slice(0, 6).forEach((monsterId, idx) => {
      const def = this.catalog[monsterId];
      if (!def) return;

      const cx = startX + idx * (cardW + gap);
      const isFly = def.movement === 'fly';
      const elemHex = elementHex(def.element);
      const tier = strengthTierOf(def);
      const tierFrame = addTierCardBorder(scene, cx, dockY, cardW, cardH, tier);

      const bg = scene.add
        .rectangle(cx, dockY, cardW, cardH, isFly ? 0x17233d : 0x16262f, 0.98)
        .setInteractive({ useHandCursor: true });

      const accentBar = scene.add
        .rectangle(cx, dockY - cardH / 2 + 3, cardW - 2, 4, elemHex, 0.92);

      bg.on('pointerdown', () => {
        this.session.queue({
          type: 'summon',
          monsterId,
          lane: this.getSelectedLane(),
        });
      });

      const texKey = monsterTextureKey(monsterId);
      let portrait: Phaser.GameObjects.Image | null = null;
      if (scene.textures.exists(texKey)) {
        portrait = scene.add.image(cx - cardW / 2 + 24, dockY + 2, texKey);
        const pScale = Math.min(38 / Math.max(1, portrait.width), 38 / Math.max(1, portrait.height));
        portrait.setScale(pScale);
      }

      const textX = portrait ? cx + 16 : cx;
      const hotkey = CARD_KEYS[idx] ? `[${CARD_KEYS[idx]}] ` : '';
      // Long names keep their last word; a hybrid tier suffix (" ★2") stays attached.
      const tierMatch = / ★\d+$/.exec(def.name);
      const base = tierMatch ? def.name.slice(0, tierMatch.index) : def.name;
      const shortBase = def.name.length > 13 && portrait ? base.split(' ').pop() ?? base : base;
      const shortName = tierMatch ? `${shortBase}${tierMatch[0]}` : shortBase;
      const nameText = scene.add
        .text(textX, dockY - 8, `${hotkey}${shortName}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0.5);

      const layerTag = isFly ? 'FLY' : 'WALK';
      const metaText = scene.add
        .text(textX, dockY + 12, `${def.cost}pt • ${layerTag} • ${tierFrame.style.label}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: tierFrame.style.css,
        })
        .setOrigin(0.5);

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

      const cardItems: Phaser.GameObjects.GameObject[] = [tierFrame.outerGlow, bg, accentBar];
      if (portrait) cardItems.push(portrait);
      cardItems.push(nameText, metaText, cooldownMask, cooldownText, tierFrame.border);
      this.root.add(cardItems);

      this.cards.push({
        monsterId,
        width: cardW,
        bg,
        tierFrame,
        accentBar,
        portrait,
        nameText,
        metaText,
        cooldownMask,
        cooldownText,
      });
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
      .text(rightX, dockY + 12, '1–5 Lane  •  Q–Y Summon\n[U] Gen  •  [Space] Retry', {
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
    this.upgradeTitle.setText(`GEN LV ${level}  •  ${formatRate(rate)}/s`);
    if (nextCost === null) {
      this.upgradeBg.setFillStyle(0x1e293b);
      this.upgradeBg.setStrokeStyle(1.5, 0x475569, 0.7);
      this.upgradeBg.setAlpha(0.7);
      this.upgradeSub.setText('MAX LEVEL');
      this.upgradeSub.setColor('#94a3b8');
    } else {
      const nextLevel = (level + 1) as GeneratorLevel;
      const nextRate = generatorRate(nextLevel);
      const affordable = ongoing && state.economy.points >= nextCost;
      this.upgradeBg.setFillStyle(affordable ? 0x0e7490 : 0x16202e);
      this.upgradeBg.setStrokeStyle(affordable ? 2 : 1.5, affordable ? 0x38bdf8 : 0x475569, 0.95);
      this.upgradeBg.setAlpha(affordable ? 1 : 0.6);
      this.upgradeSub.setText(`[U] → ${formatRate(nextRate)}/s (${nextCost} pts)`);
      this.upgradeSub.setColor(affordable ? '#e0f2fe' : '#94a3b8');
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

      const visualAlpha = ready ? 1 : 0.48;
      card.bg.setAlpha(visualAlpha);
      card.accentBar.setAlpha(ready ? 0.95 : 0.45);
      card.portrait?.setAlpha(ready ? 1 : 0.5);
      card.nameText.setAlpha(ready ? 1 : 0.65);
      card.metaText.setAlpha(ready ? 1 : 0.65);
      card.tierFrame.setReady(ready);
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
    this.root.destroy(true);
  }
}
