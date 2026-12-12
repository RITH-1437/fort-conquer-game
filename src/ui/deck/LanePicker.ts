import Phaser from 'phaser';
import { LANES, type LaneIndex } from '@core/types.ts';

export interface LanePickerLayout {
  readonly leftX: number;
  readonly rightX: number;
  readonly topY: number;
  readonly bottomY: number;
}

export interface LanePickerOptions {
  readonly initialLane?: LaneIndex;
  readonly onSelect?: (lane: LaneIndex) => void;
}

interface LaneSlot {
  readonly lane: LaneIndex;
  readonly hitZone: Phaser.GameObjects.Rectangle;
  readonly highlight: Phaser.GameObjects.Rectangle;
  readonly tabBg: Phaser.GameObjects.Rectangle;
  readonly tabLabel: Phaser.GameObjects.Text;
  readonly countLabel: Phaser.GameObjects.Text;
  readonly chevron: Phaser.GameObjects.Text;
  count: number;
  cap: number;
}

const LANE_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const;

/**
 * Interactive 5-lane picker for lanes 0..4 (Task 05).
 * Supports mouse hover/click on lanes or left-side lane tabs plus keys 1–5.
 */
export class LanePicker {
  private readonly scene: Phaser.Scene;
  private readonly slots: LaneSlot[] = [];
  private readonly onSelect?: (lane: LaneIndex) => void;
  private readonly keyHandlers: Array<{ readonly event: string; readonly fn: () => void }> = [];
  private selectedLane: LaneIndex;
  private hoveredLane: LaneIndex | null = null;

  constructor(scene: Phaser.Scene, layout: LanePickerLayout, options: LanePickerOptions = {}) {
    this.scene = scene;
    this.selectedLane = options.initialLane ?? 2;
    this.onSelect = options.onSelect;

    const spanW = layout.rightX - layout.leftX;
    const centerX = (layout.leftX + layout.rightX) / 2;
    const laneHeight = (layout.bottomY - layout.topY) / LANES.length;

    for (const lane of LANES) {
      const centerY = layout.topY + lane * laneHeight + laneHeight / 2;

      const highlight = scene.add
        .rectangle(centerX, centerY, spanW + 14, laneHeight - 8, 0x38bdf8, 0)
        .setStrokeStyle(1.5, 0x38bdf8, 0)
        .setDepth(6);

      const hitZone = scene.add
        .rectangle(centerX, centerY, spanW + 14, laneHeight - 4, 0x000000, 0)
        .setDepth(7)
        .setInteractive({ useHandCursor: true });

      const tabX = layout.leftX + 20;
      const tabBg = scene.add
        .rectangle(tabX, centerY, 36, 32, 0x0f172a, 0.92)
        .setStrokeStyle(1.5, 0x334155, 0.9)
        .setDepth(210)
        .setInteractive({ useHandCursor: true });

      const tabLabel = scene.add
        .text(tabX, centerY - 6, `${lane + 1}`, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#94a3b8',
        })
        .setOrigin(0.5)
        .setDepth(211);

      const countLabel = scene.add
        .text(tabX, centerY + 8, '0/6', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#64748b',
        })
        .setOrigin(0.5)
        .setDepth(211);

      const chevron = scene.add
        .text(tabX + 25, centerY, '▶', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#7dd3fc',
        })
        .setOrigin(0.5)
        .setDepth(211)
        .setVisible(false);

      const bindPointer = (obj: Phaser.GameObjects.Rectangle): void => {
        obj.on('pointerover', () => {
          this.hoveredLane = lane;
          this.refresh();
        });
        obj.on('pointerout', () => {
          if (this.hoveredLane === lane) {
            this.hoveredLane = null;
            this.refresh();
          }
        });
        obj.on('pointerdown', () => this.selectLane(lane));
      };

      bindPointer(hitZone);
      bindPointer(tabBg);

      this.slots.push({ lane, hitZone, highlight, tabBg, tabLabel, countLabel, chevron, count: 0, cap: 6 });
    }

    this.bindKeyboard();
    this.refresh();
  }

  getSelectedLane(): LaneIndex {
    return this.selectedLane;
  }

  selectLane(lane: LaneIndex): void {
    this.selectedLane = lane;
    this.refresh();
    this.onSelect?.(lane);
  }

  /** Updates live per-lane player unit counts (`0/6` .. `FULL`) from read-only BattleState. */
  syncCounts(countsByLane: readonly number[], laneCap: number): void {
    let changed = false;
    for (const slot of this.slots) {
      const nextCount = countsByLane[slot.lane] ?? 0;
      if (slot.count !== nextCount || slot.cap !== laneCap) {
        slot.count = nextCount;
        slot.cap = laneCap;
        changed = true;
      }
    }
    if (changed) this.refresh();
  }

  private bindKeyboard(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    LANE_KEYS.forEach((key, index) => {
      const event = `keydown-${key}`;
      const fn = (): void => this.selectLane(index as LaneIndex);
      kb.on(event, fn);
      this.keyHandlers.push({ event, fn });
    });
  }

  private refresh(): void {
    for (const slot of this.slots) {
      const active = slot.lane === this.selectedLane;
      const hovered = slot.lane === this.hoveredLane;
      const full = slot.cap > 0 && slot.count >= slot.cap;
      const near = !full && slot.cap > 0 && slot.count >= slot.cap - 1;
      slot.highlight.setFillStyle(full ? 0xf43f5e : 0x38bdf8, active ? 0.12 : hovered ? 0.05 : 0);
      slot.highlight.setStrokeStyle(1.5, full ? 0xf43f5e : 0x38bdf8, active ? 0.65 : hovered ? 0.28 : 0);
      slot.tabBg.setFillStyle(
        full ? 0x7f1d1d : active ? 0x0369a1 : hovered ? 0x1e293b : 0x0f172a,
        0.95,
      );
      slot.tabBg.setStrokeStyle(
        1.5,
        full ? 0xfb7185 : active ? 0x7dd3fc : hovered ? 0x38bdf8 : 0x334155,
        1,
      );
      slot.tabLabel.setColor(full ? '#fecdd3' : active ? '#f8fafc' : hovered ? '#bae6fd' : '#94a3b8');
      slot.countLabel.setText(full ? 'FULL' : `${slot.count}/${slot.cap}`);
      slot.countLabel.setColor(full ? '#fde047' : near ? '#fbbf24' : active ? '#bae6fd' : '#64748b');
      slot.chevron.setVisible(active);
    }
  }

  destroy(): void {
    const kb = this.scene.input.keyboard;
    if (kb) {
      for (const h of this.keyHandlers) {
        kb.off(h.event, h.fn);
      }
    }
    this.keyHandlers.length = 0;
    for (const slot of this.slots) {
      slot.hitZone.destroy();
      slot.highlight.destroy();
      slot.tabBg.destroy();
      slot.tabLabel.destroy();
      slot.countLabel.destroy();
      slot.chevron.destroy();
    }
    this.slots.length = 0;
  }
}
