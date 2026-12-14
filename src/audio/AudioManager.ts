import type { BattleEvent, BattleState, MonsterCatalog } from '@core/types.ts';
import {
  mapBattleEventToAudio,
  type AudioCue,
  type AudioEventContext,
  type AudioListener,
} from './events.ts';

export interface AudioCueRecord {
  readonly cue: AudioCue;
  readonly context: AudioEventContext;
  readonly timestampMs: number;
}

export interface AudioManagerOptions {
  readonly muted?: boolean;
  readonly volume?: number;
  /** Attach the lightweight built-in Web Audio synth hook (safe no-op if unavailable/locked). */
  readonly enableWebAudioSynth?: boolean;
  /** Minimum interval (ms) per cue to avoid audio spam on dense combat ticks. */
  readonly minCueGapMs?: number;
}

interface ToneSpec {
  readonly freqStart: number;
  readonly freqEnd: number;
  readonly durationSec: number;
  readonly type: OscillatorType;
  readonly gain: number;
}

const SYNTH_TONES: Readonly<Record<AudioCue, ToneSpec>> = {
  summonWalk: { freqStart: 190, freqEnd: 120, durationSec: 0.11, type: 'triangle', gain: 0.14 },
  summonFly: { freqStart: 420, freqEnd: 680, durationSec: 0.13, type: 'sine', gain: 0.11 },
  attack: { freqStart: 280, freqEnd: 150, durationSec: 0.055, type: 'square', gain: 0.045 },
  heroArrow: { freqStart: 780, freqEnd: 340, durationSec: 0.09, type: 'triangle', gain: 0.11 },
  unitDied: { freqStart: 240, freqEnd: 95, durationSec: 0.12, type: 'sawtooth', gain: 0.07 },
  fortDamaged: { freqStart: 130, freqEnd: 55, durationSec: 0.22, type: 'sawtooth', gain: 0.18 },
  fortSiege: { freqStart: 165, freqEnd: 95, durationSec: 0.08, type: 'triangle', gain: 0.07 },
  generatorUpgraded: { freqStart: 360, freqEnd: 740, durationSec: 0.22, type: 'triangle', gain: 0.14 },
  lightningStrike: { freqStart: 980, freqEnd: 260, durationSec: 0.3, type: 'sawtooth', gain: 0.2 },
  fireballStrike: { freqStart: 180, freqEnd: 60, durationSec: 0.4, type: 'sawtooth', gain: 0.22 },
  beastClawStrike: { freqStart: 620, freqEnd: 180, durationSec: 0.26, type: 'triangle', gain: 0.18 },
  monsterSkillRoar: { freqStart: 195, freqEnd: 74, durationSec: 0.28, type: 'sawtooth', gain: 0.14 },
  monsterSkillBreath: { freqStart: 320, freqEnd: 135, durationSec: 0.24, type: 'triangle', gain: 0.12 },
  monsterSkillSlash: { freqStart: 700, freqEnd: 210, durationSec: 0.14, type: 'triangle', gain: 0.11 },
  monsterSkillDive: { freqStart: 540, freqEnd: 165, durationSec: 0.18, type: 'sine', gain: 0.11 },
  monsterSkillSupport: { freqStart: 520, freqEnd: 880, durationSec: 0.22, type: 'sine', gain: 0.12 },
  skillReady: { freqStart: 660, freqEnd: 990, durationSec: 0.12, type: 'sine', gain: 0.08 },
  waveEasy: { freqStart: 320, freqEnd: 480, durationSec: 0.2, type: 'sine', gain: 0.12 },
  waveMedium: { freqStart: 280, freqEnd: 520, durationSec: 0.24, type: 'triangle', gain: 0.14 },
  waveHard: { freqStart: 220, freqEnd: 140, durationSec: 0.34, type: 'sawtooth', gain: 0.16 },
  bossIncoming: { freqStart: 165, freqEnd: 92, durationSec: 0.45, type: 'sawtooth', gain: 0.2 },
  bossSpawned: { freqStart: 110, freqEnd: 62, durationSec: 0.38, type: 'sawtooth', gain: 0.2 },
  wavesCleared: { freqStart: 440, freqEnd: 880, durationSec: 0.32, type: 'triangle', gain: 0.15 },
  victory: { freqStart: 523, freqEnd: 1046, durationSec: 0.42, type: 'triangle', gain: 0.16 },
  defeat: { freqStart: 260, freqEnd: 110, durationSec: 0.45, type: 'sawtooth', gain: 0.15 },
  actionRejected: { freqStart: 180, freqEnd: 140, durationSec: 0.08, type: 'square', gain: 0.06 },
  storePurchase: { freqStart: 520, freqEnd: 780, durationSec: 0.16, type: 'sine', gain: 0.14 },
  sellMonster: { freqStart: 660, freqEnd: 990, durationSec: 0.14, type: 'triangle', gain: 0.14 },
  storageUpgraded: { freqStart: 400, freqEnd: 880, durationSec: 0.24, type: 'triangle', gain: 0.15 },
  fusionStart: { freqStart: 260, freqEnd: 640, durationSec: 0.35, type: 'sine', gain: 0.14 },
  fusionReveal: { freqStart: 440, freqEnd: 980, durationSec: 0.42, type: 'triangle', gain: 0.18 },
};

const THROTTLED_CUES: ReadonlySet<AudioCue> = new Set([
  'attack',
  'unitDied',
  'fortSiege',
  'monsterSkillRoar',
  'monsterSkillBreath',
  'monsterSkillSlash',
  'monsterSkillDive',
  'monsterSkillSupport',
]);

const MAX_HISTORY = 32;

const nowMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Pluggable event-driven audio hook manager for Fort Conquer Rebuild.
 *
 * Fires typed audio cues for battle events and Monster Lab fusions without
 * requiring audio asset packs in Phase 1. External sound packs attach via
 * `subscribe(listener)`.
 */
export class AudioManager {
  private readonly listeners = new Set<AudioListener>();
  private readonly history: AudioCueRecord[] = [];
  private readonly lastPlayedAt = new Map<AudioCue, number>();
  private readonly minCueGapMs: number;
  private muted: boolean;
  private volume: number;
  private audioCtx: AudioContext | null = null;
  private readonly useSynth: boolean;

  constructor(options: AudioManagerOptions = {}) {
    this.muted = options.muted ?? false;
    this.volume = Math.max(0, Math.min(1, options.volume ?? 0.65));
    this.useSynth = options.enableWebAudioSynth ?? true;
    this.minCueGapMs = options.minCueGapMs ?? 45;
  }

  /** Register a custom audio hook (e.g. a future Web Audio / Howler / Phaser sound pack). */
  subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  getVolume(): number {
    return this.volume;
  }

  /**
   * Call from a user pointer/key gesture to unlock Web Audio cleanly without
   * triggering browser autoplay warnings.
   */
  unlock(): void {
    if (!this.useSynth || typeof window === 'undefined') return;
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { readonly webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {
          // Ignore locked-context rejections; playback remains a safe no-op.
        });
      }
    } catch {
      // Safe no-op in restricted browser/headless environments.
    }
  }

  /** Emit a single audio cue to all registered hooks and the optional placeholder synth. */
  play(cue: AudioCue, context: AudioEventContext = {}): void {
    const t = nowMs();
    const prev = this.lastPlayedAt.get(cue) ?? -Infinity;
    const minGap = cue.startsWith('monsterSkill') ? Math.max(this.minCueGapMs, 140) : this.minCueGapMs;
    if (THROTTLED_CUES.has(cue) && t - prev < minGap) return;
    this.lastPlayedAt.set(cue, t);

    this.history.push({ cue, context, timestampMs: t });
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }

    for (const listener of this.listeners) {
      try {
        listener(cue, context);
      } catch {
        // Keep audio listener faults isolated from gameplay rendering.
      }
    }

    if (!this.muted && this.volume > 0 && this.useSynth) {
      this.playSynthTone(cue);
    }
  }

  /** Map and dispatch a single core `BattleEvent`. */
  handleBattleEvent(event: BattleEvent, state: BattleState, catalog: MonsterCatalog): void {
    const mapped = mapBattleEventToAudio(event, state, catalog);
    if (mapped) {
      this.play(mapped.cue, mapped.context);
    }
  }

  /** Map and dispatch a batch of core `BattleEvent`s from `session.advance()`. */
  handleBattleEvents(events: readonly BattleEvent[], state: BattleState, catalog: MonsterCatalog): void {
    for (const event of events) {
      this.handleBattleEvent(event, state, catalog);
    }
  }

  /** Recent dispatched cues (useful for diagnostics and verification). */
  getRecentCues(): readonly AudioCueRecord[] {
    return this.history;
  }

  destroy(): void {
    this.listeners.clear();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {
        // Ignore close errors during teardown.
      });
    }
    this.audioCtx = null;
  }

  private playSynthTone(cue: AudioCue): void {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const spec = SYNTH_TONES[cue];
    try {
      const ctx = this.audioCtx;
      const start = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.freqStart, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.freqEnd), start + spec.durationSec);

      const peak = Math.max(0.001, spec.gain * this.volume);
      gainNode.gain.setValueAtTime(peak, start);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, start + spec.durationSec);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + spec.durationSec + 0.01);
    } catch {
      // Never throw from placeholder Web Audio synthesis.
    }
  }
}
