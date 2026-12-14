import Phaser from 'phaser';
import { AudioManager } from '@audio/index.ts';
import { DEFAULT_BATTLE_CONFIG } from '@core/battle/config.ts';
import type { BattleSession } from '@core/battle/session.ts';
import { BATTLE_SKILL_IDS, BATTLE_SKILLS } from '@core/battle/skills.ts';
import {
  isBossStage,
  LANE_COUNT,
  LANES,
  type BattleConfig,
  type BattleEvent,
  type BattleSkillId,
  type EnemyPool,
  type FusionRecipe,
  type LaneIndex,
  type MonsterCatalog,
  type MonsterId,
  type Side,
  type WaveKind,
} from '@core/types.ts';
import { createStageSession } from '@core/waves/runner.ts';
import { buildStageDef } from '@core/waves/stages.ts';
import { stageLabel, worldOf } from '@core/waves/worlds.ts';
import { FUSION_RECIPES } from '@data/fusion/recipes.ts';
import { ENEMY_POOL, MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { elementHex, FLY_ELEVATION_PX, WALK_BASE_Y } from '@rendering/constants.ts';
import {
  clampFortArtLevel,
  DefenderHeroView,
  FortView,
  inferFortLevelFromHp,
  preloadFortSprites,
  preloadHeroSprites,
  preloadMonsterSprites,
  registerMonsterSpriteAnims,
  UnitView,
} from '@rendering/entities/index.ts';
import { coinReward, enemyFortHpForStage, FORT_HP_BY_LEVEL, loadProfile, saveProfile, storageRoom, type DefenderHeroKind } from '@ui/profile/profile.ts';
import { reveal } from '@rendering/motion/index.ts';
import {
  BattleVfx,
  playFusionReveal,
  showBossIntro,
  type BattlefieldBounds,
  type FusionRevealHandle,
} from '@rendering/vfx/index.ts';
import { mountBattleUi, type BattleHudController } from '@ui/hud/index.ts';
import { SkillBar, type SkillCastResult } from '@ui/deck/index.ts';
import { drawStageBackground, preloadStageBackground } from './worldBackground.ts';

export interface BattleSceneData {
  readonly stage?: number;
  readonly config?: BattleConfig;
  readonly catalog?: MonsterCatalog;
  readonly enemyPool?: EnemyPool;
  /** Optional stage-aware enemy pool resolver used when restarting or advancing to the next stage. */
  readonly enemyPoolForStage?: (stage: number) => EnemyPool;
  readonly deck?: readonly MonsterId[];
  /** Player fort tower level (1..10); inferred from `playerFortHp` if omitted. */
  readonly playerFortLevel?: number;
  /** Defender Hero rank level (1..9, E → Monarch). */
  readonly playerHeroLevel?: number;
  /** Which Defender Hero is equipped (`'archer'` or `'wizard'`). */
  readonly playerHeroKind?: DefenderHeroKind;
  /** Enemy fort tower level (1..10); defaults to the stage's world index (1..10). */
  readonly enemyFortLevel?: number;
  readonly fusionRecipes?: readonly FusionRecipe[];
  readonly session?: BattleSession;
  readonly audio?: AudioManager;
  /** Set true only if an external caller mounts its own HUD instead of Task 05's default UI. */
  readonly disableBattleUi?: boolean;
  /** Optional callback to return to Stage Select / Store / Lab (Task 06). */
  readonly onExitToMenu?: () => void;
}

const DEFAULT_PLAYER_DECK: readonly MonsterId[] = ['dog'];

const BOARD_TOP_Y = 86;
const BOARD_BOTTOM_Y = 626;
/** Walk units that fight on two feet get the talon swipe attack flair. */
const TWO_FOOT_ATTACKERS: ReadonlySet<string> = new Set(['gorilla']);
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

/**
 * 5-lane Phaser 3 battlefield scene (Tasks 07, 08 & 05 UI integration).
 *
 * Strictly read-only with respect to BattleState:
 * - Advances simulation via `session.advance(delta)` each frame.
 * - Renders lanes, shared forts, and ground/aerial units from `session.state`.
 * - Fires motion presets (`popUp`, `drop`, `reveal`), `BattleVfx`, and `AudioManager`.
 * - Mounts the Task 05 Battle HUD, 5-lane picker, and Deck Bar (`@ui/hud`).
 */
export class BattleScene extends Phaser.Scene {
  private stageNumber = 1;
  private config: BattleConfig = DEFAULT_BATTLE_CONFIG;
  private catalog: MonsterCatalog = MONSTER_CATALOG;
  private enemyPool: EnemyPool = ENEMY_POOL;
  private resolveEnemyPool?: (stage: number) => EnemyPool;
  private deck: readonly MonsterId[] = DEFAULT_PLAYER_DECK;
  private playerFortLevel = 1;
  private playerHeroLevel = 1;
  private playerHeroKind: DefenderHeroKind = 'archer';
  private enemyFortLevel = 1;
  private fusionRecipes: readonly FusionRecipe[] = FUSION_RECIPES;
  private disableBattleUi = false;
  private onExitToMenu?: () => void;
  private session!: BattleSession;
  private audio!: AudioManager;
  private ownsAudio = true;
  private vfx!: BattleVfx;
  private battleUi: BattleHudController | null = null;
  private skillBar: SkillBar | null = null;
  private runProfile = loadProfile();
  private activeFusionReveal: FusionRevealHandle | null = null;

  private readonly unitViews = new Map<number, UnitView>();
  private readonly attackCountByUid = new Map<number, number>();
  private lastSkillReady: Record<BattleSkillId, boolean> = {
    lightning: true,
    fireball: true,
    beastClaws: true,
  };
  private forts!: Record<Side, FortView>;
  private defenderHero: DefenderHeroView | null = null;
  private outcomeBannerShown = false;
  private bossIntroActive = false;

  constructor() {
    super('battle');
  }

  init(data?: BattleSceneData): void {
    this.stageNumber = data?.stage ?? 1;
    this.config = data?.config ?? DEFAULT_BATTLE_CONFIG;
    this.catalog = data?.catalog ?? MONSTER_CATALOG;
    this.resolveEnemyPool = data?.enemyPoolForStage;
    this.enemyPool = data?.enemyPool ?? this.resolveEnemyPool?.(this.stageNumber) ?? ENEMY_POOL;
    this.deck = data?.deck ?? DEFAULT_PLAYER_DECK;
    this.fusionRecipes = data?.fusionRecipes ?? FUSION_RECIPES;
    this.disableBattleUi = data?.disableBattleUi ?? false;
    this.onExitToMenu = data?.onExitToMenu;
    this.outcomeBannerShown = false;
    this.bossIntroActive = false;
    this.activeFusionReveal = null;
    this.battleUi = null;
    this.skillBar = null;
    this.runProfile = loadProfile();
    this.unitViews.clear();
    this.attackCountByUid.clear();
    this.lastSkillReady = { lightning: true, fireball: true, beastClaws: true };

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

    this.playerFortLevel = clampFortArtLevel(
      data?.playerFortLevel ??
        inferFortLevelFromHp(this.session.state.forts.player.maxHp, FORT_HP_BY_LEVEL),
    );
    this.playerHeroLevel = data?.playerHeroLevel ?? 1;
    this.playerHeroKind = data?.playerHeroKind ?? 'archer';
    this.enemyFortLevel = clampFortArtLevel(
      data?.enemyFortLevel ?? worldOf(this.stageNumber).index,
    );
  }

  /** Expose the live BattleSession for HUD/UI integration. */
  getSession(): BattleSession {
    return this.session;
  }

  getCatalog(): MonsterCatalog {
    return this.catalog;
  }

  /** Expose the active AudioManager so UI / sound packs can subscribe or mute. */
  getAudio(): AudioManager {
    return this.audio;
  }

  getDeck(): readonly MonsterId[] {
    return this.deck;
  }

  getStageNumber(): number {
    return this.stageNumber;
  }

  getLaneBounds(): BattlefieldBounds {
    return {
      leftX: LANE_START_X,
      rightX: LANE_END_X,
      topY: BOARD_TOP_Y,
      bottomY: BOARD_BOTTOM_Y,
    };
  }

  restartStage(stage: number): void {
    const nextPool = this.resolveEnemyPool ? this.resolveEnemyPool(stage) : this.enemyPool;
    const nextWorldLevel = worldOf(stage).index;
    const nextConfig: BattleConfig = {
      ...this.config,
      enemyFortHp: enemyFortHpForStage(stage),
    };
    this.scene.restart({
      stage,
      config: nextConfig,
      catalog: this.catalog,
      enemyPool: nextPool,
      enemyPoolForStage: this.resolveEnemyPool,
      deck: this.deck,
      playerFortLevel: this.playerFortLevel,
      playerHeroLevel: this.playerHeroLevel,
      playerHeroKind: this.playerHeroKind,
      enemyFortLevel: nextWorldLevel,
      fusionRecipes: this.fusionRecipes,
      audio: this.ownsAudio ? undefined : this.audio,
      disableBattleUi: this.disableBattleUi,
      onExitToMenu: this.onExitToMenu,
    } satisfies BattleSceneData);
  }

  /** Trigger the 3-monster Lab fusion reveal overlay for any FusionRecipe. */
  triggerFusionReveal(recipe: FusionRecipe, onComplete?: () => void): FusionRevealHandle {
    this.activeFusionReveal?.dismiss(true);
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

  preload(): void {
    preloadMonsterSprites(this);
    preloadFortSprites(this, this.playerFortLevel, this.enemyFortLevel);
    preloadHeroSprites(this);
    preloadStageBackground(this, this.stageNumber);
  }

  create(): void {
    registerMonsterSpriteAnims(this);
    this.vfx = new BattleVfx(this);
    this.input.once('pointerdown', () => this.audio.unlock());
    this.input.keyboard?.once('keydown', () => this.audio.unlock());

    this.drawBattlefield();
    this.createForts();

    if (!this.disableBattleUi) {
      this.battleUi = mountBattleUi({
        scene: this,
        getSession: () => this.session,
        getCatalog: () => this.catalog,
        getAudio: () => this.audio,
        getDeck: () => this.deck,
        getStageNumber: () => this.stageNumber,
        getLaneBounds: () => this.getLaneBounds(),
        restartStage: (stage) => this.restartStage(stage),
      });

      // Bottom-right coin skills: ⚡ Lightning (30) / 🔥 Fireball (50).
      this.skillBar = new SkillBar(this, {
        session: this.session,
        getCoins: () => this.runProfile.coins,
        onCast: (skill) => this.castSkill(skill),
      });
    }

    // Intro stage banner using `reveal` preset.
    const bossTag = isBossStage(this.stageNumber)
      ? this.stageNumber === 1
        ? ' • INTRO BOSS STAGE'
        : ` • MILESTONE BOSS (TIER ${this.stageNumber / 5})`
      : '';
    this.showBanner(
      `STAGE ${this.stageNumber}${bossTag}`,
      'Hold all 5 lanes across 3 escalating waves',
      0x16243a,
      '#7dd3fc',
      2000,
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.activeFusionReveal?.dismiss(true);
      this.activeFusionReveal = null;
      this.battleUi?.destroy();
      this.battleUi = null;
      this.skillBar?.destroy();
      this.skillBar = null;
      this.defenderHero?.destroy();
      this.defenderHero = null;
      this.forts?.player.destroy();
      this.forts?.enemy.destroy();
      this.vfx?.destroy();
      for (const view of this.unitViews.values()) view.destroy(false);
      this.unitViews.clear();
      this.attackCountByUid.clear();
      if (this.ownsAudio) {
        this.audio.destroy();
      }
    });
  }

  update(_time: number, delta: number): void {
    if (this.bossIntroActive) return;
    const clampedDelta = Math.min(delta, 100);
    const events = this.session.advance(clampedDelta);

    for (const event of events) {
      this.handleEvent(event);
    }

    this.battleUi?.handleEvents(events);
    this.defenderHero?.update(clampedDelta);
    this.syncUnits(clampedDelta);
    this.forts.player.sync(this.session.state.forts.player);
    this.forts.enemy.sync(this.session.state.forts.enemy);
    this.battleUi?.sync();
    this.skillBar?.sync();
    this.checkSkillCooldownTransitions();
  }

  private skillButtonPos(skill: BattleSkillId): { readonly x: number; readonly y: number } {
    const idx = Math.max(0, BATTLE_SKILL_IDS.indexOf(skill));
    const width = 54;
    const gap = 8;
    const lanePanelLeftEdge = this.scale.width - 13 - 170;
    const skillGroupWidth = width * BATTLE_SKILL_IDS.length + gap * (BATTLE_SKILL_IDS.length - 1);
    const firstX = lanePanelLeftEdge - 14 - skillGroupWidth + width / 2;
    return { x: firstX + idx * (width + gap), y: 673 };
  }

  private checkSkillCooldownTransitions(): void {
    if (this.disableBattleUi || this.session.state.outcome !== 'ongoing') return;
    const state = this.session.state;
    for (const skill of BATTLE_SKILL_IDS) {
      const ready = state.timeMs >= (state.skillReadyAtMs[skill] ?? 0);
      if (ready && !this.lastSkillReady[skill]) {
        const pos = this.skillButtonPos(skill);
        const color = skill === 'lightning' ? 0xfacc15 : skill === 'fireball' ? 0xf97316 : 0xfb7185;
        this.vfx.playSkillReadyPulse(pos.x, pos.y, color);
        this.audio.play('skillReady', { skillId: skill });
      }
      this.lastSkillReady[skill] = ready;
    }
  }

  /**
   * Pays a coin skill from the saved profile, then queues the cast. The
   * headless sim re-checks the cooldown and applies the damage.
   */
  private castSkill(skill: BattleSkillId): SkillCastResult {
    const state = this.session.state;
    if (state.outcome !== 'ongoing') return 'over';
    if (state.timeMs < state.skillReadyAtMs[skill]) return 'cooldown';

    const cost = BATTLE_SKILLS[skill].coinCost;
    if (this.runProfile.coins < cost) return 'coins';

    this.runProfile = { ...this.runProfile, coins: this.runProfile.coins - cost };
    saveProfile(this.runProfile);
    this.session.queue({ type: 'castSkill', skill });
    return 'ok';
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

    // CC: the stage's world background sits under translucent lanes (falls back to the plain board).
    const boardH = BOARD_BOTTOM_Y - BOARD_TOP_Y + 8;
    const bg = drawStageBackground(this, this.stageNumber, 0, BOARD_TOP_Y - 4, width, boardH);
    bg?.setDepth(-1);
    this.add
      .rectangle(width / 2, (BOARD_TOP_Y + BOARD_BOTTOM_Y) / 2, width, boardH, 0x0e141e, bg ? 0.3 : 1)
      .setDepth(0);

    for (const lane of LANES) {
      const centerY = this.laneCenterY(lane);
      const floorY = this.laneFloorY(lane);
      const laneColor = lane % 2 === 0 ? 0x16202e : 0x1b2738;

      this.add
        .rectangle(width / 2, centerY, LANE_END_X - LANE_START_X + 20, h - 4, laneColor, bg ? 0.45 : 1)
        .setStrokeStyle(1, 0x26364c, 0.85)
        .setDepth(1);

      // Ground floor track (where `walk` units march and `fly` shadows sit).
      const g = this.add.graphics().setDepth(3);
      g.lineStyle(2, 0x2c3f59, 0.75);
      g.lineBetween(LANE_START_X, floorY, LANE_END_X, floorY);

      // Subtle elevated aerial guide line so the air layer reads clearly.
      g.lineStyle(1, 0x38bdf8, 0.14);
      for (let x = LANE_START_X + 8; x < LANE_END_X - 8; x += 26) {
        g.lineBetween(x, floorY - FLY_ELEVATION_PX, x + 12, floorY - FLY_ELEVATION_PX);
      }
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
    const showHeaderBar = this.disableBattleUi;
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
          level: this.playerFortLevel,
          showHeaderBar,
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
          level: this.enemyFortLevel,
          showHeaderBar,
        },
        this.session.state.forts.enemy,
      ),
    };

    // Player Tower Defender Hero: illustrated archer or wizard standing guard atop the Player Fort.
    const heroCfg = this.config.defenderHero;
    if (heroCfg && heroCfg.range > 0) {
      this.defenderHero = new DefenderHeroView(this, FORT_LEFT_X + 10, 206, this.playerHeroLevel, this.playerHeroKind);
      const heroRank = this.defenderHero.getRank();
      const rangeTag = this.playerHeroKind === 'wizard' ? 'SPELL RANGE' : 'ARROW RANGE';

      // Subtle dashed short-range defense line so players see the Hero's coverage zone.
      const rangeX = this.laneX(heroCfg.range);
      const guide = this.add.graphics().setDepth(4);
      guide.lineStyle(1.5, heroRank.auraHex, 0.28);
      for (let y = BOARD_TOP_Y + 8; y < BOARD_BOTTOM_Y - 12; y += 16) {
        guide.lineBetween(rangeX, y, rangeX, Math.min(BOARD_BOTTOM_Y - 8, y + 8));
      }
      this.add
        .text(rangeX, BOARD_BOTTOM_Y - 8, `${heroRank.badge} ${rangeTag}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: heroRank.color,
        })
        .setOrigin(0.5, 1)
        .setAlpha(0.6)
        .setDepth(5);
    } else {
      this.defenderHero = null;
    }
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
          const attackerX = this.laneX(attacker.position);
          const attackerY = this.laneFloorY(attacker.lane) + (attacker.layer === 'air' ? -FLY_ELEVATION_PX : WALK_BASE_Y);
          const targetX = this.laneX(target.position);
          const impactY = this.laneFloorY(target.lane) + (target.layer === 'air' ? -FLY_ELEVATION_PX : WALK_BASE_Y);
          const elem = def?.element ?? 'physical';
          this.vfx.playAttackProjectile(attackerX, attackerY, targetX, impactY, elem, attacker.side);
          this.vfx.playElementalImpact(targetX, impactY, elem, attacker.side);

          const hitCount = (this.attackCountByUid.get(attacker.uid) ?? 0) + 1;
          this.attackCountByUid.set(attacker.uid, hitCount);
          const isSkillBeat = hitCount === 1 || hitCount % 3 === 0;
          const baseId = (def?.id ?? attacker.defId).split('__')[0] ?? attacker.defId;
          const skillId = def?.skill?.id;

          if (
            skillId === 'apexRoar' ||
            skillId === 'blazeRoar' ||
            ((baseId === 'elephant' || baseId === 'mammothTitan' || baseId === 'hippo' || baseId === 'riverBehemoth') && isSkillBeat)
          ) {
            if (isSkillBeat) {
              this.vfx.playRoarShockwave({
                x: attackerX,
                y: attackerY,
                side: attacker.side,
                element: elem,
                laneHeight: this.laneHeight(),
                isBoss: attacker.isBoss,
              });
              const staggerColor = elementHex(elem);
              for (const other of this.session.state.units) {
                if (
                  other.side !== attacker.side &&
                  other.lane === attacker.lane &&
                  other.hp > 0 &&
                  Math.abs(other.position - attacker.position) <= 0.14
                ) {
                  this.unitViews.get(other.uid)?.playStagger(340, staggerColor);
                }
              }
              this.audio.play('monsterSkillRoar', {
                side: attacker.side,
                lane: attacker.lane,
                element: elem,
                skillId,
              });
            }
          } else if (skillId === 'seraphicBreath' || skillId === 'thunderBreath' || def?.type === 'Drake') {
            this.vfx.playElementalBurst({
              fromX: attackerX,
              fromY: attackerY,
              toX: targetX,
              toY: impactY,
              element: elem,
              side: attacker.side,
              beamLike: skillId === 'thunderBreath',
            });
            if (isSkillBeat) {
              this.audio.play('monsterSkillBreath', {
                side: attacker.side,
                lane: attacker.lane,
                element: elem,
                skillId,
              });
            }
          } else if (skillId === 'rebirthFlame' || (attacker.layer === 'air' && target.layer === 'ground' && isSkillBeat)) {
            this.vfx.playDiveStrike({
              fromX: attackerX,
              fromY: attackerY,
              toX: targetX,
              laneFloorY: this.laneFloorY(target.lane),
              side: attacker.side,
              element: elem,
            });
            if (skillId === 'rebirthFlame') {
              this.vfx.playElementalBurst({
                fromX: attackerX,
                fromY: attackerY,
                toX: targetX,
                toY: impactY,
                element: 'fire',
                side: attacker.side,
              });
            }
            this.audio.play('monsterSkillDive', {
              side: attacker.side,
              lane: attacker.lane,
              element: elem,
              skillId,
            });
          } else if ((skillId === 'galeAegis' || skillId === 'dawnVigil') && isSkillBeat) {
            const allies = this.session.state.units
              .filter(
                (u) =>
                  u.side === attacker.side &&
                  u.lane === attacker.lane &&
                  u.hp > 0 &&
                  Math.abs(u.position - attacker.position) <= 0.22,
              )
              .map((u) => ({
                x: this.laneX(u.position),
                y: this.laneFloorY(u.lane) + (u.layer === 'air' ? -FLY_ELEVATION_PX : WALK_BASE_Y),
              }));
            this.vfx.playSupportPulse({
              x: attackerX,
              y: attackerY,
              element: elem,
              allies,
            });
            this.audio.play('monsterSkillSupport', {
              side: attacker.side,
              lane: attacker.lane,
              element: elem,
              skillId,
            });
          } else if (
            skillId === 'starlightCharge' ||
            skillId === 'starlightGallop' ||
            baseId === 'tiger' ||
            baseId === 'wolf' ||
            baseId === 'moonfangAlpha' ||
            baseId === 'savageHound' ||
            baseId === 'mantis' ||
            baseId === 'ironGale' ||
            baseId === 'fangBoar' ||
            baseId === 'titanBrute' ||
            baseId === 'hiveQueen' ||
            (def?.movement === 'walk' && TWO_FOOT_ATTACKERS.has(baseId))
          ) {
            this.vfx.playSlashRush({
              fromX: attackerX,
              fromY: attackerY,
              toX: targetX,
              toY: impactY,
              side: attacker.side,
              element: elem,
              heavy: TWO_FOOT_ATTACKERS.has(baseId) || baseId === 'titanBrute' || attacker.isBoss,
            });
            if (baseId === 'tiger') {
              this.vfx.playTigerMaul(attackerX, attackerY, targetX, impactY, attacker.side);
            }
            if (isSkillBeat) {
              this.audio.play('monsterSkillSlash', {
                side: attacker.side,
                lane: attacker.lane,
                element: elem,
                skillId,
              });
            }
          }
        }
        break;
      }
      case 'heroAttack': {
        const targetView = this.unitViews.get(event.target);
        targetView?.playHit(event.damage);
        if (this.defenderHero) {
          const bow = this.defenderHero.getBowOrigin();
          const impact = targetView
            ? targetView.getImpactPosition()
            : { x: this.laneX(0.14), y: this.laneCenterY(event.lane) };
          this.defenderHero.playShoot(impact.x, impact.y);
          if (this.defenderHero.getKind() === 'wizard') {
            this.vfx.playWizardBolt(bow.x, bow.y, impact.x, impact.y, this.defenderHero.getRank().arrowHex);
          } else {
            this.vfx.playHeroArrow(bow.x, bow.y, impact.x, impact.y, this.defenderHero.getRank().arrowHex);
          }
        }
        break;
      }
      case 'unitDied': {
        this.attackCountByUid.delete(event.uid);
        const view = this.unitViews.get(event.uid);
        if (view) {
          view.destroy(true);
          this.unitViews.delete(event.uid);
        }
        break;
      }
      case 'fortDamaged': {
        this.forts[event.side].onDamaged(
          this.laneCenterY(event.lane),
          event.damage,
          event.hpLeft,
          event.hit,
        );
        if (event.hit === 'breach') {
          this.cameras.main.shake(150, 0.004);
        } else {
          this.unitViews.get(event.by)?.playAttackBurst();
        }
        break;
      }
      case 'generatorUpgraded': {
        this.vfx.playGeneratorUpgrade(FORT_LEFT_X, BOARD_TOP_Y, BOARD_BOTTOM_Y, event.level);
        break;
      }
      case 'skillCast': {
        const origin = this.skillButtonPos(event.skill);
        this.vfx.playSkillActivationSurge(origin.x, origin.y, event.skill, this.getLaneBounds());
        const points = event.hits
          .map((hit) => this.session.state.units.find((u) => u.uid === hit.uid))
          .filter((u): u is NonNullable<typeof u> => u !== undefined)
          .map((unit) => ({
            x: this.laneX(unit.position),
            y: this.laneFloorY(unit.lane) + (unit.layer === 'air' ? -FLY_ELEVATION_PX : WALK_BASE_Y),
          }));
        if (event.skill === 'lightning') {
          this.vfx.playLightningStrike(points);
        } else if (event.skill === 'fireball') {
          this.vfx.playFireballStrike(points);
        } else {
          this.vfx.playBeastClawStrike(points);
        }
        this.cameras.main.shake(160, 0.005);
        break;
      }
      case 'waveStarted': {
        const theme = WAVE_BANNER_COLORS[event.kind];
        const waveNum = event.waveIndex + 1;
        this.vfx.playWaveEscalation(event.kind, this.getLaneBounds());
        this.showBanner(
          `WAVE ${waveNum} / 3 — ${event.difficulty.toUpperCase()}`,
          event.kind === 'final'
            ? 'Final Boss assault! Break the Enemy Fort to stop reinforcements!'
            : 'Defend the fort line',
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
            ? `Stage ${event.stage} Milestone Final Boss (Tier ${event.tier}) • Lane ${event.lane + 1} • Break the Enemy Fort!`
            : `Stage ${event.stage} Final Boss • Lane ${event.lane + 1} • Break the Enemy Fort!`;
        this.vfx.playBossIncoming(
          this.laneCenterY(event.lane),
          this.laneHeight(),
          this.getLaneBounds(),
          event.stage,
          event.tier,
          bossName,
        );
        this.showBanner(`☠ FINAL BOSS: ${bossName.toUpperCase()}`, subtitle, 0x6b1024, '#fde047', 2800);
        this.bossIntroActive = true;
        showBossIntro(this, def, event.stage, event.tier, event.lane, () => {
          this.bossIntroActive = false;
        });
        break;
      }
      case 'wavesCleared': {
        this.showBanner(`STAGE ${event.stage} WAVES CLEARED!`, 'Enemy assault broken', 0x0f3b2e, '#6ee7b7', 1600);
        break;
      }
      case 'outcome': {
        if (!this.outcomeBannerShown) {
          this.outcomeBannerShown = true;
          this.showOutcomeOverlay(event.outcome === 'victory');
        }
        break;
      }
      case 'actionRejected': {
        // Handled by BattleHud via `battleUi.handleEvents`.
        break;
      }
    }
  }

  private syncUnits(deltaMs: number): void {
    const alive = new Set<number>();
    // Spread units visually when multiple allies stack on the same fort/clash spot (pure display offset).
    const stackBuckets = new Map<string, number>();

    for (const unit of this.session.state.units) {
      alive.add(unit.uid);
      const bucketPos = Math.round(unit.position * 25);
      const stackKey = `${unit.side}:${unit.lane}:${unit.layer}:${bucketPos}`;
      const stackIdx = stackBuckets.get(stackKey) ?? 0;
      stackBuckets.set(stackKey, stackIdx + 1);

      const spreadDir = unit.side === 'player' ? -1 : 1;
      const spreadX = stackIdx === 0 ? 0 : spreadDir * ((stackIdx % 4) * 11 + Math.floor(stackIdx / 4) * 6);
      const spreadY = stackIdx === 0 ? 0 : (stackIdx % 2 === 1 ? -1 : 1) * Math.min(12, Math.ceil(stackIdx / 2) * 5);

      const x = this.laneX(unit.position) + spreadX;
      const floorY = this.laneFloorY(unit.lane) + spreadY;

      let view = this.unitViews.get(unit.uid);
      const def = this.catalog[unit.defId];
      if (!view) {
        view = new UnitView(this, unit, def, x, floorY);
        this.unitViews.set(unit.uid, view);
      }
      const passingOverGround =
        unit.layer === 'air' &&
        this.session.state.units.some(
          (other) =>
            other.layer === 'ground' &&
            other.lane === unit.lane &&
            other.hp > 0 &&
            Math.abs(other.position - unit.position) <= 0.085,
        );
      view.sync(
        unit,
        x,
        floorY,
        deltaMs,
        this.session.state.timeMs,
        def?.attack.intervalMs,
        passingOverGround,
      );
    }

    // Remove views for units that breached or were otherwise removed from state.
    for (const [uid, view] of this.unitViews) {
      if (!alive.has(uid)) {
        this.attackCountByUid.delete(uid);
        view.destroy(false);
        this.unitViews.delete(uid);
      }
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

  private showOutcomeOverlay(victory: boolean): void {
    const { width, height } = this.scale;
    const backdrop = this.add.rectangle(width / 2, height / 2, width, height, 0x04070e, 0.56).setDepth(348);
    void backdrop;
    const overlay = this.add.container(width / 2, height / 2 - 20).setDepth(350);

    const accent = victory ? '#4ade80' : '#fb7185';
    const accentHex = Phaser.Display.Color.HexStringToColor(accent).color;
    const outerGlow = this.add
      .rectangle(0, 0, 484, 248, accentHex, 0.16)
      .setStrokeStyle(2.5, accentHex, 0.45);
    const panel = this.add
      .rectangle(0, 0, 472, 236, victory ? 0x09241b : 0x2c0a13, 0.97)
      .setStrokeStyle(2.5, accentHex, 1);
    const accentStrip = this.add.rectangle(0, -115, 468, 6, accentHex, 0.96);

    const heading = this.add
      .text(0, -72, victory ? 'VICTORY!' : 'DEFEAT', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: accent,
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(
        0,
        -32,
        victory
          ? `Stage ${stageLabel(this.stageNumber)} (#${this.stageNumber}) cleared!`
          : `Player Fort fell on Stage ${stageLabel(this.stageNumber)}.`,
        {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          color: '#e2e8f0',
        },
      )
      .setOrigin(0.5);

    const coins = coinReward(this.stageNumber, victory);
    const hasStorageRoom = storageRoom(loadProfile()) > 0;
    const rewardLine = !hasStorageRoom
      ? `+${coins} COINS  ·  STORAGE FULL (BEAST NOT KEPT)`
      : victory
        ? `+${coins} COINS  ·  +BEAST COPIES EARNED`
        : `+${coins} COINS  ·  +1 BEAST COPY (CONSOLATION)`;
    const rewardPill = this.add
      .rectangle(0, 4, 376, 28, !hasStorageRoom ? 0x2c1f0e : victory ? 0x133829 : 0x2a141d, 0.92)
      .setStrokeStyle(1, !hasStorageRoom ? 0xf59e0b : victory ? 0xfcd34d : 0xfb7185, 0.75);
    const rewardTxt = this.add
      .text(0, 4, rewardLine, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: !hasStorageRoom ? '#fcd34d' : victory ? '#fde047' : '#fda4af',
      })
      .setOrigin(0.5);

    const items: Phaser.GameObjects.GameObject[] = [outerGlow, panel, accentStrip, heading, sub, rewardPill, rewardTxt];

    // Clickable Retry & Next Stage buttons for mouse-only playability (plus keyboard [Space] / [N]).
    const retryBtn = this.add
      .rectangle(victory ? -88 : 0, 54, 152, 38, 0x1e293b)
      .setStrokeStyle(1.5, 0x38bdf8, 0.9)
      .setInteractive({ useHandCursor: true });
    const retryTxt = this.add
      .text(victory ? -88 : 0, 54, 'RETRY [Space]', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0.5);
    retryBtn.on('pointerover', () => retryBtn.setFillStyle(0x283a52));
    retryBtn.on('pointerout', () => retryBtn.setFillStyle(0x1e293b));
    retryBtn.on('pointerdown', () => this.restartStage(this.stageNumber));
    items.push(retryBtn, retryTxt);

    if (victory) {
      const nextBtn = this.add
        .rectangle(88, 54, 158, 38, 0x065f46)
        .setStrokeStyle(1.5, 0x4ade80, 0.95)
        .setInteractive({ useHandCursor: true });
      const nextTxt = this.add
        .text(88, 54, `STAGE ${this.stageNumber + 1} [N]`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ecfdf5',
        })
        .setOrigin(0.5);
      nextBtn.on('pointerover', () => nextBtn.setFillStyle(0x047857));
      nextBtn.on('pointerout', () => nextBtn.setFillStyle(0x065f46));
      nextBtn.on('pointerdown', () => this.restartStage(this.stageNumber + 1));
      items.push(nextBtn, nextTxt);
    }

    if (this.onExitToMenu) {
      // Modern pill button: rounded glass outline, icon + spaced caps label, soft hover lift.
      const pillW = 196;
      const pillH = 32;
      const pillR = pillH / 2;
      const exitBtn = this.add.container(0, 96);
      const pill = this.add.graphics();
      const drawPill = (hover: boolean): void => {
        pill.clear();
        pill.fillStyle(hover ? 0x334155 : 0x0f172a, hover ? 0.95 : 0.55);
        pill.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, pillR);
        pill.lineStyle(1.5, hover ? 0xe2e8f0 : 0x64748b, hover ? 0.9 : 0.7);
        pill.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, pillR);
      };
      drawPill(false);
      const exitLabel = this.add
        .text(10, 0, 'RETURN TO MENU', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setLetterSpacing(1.2);
      // Drawn home icon (font glyphs like ⌂ render inconsistently across devices).
      const icon = this.add.graphics();
      const drawIcon = (color: number): void => {
        icon.clear();
        icon.lineStyle(1.6, color, 1);
        icon.strokeTriangle(-78, -1, -71, -7, -64, -1);
        icon.strokeRect(-76, -1, 10, 7);
        icon.fillStyle(color, 1);
        icon.fillRect(-72.5, 2, 3, 4);
      };
      drawIcon(0xcbd5e1);
      const hit = this.add.zone(0, 0, pillW, pillH).setInteractive({ useHandCursor: true });
      exitBtn.add([pill, icon, exitLabel, hit]);
      hit.on('pointerover', () => {
        drawPill(true);
        drawIcon(0xffffff);
        exitLabel.setColor('#ffffff');
        this.tweens.add({ targets: exitBtn, scale: 1.05, duration: 120, ease: 'Quad.easeOut' });
      });
      hit.on('pointerout', () => {
        drawPill(false);
        drawIcon(0xcbd5e1);
        exitLabel.setColor('#cbd5e1');
        this.tweens.add({ targets: exitBtn, scale: 1, duration: 120, ease: 'Quad.easeOut' });
      });
      hit.on('pointerdown', () => {
        this.tweens.add({ targets: exitBtn, scale: 0.96, duration: 60, yoyo: true });
        this.onExitToMenu?.();
      });
      items.push(exitBtn);
    }

    overlay.add(items);

    reveal(this, overlay, {
      fromScale: 0.55,
      toScale: 1,
      durationMs: 420,
      slideY: -12,
    });
  }
}
