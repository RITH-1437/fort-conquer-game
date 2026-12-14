import Phaser from 'phaser';
import type { FusionRecipe, MonsterDef, MonsterId } from '@core/types.ts';
import type { IngredientTriple } from '@data/fusion/matcher.ts';
import { FUSION_RECIPES } from '@data/fusion/recipes.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { MONSTER_CATALOG } from '@data/monsters/catalog.ts';
import { elementColor } from '@data/monsters/elements.ts';
import { preloadMonsterSprites } from '@rendering/entities/index.ts';
import { assignPartsBySlot, playFusionReveal, showChangelogCard, showErrorPopupCard, showMonsterIntro } from '@rendering/vfx/index.ts';
import { addPortrait } from '@ui/common/portrait.ts';
import { addMonsterCard } from '@ui/common/monsterCard.ts';
import { addPager, pageCount } from '@ui/common/pager.ts';
import { monsterStats } from '@ui/lab/monsterStats.ts';
import {
  MAX_BEAST_STAR,
  MAX_HYBRID_TIER,
  SAME_STAR_MIN_TIER,
  applyLabFusion,
  fuseBlock,
  hybridCopyCount,
  hybridCopyKey,
  hybridTier,
  isEvolvedBeastId,
  isHybridCopyId,
  isHybridId,
  loadProfile,
  mixesMovement,
  movementOf,
  ownedCount,
  parseBeastKey,
  parseHybridCopyKey,
  resolveLabFusion,
  resolveMonsterDef,
  saveProfile,
  scaleForTier,
  tierScale,
  tieredCatalog,
  type LabFusionResolution,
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
  private beastPage = 0;
  private recipePage = 0;
  private dynamic!: Phaser.GameObjects.Container;
  private tip?: Phaser.GameObjects.Container;
  private message = '';
  private busy = false;
  private changelogOpen = false;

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
    this.changelogOpen = false;
    this.cameras.main.fadeIn(250, 11, 16, 24);

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);
    this.add
      .text(width / 2, 36, 'MONSTER LAB', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: C.text })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 70, 'A+A+A → A★2 · A★2 fuses again with A or B+C (2-foot, 4-foot & fly)', {
        fontFamily: FONT,
        fontSize: '16px',
        color: C.muted,
      })
      .setOrigin(0.5);

    this.button(90, 36, 130, 40, '← HOME', 0x1e293b, () => this.goHome());
    this.button(222, 36, 114, 40, 'UPDATES', 0x0c4a6e, () => {
      if (this.busy || this.changelogOpen) return;
      this.changelogOpen = true;
      showChangelogCard(this, () => {
        this.changelogOpen = false;
      });
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.changelogOpen) this.goHome();
    });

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
    return resolveMonsterDef(id, MONSTER_CATALOG);
  }

  private nameOf(id: MonsterId): string {
    return this.def(id)?.name ?? id;
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** How many of `id` are still free to place in a slot (clamped at 0 even when previewing recipes). */
  private available(id: MonsterId): number {
    return Math.max(0, ownedCount(this.profile, id) - this.picks.filter((p) => p === id).length);
  }

  /**
   * Assigns `head` / `body` / `limbs` badges to the 3 picked slots without
   * duplicating labels when a recipe uses the same beast twice (e.g. Tiger + Tiger + Dog).
   */
  private assignPickParts(recipe: FusionRecipe): readonly (readonly ('head' | 'body' | 'limbs')[])[] {
    const result: ('head' | 'body' | 'limbs')[][] = [[], [], []];
    const entries: readonly ['head' | 'body' | 'limbs', MonsterId][] = [
      ['head', recipe.anatomy.head],
      ['body', recipe.anatomy.body],
      ['limbs', recipe.anatomy.limbs],
    ];
    for (const [part, ingredientId] of entries) {
      let idx = this.picks.findIndex((id, i) => parseBeastKey(id).baseId === ingredientId && result[i]!.length === 0);
      if (idx === -1) idx = this.picks.findIndex((id) => parseBeastKey(id).baseId === ingredientId);
      if (idx >= 0 && idx < 3) result[idx]!.push(part);
    }
    return result.every((parts) => parts.length === 0) ? assignPartsBySlot(recipe) : result;
  }

  /** Human-readable summary of missing beasts for the current 3 picks. */
  private missingPicksText(): string {
    const need = new Map<MonsterId, number>();
    for (const id of this.picks) need.set(id, (need.get(id) ?? 0) + 1);
    const missing: string[] = [];
    for (const [id, count] of need) {
      const short = count - ownedCount(this.profile, id);
      if (short > 0) missing.push(`${short}× ${this.nameOf(id)}`);
    }
    return missing.join(', ');
  }

  private highStarOf(id: MonsterId): { readonly hybridId: MonsterId; readonly star: number } | null {
    const copy = parseHybridCopyKey(id);
    if (copy) return copy;
    if (isHybridId(id)) {
      const t = hybridTier(this.profile, id);
      if (t >= SAME_STAR_MIN_TIER) return { hybridId: id, star: t };
    }
    return null;
  }

  private addPick(id: MonsterId): void {
    if (this.busy) return;
    const high = this.highStarOf(id);
    if (high && high.star >= MAX_HYBRID_TIER) {
      showErrorPopupCard(
        this,
        `${this.nameOf(id)} is ★${MAX_HYBRID_TIER} MAX`,
        '10-star hybrids have reached maximum power and cannot be fused again.',
        { tag: `★${MAX_HYBRID_TIER} MAX` },
      );
      return;
    }
    if (this.picks.length >= 3) {
      showErrorPopupCard(this, 'All 3 slots are full', 'Click a slot to remove a beast.', { tag: 'LAB' });
      return;
    } else if (this.available(id) <= 0) {
      showErrorPopupCard(this, `No ${this.nameOf(id)} left`, 'Win battles, buy copies, or forge more ★5 copies.', { tag: 'LAB' });
      return;
    } else if (this.picks.length > 0 && movementOf(id) !== movementOf(this.picks[0]!)) {
      const type = (movementOf(this.picks[0]!) ?? 'walk').toUpperCase();
      showErrorPopupCard(this, `${type} fusion only`, `Pick ${type} beasts only. Press CLEAR to switch.`, { tag: 'SAME TYPE RULE' });
      return;
    } else if (this.picks.length > 0) {
      const firstHigh = this.highStarOf(this.picks[0]!);
      if (
        (firstHigh && (!high || high.hybridId !== firstHigh.hybridId || high.star !== firstHigh.star)) ||
        (!firstHigh && high)
      ) {
        showErrorPopupCard(
          this,
          'Same star only (★5+)',
          'From ★5 onward, only 3 identical same-star hybrids can fuse (e.g. A★5 + A★5 + A★5 → A★6).',
          { tag: 'SAME STAR RULE' },
        );
        return;
      }
      this.picks.push(id);
      this.message = '';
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

  private currentResolution(checkOwnership = false): LabFusionResolution | null {
    if (this.picks.length !== 3) return null;
    return resolveLabFusion(
      this.profile,
      this.picks as unknown as IngredientTriple,
      FUSION_RECIPES,
      checkOwnership,
    );
  }

  private doFuse(): void {
    if (this.busy) return;
    if (this.picks.length < 3) {
      showErrorPopupCard(this, 'Pick 3 beasts', 'Fill all 3 fusion slots before fusing.', { tag: 'LAB' });
      return;
    }
    const picks = this.picks as unknown as IngredientTriple;
    const res = resolveLabFusion(this.profile, picks, FUSION_RECIPES, true);
    if (!res.ok) {
      if (res.reason === 'mixed-movement') {
        showErrorPopupCard(this, 'Same type only', 'Fusion needs 3 WALK beasts or 3 FLY beasts. Press CLEAR to switch.', {
          tag: 'SAME TYPE RULE',
        });
      } else if (res.reason === 'missing-ingredients') {
        showErrorPopupCard(this, 'Missing ingredients', `Need ${this.missingPicksText()}. Win battles or buy them in the Store.`, {
          tag: 'LAB',
        });
      } else if (res.reason === 'same-star-only') {
        showErrorPopupCard(
          this,
          'Same star only (★5+)',
          'From ★5 onward, only 3 identical same-star hybrids can upgrade (e.g. A★5 + A★5 + A★5 → A★6).',
          { tag: 'SAME STAR RULE' },
        );
      } else if (res.reason === 'max-tier') {
        showErrorPopupCard(
          this,
          'Max tier reached',
          `This fusion is already at ★${MAX_HYBRID_TIER} MAX and cannot be fused again.`,
          { tag: `★${MAX_HYBRID_TIER} MAX` },
        );
      } else {
        showErrorPopupCard(this, 'No matching recipe', 'Try 3 of the same beast (A+A+A → A★2) or pick a combo from the Recipe Book.', {
          tag: 'LAB',
        });
      }
      return;
    }

    const beforeHybrid = res.kind === 'hybrid' ? hybridTier(this.profile, res.recipe.result) : 0;
    this.profile = applyLabFusion(this.profile, picks, FUSION_RECIPES);
    saveProfile(this.profile);

    const revealCatalog = tieredCatalog(this.profile, MONSTER_CATALOG);
    const revealRecipe: FusionRecipe =
      res.kind === 'evolve'
        ? {
            id: res.resultId,
            ingredients: picks,
            result: res.resultId,
            anatomy: { head: res.baseId, body: res.baseId, limbs: res.baseId },
          }
        : {
            ...res.recipe,
            ingredients: picks,
          };
    const revealTier = (res.kind === 'evolve' ? res.resultStar : res.nextTier) as number;

    this.message =
      res.kind === 'evolve'
        ? `Star Evolution! ${this.nameOf(res.resultId)} joins your storage & can fuse again!`
        : res.sameStarAscend
          ? `Same-Star Ascension! 3× ★${res.fromStar} forged ${this.nameOf(res.recipe.result)} ★${res.nextTier}!`
          : res.forgedCopyStar
            ? `Forged +1 copy of ${this.nameOf(res.recipe.result)} ★${res.forgedCopyStar} (collect 3 to ascend)!`
            : beforeHybrid === 0
              ? `3 beasts fused into ${this.nameOf(res.recipe.result)} ★${res.nextTier}!`
              : `3 beasts fused: ${this.nameOf(res.recipe.result)} upgraded to ★${res.nextTier}!`;

    this.picks = [];
    this.busy = true;
    this.refresh();

    playFusionReveal(this, revealRecipe, revealCatalog, {
      tierLevel: Math.min(MAX_HYBRID_TIER, Math.max(1, revealTier)),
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
    // 10 cards per page: 2 columns × 5 rows. Full stats are in the hover sheet.
    // High-star hybrid copy buckets (★10..★5) and ★1..★4 hybrids come first, then evolved beasts, then base beasts.
    const hybridCards: MonsterDef[] = [];
    for (const [id, tier] of Object.entries(this.profile.hybrids).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      if (tier <= 0) continue;
      if (tier < SAME_STAR_MIN_TIER) {
        const def = this.def(id);
        if (def) hybridCards.push(def);
        continue;
      }
      // Show each owned high-star copy bucket (★10 down to ★5) so players can pick 3× ★5, 3× ★6, etc.
      for (let s = MAX_HYBRID_TIER; s >= SAME_STAR_MIN_TIER; s--) {
        if (hybridCopyCount(this.profile, id, s) > 0) {
          const copyDef = this.def(hybridCopyKey(id, s));
          if (copyDef) hybridCards.push(copyDef);
        }
      }
    }
    const evolved = Object.entries(this.profile.evolvedBeasts)
      .filter(([id, count]) => count > 0 && this.def(id))
      .sort((a, b) => parseBeastKey(b[0]).star - parseBeastKey(a[0]).star || a[0].localeCompare(b[0]))
      .map(([id]) => this.def(id)!);
    const bases = [...BASE_MONSTERS].sort(
      (a, b) => Number(ownedCount(this.profile, b.id) > 0) - Number(ownedCount(this.profile, a.id) > 0) || a.cost - b.cost,
    );
    const order: MonsterDef[] = [...hybridCards, ...evolved, ...bases];
    const pages = pageCount(order.length, 10);
    this.beastPage = Math.min(this.beastPage, pages - 1);
    addPager(this, 340, 120, this.beastPage, pages, (p) => {
      this.beastPage = p;
      this.refresh();
    }, this.dynamic);
    order.slice(this.beastPage * 10, this.beastPage * 10 + 10).forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 46 + col * 190;
      const y = 140 + row * 108;
      if (m.type === 'Hybrid' || isHybridCopyId(m.id)) {
        this.drawHybridCard(m, x, y);
        return;
      }
      const have = this.available(m.id);
      const isEvo = isEvolvedBeastId(m.id);
      const evoStar = parseBeastKey(m.id).star;

      // Shared card design (battle deck, Store, Lab); evolved ★2/★3 beasts can be picked as ingredients too!
      const view = addMonsterCard(this, x + 87, y + 50, 174, 100, m, {
        footer: isEvo ? `★${evoStar} · ×${have} fuseable` : `× ${have} in Lab`,
        footerColor: have > 0 ? (isEvo ? C.gold : C.good) : C.bad,
      });
      view.setReady(have > 0);
      this.dynamic.add(view.container);
      const card = view.bg;

      card.setInteractive({ useHandCursor: have > 0 });
      card.on('pointerover', () => this.showTip(m, 440, y - 10));
      card.on('pointerout', () => this.hideTip());
      // With none left, addPick explains why in a popup.
      card.on('pointerdown', () => this.addPick(m.id));
    });
  }

  private drawFusion(): void {
    const previewRes = this.currentResolution(false);
    const ownRes = this.currentResolution(true);
    const full = this.picks.length === 3;
    const recipe = previewRes?.ok && previewRes.kind === 'hybrid' ? previewRes.recipe : null;

    const slotParts = recipe ? this.assignPickParts(recipe) : null;

    // Slots.
    for (let i = 0; i < 3; i++) {
      const x = 520 + i * 120;
      const y = 200;
      const id = this.picks[i];
      const parts = slotParts?.[i] ?? [];
      const primaryPart = parts[0];
      const neededUpToSlot = id ? this.picks.slice(0, i + 1).filter((p) => p === id).length : 0;
      const slotMissing = id ? ownedCount(this.profile, id) < neededUpToSlot : false;
      const partColor = slotMissing ? C.bad : primaryPart ? C[primaryPart] : previewRes?.ok && previewRes.kind === 'evolve' ? C.gold : '#3b4b63';
      const slot = this.add.rectangle(x, y, 100, 100, C.slot).setStrokeStyle(2, hex(partColor));
      this.dynamic.add(slot);
      if (id) {
        this.portrait(x, y - 10, id, 90, 58, slotMissing ? 0.5 : 1);
        const hCopy = parseHybridCopyKey(id);
        const { baseId, star } = hCopy
          ? { baseId: hCopy.hybridId, star: hCopy.star }
          : parseBeastKey(id);
        const baseShort = (MONSTER_CATALOG[baseId]?.name ?? baseId).split(' ').pop() ?? baseId;
        const slotLabel = star > 1 ? `${baseShort} ★${star}` : baseShort;
        this.text(x, y + 26, slotLabel, slotMissing ? C.bad : star > 1 ? C.gold : C.text, 12, true).setOrigin(0.5, 0);
        if (previewRes?.ok && previewRes.kind === 'hybrid' && previewRes.sameStarAscend) {
          this.text(x, y - 66, `★${star} COPY`, C.gold, 11, true).setOrigin(0.5, 0);
        } else if (parts.length > 0) {
          const label = parts.map((p) => p.toUpperCase()).join('+');
          this.text(x, y - 66, label, primaryPart ? C[primaryPart] : C.muted, 12, true).setOrigin(0.5, 0);
        } else if (previewRes?.ok && previewRes.kind === 'evolve') {
          this.text(x, y - 66, `★${star} COPY`, C.gold, 11, true).setOrigin(0.5, 0);
        }
        if (slotMissing) {
          this.text(x, y - 46, 'NEED', C.bad, 10, true).setOrigin(0.5, 0);
        }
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
      kind ? `${kind} fusion · A+A+A evolves ★ · A★2 fuses again!` : 'A+A+A → A★2 · A★2 + A or B+C → stronger form!',
      kind ? C.gold : C.muted,
      12,
    ).setOrigin(0.5, 0);

    // Preview.
    let y = 300;
    if (previewRes?.ok && previewRes.kind === 'evolve') {
      const result = this.def(previewRes.resultId);
      const baseDef = MONSTER_CATALOG[previewRes.baseId];
      const canFuse = Boolean(ownRes?.ok) && !this.busy;
      const tierLabel = previewRes.resultStar >= MAX_BEAST_STAR ? 'STAR EVOLUTION · ★3 MAX' : 'STAR EVOLUTION · ★2 (FUSEABLE)';

      this.portrait(640, y + 42, previewRes.resultId, 230, 88, 1);
      if (result) {
        this.button(786, y + 20, 74, 24, '▶ INTRO', 0x0c4a6e, () => showMonsterIntro(this, result), !this.busy, this.dynamic);
      }
      this.text(640, y + 92, result?.name ?? previewRes.resultId, C.gold, 22, true).setOrigin(0.5, 0);
      this.text(640, y + 120, tierLabel, C.good, 13, true).setOrigin(0.5, 0);
      y += 140;

      if (result && baseDef) {
        const stBase = monsterStats(baseDef);
        const stEvo = monsterStats(result);
        this.text(480, y, `${result.movement.toUpperCase()} · cost ${stEvo.cost} · can fuse again later!`, C.muted, 13);
        y += 22;
        const rows: readonly [string, string, string, string][] = [
          ['Durability', `${stBase.durability} → ${stEvo.durability}`, 'Damage', `${stBase.damage} → ${stEvo.damage}`],
          [result.movement === 'fly' ? 'Fly speed' : 'Walk speed', String(stEvo.speed), 'Attack', `${stEvo.attackSpeed}/s`],
          ['Fort dmg', `${stBase.fortDamage} → ${stEvo.fortDamage}`, 'Range', String(stEvo.range)],
        ];
        rows.forEach(([a, av, b, bv]) => {
          this.text(480, y, a, C.muted, 13);
          this.text(632, y, av, C.good, 13, true).setOrigin(1, 0);
          this.text(652, y, b, C.muted, 13);
          this.text(808, y, bv, C.good, 13, true).setOrigin(1, 0);
          y += 22;
        });
      }

      this.button(600, 610, 200, 52, `EVOLVE ★${previewRes.resultStar}`, canFuse ? 0x6d28d9 : 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
      if (ownRes && !ownRes.ok && ownRes.reason === 'missing-ingredients') {
        this.message ||= `Missing: ${this.missingPicksText()}`;
      }
    } else if (previewRes?.ok && previewRes.kind === 'hybrid') {
      const result = this.def(previewRes.recipe.result);
      const tier = hybridTier(this.profile, previewRes.recipe.result);
      const canFuse = Boolean(ownRes?.ok) && !this.busy;
      const bonusNote = previewRes.tierGain > 1 ? ` (+${previewRes.tierGain - 1} ★ BONUS!)` : '';
      const tierLabel = previewRes.sameStarAscend
        ? `SAME-STAR ASCENSION · 3× ★${previewRes.fromStar} → ★${previewRes.nextTier}`
        : previewRes.forgedCopyStar
          ? `FORGE +1 ★${previewRes.forgedCopyStar} COPY (3× ★${previewRes.forgedCopyStar} → ★${previewRes.forgedCopyStar + 1})`
          : tier === 0
            ? `NEW HYBRID · ★${previewRes.nextTier}${bonusNote}`
            : `UPGRADE ★${tier} → ★${previewRes.nextTier}${bonusNote}`;

      // The new monster these three make (slots above show which gives HEAD / BODY / LIMBS).
      this.portrait(640, y + 42, previewRes.recipe.result, 230, 88, tier === 0 ? 0.92 : 1);
      if (result) {
        this.button(786, y + 20, 74, 24, '▶ INTRO', 0x0c4a6e, () => showMonsterIntro(this, result), !this.busy, this.dynamic);
      }
      this.text(640, y + 92, result?.name ?? previewRes.recipe.result, C.gold, 22, true).setOrigin(0.5, 0);
      this.text(640, y + 120, tierLabel, previewRes.tierGain > 1 ? C.gold : tier === 0 ? C.good : C.text, 14, true).setOrigin(0.5, 0);
      y += 140;

      if (result) {
        const st = monsterStats(result);
        const now = tierScale(Math.max(1, tier));
        const next = tierScale(previewRes.nextTier);
        const arrow = tier > 0 && previewRes.nextTier > tier;
        const scaled = (base: number, k: 'hp' | 'damage'): string => {
          const a = Math.round(base * now[k]);
          const b = Math.round(base * next[k]);
          return arrow ? `${a} → ${b}` : String(b);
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

      const label = previewRes.sameStarAscend
        ? `ASCEND ★${previewRes.nextTier}`
        : previewRes.forgedCopyStar
          ? `FORGE ★${previewRes.forgedCopyStar} COPY`
          : tier === 0
            ? 'FUSE'
            : 'UPGRADE ★';
      this.button(600, 610, 200, 52, label, canFuse ? (previewRes.sameStarAscend ? 0x7c3aed : 0x15803d) : 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
      if (ownRes && !ownRes.ok && ownRes.reason === 'missing-ingredients') {
        this.message ||= `Missing: ${this.missingPicksText()}`;
      }
    } else if (full && previewRes && !previewRes.ok && previewRes.reason === 'same-star-only') {
      this.text(640, y + 40, 'From ★5 onward, only 3 identical same-star\nhybrids can fuse (e.g. A★5 + A★5 + A★5 → A★6).', C.gold, 15, true).setOrigin(0.5, 0).setAlign('center');
      this.button(600, 610, 200, 52, 'SAME ★ ONLY', 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
    } else if (full && previewRes && !previewRes.ok && previewRes.reason === 'max-tier') {
      this.text(640, y + 40, `Already at ★${MAX_HYBRID_TIER} MAX tier.`, C.gold, 16, true).setOrigin(0.5, 0);
      this.button(600, 610, 200, 52, 'MAX ★', 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
    } else if (full && mixesMovement(this.picks)) {
      this.text(640, y + 40, 'Fusion needs 3 beasts of the same type:\nall WALK or all FLY.', C.bad, 16).setOrigin(0.5, 0).setAlign('center');
      this.button(600, 610, 200, 52, 'FUSE', 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
    } else if (full) {
      this.text(640, y + 40, 'No recipe for these 3 beasts.\nTry A+A+A (★2) or a combo from the book →', C.bad, 16).setOrigin(0.5, 0).setAlign('center');
      this.button(600, 610, 200, 52, 'FUSE', 0x334155, () => this.doFuse(), !this.busy, this.dynamic);
    }

    if (this.picks.length > 0) this.button(760, 610, 100, 52, 'CLEAR', 0x334155, () => { this.picks = []; this.message = ''; this.refresh(); }, !this.busy, this.dynamic);

    this.text(640, 655, this.message, C.muted, 14).setOrigin(0.5, 0);
  }

  /** Full stat sheet for one monster, shown while hovering its card. */
  /** A fused hybrid you own: ★1–★4 can fuse freely; ★5–★9 require 3× identical same-star copies; ★10 MAX is locked. */
  private drawHybridCard(m: MonsterDef, x: number, y: number): void {
    const copy = parseHybridCopyKey(m.id);
    const baseHybridId = copy ? copy.hybridId : m.id;
    const baseDef = MONSTER_CATALOG[baseHybridId] ?? m;
    const tier = copy ? copy.star : hybridTier(this.profile, m.id);
    const isMaxed = tier >= MAX_HYBRID_TIER;
    const have = this.available(m.id);
    const totalCopies = copy ? hybridCopyCount(this.profile, baseHybridId, tier) : 1;
    const scaled = scaleForTier(baseDef, tier);
    const footer = isMaxed
      ? `★${tier} MAX · LOCKED`
      : tier >= SAME_STAR_MIN_TIER
        ? have > 0
          ? `★${tier} · ×${have} (${totalCopies >= 3 ? `3→★${tier + 1}` : 'need 3'})`
          : `★${tier} · in slot`
        : have > 0
          ? `★${tier} · click to fuse`
          : `★${tier} · in slot`;
    const view = addMonsterCard(this, x + 87, y + 50, 174, 100, scaled, {
      footer,
      footerColor: isMaxed ? '#fef08a' : have > 0 ? C.gold : C.muted,
    });
    view.setReady(!isMaxed && have > 0);
    this.dynamic.add(view.container);
    const card = view.bg;
    card.setInteractive({ useHandCursor: !isMaxed && have > 0 });
    card.on('pointerover', () => this.showTip(baseDef, 440, y - 10, tier));
    card.on('pointerout', () => this.hideTip());
    card.on('pointerdown', () => this.addPick(m.id));
  }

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
    // Compact cards: beast + beast + beast = hybrid, as pictures. Hover for the hybrid's stats.
    const rpages = pageCount(FUSION_RECIPES.length, 6);
    this.recipePage = Math.min(this.recipePage, rpages - 1);
    addPager(this, 1160, 120, this.recipePage, rpages, (p) => {
      this.recipePage = p;
      this.refresh();
    }, this.dynamic);
    FUSION_RECIPES.slice(this.recipePage * 6, this.recipePage * 6 + 6).forEach((recipe, i) => {
      const x = 866;
      const y = 140 + i * 90;
      const tier = hybridTier(this.profile, recipe.result);
      const block = fuseBlock(this.profile, recipe);
      const result = this.def(recipe.result);

      const card = this.add
        .rectangle(x + 184, y + 42, 368, 84, C.slot)
        .setStrokeStyle(2, block === null ? 0x15803d : 0x334155);
      this.dynamic.add(card);
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.loadRecipe(recipe));
      if (result) {
        card.on('pointerover', () => this.showTip(result, 540, y - 40, Math.max(1, tier)));
        card.on('pointerout', () => this.hideTip());
        this.dynamic.add(this.add.rectangle(x + 4, y + 42, 5, 84, hex(elementColor(result.element))));
      }
      this.text(x + 16, y + 6, result?.name ?? recipe.result, C.text, 14, true);
      const status =
        tier >= MAX_HYBRID_TIER ? `★${tier} MAX` : tier > 0 ? `★${tier}` : block === null ? 'READY' : block === 'mixed-movement' ? 'LOCKED' : 'NEW';
      this.text(x + 356, y + 7, status, tier > 0 ? C.gold : block === null ? C.good : C.muted, 12, true).setOrigin(1, 0);

      recipe.ingredients.forEach((id, j) => {
        const cx = x + 40 + j * 58;
        const have = ownedCount(this.profile, id);
        this.portrait(cx, y + 46, id, 50, 30);
        this.text(cx, y + 64, `${this.nameOf(id).split(' ').pop() ?? id} ${have}`, have > 0 ? C.good : C.bad, 10).setOrigin(0.5, 0);
        if (j < 2) this.text(cx + 29, y + 38, '+', C.muted, 12, true).setOrigin(0.5, 0);
      });
      this.text(x + 204, y + 36, '=', C.gold, 16, true).setOrigin(0.5, 0);
      this.portrait(x + 292, y + 50, recipe.result, 112, 50, tier === 0 ? 0.85 : 1);
    });
  }

}
