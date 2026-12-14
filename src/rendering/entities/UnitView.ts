import Phaser from 'phaser';
import type { MonsterDef, MonsterType, Side, UnitState } from '@core/types.ts';
import { elementHex, FLY_ELEVATION_PX, WALK_BASE_Y } from '@rendering/constants.ts';
import { drop, popUp, reveal } from '@rendering/motion/index.ts';
import { locomotionOf, type Locomotion } from '@ui/profile/profile.ts';
import {
  monsterAnimKey,
  monsterTextureKey,
  resolveMonsterSprite,
  type MonsterSpriteSpec,
  type UnitActivity,
} from './monsterSprites.ts';

const BOSS_SCALE = 1.78;

interface SidePalette {
  readonly primary: number;
  readonly secondary: number;
  readonly accent: number;
  readonly stroke: number;
  readonly hpFill: number;
  readonly badgeBg: string;
}

const SIDE_PALETTES: Readonly<Record<Side, SidePalette>> = {
  player: {
    primary: 0x38bdf8,
    secondary: 0x0284c7,
    accent: 0x34d399,
    stroke: 0x0b1624,
    hpFill: 0x22c55e,
    badgeBg: '#0c4a6e',
  },
  enemy: {
    primary: 0xf43f5e,
    secondary: 0xbe123c,
    accent: 0xfb923c,
    stroke: 0x240b12,
    hpFill: 0xef4444,
    badgeBg: '#7f1d1d',
  },
};

/**
 * Phase 1 vector/geometric renderer for a single UnitState.
 *
 * Root container sits at `(laneX, laneFloorY)`:
 * - Ground shadow stays anchored on the lane floor (`y = 0`).
 * - `bodyContainer` sits at ground level (`walk`) or elevated (`fly`) so aerial
 *   units visibly hover and glide over ground blockers.
 */
export class UnitView {
  readonly uid: number;
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly altitudeTether: Phaser.GameObjects.Graphics | null;
  private readonly airSlipstream: Phaser.GameObjects.Graphics | null;
  private readonly bodyContainer: Phaser.GameObjects.Container;
  private readonly bossHalo: Phaser.GameObjects.Graphics | null;
  private readonly bossAura: Phaser.GameObjects.Arc | null;
  private bossEnraged = false;
  private readonly bodyGraphics: Phaser.GameObjects.Graphics | null;
  private readonly bodySprite: Phaser.GameObjects.Sprite | null;
  private readonly spriteSpec: MonsterSpriteSpec | null;
  private readonly spriteBaseScale: number;
  private readonly defId: string;
  private readonly locomotion: Locomotion;
  private readonly hitOverlay: Phaser.GameObjects.Graphics;
  private readonly blockedIndicator: Phaser.GameObjects.Graphics;
  private readonly attackFlare: Phaser.GameObjects.Graphics;
  private readonly hpBg: Phaser.GameObjects.Rectangle;
  private readonly hpFill: Phaser.GameObjects.Rectangle;
  private readonly hpBarWidth: number;
  private readonly isFly: boolean;
  private readonly isBoss: boolean;
  private readonly side: Side;
  private readonly elementColor: number;
  private readonly baseScale: number;
  private readonly bodyBaseY: number;
  private animTime = 0;
  private attackImpulse = 0;
  private hitRecoil = 0;
  private staggerMs = 0;
  private staggerTint: number | null = null;
  private currentAirLift = 0;
  private hitFlashTimer: Phaser.Time.TimerEvent | null = null;
  private currentActivity: UnitActivity | null = null;
  private lastHp: number;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    unit: UnitState,
    def: MonsterDef | undefined,
    x: number,
    laneFloorY: number,
  ) {
    this.scene = scene;
    this.uid = unit.uid;
    this.defId = unit.defId;
    this.isFly = unit.layer === 'air';
    this.locomotion =
      locomotionOf(unit.defId) ?? (this.isFly ? 'fly' : 'four_foot');
    this.isBoss = unit.isBoss;
    this.side = unit.side;
    this.baseScale = this.isBoss ? BOSS_SCALE : 1;
    this.bodyBaseY = this.isFly ? -FLY_ELEVATION_PX : WALK_BASE_Y * this.baseScale;
    this.lastHp = -1;

    const palette = SIDE_PALETTES[unit.side];
    const elementAccent = def ? elementHex(def.element) : palette.accent;
    this.elementColor = elementAccent;
    const facing = unit.side === 'player' ? 1 : -1;

    this.root = scene.add.container(x, laneFloorY);
    this.setDepthFor(unit.lane);

    // 1. Ground shadow on the lane floor (y = 0). Air units get a smaller, softer shadow.
    const shadowW = (this.isFly ? 28 : 34) * this.baseScale;
    const shadowH = (this.isFly ? 8 : 10) * this.baseScale;
    this.shadow = scene.add.ellipse(0, 0, shadowW, shadowH, 0x05080f, this.isFly ? 0.32 : 0.55);
    this.shadow.setStrokeStyle(this.isBoss ? 2.5 : 1.5, this.isBoss ? 0xfbbf24 : palette.primary, this.isBoss ? 0.92 : this.isFly ? 0.45 : 0.65);
    this.root.add(this.shadow);

    // Subtle vertical altitude cue + flyover slipstream for `fly` units so elevation reads immediately.
    if (this.isFly) {
      this.altitudeTether = scene.add.graphics();
      this.altitudeTether.lineStyle(1, elementAccent, 0.28);
      for (let y = -6; y > this.bodyBaseY + 14; y -= 7) {
        this.altitudeTether.lineBetween(0, y, 0, y - 3);
      }
      this.root.add(this.altitudeTether);

      this.airSlipstream = scene.add.graphics().setAlpha(0);
      this.airSlipstream.lineStyle(1.8, elementAccent, 0.72);
      this.airSlipstream.lineBetween(-16 * facing, 10, 12 * facing, 10);
      this.airSlipstream.lineBetween(-10 * facing, 16, 16 * facing, 16);
      this.airSlipstream.setPosition(0, this.bodyBaseY);
      this.root.add(this.airSlipstream);
    } else {
      this.altitudeTether = null;
      this.airSlipstream = null;
    }

    // 2. Unit body container (positioned at ground or elevated air layer).
    this.bodyContainer = scene.add.container(0, this.bodyBaseY);
    this.root.add(this.bodyContainer);

    // Menacing multi-layered Boss Dread Halo + pulsing fiery aura ring.
    if (this.isBoss) {
      this.bossHalo = scene.add.graphics();
      this.bossHalo.lineStyle(2, 0xf43f5e, 0.82);
      this.bossHalo.strokeCircle(0, 0, 31);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const inner = 26;
        const outer = 37;
        this.bossHalo.lineStyle(2.5, i % 2 === 0 ? 0xfbbf24 : 0xf43f5e, 0.9);
        this.bossHalo.lineBetween(Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * outer, Math.sin(a) * outer);
      }
      this.bodyContainer.add(this.bossHalo);

      this.bossAura = scene.add.circle(0, 0, 26, 0x9f1239, 0.24);
      this.bossAura.setStrokeStyle(2.5, 0xfbbf24, 0.9);
      this.bodyContainer.add(this.bossAura);
    } else {
      this.bossHalo = null;
      this.bossAura = null;
    }

    // Custom sprite (if registered & loaded) or geometric Phase 1 silhouette fallback.
    const resolved = resolveMonsterSprite(unit.defId);
    const spec = resolved?.spec ?? null;
    const texKey = resolved ? monsterTextureKey(resolved.spriteId) : monsterTextureKey(unit.defId);
    const hasCustomTexture = spec !== null && scene.textures.exists(texKey);

    if (hasCustomTexture && spec) {
      this.spriteSpec = spec;
      this.bodyGraphics = null;
      const sprite = scene.add.sprite(0, spec.offsetY ?? 0, texKey);
      const starBoost = unit.defId.endsWith('__s3') ? 1.15 : unit.defId.endsWith('__s2') && resolved?.spriteId !== unit.defId ? 1.08 : 1;
      this.spriteBaseScale = (spec.displayHeight * starBoost) / Math.max(1, sprite.height);
      sprite.setScale(facing * this.spriteBaseScale, this.spriteBaseScale);
      this.bodySprite = sprite;
      this.bodyContainer.add(sprite);
      this.syncSpriteAnimation(unit.activity);
    } else {
      this.spriteSpec = null;
      this.bodySprite = null;
      this.spriteBaseScale = 1;
      this.bodyGraphics = scene.add.graphics();
      this.drawSilhouette(this.bodyGraphics, unit.defId, def?.type ?? 'Beast', palette, elementAccent);
      this.bodyGraphics.setScale(facing, 1);
      this.bodyContainer.add(this.bodyGraphics);
    }

    // Brief white flash overlay for incoming damage (used on geometric silhouettes).
    this.hitOverlay = scene.add.graphics();
    this.hitOverlay.fillStyle(0xffffff, 0.85);
    this.hitOverlay.fillCircle(0, 0, 17);
    this.hitOverlay.setAlpha(0);
    this.bodyContainer.add(this.hitOverlay);

    // Attack flare chevron (shown briefly when attacking).
    const flareOffsetX = this.spriteSpec ? Math.round(this.spriteSpec.displayHeight * 0.36) : 14;
    this.attackFlare = scene.add.graphics();
    this.attackFlare.fillStyle(elementAccent, 0.9);
    this.attackFlare.fillTriangle(flareOffsetX, -8, flareOffsetX + 16, 0, flareOffsetX, 8);
    this.attackFlare.setScale(facing, 1);
    this.attackFlare.setAlpha(0);
    this.bodyContainer.add(this.attackFlare);

    // Blocked clash shield indicator (shown when walk unit is body-blocked).
    this.blockedIndicator = scene.add.graphics();
    this.blockedIndicator.lineStyle(2, 0xfbbf24, 0.95);
    this.blockedIndicator.lineBetween(flareOffsetX + 2, -9, flareOffsetX + 2, 9);
    this.blockedIndicator.lineBetween(flareOffsetX + 5, -6, flareOffsetX + 5, 6);
    this.blockedIndicator.setScale(facing, 1);
    this.blockedIndicator.setVisible(false);
    this.bodyContainer.add(this.blockedIndicator);

    const visualTopY = this.spriteSpec
      ? -Math.round(this.spriteSpec.displayHeight / 2) + (this.spriteSpec.offsetY ?? 0)
      : -18;

    // Short menacing crown tag on Final Bosses.
    if (this.isBoss) {
      const bossTag = scene.add
        .text(0, visualTopY - 20, '☠ FINAL BOSS', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fef08a',
          backgroundColor: '#7f1d1d',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5);
      this.bodyContainer.add(bossTag);
    }

    // 3. HP bar anchored cleanly above the unit body or custom sprite.
    this.hpBarWidth = this.isBoss ? 72 : 36;
    const hpBarY = visualTopY - (this.isBoss ? 7 : 5);
    const hpBarHeight = this.isBoss ? 7 : 4;

    this.hpBg = scene.add
      .rectangle(0, hpBarY, this.hpBarWidth + 2, hpBarHeight + 2, 0x090d14, 0.92)
      .setOrigin(0.5);
    if (this.isBoss) {
      this.hpBg.setStrokeStyle(1.5, 0xfbbf24, 0.95);
    }
    this.hpFill = scene.add
      .rectangle(-this.hpBarWidth / 2, hpBarY, this.hpBarWidth, hpBarHeight, this.isBoss ? 0xf43f5e : palette.hpFill)
      .setOrigin(0, 0.5);

    this.bodyContainer.add(this.hpBg);
    this.bodyContainer.add(this.hpFill);
    this.syncHp(unit);

    // 4. Entry motion preset: drop for walk, reveal for fly & boss.
    this.playSpawnMotion();
  }

  private setDepthFor(lane: number): void {
    const layerBase = this.isFly ? 120 : 20;
    const bossBonus = this.isBoss ? 5 : 0;
    this.root.setDepth(layerBase + lane * 10 + bossBonus);
  }

  private drawSilhouette(
    g: Phaser.GameObjects.Graphics,
    defId: string,
    type: MonsterType,
    palette: SidePalette,
    elementAccent: number,
  ): void {
    g.clear();
    g.lineStyle(2, palette.stroke, 1);

    if (this.drawMonsterSpecificSilhouette(g, defId, palette, elementAccent)) {
      if (this.isBoss) {
        this.drawBossCrown(g);
      }
      return;
    }

    switch (type) {
      case 'Avian': {
        // Sleek swept-wing aerial striker.
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(-14, -4, -2, -17, 6, -3); // upper wing
        g.fillTriangle(-14, 4, -2, 15, 6, 3); // lower wing
        g.fillStyle(palette.primary, 1);
        g.fillPoints(
          [
            new Phaser.Geom.Point(-16, 0),
            new Phaser.Geom.Point(-4, -7),
            new Phaser.Geom.Point(16, 0),
            new Phaser.Geom.Point(-4, 7),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(4, -3, 15, 0, 4, 3);
        break;
      }
      case 'Celestial': {
        // Radiant diamond frame + twin wing arcs + floating halo.
        g.lineStyle(2, 0xfef08a, 0.95);
        g.strokeEllipse(0, -16, 14, 5);
        g.lineStyle(2, palette.stroke, 1);
        g.fillStyle(0xe0f2fe, 0.9);
        g.fillTriangle(-16, -9, -3, -2, -13, 6);
        g.fillTriangle(-12, -13, 0, -5, -10, 1);
        g.fillStyle(palette.primary, 1);
        g.fillPoints(
          [
            new Phaser.Geom.Point(0, -12),
            new Phaser.Geom.Point(12, 0),
            new Phaser.Geom.Point(0, 12),
            new Phaser.Geom.Point(-10, 0),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(elementAccent, 1);
        g.fillCircle(2, 0, 4);
        break;
      }
      case 'Drake': {
        // Broad horned dragon chassis with angular wings and flame chest.
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(-16, -15, 2, -6, -12, 4);
        g.fillTriangle(-15, 13, 2, 5, -10, -3);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-12, -10, 24, 20, 5);
        g.strokeRoundedRect(-12, -10, 24, 20, 5);
        // Horns + forward jaw
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(4, -10, 13, -17, 10, -7);
        g.fillTriangle(10, -5, 20, 0, 10, 5);
        break;
      }
      case 'Hybrid': {
        // Hexagonal composite crest with twin accent prisms.
        g.fillStyle(palette.secondary, 1);
        g.fillCircle(0, 0, 14);
        g.fillStyle(palette.primary, 1);
        g.fillPoints(
          [
            new Phaser.Geom.Point(-13, -7),
            new Phaser.Geom.Point(0, -14),
            new Phaser.Geom.Point(14, -6),
            new Phaser.Geom.Point(14, 6),
            new Phaser.Geom.Point(0, 14),
            new Phaser.Geom.Point(-13, 7),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(elementAccent, 1);
        g.fillCircle(4, 0, 5);
        break;
      }
      case 'Beast':
      default: {
        // Grounded beast silhouette: sturdy legs, angled torso, ears, snout.
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-10, 7, 5, 8);
        g.fillRect(5, 7, 5, 8);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-14, -9, 25, 18, 5);
        g.strokeRoundedRect(-14, -9, 25, 18, 5);
        // Ears + forward snout chevron
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(3, -9, 8, -16, 11, -9);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(10, -5, 18, 0, 10, 5);
        // Eye dot
        g.fillStyle(0xffffff, 1);
        g.fillCircle(8, -2, 2);
        break;
      }
    }

    if (this.isBoss) {
      this.drawBossCrown(g);
    }
  }

  private drawMonsterSpecificSilhouette(
    g: Phaser.GameObjects.Graphics,
    defId: string,
    palette: SidePalette,
    elementAccent: number,
  ): boolean {
    switch (defId) {
      case 'dog': {
        // Compact, low-slung skirmisher hound with swept tail and perky ears.
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(-15, -2, -10, -10, -8, 1); // tail
        g.fillRect(-9, 6, 4, 8);
        g.fillRect(4, 6, 4, 8);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-11, -6, 20, 13, 4);
        g.strokeRoundedRect(-11, -6, 20, 13, 4);
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(3, -6, 6, -13, 9, -6);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(8, -3, 15, 0, 8, 4);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(6, -1, 1.8);
        return true;
      }
      case 'fox': {
        // Agile Ember Fox with lush flame-tipped brush tail, tall pointed ears, and sleek snout.
        g.fillStyle(0xf97316, 0.95);
        g.fillTriangle(-20, -6, -11, -12, -9, 3); // lush raised brush tail
        g.fillStyle(0xfef3c7, 0.96);
        g.fillTriangle(-20, -6, -15, -10, -14, -2); // bright tail tip
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-8, 6, 3.5, 8);
        g.fillRect(4, 6, 3.5, 8);
        // Sleek torso & head
        g.fillStyle(0xea580c, 0.96);
        g.fillRoundedRect(-11, -6, 20, 12, 5);
        g.strokeRoundedRect(-11, -6, 20, 12, 5);
        // White cheek ruff
        g.fillStyle(0xfef3c7, 0.94);
        g.fillTriangle(5, -2, 13, 1, 6, 5);
        // Tall pointed fox ears
        g.fillStyle(0xea580c, 1);
        g.fillTriangle(2, -6, 5, -16, 9, -6);
        g.fillStyle(0x1e293b, 0.9);
        g.fillTriangle(4, -8, 5, -14, 7, -8);
        // Sharp pointed snout & glowing eye
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(9, -4, 17, -1, 9, 3);
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(8, -2, 1.8);
        return true;
      }
      case 'wolf': {
        // Frost/Shadow Wolf with thick silver shoulder ruff, tufted tail, and fierce lupine jaw.
        g.fillStyle(0x64748b, 1);
        g.fillTriangle(-19, -4, -12, -10, -10, 3); // tufted wolf tail
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-10, 7, 4.5, 9);
        g.fillRect(5, 7, 4.5, 9);
        // Muscular silver-slate body
        g.fillStyle(0x94a3b8, 0.96);
        g.fillRoundedRect(-13, -8, 24, 16, 5);
        g.strokeRoundedRect(-13, -8, 24, 16, 5);
        // Spiked neck ruff
        g.fillStyle(0xe2e8f0, 0.94);
        g.fillTriangle(1, -11, 8, -4, 2, 4);
        // Sharp wolf ears & snout
        g.fillStyle(0x475569, 1);
        g.fillTriangle(4, -8, 7, -16, 10, -8);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(10, -5, 19, -1, 10, 3);
        g.fillStyle(0x38bdf8, 1);
        g.fillCircle(9, -3, 2);
        return true;
      }
      case 'horse': {
        // Swift War Horse with arched chestnut neck, flowing dark mane, and armored saddle crest.
        g.fillStyle(0x78350f, 1);
        g.fillTriangle(-17, -4, -11, -10, -11, 5); // flowing horse tail
        g.fillStyle(0x451a03, 1);
        g.fillRect(-10, 6, 4, 10);
        g.fillRect(5, 6, 4, 10);
        // Chestnut muscular body + arched neck
        g.fillStyle(0xb45309, 0.96);
        g.fillRoundedRect(-12, -7, 22, 14, 5);
        g.strokeRoundedRect(-12, -7, 22, 14, 5);
        g.fillTriangle(4, -5, 11, -15, 13, -3);
        g.fillRoundedRect(9, -15, 10, 7, 3);
        // Dark flowing mane + armor breastplate
        g.fillStyle(0x451a03, 0.96);
        g.fillTriangle(1, -9, 9, -17, 6, -5);
        g.fillStyle(elementAccent, 0.92);
        g.fillRoundedRect(-4, -7, 9, 8, 2); // saddle crest
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(14, -12, 1.5);
        return true;
      }
      case 'elephant': {
        // Heavy Ironclad Elephant with broad ears, curving ivory tusks, and raised trunk.
        g.fillStyle(0x475569, 1);
        g.fillRect(-14, 7, 7, 10); // thick pillar legs
        g.fillRect(4, 7, 7, 10);
        // Massive grey chassis
        g.fillStyle(0x64748b, 0.98);
        g.fillRoundedRect(-16, -13, 28, 22, 7);
        g.strokeRoundedRect(-16, -13, 28, 22, 7);
        // Broad flared ear + battle caparison
        g.fillStyle(0x94a3b8, 0.92);
        g.fillRoundedRect(1, -11, 9, 12, 4);
        g.fillStyle(elementAccent, 0.9);
        g.fillRoundedRect(-11, -13, 12, 9, 3);
        // Raised curved trunk + sharp ivory tusk
        g.fillStyle(0x64748b, 1);
        g.fillRoundedRect(10, -8, 10, 6, 3);
        g.fillRoundedRect(16, -14, 5, 10, 2);
        g.fillStyle(0xfefce8, 1);
        g.fillTriangle(11, -1, 22, -4, 13, 4); // ivory tusk
        g.fillStyle(0x0f172a, 1);
        g.fillCircle(10, -7, 1.7);
        return true;
      }
      case 'hippo': {
        // Armored River Hippo bruiser with barrel torso, wide snapping jaw, and twin tusks.
        g.fillStyle(0x4c1d95, 0.95);
        g.fillRect(-13, 7, 6.5, 8);
        g.fillRect(4, 7, 6.5, 8);
        // Heavy barrel body
        g.fillStyle(0x6d28d9, 0.95);
        g.fillRoundedRect(-16, -10, 27, 19, 7);
        g.strokeRoundedRect(-16, -10, 27, 19, 7);
        // Wide blocky snout + small round ears
        g.fillStyle(0x7c3aed, 0.98);
        g.fillRoundedRect(8, -7, 13, 13, 4);
        g.strokeRoundedRect(8, -7, 13, 13, 4);
        g.fillCircle(8, -10, 2.5);
        // Twin ivory lower tusks + fierce eye
        g.fillStyle(0xfefce8, 1);
        g.fillTriangle(14, 5, 16, 0, 18, 5);
        g.fillTriangle(18, 5, 20, 1, 21, 5);
        g.fillStyle(elementAccent, 1);
        g.fillCircle(11, -4, 2);
        return true;
      }
      case 'griffin': {
        // Noble Storm Griffin with golden eagle wings, lion hindquarters, and hooked beak.
        g.fillStyle(0xf59e0b, 0.94);
        g.fillTriangle(-16, -15, 2, -6, -10, 2); // upper feathered wing
        g.fillTriangle(-14, 12, 0, 4, -9, -2); // lower feathered wing
        // Lion-gold body
        g.fillStyle(0xd97706, 0.96);
        g.fillRoundedRect(-13, -8, 23, 16, 5);
        g.strokeRoundedRect(-13, -8, 23, 16, 5);
        // White eagle crest & hooked golden beak
        g.fillStyle(0xf8fafc, 0.98);
        g.fillCircle(10, -4, 6);
        g.fillTriangle(5, -10, 10, -16, 12, -8);
        g.fillStyle(0xfacc15, 1);
        g.fillTriangle(14, -6, 22, -2, 14, 2);
        g.fillStyle(0x0f172a, 1);
        g.fillCircle(12, -5, 1.7);
        return true;
      }
      case 'phoenix': {
        // Blazing Solar Phoenix with sweeping crimson-gold fire wings and glowing tail plumes.
        g.fillStyle(0xf97316, 0.92);
        g.fillTriangle(-24, -4, -12, -9, -10, 2); // twin flame tail plumes
        g.fillTriangle(-22, 6, -11, 0, -10, 8);
        // Sweeping flame wings
        g.fillStyle(0xef4444, 0.95);
        g.fillTriangle(-15, -18, 5, -5, -8, 2);
        g.fillTriangle(-14, 17, 4, 4, -8, -2);
        g.fillStyle(0xfacc15, 0.9);
        g.fillTriangle(-11, -13, 2, -4, -6, 0);
        // Radiant flame body & crest
        g.fillStyle(0xf59e0b, 0.98);
        g.fillPoints(
          [
            new Phaser.Geom.Point(-12, 0),
            new Phaser.Geom.Point(-2, -8),
            new Phaser.Geom.Point(14, -2),
            new Phaser.Geom.Point(-2, 8),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(0xfef08a, 1);
        g.fillTriangle(4, -7, 10, -14, 10, -5); // flame crown
        g.fillTriangle(11, -4, 19, -1, 11, 2); // beak
        return true;
      }
      case 'wasp': {
        // Venom Wasp flying insect with translucent buzz wings, yellow-black striped abdomen, and sharp stinger.
        g.fillStyle(0xe0f2fe, 0.72);
        g.fillTriangle(-6, -4, -14, -17, 5, -6); // translucent upper wing
        g.fillTriangle(-4, -2, -10, -14, 7, -4);
        // Striped abdomen + sharp rear stinger
        g.fillStyle(0xfacc15, 0.98);
        g.fillEllipse(-7, 1, 16, 10);
        g.strokeEllipse(-7, 1, 16, 10);
        g.lineStyle(2.5, 0x0f172a, 0.95);
        g.lineBetween(-11, -3, -11, 5);
        g.lineBetween(-6, -4, -6, 6);
        g.fillStyle(0x0f172a, 1);
        g.fillTriangle(-14, 1, -21, 3, -14, 4); // stinger
        // Thorax + head + mandibles
        g.fillStyle(0x1e293b, 1);
        g.fillCircle(4, -1, 5.5);
        g.fillCircle(11, -2, 4);
        g.fillStyle(elementAccent, 1);
        g.fillCircle(12, -3, 1.8);
        return true;
      }
      case 'beetle': {
        // Armored Sky Beetle (Scarab) with split iridescent wing shells, fluttering underwings, and rhino horn.
        g.fillStyle(0xbae6fd, 0.65);
        g.fillTriangle(-14, -13, 2, -5, -8, 1); // fluttering underwing
        g.fillTriangle(-12, 11, 1, 4, -7, -1);
        // Raised metallic wing shell (elytra)
        g.fillStyle(0x0ea5e9, 0.92);
        g.fillTriangle(-10, -16, 4, -7, -6, -2);
        // Heavy iridescent carapace
        g.fillStyle(0x1d4ed8, 0.98);
        g.fillRoundedRect(-12, -8, 22, 16, 7);
        g.strokeRoundedRect(-12, -8, 22, 16, 7);
        // Curved rhinoceros horn
        g.fillStyle(0xfacc15, 1);
        g.fillTriangle(10, -5, 22, -13, 13, 1);
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(8, -2, 1.8);
        return true;
      }
      case 'mantis': {
        // Gale Mantis winged insect assassin with emerald wings and twin curved scythe blades.
        g.fillStyle(0x86efac, 0.72);
        g.fillTriangle(-17, -15, 2, -4, -10, 3); // swept insect wing
        g.fillTriangle(-14, 10, 0, 2, -9, -1);
        // Slender emerald abdomen & upright thorax
        g.fillStyle(0x16a34a, 0.98);
        g.fillRoundedRect(-14, -4, 18, 9, 4);
        g.strokeRoundedRect(-14, -4, 18, 9, 4);
        g.fillTriangle(1, -2, 10, -13, 10, 2);
        // Triangular mantis head + glowing eyes
        g.fillStyle(0x22c55e, 1);
        g.fillTriangle(7, -14, 15, -11, 9, -7);
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(12, -11, 1.8);
        // Twin razor scythe forearms
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(8, -3, 21, -7, 13, 2);
        g.fillTriangle(8, 2, 20, 6, 13, 7);
        return true;
      }
      case 'owl': {
        // Frost Owl silent sky-raptor with broad mottled wings, ear tufts, and golden eyes.
        g.fillStyle(0xcbd5e1, 0.95);
        g.fillTriangle(-17, -16, 3, -5, -10, 3); // broad upper wing
        g.fillTriangle(-16, 15, 3, 4, -9, -2); // broad lower wing
        g.fillStyle(0x64748b, 0.98);
        g.fillEllipse(0, 0, 22, 16);
        g.strokeEllipse(0, 0, 22, 16);
        // Facial disc + ear tufts + hooked beak
        g.fillStyle(0xf8fafc, 0.96);
        g.fillCircle(9, -2, 6);
        g.fillStyle(0x475569, 1);
        g.fillTriangle(5, -8, 8, -14, 11, -7);
        g.fillStyle(0xf59e0b, 1);
        g.fillCircle(11, -3, 2);
        g.fillTriangle(14, -3, 20, 0, 14, 2);
        return true;
      }
      case 'wyvern': {
        // Thunder Wyvern fierce lightning sky-drake with jagged bat-wings and barbed tail.
        g.fillStyle(0x6366f1, 0.92);
        g.fillTriangle(-24, 2, -12, -2, -12, 6); // barbed tail tip
        g.fillStyle(0x4f46e5, 0.96);
        g.fillTriangle(-17, -19, 4, -6, -11, 3); // jagged upper wing
        g.fillTriangle(-15, 17, 4, 5, -10, -2); // jagged lower wing
        // Sleek drake torso & horned head
        g.fillStyle(0x312e81, 0.98);
        g.fillRoundedRect(-12, -8, 23, 15, 5);
        g.strokeRoundedRect(-12, -8, 23, 15, 5);
        g.fillStyle(0x38bdf8, 1);
        g.fillTriangle(4, -8, 13, -16, 10, -6); // lightning horn
        g.fillTriangle(10, -5, 22, -1, 10, 4); // snapping jaw
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(11, -3, 2);
        return true;
      }
      case 'tiger': {
        // Sleek muscular strike tiger with diagonal stripes and sharp fang jaw.
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-11, 7, 5, 8);
        g.fillRect(6, 7, 5, 8);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-14, -9, 26, 17, 5);
        g.strokeRoundedRect(-14, -9, 26, 17, 5);
        // Tiger stripes
        g.lineStyle(2, palette.stroke, 0.9);
        g.lineBetween(-7, -8, -4, 4);
        g.lineBetween(-1, -8, 2, 4);
        g.lineBetween(4, -8, 6, 1);
        // Ears + fangs
        g.fillStyle(palette.secondary, 1);
        g.fillTriangle(4, -9, 8, -15, 11, -9);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(11, -5, 19, -1, 11, 2);
        g.fillTriangle(12, 1, 15, 7, 10, 3);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(9, -3, 2);
        return true;
      }
      case 'unicorn': {
        // Radiant horned charger with spiral golden alicorn, flowing mane, and sleek hooves.
        g.fillStyle(0x7dd3fc, 0.9);
        g.fillTriangle(-17, -4, -10, -10, -11, 5); // flowing radiant tail
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-10, 6, 4, 10); // hind leg
        g.fillRect(5, 6, 4, 10); // fore leg
        // Sleek equine torso + arched neck
        g.fillStyle(0xf8fafc, 0.96);
        g.fillRoundedRect(-12, -7, 22, 14, 5);
        g.strokeRoundedRect(-12, -7, 22, 14, 5);
        g.fillTriangle(4, -5, 11, -15, 13, -3); // arched neck & head
        g.fillCircle(12, -11, 4.5);
        // Flowing starlight mane
        g.fillStyle(0x38bdf8, 0.92);
        g.fillTriangle(1, -9, 9, -17, 6, -5);
        // Luminous golden spiral horn
        g.fillStyle(0xfde047, 1);
        g.fillTriangle(13, -14, 24, -22, 15, -10);
        // Radiant chest crest + eye
        g.fillStyle(elementAccent, 1);
        g.fillCircle(6, -1, 3);
        g.fillStyle(0x0f172a, 1);
        g.fillCircle(13, -12, 1.4);
        return true;
      }
      case 'lion': {
        // Heavy vanguard lion with spiked sun-mane burst and broad shoulders.
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-12, 8, 6, 8);
        g.fillRect(6, 8, 6, 8);
        // Heavy body
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-15, -10, 26, 20, 6);
        g.strokeRoundedRect(-15, -10, 26, 20, 6);
        // Spiked golden sun-mane collar
        g.fillStyle(0xfbbf24, 0.95);
        g.fillPoints(
          [
            new Phaser.Geom.Point(6, -16),
            new Phaser.Geom.Point(11, -11),
            new Phaser.Geom.Point(16, -9),
            new Phaser.Geom.Point(14, -2),
            new Phaser.Geom.Point(17, 4),
            new Phaser.Geom.Point(10, 10),
            new Phaser.Geom.Point(3, 13),
            new Phaser.Geom.Point(-1, 6),
            new Phaser.Geom.Point(-1, -8),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(11, -4, 19, 0, 11, 4);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(9, -2, 2.2);
        return true;
      }
      case 'apexChimera': {
        // Warlord Beast hybrid: sun-mane crest + striped body + horned crown.
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-13, 8, 6, 8);
        g.fillRect(6, 8, 6, 8);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-15, -11, 28, 21, 6);
        g.strokeRoundedRect(-15, -11, 28, 21, 6);
        // Mane halo + twin horns
        g.fillStyle(0xfacc15, 0.92);
        g.fillCircle(7, -1, 11);
        g.strokeCircle(7, -1, 11);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(4, -11, 10, -20, 11, -9);
        g.fillTriangle(12, -5, 22, 0, 12, 5);
        g.lineStyle(2, palette.stroke, 0.9);
        g.lineBetween(-9, -9, -5, 6);
        g.lineBetween(-3, -9, 0, 6);
        return true;
      }
      case 'seraphicDragon': {
        // Celestial Drake hybrid: broad dragon wings + floating halo + solar core.
        g.lineStyle(2, 0xfef08a, 0.95);
        g.strokeEllipse(4, -18, 16, 5);
        g.lineStyle(2, palette.stroke, 1);
        g.fillStyle(0xf97316, 0.9);
        g.fillTriangle(-19, -17, 2, -6, -13, 4);
        g.fillTriangle(-17, 15, 2, 6, -12, -2);
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-12, -10, 25, 20, 6);
        g.strokeRoundedRect(-12, -10, 25, 20, 6);
        g.fillStyle(0xfef08a, 1);
        g.fillTriangle(11, -5, 22, 0, 11, 5);
        g.fillCircle(2, 0, 4.5);
        return true;
      }
      case 'galeWarden': {
        // Celestial-Avian hybrid: radiant halo + razor swept wings + wind lance.
        g.lineStyle(2, 0xfef08a, 0.95);
        g.strokeEllipse(0, -17, 15, 5);
        g.lineStyle(2, palette.stroke, 1);
        g.fillStyle(0x67e8f9, 0.9);
        g.fillTriangle(-18, -14, 4, -4, -10, 2);
        g.fillTriangle(-18, 14, 4, 4, -10, -2);
        g.fillStyle(palette.primary, 1);
        g.fillPoints(
          [
            new Phaser.Geom.Point(-14, 0),
            new Phaser.Geom.Point(0, -10),
            new Phaser.Geom.Point(18, 0),
            new Phaser.Geom.Point(0, 10),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(elementAccent, 1);
        g.fillCircle(3, 0, 4);
        return true;
      }
      case 'ironGale': {
        // Armored Tiger + Hound walker hybrid: muscular striped frame + dual fang crest.
        g.fillStyle(palette.secondary, 1);
        g.fillRect(-11, 7, 5, 8);
        g.fillRect(6, 7, 5, 8);
        g.fillStyle(0x94a3b8, 0.94);
        g.fillTriangle(-14, -6, -8, -15, -3, -6); // spiked hound mane
        g.fillStyle(palette.primary, 1);
        g.fillRoundedRect(-14, -9, 26, 17, 5);
        g.strokeRoundedRect(-14, -9, 26, 17, 5);
        g.lineStyle(2, palette.stroke, 0.9);
        g.lineBetween(-7, -8, -4, 4);
        g.lineBetween(0, -8, 3, 4);
        g.fillStyle(elementAccent, 1);
        g.fillTriangle(11, -5, 20, 0, 11, 5);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(8, -2, 2);
        return true;
      }
      case 'boar': {
        // Tusk Boar: stocky bristled charger with curved white tusks.
        g.fillStyle(0x78350f, 1);
        g.fillRect(-10, 6, 4.5, 8);
        g.fillRect(4, 6, 4.5, 8);
        g.fillStyle(0x92400e, 0.96);
        g.fillRoundedRect(-13, -8, 24, 15, 6);
        g.strokeRoundedRect(-13, -8, 24, 15, 6);
        g.fillStyle(0x451a03, 1);
        g.fillTriangle(-10, -8, 2, -14, 7, -8); // bristled ridge
        g.fillStyle(0xfefce8, 1);
        g.fillTriangle(10, 2, 18, -5, 13, 5); // upturned tusk
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(8, -2, 1.7);
        return true;
      }
      case 'gorilla': {
        // Stonefist Gorilla: broad-shouldered silverback bruiser with heavy stone knuckles.
        g.fillStyle(0x334155, 1);
        g.fillRect(-12, 6, 6, 10);
        g.fillRect(5, 4, 7, 12); // heavy forward fist
        g.fillStyle(0x475569, 0.98);
        g.fillRoundedRect(-14, -12, 26, 21, 7);
        g.strokeRoundedRect(-14, -12, 26, 21, 7);
        g.fillStyle(0xcbd5e1, 0.9);
        g.fillRoundedRect(-12, -10, 12, 12, 4); // silverback mantle
        g.fillStyle(0x1e293b, 1);
        g.fillCircle(10, -7, 6);
        g.fillStyle(elementAccent, 1);
        g.fillCircle(12, -8, 1.8);
        return true;
      }
      case 'bat': {
        // Dusk Bat: agile nocturnal flier with jagged violet wings and pointed ears.
        g.fillStyle(0x581c87, 0.95);
        g.fillTriangle(-16, -13, 2, -4, -10, 3);
        g.fillTriangle(-15, 12, 2, 4, -9, -2);
        g.fillStyle(0x3b0764, 0.98);
        g.fillEllipse(0, 0, 16, 11);
        g.strokeEllipse(0, 0, 16, 11);
        g.fillTriangle(3, -5, 6, -12, 9, -5);
        g.fillStyle(0xf43f5e, 1);
        g.fillCircle(6, -1, 1.8);
        return true;
      }
      case 'titanBrute': {
        // Gorilla + Boar + Tiger juggernaut: massive plated shoulders, tiger stripes, twin tusks.
        g.fillStyle(0x334155, 1);
        g.fillRect(-14, 7, 7, 11);
        g.fillRect(6, 5, 8, 13);
        g.fillStyle(0x475569, 0.98);
        g.fillRoundedRect(-17, -14, 31, 24, 7);
        g.strokeRoundedRect(-17, -14, 31, 24, 7);
        g.fillStyle(0xd97706, 0.92);
        g.fillRoundedRect(-14, -12, 15, 12, 4); // striped shoulder armor
        g.fillStyle(0xfefce8, 1);
        g.fillTriangle(12, 2, 22, -6, 16, 6); // giant tusk
        g.fillStyle(elementAccent, 1);
        g.fillCircle(12, -7, 2.2);
        return true;
      }
      case 'stormPhoenix': {
        // Phoenix + Bat + Falcon aerial hybrid: blazing crimson-violet wings and storm halo.
        g.fillStyle(0x7e22ce, 0.92);
        g.fillTriangle(-20, -18, 4, -5, -11, 3);
        g.fillTriangle(-19, 17, 4, 4, -10, -2);
        g.fillStyle(0xf97316, 0.95);
        g.fillTriangle(-15, -13, 4, -4, -8, 1);
        g.fillStyle(0xef4444, 0.98);
        g.fillPoints(
          [
            new Phaser.Geom.Point(-13, 0),
            new Phaser.Geom.Point(0, -9),
            new Phaser.Geom.Point(17, -1),
            new Phaser.Geom.Point(0, 9),
          ],
          true,
        );
        g.strokePath();
        g.fillStyle(0xfef08a, 1);
        g.fillTriangle(5, -8, 12, -16, 11, -6);
        g.fillCircle(9, -2, 2);
        return true;
      }
      case 'mammothTitan': {
        // Elephant + Hippo + Horse hybrid: colossal armored siege mammoth with sweeping tusks.
        g.fillStyle(0x334155, 1);
        g.fillRect(-16, 8, 8, 11);
        g.fillRect(5, 8, 8, 11);
        g.fillStyle(0x5b21b6, 0.96);
        g.fillRoundedRect(-19, -15, 34, 25, 8);
        g.strokeRoundedRect(-19, -15, 34, 25, 8);
        g.fillStyle(0xf59e0b, 0.94);
        g.fillRoundedRect(-12, -15, 16, 10, 3); // golden war saddle
        g.fillStyle(0xfefce8, 1);
        g.fillTriangle(12, 1, 26, -8, 15, 6); // colossal sweeping tusk
        g.fillStyle(0x64748b, 1);
        g.fillRoundedRect(13, -10, 9, 7, 3);
        g.fillStyle(0xfef08a, 1);
        g.fillCircle(12, -7, 2);
        return true;
      }
      case 'hiveQueen': {
        // Wasp + Wasp + Mantis insect hybrid: crowned royal swarm queen with twin emerald scythes.
        g.fillStyle(0xe0f2fe, 0.78);
        g.fillTriangle(-18, -18, 4, -5, -10, 3);
        g.fillTriangle(-16, 14, 3, 4, -9, -1);
        g.fillStyle(0xfacc15, 0.98);
        g.fillEllipse(-8, 1, 18, 12);
        g.strokeEllipse(-8, 1, 18, 12);
        g.fillStyle(0x16a34a, 0.98);
        g.fillRoundedRect(0, -8, 14, 15, 5);
        g.fillStyle(0xfde047, 1);
        g.fillTriangle(5, -8, 10, -17, 13, -8); // queen crown
        g.fillStyle(0x22c55e, 1);
        g.fillTriangle(11, -4, 24, -8, 15, 1); // royal scythes
        g.fillTriangle(11, 2, 23, 7, 15, 7);
        return true;
      }
      case 'skyTyrant': {
        // Wyvern + Griffin + Phoenix apex hybrid: triple-plumed sovereign drake with blazing crown.
        g.fillStyle(0x4f46e5, 0.96);
        g.fillTriangle(-20, -20, 5, -6, -11, 3);
        g.fillTriangle(-18, 18, 5, 5, -10, -2);
        g.fillStyle(0xf97316, 0.92);
        g.fillTriangle(-14, -14, 3, -4, -7, 1);
        g.fillStyle(0x312e81, 0.98);
        g.fillRoundedRect(-13, -10, 26, 19, 6);
        g.strokeRoundedRect(-13, -10, 26, 19, 6);
        g.fillStyle(0xfacc15, 1);
        g.fillTriangle(4, -10, 13, -19, 12, -8); // crown horn
        g.fillTriangle(11, -5, 24, -1, 11, 4); // tyrant beak-jaw
        g.fillStyle(0x38bdf8, 1);
        g.fillCircle(11, -3, 2.2);
        return true;
      }
      default:
        return false;
    }
  }

  private drawBossCrown(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0xfbbf24, 1);
    g.lineStyle(1.5, 0x451a03, 1);
    g.fillPoints(
      [
        new Phaser.Geom.Point(-8, -13),
        new Phaser.Geom.Point(-6, -21),
        new Phaser.Geom.Point(0, -16),
        new Phaser.Geom.Point(6, -21),
        new Phaser.Geom.Point(8, -13),
      ],
      true,
    );
    g.strokePath();
  }

  private playSpawnMotion(): void {
    if (this.isBoss) {
      reveal(this.scene, this.bodyContainer, {
        fromScale: 0.35,
        toScale: this.baseScale,
        durationMs: 520,
        slideY: -26,
      });
      return;
    }

    if (this.isFly) {
      reveal(this.scene, this.bodyContainer, {
        fromScale: 0.4,
        toScale: this.baseScale,
        durationMs: 300,
        slideX: this.side === 'player' ? -30 : 30,
        slideY: -20,
      });
      return;
    }

    drop(this.scene, this.bodyContainer, {
      dropHeight: 46,
      toScale: this.baseScale,
      durationMs: 280,
      squash: true,
    });
  }

  private syncSpriteAnimation(activity: UnitActivity): void {
    if (!this.bodySprite || !this.spriteSpec || this.spriteSpec.kind !== 'spritesheet') return;
    if (this.currentActivity === activity) return;
    this.currentActivity = activity;
    const key = monsterAnimKey(this.defId, activity);
    if (this.scene.anims.exists(key)) {
      this.bodySprite.play(key, true);
    }
  }

  private syncHp(unit: UnitState): void {
    if (unit.hp === this.lastHp) return;
    this.lastHp = unit.hp;
    const ratio = unit.maxHp > 0 ? Phaser.Math.Clamp(unit.hp / unit.maxHp, 0, 1) : 0;
    this.hpFill.width = Math.max(0, this.hpBarWidth * ratio);
    if (!this.isBoss && this.side === 'player') {
      this.hpFill.fillColor = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    }
  }

  /** Sync visual position, HP bar, and locomotion-specific animation from read-only UnitState. */
  sync(
    unit: UnitState,
    x: number,
    laneFloorY: number,
    deltaMs: number,
    simTimeMs?: number,
    attackIntervalMs?: number,
    passingOverGround = false,
  ): void {
    if (this.destroyed) return;
    this.animTime += deltaMs / 1000;

    // Smooth horizontal tracking toward authoritative lane position.
    this.root.x = x;
    this.root.y = laneFloorY;

    this.syncHp(unit);
    this.syncSpriteAnimation(unit.activity);

    // Decay event-driven strike lunge, hit recoil, and stagger impulses cleanly each frame.
    const dt = deltaMs / 1000;
    this.attackImpulse = Math.max(0, this.attackImpulse - dt * 4.4);
    this.hitRecoil = Math.max(0, this.hitRecoil - dt * 5.6);

    if (this.staggerMs > 0) {
      this.staggerMs = Math.max(0, this.staggerMs - deltaMs);
      if (this.staggerMs === 0) {
        this.staggerTint = null;
        this.restoreBaseTint();
      }
    }

    // Smooth extra altitude elevation when a `fly` unit passes directly over ground blockers.
    const targetAirLift = this.locomotion === 'fly' && passingOverGround ? -10 : 0;
    this.currentAirLift += (targetAirLift - this.currentAirLift) * Math.min(1, dt * 10);
    if (this.airSlipstream) {
      const targetSlipAlpha = passingOverGround ? 0.85 : 0;
      this.airSlipstream.alpha += (targetSlipAlpha - this.airSlipstream.alpha) * Math.min(1, dt * 10);
      this.airSlipstream.y = this.bodyBaseY + this.currentAirLift;
    }

    // Compute attack wind-up progress (0..1) shortly before the next strike fires.
    let windUp = 0;
    if (
      unit.activity === 'attacking' &&
      this.attackImpulse <= 0.05 &&
      simTimeMs !== undefined &&
      attackIntervalMs !== undefined
    ) {
      const effectiveInterval = attackIntervalMs / Math.max(0.5, unit.haste);
      const windUpWindow = Math.min(260, Math.max(110, effectiveInterval * 0.34));
      const untilStrike = unit.nextAttackAtMs - simTimeMs;
      if (untilStrike > 0 && untilStrike <= windUpWindow) {
        windUp = 1 - untilStrike / windUpWindow;
      }
    }

    // Locomotion-driven procedural motion (never alters simulation coordinates).
    const facing = this.side === 'player' ? 1 : -1;
    let offsetX = 0;
    let offsetY = this.currentAirLift;
    let rot = 0;
    let sxMul = 1;
    let syMul = 1;

    if (unit.activity === 'advancing') {
      this.blockedIndicator.setVisible(false);
      if (this.locomotion === 'fly') {
        // Aerial: elevated hover bob + wing/thruster banking tilt.
        const wing = Math.sin(this.animTime * 5.2 + this.uid);
        const bank = Math.cos(this.animTime * 5.2 + this.uid);
        offsetY += wing * 6.5;
        rot = facing * (0.065 + bank * 0.075);
        sxMul = 1 - wing * 0.055;
        syMul = 1 + wing * 0.095;
      } else if (this.locomotion === 'two_foot') {
        // Bipedal: heavy alternating stride bounce + upright chest swagger.
        const stride = Math.sin(this.animTime * 7.4 + this.uid);
        const step = Math.abs(stride);
        offsetY += -step * 6.5;
        rot = facing * (stride * 0.085);
        sxMul = 1 + (0.5 - step) * 0.09;
        syMul = 1 + (step - 0.5) * 0.11;
      } else {
        // Quadruped (`four_foot`): snappy bounding gait + horizontal pounce stretch.
        const stride = Math.sin(this.animTime * 11.4 + this.uid);
        const bound = Math.abs(stride);
        offsetY += -bound * 8.5;
        rot = facing * (stride * 0.105);
        sxMul = 1 + (bound - 0.4) * 0.13;
        syMul = 1 + (0.4 - bound) * 0.11;
      }
    } else if (unit.activity === 'attacking') {
      this.blockedIndicator.setVisible(false);
      const breath = Math.sin(this.animTime * 6.4 + this.uid);
      if (this.locomotion === 'fly') {
        // Aerial idle & dive wind-up (banks upward before diving onto target).
        offsetY += breath * 4 - windUp * 6;
        offsetX = -3 * facing - windUp * 5 * facing;
        rot = -facing * (0.04 + windUp * 0.16);
        sxMul = 0.98 + breath * 0.025;
        syMul = 1.02 - breath * 0.025 + windUp * 0.06;
      } else if (this.locomotion === 'two_foot') {
        // Bipedal combat idle & overhead wind-up coil.
        offsetX = -2 * facing - windUp * 5 * facing;
        offsetY += -Math.max(0, breath) * 1.5 - windUp * 3;
        rot = -facing * (0.05 + windUp * 0.16);
        sxMul = 0.98 + breath * 0.02 - windUp * 0.06;
        syMul = 1.02 - breath * 0.02 + windUp * 0.09;
      } else {
        // Quadruped combat idle & low crouch wind-up before pouncing.
        offsetX = -3 * facing - windUp * 6 * facing;
        offsetY += Math.max(0, breath) * 1.2 + windUp * 4;
        rot = -facing * (0.04 + windUp * 0.08);
        sxMul = 1.02 + breath * 0.02 - windUp * 0.1;
        syMul = 0.97 - breath * 0.02 + windUp * 0.08;
      }
    } else {
      // Blocked: distinct ground-blocker stop stance (or aerial hover hold).
      this.blockedIndicator.setVisible(!this.isFly);
      const clash = Math.sin(this.animTime * 28 + this.uid) * 1.8;
      if (this.locomotion === 'fly') {
        offsetX = clash * 0.6;
        offsetY += Math.sin(this.animTime * 5 + this.uid) * 4;
        rot = -facing * 0.05;
        sxMul = 0.96;
        syMul = 1.04;
      } else if (this.locomotion === 'two_foot') {
        // Braced upright guard stance.
        offsetX = clash;
        rot = -facing * 0.09;
        sxMul = 1.07;
        syMul = 0.94;
      } else {
        // Low dug-in haunches guard stance.
        offsetX = clash;
        offsetY += 3;
        rot = -facing * 0.06;
        sxMul = 1.06;
        syMul = 0.89;
      }
    }

    // Layer crisp event-driven strike lunge, hit recoil, and stagger wobble on top.
    if (this.attackImpulse > 0) {
      const strike = Math.sin(this.attackImpulse * Math.PI);
      if (this.locomotion === 'fly') {
        offsetX += strike * 16 * facing;
        offsetY += strike * 9;
        rot += facing * 0.24 * strike;
        sxMul += strike * 0.15;
        syMul -= strike * 0.06;
      } else if (this.locomotion === 'two_foot') {
        offsetX += strike * 16 * facing;
        offsetY -= strike * 5;
        rot += facing * 0.28 * strike;
        sxMul += strike * 0.16;
        syMul -= strike * 0.1;
      } else {
        // Quadruped low pounce lunge.
        offsetX += strike * 20 * facing;
        offsetY += strike * 2;
        rot += facing * 0.18 * strike;
        sxMul += strike * 0.22;
        syMul -= strike * 0.12;
      }
    }

    if (this.hitRecoil > 0) {
      const recoil = Math.sin(this.hitRecoil * Math.PI);
      offsetX -= recoil * 11 * facing;
      rot -= facing * 0.17 * recoil;
      sxMul -= recoil * 0.09;
      syMul += recoil * 0.09;
    }

    if (this.staggerMs > 0) {
      const wobble = Math.sin(this.animTime * 42 + this.uid);
      offsetX += wobble * 3.5;
      rot += wobble * 0.09;
    }

    // Apply clear animation to single-image sprites (or container for geometric shapes).
    if (this.bodySprite && this.spriteSpec?.kind === 'image') {
      const s = this.spriteBaseScale;
      this.bodySprite.setScale(facing * s * sxMul, s * syMul);
      this.bodySprite.rotation = rot;
    } else if (this.bodyGraphics) {
      this.bodyGraphics.setScale(facing * sxMul, syMul);
      this.bodyGraphics.rotation = rot;
    }

    // Only apply procedural bob after entrance tween finishes settling near baseScale.
    if (!this.scene.tweens.isTweening(this.bodyContainer)) {
      this.bodyContainer.x = offsetX;
      this.bodyContainer.y = this.bodyBaseY + offsetY;
    }

    if (this.bossHalo) {
      this.bossHalo.rotation += (this.bossEnraged ? 2.4 : 1.1) * dt;
    }
    if (this.bossAura) {
      const ratio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
      const enraged = ratio <= 0.5;
      if (enraged !== this.bossEnraged) {
        this.bossEnraged = enraged;
        this.bossAura.setFillStyle(enraged ? 0xdc2626 : 0x9f1239, enraged ? 0.34 : 0.24);
        this.bossAura.setStrokeStyle(2.5, enraged ? 0xf97316 : 0xfbbf24, 0.95);
        this.restoreBaseTint();
      }
      const pulse = 1 + Math.sin(this.animTime * (this.bossEnraged ? 7.5 : 4.5)) * (this.bossEnraged ? 0.15 : 0.1);
      this.bossAura.setScale(pulse);
    }

    // Ground shadow responds clearly to unit hop / fly elevation height.
    const heightDelta = offsetY - this.currentAirLift * 0.35;
    const shadowScale = Phaser.Math.Clamp(1 + heightDelta * 0.016, 0.64, 1.16);
    this.shadow.setScale(shadowScale, shadowScale);
    this.shadow.setAlpha(this.isFly ? (passingOverGround ? 0.24 : 0.32) : 0.55);
  }

  private restoreBaseTint(): void {
    if (this.destroyed || !this.bodySprite?.active) return;
    if (this.staggerTint !== null) {
      this.bodySprite.setTint(this.staggerTint);
    } else if (this.bossEnraged) {
      this.bodySprite.setTint(0xffc2b4);
    } else {
      this.bodySprite.clearTint();
    }
  }

  /** Brief visual stagger tint + wobble (e.g. from Roar / Shockwave / Stun-Push). */
  playStagger(durationMs = 360, tintHex = 0xfde047): void {
    if (this.destroyed) return;
    this.staggerMs = Math.max(this.staggerMs, durationMs);
    this.staggerTint = tintHex;
    this.restoreBaseTint();
  }

  /** Current screen coordinates of the unit's body center (for arrow/projectile targeting). */
  getImpactPosition(): { readonly x: number; readonly y: number } {
    return { x: this.root.x, y: this.root.y + this.bodyBaseY + this.currentAirLift };
  }

  /** Visual strike lunge + slash/energy burst when core emits an `attack` event for this unit. */
  playAttackBurst(): void {
    if (this.destroyed) return;
    this.attackImpulse = 1;

    this.attackFlare.setAlpha(1);
    this.attackFlare.setScale(this.side === 'player' ? 1.25 : -1.25, 1.25);
    this.scene.tweens.killTweensOf(this.attackFlare);
    this.scene.tweens.add({
      targets: this.attackFlare,
      alpha: 0,
      scaleY: 0.6,
      duration: 200,
      ease: 'Quad.easeOut',
    });

    // Crisp locomotion-matched strike arc so every attack reads unmistakably across the lane.
    const facing = this.side === 'player' ? 1 : -1;
    const startX = this.root.x + facing * (this.spriteSpec ? 26 : 16);
    const startY = this.root.y + this.bodyBaseY + this.currentAirLift;
    const slash = this.scene.add.graphics().setPosition(startX, startY).setDepth(this.root.depth + 4);
    slash.lineStyle(this.locomotion === 'two_foot' ? 3.5 : 2.8, this.elementColor, 0.95);
    slash.beginPath();
    slash.arc(0, 0, this.isBoss ? 22 : this.locomotion === 'two_foot' ? 16 : 14, -0.9, 0.9, false);
    slash.strokePath();
    slash.setScale(facing, 1);

    this.scene.tweens.add({
      targets: slash,
      x: startX + facing * (this.locomotion === 'fly' ? 28 : this.locomotion === 'four_foot' ? 20 : 16),
      y: startY + (this.locomotion === 'fly' ? 6 : 0),
      scaleX: facing * 1.45,
      scaleY: 1.35,
      alpha: 0,
      duration: 210,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (slash.active) slash.destroy();
      },
    });
  }

  /** Brief hit flash + recoil + floating damage pop when this unit takes damage. */
  playHit(damage: number): void {
    if (this.destroyed) return;
    this.hitRecoil = 1;
    if (this.bodySprite) {
      this.bodySprite.setTintFill(0xffffff);
      this.hitFlashTimer?.remove(false);
      this.hitFlashTimer = this.scene.time.delayedCall(95, () => {
        this.hitFlashTimer = null;
        this.restoreBaseTint();
      });
    } else {
      this.hitOverlay.setAlpha(0.8);
      this.scene.tweens.killTweensOf(this.hitOverlay);
      this.scene.tweens.add({
        targets: this.hitOverlay,
        alpha: 0,
        duration: 140,
        ease: 'Quad.easeOut',
      });
    }

    const popText = this.scene.add
      .text(this.root.x, this.root.y + this.bodyBaseY + this.currentAirLift - 18, `-${damage}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: this.isBoss ? '14px' : '12px',
        fontStyle: 'bold',
        color: this.side === 'enemy' ? '#fde047' : '#fda4af',
        stroke: '#090d14',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(260);

    popUp(this.scene, popText, {
      durationMs: 180,
      fromScale: 0.45,
      toScale: 1,
      liftY: 8,
      onComplete: () => {
        if (!popText.active) return;
        this.scene.tweens.add({
          targets: popText,
          y: popText.y - 16,
          alpha: 0,
          duration: 280,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (popText.active) popText.destroy();
          },
        });
      },
    });
  }

  /** Removes the unit view, optionally with a locomotion-matched defeat burst. */
  destroy(died = false): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.hitFlashTimer?.remove(false);
    this.hitFlashTimer = null;
    this.scene.tweens.killTweensOf(this.bodyContainer);
    this.scene.tweens.killTweensOf(this.attackFlare);
    this.scene.tweens.killTweensOf(this.hitOverlay);

    if (!died) {
      this.root.destroy();
      return;
    }

    const burstX = this.root.x;
    const burstY = this.root.y + this.bodyBaseY + this.currentAirLift;
    const facing = this.side === 'player' ? 1 : -1;
    const burstColor = this.isBoss ? 0xfbbf24 : SIDE_PALETTES[this.side].primary;

    // Knockback dissolve ghost for custom sprites so defeats read clearly by locomotion.
    if (this.bodySprite && this.spriteSpec) {
      const ghost = this.scene.add
        .image(burstX, burstY + (this.spriteSpec.offsetY ?? 0), this.bodySprite.texture.key)
        .setScale(facing * this.spriteBaseScale * this.baseScale, this.spriteBaseScale * this.baseScale)
        .setTint(0xfca5a5)
        .setDepth(this.root.depth + 2);
      this.scene.tweens.add({
        targets: ghost,
        x: burstX - facing * (this.locomotion === 'fly' ? 18 : 24),
        y: ghost.y + (this.locomotion === 'fly' ? 22 : -10),
        rotation: -facing * (this.locomotion === 'fly' ? 0.65 : 0.42),
        alpha: 0,
        scaleX: facing * this.spriteBaseScale * this.baseScale * 0.6,
        scaleY: this.spriteBaseScale * this.baseScale * 0.6,
        duration: this.isBoss ? 440 : 260,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ghost.active) ghost.destroy();
        },
      });
    }

    const ring = this.scene.add
      .circle(burstX, burstY, this.isBoss ? 15 : 9, burstColor, 0.35)
      .setStrokeStyle(2, burstColor, 0.9)
      .setDepth(this.root.depth + 3);

    this.scene.tweens.add({
      targets: ring,
      scaleX: this.isBoss ? 3.4 : 2.2,
      scaleY: this.isBoss ? 3.4 : 2.2,
      alpha: 0,
      duration: this.isBoss ? 400 : 230,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (ring.active) ring.destroy();
      },
    });

    if (this.isBoss) {
      const outerRing = this.scene.add
        .circle(burstX, burstY, 18, 0xf43f5e, 0)
        .setStrokeStyle(3, 0xfef08a, 0.95)
        .setDepth(this.root.depth + 4);
      this.scene.tweens.add({
        targets: outerRing,
        scale: 4.5,
        alpha: 0,
        duration: 500,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (outerRing.active) outerRing.destroy();
        },
      });
    }

    this.root.destroy();
  }
}
