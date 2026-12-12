import Phaser from 'phaser';
import type { MonsterDef } from '@core/types.ts';
import { BASE_MONSTERS } from '@data/monsters/base.ts';
import { storeUnlockStage } from '@data/monsters/unlocks.ts';
import { stageLabel } from '@core/waves/worlds.ts';
import { ensureFortTexture, preloadMonsterSprites } from '@rendering/entities/index.ts';
import { addMonsterCard } from '@ui/common/monsterCard.ts';
import { addPager, pageCount } from '@ui/common/pager.ts';
import {
  playStorageUpgradeVfx,
  playStorePurchaseVfx,
  showChangelogCard,
  showNotEnoughCoinsPopup,
  showStorageFullPopup,
  showSuccessPopupCard,
} from '@rendering/vfx/index.ts';
import {
  beastBlock,
  beastPrice,
  buyBeast,
  buyFort,
  buyGenerator,
  canSellBeast,
  fortBlock,
  fortHpFor,
  fortHpOf,
  fortPrice,
  MAX_FORT_LEVEL,
  generatorBlock,
  generatorPrice,
  generatorRateOf,
  isUnlocked,
  loadProfile,
  nextStage,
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
  private changelogOpen = false;
  private static readonly PER_PAGE = 10;

  constructor() {
    super('store');
  }

  preload(): void {
    preloadMonsterSprites(this);
  }

  create(): void {
    this.profile = loadProfile();
    this.message = '';
    this.changelogOpen = false;
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, C.bg);
    this.add
      .text(width / 2, 36, 'MONSTER STORE', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: C.text })
      .setOrigin(0.5);
    this.add
      .text(width / 2, 70, 'Win battles to earn coins · new beasts arrive as you clear stages', {
        fontFamily: FONT,
        fontSize: '15px',
        color: C.muted,
      })
      .setOrigin(0.5);
    this.button(90, 36, 130, 40, '← HOME', 0x1e293b, () => this.goHome());
    this.button(222, 36, 114, 40, 'STORAGE', 0x0c4a6e, () => {
      this.message = `Storage: ${storageCapacity(this.profile)} beasts across ${this.profile.fortLevel} fort levels. Max at Lv10: 25 beasts. Fort Lv${this.profile.fortLevel} has ${fortHpOf(this.profile).toLocaleString('en-US')} HP.`;
      this.refresh();
    });
    this.button(344, 36, 114, 40, 'UPDATES', 0x0c4a6e, () => {
      if (this.changelogOpen) return;
      this.changelogOpen = true;
      showChangelogCard(this, () => {
        this.changelogOpen = false;
      });
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.changelogOpen) this.goHome();
    });

    this.panel(30, 100, 830, 590, 'BEASTS');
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
    this.drawBeasts();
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
    this.dynamic.add([box, coin, label, sbox, slabel]);
  }

  private drawBeasts(): void {
    const stage = nextStage(this.profile);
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
      this.beastCard(m, 46 + col * 404, 140 + row * 108, stage);
    });
  }

  private beastCard(m: MonsterDef, x: number, y: number, stage: number): void {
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
      if (block === 'storage-full') {
        showStorageFullPopup(this, totalOwnedBeasts(this.profile), storageCapacity(this.profile));
        return;
      }
      if (!canBuy) {
        showNotEnoughCoinsPopup(this, m.name, price, this.profile.coins);
        return;
      }
      const wasUnlocked = isUnlocked(this.profile, m.id);
      this.profile = buyBeast(this.profile, m.id);
      saveProfile(this.profile);
      this.message = '';
      this.refresh();
      if (!wasUnlocked) {
        playStorePurchaseVfx(this, m);
      } else {
        showSuccessPopupCard(
          this,
          'BEAST PURCHASED',
          `+1 ${m.name}`,
          `Now holding ×${ownedCount(this.profile, m.id)} in storage.`,
        );
      }
    }, this.dynamic);

    if (sellable) {
      const sellVal = sellBeastPrice(m.id);
      this.button(x + w - 58, y + 76, 100, 26, `SELL +${sellVal}`, 0x9a3412, () => {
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
      }, this.dynamic);
    }
    void stage;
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
