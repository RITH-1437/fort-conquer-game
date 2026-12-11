import Phaser from 'phaser';
import type { FusionRecipe, MonsterDef, MonsterId } from '@core/types.ts';
import { matchRecipe, type IngredientTriple } from '@data/fusion/matcher.ts';
import { FUSION_RECIPES } from '@data/fusion/recipes.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { elementColor } from '@data/monsters/elements.ts';
import { preloadMonsterSprites } from '@rendering/entities/index.ts';
import { playFusionReveal } from '@rendering/vfx/index.ts';
import { addPortrait } from '@ui/common/portrait.ts';
import { monsterStats } from '@ui/lab/monsterStats.ts';
import {
  MAX_HYBRID_TIER,
  fuse,
  fuseBlock,
  hybridTier,
  loadProfile,
  mixesMovement,
  movementOf,
  ownedCount,
  saveProfile,
  scaleForTier,
  tierScale,
  type PlayerProfile,
} from '@ui/profile/profile.ts';

/**
 * Monster Lab: pick 3 beasts in any order to build a hybrid. Fusing a hybrid
 * you already own upgrades it one tier (★). Ingredients are consumed only on
 * a successful fusion. Progress is saved to the player profile.
 */

const FONT = 'system-ui, "Segoe UI", sans-serif';
const C = {
  bg: 0x0b1018,
  panel: 0x101a27,
  panelLine: 0x24344a,
  slot: 0x16212f,
  text: '#e8eef5',
  muted: '#8aa0b8',
  good: '#6ee7b7',
  bad: '#fca5a5',
  gold: '#fcd34d',
  head: '#fde047',
  body: '#38bdf8',
  limbs: '#34d399',
} as const;

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);

export class LabScene extends Phaser.Scene {
  private profile!: PlayerProfile;
  private picks: MonsterId[] = [];
  private dynamic!: Phaser.GameObjects.Container;
  private tip?: Phaser.GameObjects.Container;
  private message = '';
  private busy = false;

  constructor() {
    super('lab');
  }

  preload(): void {
    preloadMonsterSprites(this);
  }

  /** A monster picture added to the redrawn layer. */
  private portrait(x: number, y: number, id: MonsterId, maxW: number, maxH: number, alpha = 1): void {
    this.dynamic.add(addPortrait(this, x, y, id, this.def(id), maxW, maxH).setAlpha(alpha));
  }

  create(): void {
    this.profile = loadProfile();
    this.picks = [];
    this.message = 'Pick 3 beasts, or choose a recipe from the book.';
    this.busy = false;
    this.cameras.main.fadeIn(250, 11, 16, 24);

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);
    this.add
      .text(width / 2, 36, 'MONSTER LAB', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: C.text })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 70, 'Fuse 3 beasts into a hybrid · fuse it again to upgrade ★', {
        fontFamily: FONT,
        fontSize: '16px',
        color: C.muted,
      })
      .setOrigin(0.5);

    this.button(90, 36, 130, 40, '← HOME', 0x1e293b, () => this.goHome());
    this.input.keyboard?.on('keydown-ESC', () => this.goHome());

    this.panel(30, 100, 400, 590, 'YOUR BEASTS');
    this.panel(450, 100, 380, 590, 'FUSION');
    this.panel(850, 100, 400, 590, 'RECIPE BOOK');

    this.dynamic = this.add.container(0, 0);
    this.refresh();
  }

  // ---------------------------------------------------------------------------
  // Layout helpers
  // ---------------------------------------------------------------------------

  private panel(x: number, y: number, w: number, h: number, title: string): void {
    this.add.rectangle(x + w / 2, y + h / 2, w, h, C.panel).setStrokeStyle(1, C.panelLine);
    this.add.text(x + 16, y + 12, title, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: C.gold });
  }

  private button(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    color: number,
    onClick: () => void,
    enabled = true,
    parent?: Phaser.GameObjects.Container,
  ): void {
    const bg = this.add.rectangle(x, y, w, h, enabled ? color : 0x1f2733).setStrokeStyle(1, 0x3b4b63);
    const text = this.add
      .text(x, y, label, {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: enabled ? '#ffffff' : '#5b6b80',
      })
      .setOrigin(0.5);
    parent?.add([bg, text]);
    if (!enabled) return;
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setAlpha(0.8));
    bg.on('pointerout', () => bg.setAlpha(1));
    bg.on('pointerdown', onClick);
  }

  private text(x: number, y: number, value: string, color: string = C.text, size = 15, bold = false) {
    const t = this.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });
    this.dynamic.add(t);
    return t;
  }

  private def(id: MonsterId): MonsterDef | undefined {
    return MONSTER_CATALOG[id];
  }

  private nameOf(id: MonsterId): string {
    return this.def(id)?.name ?? id;
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** How many of `id` are still free to place in a slot. */
  private available(id: MonsterId): number {
    return ownedCount(this.profile, id) - this.picks.filter((p) => p === id).length;
  }

  private addPick(id: MonsterId): void {
    if (this.busy) return;
    if (this.picks.length >= 3) {
      this.message = 'All 3 slots are full. Click a slot to remove a beast.';
    } else if (this.available(id) <= 0) {
      this.message = `No ${this.nameOf(id)} left. Win battles to earn more.`;
    } else if (this.picks.length > 0 && movementOf(id) !== movementOf(this.picks[0]!)) {
      const type = (movementOf(this.picks[0]!) ?? 'walk').toUpperCase();
      this.message = `${type} fusion: pick ${type} beasts only. Clear to switch.`;
    } else {
      this.picks.push(id);
      this.message = '';
    }
    this.refresh();
  }

  private removePick(index: number): void {
    if (this.busy) return;
    this.picks.splice(index, 1);
    this.message = '';
    this.refresh();
  }

  private loadRecipe(recipe: FusionRecipe): void {
    if (this.busy) return;
    this.picks = [...recipe.ingredients];
    this.message = '';
    this.refresh();
  }

  private currentRecipe(): FusionRecipe | null {
    if (this.picks.length !== 3) return null;
    // Same beast may repeat; matching ignores order.
    return matchRecipe(FUSION_RECIPES, this.picks as unknown as IngredientTriple);
  }

  private doFuse(): void {
    const recipe = this.currentRecipe();
    if (!recipe || this.busy || fuseBlock(this.profile, recipe)) return;

    const before = hybridTier(this.profile, recipe.result);
    this.profile = fuse(this.profile, recipe);
    saveProfile(this.profile);
    const after = hybridTier(this.profile, recipe.result);
    this.message =
      before === 0
        ? `${this.nameOf(recipe.result)} unlocked! It joins your battle deck.`
        : `${this.nameOf(recipe.result)} upgraded to ★${after}!`;
    this.picks = [];
    this.busy = true;
    this.refresh();

    playFusionReveal(this, recipe, MONSTER_CATALOG, {
      autoDismissMs: 2600,
      onComplete: () => {
        this.busy = false;
        this.refresh();
      },
    });
  }

  private goHome(): void {
    if (this.busy) return;
    this.scene.start('home');
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  private refresh(): void {
    this.hideTip();
    this.dynamic.removeAll(true);
    this.drawBeasts();
    this.drawFusion();
    this.drawRecipes();
  }

  private drawBeasts(): void {
    BASE_MONSTERS.forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 46 + col * 190;
      const y = 150 + row * 170;
      const have = this.available(m.id);

      const card = this.add
        .rectangle(x + 87, y + 75, 174, 150, C.slot)
        .setStrokeStyle(2, hex(elementColor(m.element)), have > 0 ? 0.9 : 0.25);
      this.dynamic.add(card);
      this.dynamic.add(this.add.rectangle(x + 87, y + 6, 174, 10, hex(elementColor(m.element)), have > 0 ? 0.9 : 0.3));

      this.portrait(x + 87, y + 38, m.id, 150, 46, have > 0 ? 1 : 0.35);
      this.text(x + 87, y + 62, m.name, have > 0 ? C.text : C.muted, 13, true).setOrigin(0.5, 0);
      const st = monsterStats(m);
      const rows: readonly [string, string | number, string, string | number][] = [
        ['HP', st.durability, 'DMG', st.damage],
        [m.movement === 'fly' ? 'FLY' : 'WALK', st.speed, 'ATK', `${st.attackSpeed}/s`],
        ['FORT', st.fortDamage, 'RNG', st.range],
      ];
      rows.forEach(([a, av, b, bv], k) => {
        const ry = y + 80 + k * 16;
        this.text(x + 12, ry, a, C.muted, 11);
        this.text(x + 82, ry, String(av), C.text, 12, true).setOrigin(1, 0);
        this.text(x + 96, ry, b, C.muted, 11);
        this.text(x + 162, ry, String(bv), C.text, 12, true).setOrigin(1, 0);
      });
      this.text(x + 12, y + 130, `cost ${st.cost}`, C.gold, 12, true);
      this.text(x + 162, y + 128, `× ${have}`, have > 0 ? C.good : C.bad, 14, true).setOrigin(1, 0);

      card.setInteractive({ useHandCursor: have > 0 });
      card.on('pointerover', () => this.showTip(m, 440, y - 10));
      card.on('pointerout', () => this.hideTip());
      if (have > 0) card.on('pointerdown', () => this.addPick(m.id));
    });
  }

  private drawFusion(): void {
    const recipe = this.currentRecipe();
    const full = this.picks.length === 3;

    // Slots.
    for (let i = 0; i < 3; i++) {
      const x = 520 + i * 120;
      const y = 200;
      const id = this.picks[i];
      const part = recipe && id ? (Object.entries(recipe.anatomy).find(([, v]) => v === id)?.[0] as 'head' | 'body' | 'limbs' | undefined) : undefined;
      const partColor = part ? C[part] : '#3b4b63';
      const slot = this.add.rectangle(x, y, 100, 100, C.slot).setStrokeStyle(2, hex(partColor));
      this.dynamic.add(slot);
      if (id) {
        this.portrait(x, y - 10, id, 90, 58);
        this.text(x, y + 26, this.nameOf(id).split(' ').pop() ?? id, C.text, 13, true).setOrigin(0.5, 0);
        if (part) this.text(x, y - 66, part.toUpperCase(), partColor, 13, true).setOrigin(0.5, 0);
        slot.setInteractive({ useHandCursor: true });
        slot.on('pointerdown', () => this.removePick(i));
      } else {
        this.text(x, y - 10, `SLOT ${i + 1}`, C.muted, 14).setOrigin(0.5, 0);
      }
    }
    const kind = this.picks.length > 0 ? (movementOf(this.picks[0]!) ?? 'walk').toUpperCase() : null;
    this.text(
      640,
      262,
      kind ? `${kind} fusion · same type only · click a slot to remove` : 'All WALK or all FLY · order does not matter · repeats OK',
      kind ? C.gold : C.muted,
      12,
    ).setOrigin(0.5, 0);

    // Preview.
    let y = 300;
    if (recipe) {
      const result = this.def(recipe.result);
      const tier = hybridTier(this.profile, recipe.result);
      const block = fuseBlock(this.profile, recipe);
      const tierLabel =
        tier === 0 ? 'NEW HYBRID' : tier >= MAX_HYBRID_TIER ? `★${tier} · MAX TIER` : `UPGRADE ★${tier} → ★${tier + 1}`;

      // The new monster these three make (slots above show which gives HEAD / BODY / LIMBS).
      this.portrait(640, y + 42, recipe.result, 230, 88, tier === 0 ? 0.92 : 1);
      this.text(640, y + 92, result?.name ?? recipe.result, C.gold, 22, true).setOrigin(0.5, 0);
      this.text(640, y + 120, tierLabel, tier === 0 ? C.good : C.text, 14, true).setOrigin(0.5, 0);
      y += 140;

      if (result) {
        // Stats at the current tier; upgrades show "now → next" for the stats a ★ raises.
        const st = monsterStats(result);
        const now = tierScale(Math.max(1, tier));
        const next = tierScale(Math.min(MAX_HYBRID_TIER, tier + 1));
        const arrow = tier > 0 && tier < MAX_HYBRID_TIER;
        const scaled = (base: number, k: 'hp' | 'damage'): string => {
          const a = Math.round(base * now[k]);
          const b = Math.round(base * next[k]);
          return arrow ? `${a} → ${b}` : String(tier === 0 ? b : a);
        };
        this.text(480, y, `${result.movement.toUpperCase()} · cost ${st.cost} · ${result.skill?.name ?? 'no skill'}`, C.muted, 13);
        y += 22;
        const rows: readonly [string, string, string, string][] = [
          ['Durability', scaled(st.durability, 'hp'), 'Damage', scaled(st.damage, 'damage')],
          [result.movement === 'fly' ? 'Fly speed' : 'Walk speed', String(st.speed), 'Attack', `${st.attackSpeed}/s`],
          ['Fort dmg', scaled(st.fortDamage, 'damage'), 'Range', String(st.range)],
        ];
        rows.forEach(([a, av, b, bv]) => {
          this.text(480, y, a, C.muted, 13);
          this.text(632, y, av, C.text, 14, true).setOrigin(1, 0);
          this.text(652, y, b, C.muted, 13);
          this.text(808, y, bv, C.text, 14, true).setOrigin(1, 0);
          y += 22;
        });
      }

      const enabled = !block && !this.busy;
      const label = tier === 0 ? 'FUSE' : 'UPGRADE ★';
      this.button(600, 610, 200, 52, label, 0x15803d, () => this.doFuse(), enabled, this.dynamic);
      if (block === 'missing-ingredients') this.message ||= 'You do not own enough of these beasts.';
      if (block === 'max-tier') this.message ||= 'This hybrid is already at max tier.';
      if (block === 'mixed-movement') this.message ||= 'This recipe mixes WALK and FLY beasts, which is not allowed.';
    } else if (full && mixesMovement(this.picks)) {
      this.text(640, y + 40, 'Fusion needs 3 beasts of the same type:\nall WALK or all FLY.', C.bad, 16).setOrigin(0.5, 0).setAlign('center');
    } else if (full) {
      this.text(640, y + 40, 'These 3 beasts do not fuse.\nTry a recipe from the book →', C.bad, 16).setOrigin(0.5, 0).setAlign('center');
    }

    if (this.picks.length > 0) this.button(760, 610, 100, 52, 'CLEAR', 0x334155, () => { this.picks = []; this.message = ''; this.refresh(); }, !this.busy, this.dynamic);

    this.text(640, 655, this.message, C.muted, 14).setOrigin(0.5, 0);
  }

  /** Full stat sheet for one monster, shown while hovering its card. */
  private showTip(def: MonsterDef, x: number, y: number, tier = 1): void {
    this.hideTip();
    const st = monsterStats(scaleForTier(def, tier));
    const W = 310;
    const color = elementColor(def.element);
    const rows: readonly [string, string][] = [
      ['Durability (HP)', String(st.durability)],
      ['Damage per hit', String(st.damage)],
      ['Attack speed', `${st.attackSpeed} hits/s`],
      ['Damage per second', String(st.dps)],
      [def.movement === 'fly' ? 'Fly speed' : 'Walk speed', `${st.speed}`],
      ['Attack range', `${st.range} (${st.melee ? 'melee' : 'ranged'})`],
      ['Damage to fort', String(st.fortDamage)],
      ['Can hit', st.hits],
      ['Cost · cooldown', `${st.cost} pts · ${st.cooldown}s`],
    ];
    const skill = def.skill ? `Skill: ${def.skill.name}. ${def.skill.description}` : 'No skill';
    const H = 84 + rows.length * 22 + 54;
    const top = Math.max(10, Math.min(this.scale.height - H - 10, y));

    const c = this.add.container(x, top).setDepth(50);
    c.add(this.add.rectangle(0, 0, W, H, 0x0a0f17, 0.97).setOrigin(0).setStrokeStyle(2, hex(color)));
    c.add(this.add.rectangle(0, 0, W, 6, hex(color)).setOrigin(0));
    const t = (tx: number, ty: number, v: string, col: string, size: number, bold = false) =>
      this.add.text(tx, ty, v, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: bold ? 'bold' : 'normal', color: col });
    c.add(addPortrait(this, W - 54, 34, def.id, def, 84, 52));
    c.add(t(16, 16, def.name + (tier > 1 ? ` ★${tier}` : ''), C.text, 18, true));
    c.add(t(16, 44, `${def.type} · ${def.role} · ${def.movement.toUpperCase()} · ${def.element}`, color, 13));
    rows.forEach(([k, v], i) => {
      c.add(t(16, 76 + i * 22, k, C.muted, 14));
      c.add(t(W - 16, 76 + i * 22, v, C.text, 14, true).setOrigin(1, 0));
    });
    c.add(
      this.add.text(16, 84 + rows.length * 22, skill, {
        fontFamily: FONT,
        fontSize: '13px',
        color: def.skill ? C.gold : C.muted,
        wordWrap: { width: W - 32 },
      }),
    );
    this.tip = c;
  }

  private hideTip(): void {
    this.tip?.destroy();
    this.tip = undefined;
  }

  private drawRecipes(): void {
    FUSION_RECIPES.forEach((recipe, i) => {
      const x = 866;
      const y = 145 + i * 132;
      const tier = hybridTier(this.profile, recipe.result);
      const ready = !fuseBlock(this.profile, recipe);
      const result = this.def(recipe.result);

      const card = this.add
        .rectangle(x + 184, y + 58, 368, 120, C.slot)
        .setStrokeStyle(2, ready ? 0x15803d : 0x334155);
      this.dynamic.add(card);
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.loadRecipe(recipe));
      if (result) {
        card.on('pointerover', () => this.showTip(result, 540, y - 20, Math.max(1, tier)));
        card.on('pointerout', () => this.hideTip());
      }

      if (result) this.dynamic.add(this.add.rectangle(x + 6, y + 58, 6, 120, hex(elementColor(result.element))));
      this.text(x + 20, y + 10, result?.name ?? recipe.result, C.text, 17, true);
      this.text(
        x + 352,
        y + 12,
        tier === 0 ? 'LOCKED' : `★${tier}${tier >= MAX_HYBRID_TIER ? ' MAX' : ''}`,
        tier === 0 ? C.muted : C.gold,
        15,
        true,
      ).setOrigin(1, 0);

      // Ingredient + ingredient + ingredient = hybrid, as pictures.
      recipe.ingredients.forEach((id, j) => {
        const cx = x + 46 + j * 62;
        const have = ownedCount(this.profile, id);
        this.portrait(cx, y + 50, id, 56, 34);
        this.text(cx, y + 70, `${this.nameOf(id).split(' ').pop() ?? id} ${have}`, have > 0 ? C.good : C.bad, 11).setOrigin(0.5, 0);
        if (j < 2) this.text(cx + 31, y + 42, '+', C.muted, 14, true).setOrigin(0.5, 0);
      });
      this.text(x + 222, y + 42, '=', C.gold, 18, true).setOrigin(0.5, 0);
      this.portrait(x + 296, y + 68, recipe.result, 118, 66, tier === 0 ? 0.85 : 1);
      this.text(x + 20, y + 92, ready
          ? 'Ready — click to load'
          : fuseBlock(this.profile, recipe) === 'mixed-movement'
            ? 'Locked: mixes walk + fly'
            : tier >= MAX_HYBRID_TIER
              ? 'Max tier reached'
              : 'Need more beasts',
        ready ? C.good : fuseBlock(this.profile, recipe) === 'mixed-movement' ? C.bad : C.muted,
        12,
      );
    });

    const totalOwned = BASE_MONSTERS.reduce((n, m) => n + ownedCount(this.profile, m.id), 0);
    this.text(866, 672, `Beasts owned: ${totalOwned} · win battles to earn more`, C.muted, 13);
  }
}
