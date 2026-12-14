import Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { storeUnlockStage } from '@data/monsters/unlocks.ts';
import { stageLabel } from '@core/waves/worlds.ts';
import {
  ensureFortTexture,
  hasHeroRankSprite,
  heroRankTextureKey,
  preloadHeroSprites,
  preloadMonsterSprites,
} from '@rendering/entities/index.ts';
import { addMonsterCard } from '@ui/common/monsterCard.ts';
import { addPager, pageCount } from '@ui/common/pager.ts';
import { showMonsterDetailModal } from '@ui/store/MonsterDetailModal.ts';
import {
  playStorageUpgradeVfx,
  showArcherHeroIntro,
  showChangelogCard,
  showMonsterIntro,
  showNotEnoughCoinsPopup,
  showStorageFullPopup,
  showSuccessPopupCard,
  showWizardHeroIntro,
} from '@rendering/vfx/index.ts';
import {
  activeHeroKindOf,
  beastBlock,
  beastPrice,
  buyBeast,
  buyFort,
  buyGenerator,
  buyHeroUpgrade,
  buyWizard,
  canSellBeast,
  equipHero,
  fortBlock,
  fortHpFor,
  fortHpOf,
  fortPrice,
  MAX_FORT_LEVEL,
  MAX_HERO_LEVEL,
  MAX_WIZARD_LEVEL,
  HERO_RANKS,
  WIZARD_RANKS,
  WIZARD_UNLOCK_COST,
  heroBlock,
  heroPrice,
  heroRankFor,
  heroRankOf,
  isWizardUnlocked,
  wizardBlock,
  wizardPrice,
  wizardRankFor,
  wizardRankOf,
  generatorBlock,
  generatorPrice,
  generatorRateOf,
  isUnlocked,
  loadProfile,
  ownedCount,
  saveProfile,
  sellBeast,
  sellBeastPrice,
  storageCapacity,
  storageFor,
  totalOwnedBeasts,
  type PlayerProfile,
} from '@ui/profile/profile.ts';
import { GENERATOR_RATES, MAX_GENERATOR_LEVEL } from '@core/types.ts';

/**
 * Monster Store: spend coins from battles on new beasts, extra Lab copies,
 * and generator upgrades. New beasts appear as stages are reached (weak
 * beasts first). Progress is saved to the player profile.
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
} as const;

const hex = (css: string): number => Number.parseInt(css.slice(1), 16);
const formatRate = (rate: number): string => (Number.isInteger(rate) ? String(rate) : rate.toFixed(1));

export class StoreScene extends Phaser.Scene {
  private profile!: PlayerProfile;
  private dynamic!: Phaser.GameObjects.Container;
  private message = '';
  private page = 0;
  private leftTab: 'beasts' | 'archer' | 'wizard' = 'beasts';
  private heroPreviewLevel = 1;
  private wizardPreviewLevel = 1;
  private changelogOpen = false;
  private detailOpen = false;
  /** True while an intro cutscene plays, so Store hotkeys (ESC ➜ Home) wait. */
  private introOpen = false;
  private static readonly PER_PAGE = 10;

  constructor() {
    super('store');
  }

  preload(): void {
    preloadMonsterSprites(this);
    preloadHeroSprites(this);
  }

  create(): void {
    this.profile = loadProfile();
    this.heroPreviewLevel = this.profile.heroLevel;
    this.wizardPreviewLevel = Math.max(1, this.profile.wizardLevel);
    this.message = '';
    this.changelogOpen = false;
    this.detailOpen = false;
    this.introOpen = false;
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);
    this.add
      .text(width / 2, 36, 'MONSTER STORE', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: C.text })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 70, 'Win battles to earn coins · recruit beasts & ascend your Hero Archer (E → Monarch)', {
        fontFamily: FONT,
        fontSize: '15px',
        color: C.muted,
      })
      .setOrigin(0.5);
    this.button(90, 36, 130, 40, '← HOME', 0x1e293b, () => this.goHome());
    this.button(222, 36, 114, 40, 'UPDATES', 0x0c4a6e, () => {
      if (this.changelogOpen) return;
      this.changelogOpen = true;
      showChangelogCard(this, () => {
        this.changelogOpen = false;
      });
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.changelogOpen && !this.detailOpen && !this.introOpen) this.goHome();
    });

    this.panel(30, 100, 830, 590, '');
    this.panel(880, 100, 370, 285, 'POINT GENERATOR');
    this.panel(880, 400, 370, 290, 'YOUR FORT');
    this.dynamic = this.add.container(0, 0);
    this.refresh();
  }

  // ---------------------------------------------------------------------------

  private goHome(): void {
    this.scene.start('home');
  }

  private refresh(): void {
    this.dynamic.removeAll(true);
    this.drawCoins();
    this.drawLeftTabs();
    if (this.leftTab === 'beasts') {
      this.drawBeasts();
    } else if (this.leftTab === 'archer') {
      this.drawHeroPanel('archer');
    } else {
      this.drawHeroPanel('wizard');
    }
    this.drawGenerator();
    this.drawFort();
    if (this.message) {
      this.dynamic.add(
        this.add
          .text(this.scale.width / 2, 704, this.message, { fontFamily: FONT, fontSize: '15px', color: C.gold })
          .setOrigin(0.5),
      );
    }
  }

  private drawLeftTabs(): void {
    const heroRank = heroRankOf(this.profile);
    const wizRank = wizardRankOf(this.profile);
    const activeKind = activeHeroKindOf(this.profile);

    const tabs: readonly {
      readonly id: 'beasts' | 'archer' | 'wizard';
      readonly label: string;
      readonly x: number;
      readonly w: number;
      readonly accent: number;
      readonly textColor: string;
    }[] = [
      { id: 'beasts', label: 'BEASTS', x: 116, w: 144, accent: 0xfcd34d, textColor: C.gold },
      {
        id: 'archer',
        label: `ARCHER · ${heroRank.badge}${activeKind === 'archer' ? ' ★' : ''}`,
        x: 312,
        w: 224,
        accent: heroRank.auraHex,
        textColor: heroRank.color,
      },
      {
        id: 'wizard',
        label: wizRank
          ? `WIZARD · ${wizRank.badge}${activeKind === 'wizard' ? ' ★' : ''}`
          : `WIZARD · BUY ${WIZARD_UNLOCK_COST}`,
        x: 562,
        w: 248,
        accent: wizRank ? wizRank.auraHex : 0xa855f7,
        textColor: wizRank ? wizRank.color : '#d8b4fe',
      },
    ];

    for (const t of tabs) {
      const active = this.leftTab === t.id;
      const bg = this.add
        .rectangle(t.x, 121, t.w, 30, active ? 0x1e293b : 0x0d1522)
        .setStrokeStyle(active ? 2 : 1, active ? t.accent : 0x334155)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(t.x, 121, t.label, {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: active ? t.textColor : C.muted,
        })
        .setOrigin(0.5);
      bg.on('pointerover', () => {
        if (!active) bg.setFillStyle(0x162235);
      });
      bg.on('pointerout', () => {
        if (!active) bg.setFillStyle(0x0d1522);
      });
      bg.on('pointerdown', () => {
        if (this.leftTab === t.id) return;
        this.leftTab = t.id;
        if (t.id === 'archer') this.heroPreviewLevel = this.profile.heroLevel;
        if (t.id === 'wizard') this.wizardPreviewLevel = Math.max(1, this.profile.wizardLevel);
        this.refresh();
      });
      this.dynamic.add([bg, txt]);
    }
  }

  private drawHeroPanel(kind: 'archer' | 'wizard'): void {
    const isWiz = kind === 'wizard';
    const unlocked = !isWiz || isWizardUnlocked(this.profile);
    const ranks = isWiz ? WIZARD_RANKS : HERO_RANKS;
    const maxLevel = isWiz ? MAX_WIZARD_LEVEL : MAX_HERO_LEVEL;
    const currentLevel = isWiz ? this.profile.wizardLevel : this.profile.heroLevel;
    const previewLevel = isWiz ? this.wizardPreviewLevel : this.heroPreviewLevel;
    const preview = isWiz ? wizardRankFor(previewLevel) : heroRankFor(previewLevel);
    const currentRank = unlocked ? (isWiz ? wizardRankFor(currentLevel) : heroRankFor(currentLevel)) : null;
    const next = unlocked && currentLevel < maxLevel ? (isWiz ? wizardRankFor(currentLevel + 1) : heroRankFor(currentLevel + 1)) : null;
    const equipped = activeHeroKindOf(this.profile) === kind;

    // Left Showcase Card (previewed Hero rank)
    const cardX = 212;
    const cardY = 342;
    const cardW = 328;
    const cardH = 372;
    const card = this.add
      .rectangle(cardX, cardY, cardW, cardH, 0x0d1522)
      .setStrokeStyle(2, preview.auraHex, 0.9)
      .setInteractive({ useHandCursor: true });
    // Tapping the hero card plays the intro for the previewed rank.
    card.on('pointerdown', () => this.playHeroIntro(isWiz, preview.level));
    const auraOuter = this.add.circle(cardX, cardY - 12, 118, preview.auraHex, 0.14);
    const auraInner = this.add
      .circle(cardX, cardY - 12, 86, preview.auraHex, 0.2)
      .setStrokeStyle(1.5, preview.auraHex, 0.55);
    this.dynamic.add([card, auraOuter, auraInner]);

    if (hasHeroRankSprite(this, preview.level, kind)) {
      const spr = this.add.image(cardX, cardY - 14, heroRankTextureKey(preview.level, kind));
      const scale = Math.min(256 / Math.max(1, spr.width), 248 / Math.max(1, spr.height));
      spr.setScale(scale).setAlpha(unlocked || preview.level === 1 ? 1 : 0.72);
      this.dynamic.add(spr);
    }

    const statusTag = !unlocked
      ? `LOCKED · BUY FOR ${WIZARD_UNLOCK_COST} COINS`
      : preview.level === currentLevel
        ? equipped
          ? 'EQUIPPED IN BATTLE'
          : 'OWNED (NOT EQUIPPED)'
        : preview.level < currentLevel
          ? 'UNLOCKED'
          : preview.level === currentLevel + 1
            ? 'NEXT RANK'
            : 'LOCKED';
    const statusColor = !unlocked
      ? '#d8b4fe'
      : preview.level === currentLevel
        ? equipped
          ? C.good
          : '#93c5fd'
        : preview.level < currentLevel
          ? '#93c5fd'
          : preview.level === currentLevel + 1
            ? C.gold
            : '#64748b';
    this.text(cardX, cardY - cardH / 2 + 16, statusTag, statusColor, 12, true).setOrigin(0.5, 0);
    this.text(cardX, cardY + 124, `${preview.label.toUpperCase()}`, preview.color, 21, true).setOrigin(0.5, 0);
    this.text(cardX, cardY + 150, preview.title, C.muted, 14).setOrigin(0.5, 0);

    // Right Stats & Ascension Panel
    const rx = 398;
    const rw = 442;
    const rightBg = this.add
      .rectangle(rx + rw / 2, cardY, rw, cardH, 0x0d1522)
      .setStrokeStyle(1.5, 0x24344a);
    this.dynamic.add(rightBg);

    this.text(rx + 20, 172, isWiz ? 'TOWER DEFENDER WIZARD' : 'TOWER DEFENDER HERO ARCHER', C.gold, 15, true);

    // Top-right action pill: ▶ INTRO on both Archer and Wizard tabs!
    this.button(
      rx + rw - 64,
      180,
      96,
      28,
      '▶ INTRO',
      isWiz ? 0x581c87 : 0x0c4a6e,
      () => this.playHeroIntro(isWiz, isWiz ? this.wizardPreviewLevel : this.heroPreviewLevel),
      this.dynamic,
    );

    if (currentRank) {
      this.text(
        rx + 20,
        198,
        `Current: ${currentRank.label} (${currentRank.title})  ·  Lv ${currentLevel}/${maxLevel}`,
        currentRank.color,
        13,
        true,
      );
    } else {
      this.text(
        rx + 20,
        198,
        `Recruit the Wizard for ${WIZARD_UNLOCK_COST} coins · heavy arcane bursts & long range!`,
        '#d8b4fe',
        12,
        true,
      );
    }

    const shotsPerSec = (ms: number): string => `${(1000 / ms).toFixed(2)}/s`;
    const rangePct = (r: number): string => `${Math.round(r * 100)}%`;

    const showDelta = unlocked && next !== null && preview.level === currentLevel;
    const statRows: readonly { readonly label: string; readonly cur: string; readonly nxt: string | null }[] = [
      { label: isWiz ? 'Spell Damage' : 'Arrow Damage', cur: `${preview.damage}`, nxt: showDelta && next ? `${next.damage}` : null },
      { label: isWiz ? 'Cast Rate' : 'Fire Rate', cur: `${shotsPerSec(preview.intervalMs)} (${preview.intervalMs}ms)`, nxt: showDelta && next ? `${shotsPerSec(next.intervalMs)}` : null },
      { label: isWiz ? 'Spell Range' : 'Arrow Range', cur: `${rangePct(preview.range)} of battlefield`, nxt: showDelta && next ? `${rangePct(next.range)}` : null },
      { label: 'Targets', cur: 'Ground & Air enemies (all 5 lanes)', nxt: null },
    ];

    statRows.forEach((row, idx) => {
      const sy = 232 + idx * 40;
      const rowBox = this.add
        .rectangle(rx + rw / 2, sy + 12, rw - 36, 32, 0x132033)
        .setStrokeStyle(1, 0x1e324a);
      this.dynamic.add(rowBox);
      this.text(rx + 30, sy + 3, row.label, C.muted, 13);
      const valStr = row.nxt ? `${row.cur}  →  ${row.nxt}` : row.cur;
      this.text(rx + rw - 30, sy + 3, valStr, row.nxt ? C.good : C.text, 13, true).setOrigin(1, 0);
    });

    // Equip / Switch Hero button (when Wizard is unlocked, players can swap freely between Archer & Wizard)
    if (unlocked) {
      const equipLabel = equipped ? `✓  ${isWiz ? 'WIZARD' : 'ARCHER'} EQUIPPED` : `EQUIP ${isWiz ? 'WIZARD' : 'ARCHER'} FOR BATTLE`;
      this.button(
        rx + rw / 2,
        420,
        rw - 40,
        36,
        equipLabel,
        equipped ? 0x14532d : 0x0369a1,
        () => {
          if (equipped) return;
          this.profile = equipHero(this.profile, kind);
          saveProfile(this.profile);
          this.message = `${isWiz ? 'Wizard' : 'Archer Hero'} equipped for battle!`;
          this.refresh();
        },
        this.dynamic,
      );
    } else {
      this.text(
        rx + 20,
        408,
        'Click any rank card below to preview the Wizard’s E → Monarch evolution.',
        C.muted,
        12,
      );
    }

    const price = isWiz ? wizardPrice(this.profile) : heroPrice(this.profile);
    const block = isWiz ? wizardBlock(this.profile) : heroBlock(this.profile);
    if (price === null) {
      const maxBanner = this.add
        .rectangle(rx + rw / 2, 482, rw - 40, 52, 0x3b0764)
        .setStrokeStyle(2, 0xc084fc);
      this.dynamic.add(maxBanner);
      this.text(rx + rw / 2, 471, '★  MONARCH LEVEL ACHIEVED  ★', '#e9d5ff', 17, true).setOrigin(0.5, 0);
    } else {
      const btnLabel = !unlocked
        ? `BUY WIZARD HERO  ·  ${price} coins`
        : `ASCEND TO ${next!.label.toUpperCase()}  ·  ${price} coins`;
      this.button(
        rx + rw / 2,
        482,
        rw - 40,
        52,
        btnLabel,
        block === null ? (isWiz ? 0x7e22ce : 0x6d28d9) : 0x334155,
        () => {
          if (block !== null) {
            showNotEnoughCoinsPopup(this, !unlocked ? 'Wizard Hero' : `${next!.label} upgrade`, price, this.profile.coins);
            return;
          }
          if (isWiz) {
            const wasLocked = !isWizardUnlocked(this.profile);
            this.profile = buyWizard(this.profile);
            this.wizardPreviewLevel = this.profile.wizardLevel;
            saveProfile(this.profile);
            const r = wizardRankFor(this.profile.wizardLevel);
            this.message = wasLocked
              ? `Wizard Hero recruited & equipped (${r.label})!`
              : `Wizard ascended to ${r.label} (${r.title})!`;
            this.refresh();
            if (wasLocked) {
              this.playHeroIntro(true, this.profile.wizardLevel);
            } else {
              showSuccessPopupCard(
                this,
                `WIZARD ASCENDED · ${r.badge}`,
                `${r.label} — ${r.title}`,
                `Spell Damage ${r.damage} · Cast ${shotsPerSec(r.intervalMs)} · Range ${rangePct(r.range)}`,
              );
            }
          } else {
            this.profile = buyHeroUpgrade(this.profile);
            this.heroPreviewLevel = this.profile.heroLevel;
            saveProfile(this.profile);
            const r = heroRankOf(this.profile);
            this.message = `Hero Archer ascended to ${r.label} (${r.title})!`;
            this.refresh();
            showSuccessPopupCard(
              this,
              `HERO ASCENDED · ${r.badge}`,
              `${r.label} — ${r.title}`,
              `Damage ${r.damage} · Speed ${shotsPerSec(r.intervalMs)} · Range ${rangePct(r.range)}`,
            );
          }
        },
        this.dynamic,
      );
    }

    // Bottom 9-Rank Evolution Strip: E → D → C → B → A → S → SS → National → Monarch
    const stripY = 610;
    const cellW = 84;
    const cellH = 114;
    const gap = 5;
    const startX = 48 + cellW / 2;

    ranks.forEach((rank, idx) => {
      const cx = startX + idx * (cellW + gap);
      const owned = unlocked && rank.level <= currentLevel;
      const selected = rank.level === preview.level;
      const bg = this.add
        .rectangle(cx, stripY, cellW, cellH, selected ? 0x1b2a44 : owned ? 0x111d30 : 0x0b121e)
        .setStrokeStyle(selected ? 2.5 : 1.2, selected ? rank.auraHex : owned ? 0x3b4d68 : 0x1e293b)
        .setInteractive({ useHandCursor: true });
      this.dynamic.add(bg);

      if (hasHeroRankSprite(this, rank.level, kind)) {
        const thumb = this.add.image(cx, stripY - 12, heroRankTextureKey(rank.level, kind));
        const scale = Math.min(68 / Math.max(1, thumb.width), 72 / Math.max(1, thumb.height));
        thumb.setScale(scale).setAlpha(owned || selected ? 1 : 0.45);
        this.dynamic.add(thumb);
      }

      const shortLabel = rank.id === 'National' ? 'NAT' : rank.id === 'Monarch' ? 'MON' : rank.id;
      this.text(cx, stripY + 34, shortLabel, owned || selected ? rank.color : '#64748b', 12, true).setOrigin(0.5, 0);
      if (unlocked && rank.level === currentLevel) {
        this.text(cx, stripY - 52, 'ACTIVE', C.good, 9, true).setOrigin(0.5, 0);
      }

      bg.on('pointerover', () => {
        if (!selected) bg.setStrokeStyle(1.5, rank.auraHex);
      });
      bg.on('pointerout', () => {
        if (!selected) bg.setStrokeStyle(1.2, owned ? 0x3b4d68 : 0x1e293b);
      });
      bg.on('pointerdown', () => {
        if (this.introOpen) return;
        if (isWiz) this.wizardPreviewLevel = rank.level;
        else this.heroPreviewLevel = rank.level;
        this.refresh();
        // Every hero rank card plays its own intro.
        this.playHeroIntro(isWiz, rank.level);
      });
    });
  }

  private drawCoins(): void {
    const { width } = this.scale;
    const box = this.add.rectangle(width - 120, 36, 190, 44, C.slot).setStrokeStyle(2, hex(C.gold), 0.9);
    const coin = this.add.circle(width - 190, 36, 12, hex(C.gold)).setStrokeStyle(2, 0xb45309);
    const label = this.add
      .text(width - 170, 36, `${this.profile.coins} coins`, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: C.gold })
      .setOrigin(0, 0.5);
    // Storage (= fort level): how many beast copies you can hold for the Lab.
    const used = totalOwnedBeasts(this.profile);
    const cap = storageCapacity(this.profile);
    const full = used >= cap;
    const sbox = this.add.rectangle(width - 330, 36, 210, 44, C.slot).setStrokeStyle(2, full ? hex(C.bad) : 0x60a5fa, 0.9);
    const slabel = this.add
      .text(width - 330, 36, `Storage ${used} / ${cap}${full ? ' · FULL' : ''}`, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: full ? C.bad : '#bfdbfe' })
      .setOrigin(0.5);
    // Click the storage counter to open the Lab, where stored beasts are used.
    sbox.setInteractive({ useHandCursor: true });
    sbox.on('pointerover', () => sbox.setAlpha(0.85));
    sbox.on('pointerout', () => sbox.setAlpha(1));
    sbox.on('pointerdown', () => this.scene.start('lab'));
    this.dynamic.add([box, coin, label, sbox, slabel]);
  }

  private drawBeasts(): void {
    // Cheapest first, so the store reads as a progression.
    const order = [...BASE_MONSTERS].sort((a, b) => storeUnlockStage(a.id) - storeUnlockStage(b.id) || a.cost - b.cost);
    const per = StoreScene.PER_PAGE;
    const pages = pageCount(order.length, per);
    this.page = Math.min(this.page, pages - 1);
    addPager(this, 760, 120, this.page, pages, (p) => {
      this.page = p;
      this.refresh();
    }, this.dynamic);
    order.slice(this.page * per, this.page * per + per).forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      this.beastCard(m, 46 + col * 404, 140 + row * 108);
    });
  }

  private beastCard(m: MonsterDef, x: number, y: number): void {
    const have = ownedCount(this.profile, m.id);
    const block = beastBlock(this.profile, m.id);
    const locked = block === 'locked';
    const w = 390;
    const h = 100;

    // Shared card design (battle deck, Store, Lab). The buy button sits on its right.
    const card = addMonsterCard(this, x + w / 2, y + h / 2, w, h, m, {
      footer: have > 0
        ? `In storage × ${have} · in your deck`
        : locked
          ? `Unlocks at Stage ${stageLabel(storeUnlockStage(m.id))}`
          : 'Buy one to add it to your deck',
      footerColor: have > 0 ? C.good : locked ? C.bad : C.gold,
    });
    card.setReady(!locked);
    // Clicking the card body opens the full monster sheet (the BUY / SELL buttons
    // sit above it, so they still win the click).
    card.bg.setInteractive({ useHandCursor: true });
    // Every monster card plays its intro first, then opens the monster sheet.
    card.bg.on('pointerdown', () => this.playMonsterIntro(m, () => this.openMonsterDetail(m)));
    this.dynamic.add(card.container);

    if (locked) {
      this.text(x + w - 16, y + 62, '🔒', C.muted, 26).setOrigin(1, 0.5);
      return;
    }
    const price = beastPrice(this.profile, m.id);
    const canBuy = block === null;
    const label = block === 'storage-full' ? 'FULL' : have > 0 ? `+1 · ${price}` : `BUY · ${price}`;
    const sellable = canSellBeast(this.profile, m.id);
    const buyY = sellable ? y + 40 : y + 62;
    const buyH = sellable ? 30 : 40;
    this.button(x + w - 58, buyY, 100, buyH, label, canBuy ? 0x15803d : 0x334155, () => {
      this.buyBeastById(m);
    }, this.dynamic);

    if (sellable) {
      const sellVal = sellBeastPrice(m.id);
      this.button(x + w - 58, y + 76, 100, 26, `SELL +${sellVal}`, 0x9a3412, () => {
        this.sellBeastById(m);
      }, this.dynamic);
    }
  }

  /** Plays a monster's intro cutscene (skippable), then runs `then`. */
  private playMonsterIntro(m: MonsterDef, then?: () => void): void {
    if (this.introOpen) return;
    this.introOpen = true;
    showMonsterIntro(this, m, () => {
      this.introOpen = false;
      then?.();
    });
  }

  /** Plays the Archer or Wizard intro for a hero rank level (skippable). */
  private playHeroIntro(isWiz: boolean, level: number): void {
    if (this.introOpen) return;
    this.introOpen = true;
    const done = (): void => {
      this.introOpen = false;
    };
    if (isWiz) showWizardHeroIntro(this, Math.max(1, level), done);
    else showArcherHeroIntro(this, level, done);
  }

  /** Opens the full beast sheet for a Store card click (works for locked cards too). */
  private openMonsterDetail(m: MonsterDef): void {
    const block = beastBlock(this.profile, m.id);
    const locked = block === 'locked';
    const have = ownedCount(this.profile, m.id);
    const price = beastPrice(this.profile, m.id);
    this.detailOpen = true;
    showMonsterDetailModal(this, m, {
      owned: have,
      price: locked ? null : price,
      locked,
      unlockLabel: `Unlocks at Stage ${stageLabel(storeUnlockStage(m.id))}`,
      storageLabel: `Storage ${totalOwnedBeasts(this.profile)} / ${storageCapacity(this.profile)}`,
      action: locked
        ? undefined
        : {
            label: block === 'storage-full' ? 'STORAGE FULL' : have > 0 ? `BUY +1 · ${price}` : `BUY · ${price}`,
            enabled: block === null,
            onAction: () => this.buyBeastById(m),
          },
      // Selling from the sheet keeps the card's SELL shortcut intact.
      secondaryAction: canSellBeast(this.profile, m.id)
        ? {
            label: `SELL +${sellBeastPrice(m.id)}`,
            enabled: true,
            tint: 0x9a3412,
            onAction: () => this.sellBeastById(m),
          }
        : undefined,
      onClose: () => {
        this.detailOpen = false;
      },
    });
  }

  /** Sells 1 copy, refreshing the Store and confirming the coins earned. */
  private sellBeastById(m: MonsterDef): void {
    if (!canSellBeast(this.profile, m.id)) return;
    const sellVal = sellBeastPrice(m.id);
    this.profile = sellBeast(this.profile, m.id);
    saveProfile(this.profile);
    this.message = '';
    this.refresh();
    showSuccessPopupCard(
      this,
      'BEAST SOLD',
      `+${sellVal} coins`,
      `Sold 1× ${m.name}. Storage ${totalOwnedBeasts(this.profile)}/${storageCapacity(this.profile)}.`,
    );
  }

  /** Buys one copy, showing the storage-full / not-enough-coins popups on a block. */
  private buyBeastById(m: MonsterDef): void {
    const block = beastBlock(this.profile, m.id);
    const price = beastPrice(this.profile, m.id);
    if (block === 'storage-full') {
      showStorageFullPopup(this, totalOwnedBeasts(this.profile), storageCapacity(this.profile));
      return;
    }
    if (block !== null) {
      showNotEnoughCoinsPopup(this, m.name, price, this.profile.coins);
      return;
    }
    const wasUnlocked = isUnlocked(this.profile, m.id);
    this.profile = buyBeast(this.profile, m.id);
    saveProfile(this.profile);
    this.message = '';
    this.refresh();
    if (!wasUnlocked) {
      this.playMonsterIntro(m);
    } else {
      showSuccessPopupCard(
        this,
        'BEAST PURCHASED',
        `+1 ${m.name}`,
        `Now holding ×${ownedCount(this.profile, m.id)} in storage.`,
      );
    }
  }

  private drawGenerator(): void {
    const x = 900;
    const level = this.profile.generatorLevel;
    const maxLevel = MAX_GENERATOR_LEVEL;
    const rates = GENERATOR_RATES as Readonly<Record<number, number>>;
    this.text(x, 134, `Level ${level}/${maxLevel} · ${formatRate(generatorRateOf(this.profile))} pts/s`, C.gold, 21, true);

    // Dynamically renders either a single row (<= 5 levels) or a crisp 2×5 grid (6..10 levels).
    const compactGrid = maxLevel > 5;
    for (let lv = 1; lv <= maxLevel; lv++) {
      const i = lv - 1;
      const on = lv <= level;
      const rate = rates[lv] ?? generatorRateOf(this.profile);
      if (compactGrid) {
        const cx = x + 33 + (i % 5) * 66;
        const cy = 186 + Math.floor(i / 5) * 48;
        this.dynamic.add(
          this.add.rectangle(cx, cy, 60, 42, on ? 0x14532d : C.slot).setStrokeStyle(2, on ? 0x22c55e : hex('#334155')),
        );
        this.text(cx, cy - 16, `LV ${lv}`, on ? C.good : C.text, 11, true).setOrigin(0.5, 0);
        this.text(cx, cy + 1, `${formatRate(rate)}/s`, on ? C.text : C.muted, 11).setOrigin(0.5, 0);
      } else {
        const step = Math.floor(330 / maxLevel);
        const boxW = Math.min(100, step - 10);
        const cx = x + step / 2 + i * step;
        this.dynamic.add(
          this.add.rectangle(cx, 196, boxW, 48, on ? 0x14532d : C.slot).setStrokeStyle(2, on ? 0x22c55e : hex('#334155')),
        );
        this.text(cx, 180, `LV ${lv}`, on ? C.good : C.text, 14, true).setOrigin(0.5, 0);
        this.text(cx, 199, `${formatRate(rate)}/s`, C.muted, 13).setOrigin(0.5, 0);
      }
    }

    const btnY = compactGrid ? 290 : 268;
    const hintY = compactGrid ? 324 : 302;
    const price = generatorPrice(this.profile);
    const block = generatorBlock(this.profile);
    if (price === null || level >= maxLevel) {
      this.text(x + 165, btnY - 10, 'Generator at max level', C.good, 17, true).setOrigin(0.5, 0);
    } else {
      const nextRate = rates[level + 1];
      const nextTag = nextRate !== undefined ? ` → ${formatRate(nextRate)}/s` : '';
      this.button(x + 165, btnY, 300, 44, `UPGRADE${nextTag} · ${price}`, block === null ? 0x1d4ed8 : 0x334155, () => {
        if (block !== null) {
          showNotEnoughCoinsPopup(this, 'Generator upgrade', price, this.profile.coins);
          return;
        }
        this.profile = buyGenerator(this.profile);
        saveProfile(this.profile);
        this.message = '';
        this.refresh();
        showSuccessPopupCard(
          this,
          'GENERATOR UPGRADED',
          `Level ${this.profile.generatorLevel}/${maxLevel}`,
          `Battles now start at ${formatRate(generatorRateOf(this.profile))} points/s.`,
        );
      }, this.dynamic);
    }
    this.text(x, hintY, 'Every battle starts at this level.\nIn battle, U still upgrades it further.', C.muted, 13);
  }

  private drawFort(): void {
    const x = 900;
    const level = this.profile.fortLevel;
    const hp = fortHpOf(this.profile);
    this.text(x, 434, `Lv ${level} · ${hp.toLocaleString('en-US')} HP · ${storageCapacity(this.profile)} cap`, C.gold, 17, true);

    // Live Town Hall art preview that evolves Lv 1 -> Lv 10 as you upgrade.
    const fortKey = ensureFortTexture(this, 'player', level);
    if (fortKey) {
      const icon = this.add.image(1216, 434, fortKey);
      const scale = Math.min(54 / Math.max(1, icon.width), 56 / Math.max(1, icon.height));
      icon.setScale(scale);
      this.dynamic.add(icon);
    }

    // Ten level pips (two rows of five) with the HP at each level.
    for (let lv = 1; lv <= MAX_FORT_LEVEL; lv++) {
      const i = lv - 1;
      const cx = x + 33 + (i % 5) * 66;
      const cy = 494 + Math.floor(i / 5) * 54;
      const on = lv <= level;
      this.dynamic.add(this.add.rectangle(cx, cy, 60, 46, on ? 0x1e3a8a : C.slot).setStrokeStyle(2, on ? 0x60a5fa : hex('#334155')));
      this.text(cx, cy - 18, `LV ${lv}`, on ? '#bfdbfe' : C.text, 12, true).setOrigin(0.5, 0);
      this.text(cx, cy + 1, `${fortHpFor(lv) / 1000}k · ${storageFor(lv)}`, on ? C.text : C.muted, 12).setOrigin(0.5, 0);
    }

    const price = fortPrice(this.profile);
    const block = fortBlock(this.profile);
    if (price === null) {
      this.text(x + 165, 610, 'Fort at max level', C.good, 17, true).setOrigin(0.5, 0);
    } else {
      const next = fortHpFor(level + 1);
      this.button(x + 165, 624, 300, 46, `UPGRADE → ${next / 1000}k HP · ${price}`, block === null ? 0x1d4ed8 : 0x334155, () => {
        if (block !== null) {
          showNotEnoughCoinsPopup(this, 'Fort upgrade', price, this.profile.coins);
          return;
        }
        this.profile = buyFort(this.profile);
        saveProfile(this.profile);
        this.message = `Fort Lv ${this.profile.fortLevel} · ${fortHpOf(this.profile).toLocaleString('en-US')} HP · ${storageCapacity(this.profile)} storage.`;
        this.refresh();
        playStorageUpgradeVfx(this, this.profile.fortLevel, storageCapacity(this.profile));
      }, this.dynamic);
    }
    this.text(x, 652, 'Fort level = storage level (3 → 25 beasts).\nYour fort starts every battle with this HP.', C.muted, 12);
  }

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
    fill: number,
    onClick: () => void,
    into?: Phaser.GameObjects.Container,
  ): void {
    const bg = this.add.rectangle(x, y, w, h, fill).setStrokeStyle(1, 0x475569);
    const text = this.add
      .text(x, y, label, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setAlpha(0.85));
    bg.on('pointerout', () => bg.setAlpha(1));
    bg.on('pointerdown', onClick);
    into?.add([bg, text]);
  }

  private text(x: number, y: number, value: string, color: string = C.text, size = 15, bold = false): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, value, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });
    this.dynamic.add(t);
    return t;
  }
}
