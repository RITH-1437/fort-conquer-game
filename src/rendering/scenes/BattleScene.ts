import Phaser from 'phaser';
import { AudioManager } from '@audio/index.ts';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import type { BattleSession } from '@core/battle/session.ts';
import { displayPoints, generatorRate, nextUpgradeCost } from '@core/economy/generator.ts';
import {
  isBossStage,
  LANE_COUNT,
  LANES,
  WAVE_DIFFICULTY,
  WAVE_ORDER,
  type BattleConfig,
  type BattleEvent,
  type EnemyPool,
  type FusionRecipe,
  type LaneIndex,
  type MonsterCatalog,
  type MonsterId,
  type RejectReason,
  type Side,
  type WaveKind,
} from '@core/types.ts';
import { createStageSession } from '@core/waves/runner.ts';
import { buildStageDef } from '@core/waves/stages.ts';
import { FUSION_RECIPES } from '@data/fusion/recipes.ts';
import { BASE_MONSTERS, ENEMY_POOL, MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { FLY_ELEVATION_PX, WALK_BASE_Y } from '@rendering/constants.ts';
import { FortView, UnitView } from '@rendering/entities/index.ts';
import { popUp, reveal } from '@rendering/motion/index.ts';
import {
  BattleVfx,
  playFusionReveal,
  type BattlefieldBounds,
  type FusionRevealHandle,
} from '@rendering/vfx/index.ts';

export interface BattleSceneData {
  readonly stage?: number;
  readonly config?: BattleConfig;
  readonly catalog?: MonsterCatalog;
  readonly enemyPool?: EnemyPool;
  readonly deck?: readonly MonsterId[];
  readonly fusionRecipes?: readonly FusionRecipe[];
  readonly session?: BattleSession;
  readonly audio?: AudioManager;
  /** Render lightweight keyboard/click playtest controls until OC's HUD mounts. Defaults to true. */
  readonly showPlaytestControls?: boolean;
}

interface PlaytestCard {
  readonly monsterId: MonsterId;
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  readonly cooldownMask: Phaser.GameObjects.Rectangle;
}

const DEFAULT_PLAYER_DECK: readonly MonsterId[] = BASE_MONSTERS.map((m) => m.id);

const BOARD_TOP_Y = 86;
const BOARD_BOTTOM_Y = 626;
const FORT_WIDTH = 86;
const FORT_LEFT_X = 66;
const FORT_RIGHT_X = 1214;
const LANE_START_X = FORT_LEFT_X + FORT_WIDTH / 2 + 8;
const LANE_END_X = FORT_RIGHT_X - FORT_WIDTH / 2 - 8;

const WAVE_BANNER_COLORS: Readonly<Record<WaveKind, { readonly bg: number; readonly accent: string }>> = {
  normal: { bg: 0x0f3b2e, accent: '#6ee7b7' },
  mid: { bg: 0x4a2c0a, accent: '#fcd34d' },
  final: { bg: 0x5c1122, accent: '#fda4af' },
};

const REJECT_LABELS: Readonly<Record<RejectReason, string>> = {
  'battle-over': 'Battle finished',
  'unknown-monster': 'Unknown monster',
  'not-enough-points': 'Not enough points',
  'card-cooldown': 'Card cooling down',
  'lane-cap': 'Lane is full',
  'total-cap': 'Army cap reached',
  'generator-max': 'Generator at max level',
};

/**
 * 5-lane Phaser 3 battlefield scene (Task 07).
 *
 * Strictly read-only with respect to BattleState:
 * - Advances simulation via `session.advance(delta)` each frame.
 * - Renders lanes, shared forts, and ground/aerial units from `session.state`.
 * - Fires motion presets (`popUp`, `drop`, `reveal`) in response to `BattleEvent`s.
 * - Sends player input exclusively through `session.queue(action)`.
 */
export class BattleScene extends Phaser.Scene {
  private stageNumber = 1;
  private config: BattleConfig = DEFAULT_BATTLE_CONFIG;
  private catalog: MonsterCatalog = MONSTER_CATALOG;
  private enemyPool: EnemyPool = ENEMY_POOL;
  private deck: readonly MonsterId[] = DEFAULT_PLAYER_DECK;
  private fusionRecipes: readonly FusionRecipe[] = FUSION_RECIPES;
  private showPlaytestControls = true;
  private session!: BattleSession;
  private audio!: AudioManager;
  private ownsAudio = true;
  private vfx!: BattleVfx;
  private fusionPreviewIndex = 0;
  private activeFusionReveal: FusionRevealHandle | null = null;

  private readonly unitViews = new Map<number, UnitView>();
  private forts!: Record<Side, FortView>;
  private readonly laneHighlights: Phaser.GameObjects.Rectangle[] = [];
  private selectedLane: LaneIndex = 2;

  // Minimal read-only header telemetry & playtest dock (replaceable by OC's src/ui).
  private waveText!: Phaser.GameObjects.Text;
  private pointsText!: Phaser.GameObjects.Text;
  private upgradeButtonBg: Phaser.GameObjects.Rectangle | null = null;
  private upgradeButtonText: Phaser.GameObjects.Text | null = null;
  private readonly playtestCards: PlaytestCard[] = [];
  private outcomeBannerShown = false;

  constructor() {
    super('battle');
  }

  init(data?: BattleSceneData): void {
    this.stageNumber = data?.stage ?? 1;
    this.config = data?.config ?? DEFAULT_BATTLE_CONFIG;
    this.catalog = data?.catalog ?? MONSTER_CATALOG;
    this.enemyPool = data?.enemyPool ?? ENEMY_POOL;
    this.deck = data?.deck ?? DEFAULT_PLAYER_DECK;
    this.fusionRecipes = data?.fusionRecipes ?? FUSION_RECIPES;
    this.showPlaytestControls = data?.showPlaytestControls ?? true;
    this.outcomeBannerShown = false;
    this.selectedLane = 2;
    this.activeFusionReveal = null;
    this.unitViews.clear();
    this.laneHighlights.length = 0;
    this.playtestCards.length = 0;

    if (data?.audio) {
      this.audio = data.audio;
      this.ownsAudio = false;
    } else {
      this.audio = new AudioManager();
      this.ownsAudio = true;
    }

    if (data?.session) {
      this.session = data.session;
    } else {
      const stageDef = buildStageDef(this.stageNumber, this.enemyPool);
      this.session = createStageSession(this.config, this.catalog, stageDef);
    }
  }

  /** Expose the live BattleSession for external HUD/UI integration (OC Task 05). */
  getSession(): BattleSession {
    return this.session;
  }

  getCatalog(): MonsterCatalog {
    return this.catalog;
  }

  /** Expose the active AudioManager so OC UI / sound packs can subscribe or mute. */
  getAudio(): AudioManager {
    return this.audio;
  }

  /** Trigger the 3-monster Lab fusion reveal overlay for any FusionRecipe. */
  triggerFusionReveal(recipe: FusionRecipe, onComplete?: () => void): FusionRevealHandle {
    this.activeFusionReveal?.dismiss();
    const handle = playFusionReveal(this, recipe, this.catalog, {
      audio: this.audio,
      onComplete: () => {
        if (this.activeFusionReveal === handle) {
          this.activeFusionReveal = null;
        }
        onComplete?.();
      },
    });
    this.activeFusionReveal = handle;
    return handle;
  }

  create(): void {
    this.vfx = new BattleVfx(this);
    this.input.once('pointerdown', () => this.audio.unlock());
    this.input.keyboard?.once('keydown', () => this.audio.unlock());

    this.drawBattlefield();
    this.createForts();
    this.createHeader();
    if (this.showPlaytestControls) {
      this.createPlaytestDock();
      this.bindKeyboardShortcuts();
    }

    // Intro stage banner using `reveal` preset.
    const bossTag = isBossStage(this.stageNumber)
      ? this.stageNumber === 1
        ? ' • INTRO BOSS STAGE'
        : ` • MILESTONE BOSS (TIER ${this.stageNumber / 5})`
      : '';
    this.showBanner(`STAGE ${this.stageNumber}${bossTag}`, 'Hold all 5 lanes across 3 escalating waves', 0x16243a, '#7dd3fc', 2000);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.activeFusionReveal?.dismiss(true);
      this.activeFusionReveal = null;
      for (const view of this.unitViews.values()) view.destroy(false);
      this.unitViews.clear();
      if (this.ownsAudio) {
        this.audio.destroy();
      }
    });
  }

  update(_time: number, delta: number): void {
    const clampedDelta = Math.min(delta, 100);
    const events = this.session.advance(clampedDelta);

    for (const event of events) {
      this.handleEvent(event);
    }

    this.syncUnits(clampedDelta);
    this.forts.player.sync(this.session.state.forts.player);
    this.forts.enemy.sync(this.session.state.forts.enemy);
    this.syncHeaderAndDock();
  }

  private laneHeight(): number {
    return (BOARD_BOTTOM_Y - BOARD_TOP_Y) / LANE_COUNT;
  }

  private laneCenterY(lane: LaneIndex): number {
    const h = this.laneHeight();
    return BOARD_TOP_Y + lane * h + h / 2;
  }

  private laneFloorY(lane: LaneIndex): number {
    const h = this.laneHeight();
    return BOARD_TOP_Y + (lane + 1) * h - 22;
  }

  private laneX(position: number): number {
    return LANE_START_X + Phaser.Math.Clamp(position, 0, 1) * (LANE_END_X - LANE_START_X);
  }

  private drawBattlefield(): void {
    const { width } = this.scale;
    const h = this.laneHeight();

    // Backdrop band.
    this.add.rectangle(width / 2, (BOARD_TOP_Y + BOARD_BOTTOM_Y) / 2, width, BOARD_BOTTOM_Y - BOARD_TOP_Y + 8, 0x0e141e).setDepth(0);

    for (const lane of LANES) {
      const centerY = this.laneCenterY(lane);
      const floorY = this.laneFloorY(lane);
      const laneColor = lane % 2 === 0 ? 0x16202e : 0x1b2738;

      const laneBg = this.add
        .rectangle(width / 2, centerY, LANE_END_X - LANE_START_X + 20, h - 4, laneColor)
        .setStrokeStyle(1, 0x26364c, 0.85)
        .setDepth(1);

      // Subtle interactive selection highlight for playtest lane picking.
      const highlight = this.add
        .rectangle(width / 2, centerY, LANE_END_X - LANE_START_X + 16, h - 8, 0x38bdf8, lane === this.selectedLane ? 0.1 : 0)
        .setStrokeStyle(1.5, 0x38bdf8, lane === this.selectedLane ? 0.55 : 0)
        .setDepth(2);
      this.laneHighlights.push(highlight);

      if (this.showPlaytestControls) {
        laneBg.setInteractive({ useHandCursor: true });
        laneBg.on('pointerdown', () => this.selectLane(lane));
      }

      // Ground floor track (where `walk` units march and `fly` shadows sit).
      const g = this.add.graphics().setDepth(3);
      g.lineStyle(2, 0x2c3f59, 0.75);
      g.lineBetween(LANE_START_X, floorY, LANE_END_X, floorY);

      // Subtle elevated aerial guide line so the air layer reads clearly.
      g.lineStyle(1, 0x38bdf8, 0.14);
      for (let x = LANE_START_X + 8; x < LANE_END_X - 8; x += 26) {
        g.lineBetween(x, floorY - FLY_ELEVATION_PX, x + 12, floorY - FLY_ELEVATION_PX);
      }

      // Lane index badge near the left fort line.
      this.add
        .text(LANE_START_X + 12, centerY, `L${lane + 1}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#64748b',
        })
        .setOrigin(0.5)
        .setDepth(5);
    }

    // Center tug-of-war midfield marker.
    const midX = (LANE_START_X + LANE_END_X) / 2;
    const midLine = this.add.graphics().setDepth(4);
    midLine.lineStyle(1.5, 0x475569, 0.45);
    for (let y = BOARD_TOP_Y + 6; y < BOARD_BOTTOM_Y - 6; y += 16) {
      midLine.lineBetween(midX, y, midX, y + 8);
    }
  }

  private createForts(): void {
    const laneCenters = LANES.map((lane) => this.laneCenterY(lane));
    this.forts = {
      player: new FortView(
        this,
        'player',
        {
          x: FORT_LEFT_X,
          topY: BOARD_TOP_Y,
          bottomY: BOARD_BOTTOM_Y,
          width: FORT_WIDTH,
          laneCenters,
        },
        this.session.state.forts.player,
      ),
      enemy: new FortView(
        this,
        'enemy',
        {
          x: FORT_RIGHT_X,
          topY: BOARD_TOP_Y,
          bottomY: BOARD_BOTTOM_Y,
          width: FORT_WIDTH,
          laneCenters,
        },
        this.session.state.forts.enemy,
      ),
    };
  }

  private createHeader(): void {
    const { width } = this.scale;
    const bossBadge = isBossStage(this.stageNumber) ? ' [BOSS STAGE]' : '';

    this.add
      .text(width / 2, 20, `STAGE ${this.stageNumber}${bossBadge}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: isBossStage(this.stageNumber) ? '#fde047' : '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(220);

    this.waveText = this.add
      .text(width / 2, 42, 'Preparing waves…', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(220);

    this.pointsText = this.add
      .text(width / 2, 64, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5)
      .setDepth(220);
  }

  private createPlaytestDock(): void {
    const { width } = this.scale;
    const dockY = 674;

    this.add
      .rectangle(width / 2, dockY, width, 84, 0x0b1019, 0.96)
      .setStrokeStyle(1, 0x1e293b)
      .setDepth(200);

    // Generator upgrade button on the left.
    const upgX = 128;
    const upgBg = this.add
      .rectangle(upgX, dockY, 196, 54, 0x164e63)
      .setStrokeStyle(1.5, 0x38bdf8, 0.9)
      .setDepth(205)
      .setInteractive({ useHandCursor: true });
    upgBg.on('pointerdown', () => this.session.queue({ type: 'upgradeGenerator' }));

    const upgText = this.add
      .text(upgX, dockY, 'Upgrade Gen [U]', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(206);

    this.upgradeButtonBg = upgBg;
    this.upgradeButtonText = upgText;

    // Deck summon buttons across the center.
    const hotkeys = ['Q', 'W', 'E', 'R', 'T', 'Y'];
    const cardW = 136;
    const cardGap = 10;
    const startX = 314;

    this.deck.forEach((monsterId, idx) => {
      const def = this.catalog[monsterId];
      if (!def) return;
      const x = startX + idx * (cardW + cardGap);
      const isFly = def.movement === 'fly';

      const bg = this.add
        .rectangle(x, dockY, cardW, 54, isFly ? 0x1e2948 : 0x1b2b34)
        .setStrokeStyle(1.5, isFly ? 0x67e8f9 : 0x34d399, 0.85)
        .setDepth(205)
        .setInteractive({ useHandCursor: true });

      bg.on('pointerdown', () => {
        this.session.queue({ type: 'summon', monsterId, lane: this.selectedLane });
      });

      const keyHint = hotkeys[idx] ? `[${hotkeys[idx]}] ` : '';
      const layerTag = isFly ? 'FLY' : 'WALK';
      const label = this.add
        .text(x, dockY, `${keyHint}${def.name}\n${def.cost} pts • ${layerTag}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f1f5f9',
          align: 'center',
        })
        .setOrigin(0.5)
        .setDepth(207);

      const cooldownMask = this.add
        .rectangle(x - cardW / 2, dockY, 0, 54, 0x020617, 0.62)
        .setOrigin(0, 0.5)
        .setDepth(206);

      this.playtestCards.push({ monsterId, bg, label, cooldownMask });
    });

    // Controls hint on the right.
    this.add
      .text(width - 96, dockY, 'Click lane / 1–5\n[N] Next  [B] Boss 5\n[F] Fusion  [M] Mute', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(205);
  }

  private bindKeyboardShortcuts(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    const laneKeys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const;
    laneKeys.forEach((key, index) => {
      kb.on(`keydown-${key}`, () => this.selectLane(index as LaneIndex));
    });

    const cardKeys = ['Q', 'W', 'E', 'R', 'T', 'Y'] as const;
    cardKeys.forEach((key, index) => {
      kb.on(`keydown-${key}`, () => {
        const monsterId = this.deck[index];
        if (monsterId) {
          this.session.queue({ type: 'summon', monsterId, lane: this.selectedLane });
        }
      });
    });

    kb.on('keydown-U', () => this.session.queue({ type: 'upgradeGenerator' }));
    kb.on('keydown-SPACE', () => this.restartStage(this.stageNumber));
    kb.on('keydown-N', () => this.restartStage(this.stageNumber + 1));
    kb.on('keydown-B', () => this.restartStage(5));
    kb.on('keydown-M', () => {
      const muted = this.audio.toggleMute();
      this.showToast(muted ? 'Audio Muted' : 'Audio On', '#7dd3fc');
    });
    kb.on('keydown-F', () => {
      const recipe = this.fusionRecipes[this.fusionPreviewIndex % this.fusionRecipes.length];
      if (!recipe) return;
      this.fusionPreviewIndex++;
      this.triggerFusionReveal(recipe);
    });
  }

  private selectLane(lane: LaneIndex): void {
    this.selectedLane = lane;
    this.laneHighlights.forEach((rect, idx) => {
      const active = idx === lane;
      rect.setFillStyle(0x38bdf8, active ? 0.11 : 0);
      rect.setStrokeStyle(1.5, 0x38bdf8, active ? 0.6 : 0);
    });
  }

  private restartStage(stage: number): void {
    this.scene.restart({
      stage,
      config: this.config,
      catalog: this.catalog,
      enemyPool: this.enemyPool,
      deck: this.deck,
      fusionRecipes: this.fusionRecipes,
      audio: this.ownsAudio ? undefined : this.audio,
      showPlaytestControls: this.showPlaytestControls,
    } satisfies BattleSceneData);
  }

  private battlefieldBounds(): BattlefieldBounds {
    return {
      leftX: LANE_START_X,
      rightX: LANE_END_X,
      topY: BOARD_TOP_Y,
      bottomY: BOARD_BOTTOM_Y,
    };
  }

  private handleEvent(event: BattleEvent): void {
    this.audio.handleBattleEvent(event, this.session.state, this.catalog);

    switch (event.type) {
      case 'unitSpawned': {
        const unit = this.session.state.units.find((u) => u.uid === event.uid);
        if (unit && !this.unitViews.has(unit.uid)) {
          const def = this.catalog[unit.defId];
          const x = this.laneX(unit.position);
          const floorY = this.laneFloorY(unit.lane);
          const view = new UnitView(this, unit, def, x, floorY);
          this.unitViews.set(unit.uid, view);
          if (unit.side === 'player' || unit.isBoss) {
            this.vfx.playSummon(
              x,
              floorY,
              unit.side,
              def?.movement ?? 'walk',
              def?.element ?? 'physical',
              unit.isBoss,
            );
          }
        }
        break;
      }
      case 'attack': {
        this.unitViews.get(event.attacker)?.playAttackBurst();
        this.unitViews.get(event.target)?.playHit(event.damage);
        const attacker = this.session.state.units.find((u) => u.uid === event.attacker);
        const target = this.session.state.units.find((u) => u.uid === event.target);
        if (attacker && target) {
          const def = this.catalog[attacker.defId];
          const impactY = this.laneFloorY(target.lane) + (target.layer === 'air' ? -FLY_ELEVATION_PX : WALK_BASE_Y);
          this.vfx.playElementalImpact(
            this.laneX(target.position),
            impactY,
            def?.element ?? 'physical',
            attacker.side,
          );
        }
        break;
      }
      case 'unitDied': {
        const view = this.unitViews.get(event.uid);
        if (view) {
          view.destroy(true);
          this.unitViews.delete(event.uid);
        }
        break;
      }
      case 'fortDamaged': {
        this.forts[event.side].onDamaged(this.laneCenterY(event.lane), event.damage, event.hpLeft);
        this.cameras.main.shake(150, 0.004);
        break;
      }
      case 'generatorUpgraded': {
        this.vfx.playGeneratorUpgrade(FORT_LEFT_X, BOARD_TOP_Y, BOARD_BOTTOM_Y, event.level);
        this.showToast(`Generator Lv ${event.level} — ${event.rate} pts/s`, '#38bdf8');
        break;
      }
      case 'waveStarted': {
        const theme = WAVE_BANNER_COLORS[event.kind];
        const waveNum = event.waveIndex + 1;
        this.vfx.playWaveEscalation(event.kind, this.battlefieldBounds());
        this.showBanner(
          `WAVE ${waveNum} / 3 — ${event.difficulty.toUpperCase()}`,
          event.kind === 'final' ? 'Final push across all 5 lanes!' : 'Defend the fort line',
          theme.bg,
          theme.accent,
          1700,
        );
        break;
      }
      case 'bossIncoming': {
        const def = this.catalog[event.monsterId];
        const bossName = def?.name ?? event.monsterId;
        const subtitle =
          event.tier > 0
            ? `Stage ${event.stage} Milestone Boss (Tier ${event.tier}) • Lane ${event.lane + 1}`
            : `Stage ${event.stage} Introductory Boss • Lane ${event.lane + 1}`;
        this.vfx.playBossIncoming(
          this.laneCenterY(event.lane),
          this.laneHeight(),
          this.battlefieldBounds(),
          event.stage,
          event.tier,
        );
        this.showBanner(`BOSS INCOMING: ${bossName.toUpperCase()}`, subtitle, 0x6b1024, '#fde047', 2600);
        break;
      }
      case 'wavesCleared': {
        this.showBanner(`STAGE ${event.stage} WAVES CLEARED!`, 'Enemy assault broken', 0x0f3b2e, '#6ee7b7', 1600);
        break;
      }
      case 'outcome': {
        if (!this.outcomeBannerShown) {
          this.outcomeBannerShown = true;
          const won = event.outcome === 'victory';
          this.showOutcomeOverlay(won);
        }
        break;
      }
      case 'actionRejected': {
        if (this.showPlaytestControls) {
          this.showToast(REJECT_LABELS[event.reason], '#fda4af');
        }
        break;
      }
    }
  }

  private syncUnits(deltaMs: number): void {
    const alive = new Set<number>();

    for (const unit of this.session.state.units) {
      alive.add(unit.uid);
      const x = this.laneX(unit.position);
      const floorY = this.laneFloorY(unit.lane);

      let view = this.unitViews.get(unit.uid);
      if (!view) {
        view = new UnitView(this, unit, this.catalog[unit.defId], x, floorY);
        this.unitViews.set(unit.uid, view);
      }
      view.sync(unit, x, floorY, deltaMs);
    }

    // Remove views for units that breached or were otherwise removed from state.
    for (const [uid, view] of this.unitViews) {
      if (!alive.has(uid)) {
        view.destroy(false);
        this.unitViews.delete(uid);
      }
    }
  }

  private syncHeaderAndDock(): void {
    const { state } = this.session;
    const pts = displayPoints(state);
    const rate = generatorRate(state.economy.generatorLevel);
    const nextCost = nextUpgradeCost(state);

    this.pointsText.setText(
      `Points: ${pts} / ${state.config.pointCap}   •   Gen Lv ${state.economy.generatorLevel} (${rate}/s)` +
        (nextCost !== null ? `   •   Next Upgrade: ${nextCost}` : '   •   MAX'),
    );

    const waves = state.waves;
    if (waves) {
      const kind = WAVE_ORDER[waves.waveIndex] ?? 'final';
      const diff = WAVE_DIFFICULTY[kind];
      if (waves.status === 'countdown') {
        const secs = Math.max(0, Math.ceil((waves.waveStartAtMs - state.timeMs) / 1000));
        this.waveText.setText(`Wave ${waves.waveIndex + 1}/3 (${diff}) starting in ${secs}s`);
      } else if (waves.status === 'cleared') {
        this.waveText.setText('All 3 waves cleared');
      } else {
        this.waveText.setText(`Wave ${waves.waveIndex + 1}/3 — ${diff} (${waves.status})`);
      }
    } else {
      this.waveText.setText('Free Battle');
    }

    if (this.upgradeButtonBg && this.upgradeButtonText) {
      if (nextCost === null) {
        this.upgradeButtonBg.setFillStyle(0x1e293b);
        this.upgradeButtonBg.setStrokeStyle(1.5, 0x475569, 0.7);
        this.upgradeButtonText.setText(`Gen Lv 3 (MAX)\n${rate} pts/s`);
      } else {
        const affordable = state.economy.points >= nextCost;
        this.upgradeButtonBg.setFillStyle(affordable ? 0x0e7490 : 0x1e293b);
        this.upgradeButtonBg.setStrokeStyle(1.5, affordable ? 0x38bdf8 : 0x475569, 0.9);
        this.upgradeButtonText.setText(`Upgrade Gen [U]\nCost ${nextCost} → Lv ${state.economy.generatorLevel + 1}`);
      }
    }

    for (const card of this.playtestCards) {
      const def = this.catalog[card.monsterId];
      if (!def) continue;
      const readyAt = state.cardReadyAtMs[def.id] ?? 0;
      const remaining = Math.max(0, readyAt - state.timeMs);
      const ratio = def.summonCooldownMs > 0 ? Phaser.Math.Clamp(remaining / def.summonCooldownMs, 0, 1) : 0;
      const canAfford = state.economy.points >= def.cost && remaining === 0 && state.outcome === 'ongoing';

      card.cooldownMask.width = 136 * ratio;
      card.bg.setAlpha(canAfford ? 1 : 0.55);
      card.label.setAlpha(canAfford ? 1 : 0.72);
    }
  }

  private showBanner(
    title: string,
    subtitle: string,
    bgColor: number,
    accentColor: string,
    holdMs: number,
  ): void {
    const { width } = this.scale;
    const banner = this.add.container(width / 2, 162).setDepth(300);

    const panel = this.add
      .rectangle(0, 0, 560, 74, bgColor, 0.94)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(accentColor).color, 0.95);
    const titleObj = this.add
      .text(0, -12, title, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: accentColor,
      })
      .setOrigin(0.5);
    const subObj = this.add
      .text(0, 15, subtitle, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '13px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);

    banner.add([panel, titleObj, subObj]);

    reveal(this, banner, {
      fromScale: 0.72,
      toScale: 1,
      durationMs: 320,
      slideY: -18,
      holdMs,
      fadeOutMs: 300,
      destroyOnComplete: true,
    });
  }

  private showToast(message: string, color: string): void {
    const { width } = this.scale;
    const toast = this.add
      .text(width / 2, BOARD_BOTTOM_Y - 18, message, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color,
        backgroundColor: '#090d14',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(290);

    popUp(this, toast, {
      durationMs: 180,
      fromScale: 0.6,
      toScale: 1,
      liftY: 10,
      onComplete: () => {
        if (!toast.active) return;
        this.tweens.add({
          targets: toast,
          alpha: 0,
          y: toast.y - 16,
          delay: 850,
          duration: 280,
          ease: 'Quad.easeIn',
          onComplete: () => toast.destroy(),
        });
      },
    });
  }

  private showOutcomeOverlay(victory: boolean): void {
    const { width, height } = this.scale;
    const overlay = this.add.container(width / 2, height / 2 - 20).setDepth(350);

    const accent = victory ? '#4ade80' : '#fb7185';
    const panel = this.add
      .rectangle(0, 0, 440, 146, victory ? 0x0b2e22 : 0x3b0d18, 0.96)
      .setStrokeStyle(2.5, Phaser.Display.Color.HexStringToColor(accent).color, 1);

    const heading = this.add
      .text(0, -28, victory ? 'VICTORY!' : 'DEFEAT', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: accent,
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(
        0,
        22,
        victory
          ? `Stage ${this.stageNumber} cleared • Press [N] for next stage or [Space] to replay`
          : `Player Fort fell • Press [Space] to retry Stage ${this.stageNumber}`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '13px',
          color: '#e2e8f0',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    overlay.add([panel, heading, sub]);

    reveal(this, overlay, {
      fromScale: 0.55,
      toScale: 1,
      durationMs: 420,
      slideY: -12,
    });
  }
}
