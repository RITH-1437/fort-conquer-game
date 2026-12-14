import type {
  BattleEvent,
  BattleState,
  Element,
  GeneratorLevel,
  LaneIndex,
  MonsterCatalog,
  Movement,
  Side,
  WaveKind,
} from '@core/types.ts';

/** All battle, UI and Monster Lab audio cues supported by `src/audio`. */
export type AudioCue =
  | 'summonWalk'
  | 'summonFly'
  | 'attack'
  | 'heroArrow'
  | 'unitDied'
  | 'fortDamaged'
  | 'fortSiege'
  | 'generatorUpgraded'
  | 'lightningStrike'
  | 'fireballStrike'
  | 'beastClawStrike'
  | 'monsterSkillRoar'
  | 'monsterSkillBreath'
  | 'monsterSkillSlash'
  | 'monsterSkillDive'
  | 'monsterSkillSupport'
  | 'skillReady'
  | 'waveEasy'
  | 'waveMedium'
  | 'waveHard'
  | 'bossIncoming'
  | 'bossSpawned'
  | 'wavesCleared'
  | 'victory'
  | 'defeat'
  | 'actionRejected'
  | 'storePurchase'
  | 'sellMonster'
  | 'storageUpgraded'
  | 'fusionStart'
  | 'fusionReveal';

export interface AudioEventContext {
  readonly side?: Side;
  readonly lane?: LaneIndex;
  readonly movement?: Movement;
  readonly locomotion?: 'two_foot' | 'four_foot' | 'fly';
  readonly element?: Element;
  readonly skillId?: string;
  readonly isBoss?: boolean;
  readonly level?: GeneratorLevel;
  readonly stage?: number;
  readonly tier?: number;
  readonly waveKind?: WaveKind;
  readonly damage?: number;
  readonly storageLevel?: number;
  readonly capacity?: number;
}

export interface AudioCuePayload {
  readonly cue: AudioCue;
  readonly context: AudioEventContext;
}

export type AudioListener = (cue: AudioCue, context: AudioEventContext) => void;

const WAVE_CUE: Readonly<Record<WaveKind, AudioCue>> = {
  normal: 'waveEasy',
  mid: 'waveMedium',
  final: 'waveHard',
};

const inferLocomotion = (defId: string, movement?: Movement): 'two_foot' | 'four_foot' | 'fly' | undefined => {
  if (movement === 'fly') return 'fly';
  const baseId = defId.split('__')[0] ?? defId;
  if (baseId === 'gorilla') return 'two_foot';
  return movement === 'walk' ? 'four_foot' : undefined;
};

/**
 * Pure mapper converting a core `BattleEvent` into a typed `AudioCuePayload`.
 * Reads `state` and `catalog` without mutating either.
 */
export const mapBattleEventToAudio = (
  event: BattleEvent,
  state: BattleState,
  catalog: MonsterCatalog,
): AudioCuePayload | null => {
  switch (event.type) {
    case 'unitSpawned': {
      const unit = state.units.find((u) => u.uid === event.uid);
      const def = catalog[event.defId];
      const locomotion = inferLocomotion(event.defId, def?.movement);
      if (unit?.isBoss) {
        return {
          cue: 'bossSpawned',
          context: {
            side: event.side,
            lane: event.lane,
            movement: def?.movement,
            locomotion,
            element: def?.element,
            isBoss: true,
          },
        };
      }
      // Enemy non-boss spawns are frequent; cue player summons distinctly.
      if (event.side !== 'player') return null;
      const movement = def?.movement ?? 'walk';
      return {
        cue: movement === 'fly' ? 'summonFly' : 'summonWalk',
        context: {
          side: event.side,
          lane: event.lane,
          movement,
          locomotion,
          element: def?.element,
        },
      };
    }
    case 'attack': {
      const attacker = state.units.find((u) => u.uid === event.attacker);
      const def = attacker ? catalog[attacker.defId] : undefined;
      return {
        cue: 'attack',
        context: {
          side: attacker?.side,
          lane: attacker?.lane,
          movement: def?.movement,
          locomotion: attacker ? inferLocomotion(attacker.defId, def?.movement) : undefined,
          element: def?.element,
          damage: event.damage,
        },
      };
    }
    case 'heroAttack': {
      return {
        cue: 'heroArrow',
        context: {
          side: 'player',
          lane: event.lane,
          element: 'wind',
          damage: event.damage,
        },
      };
    }
    case 'unitDied': {
      return {
        cue: 'unitDied',
        context: { side: event.side, lane: event.lane },
      };
    }
    case 'fortDamaged': {
      return {
        cue: event.hit === 'siege' ? 'fortSiege' : 'fortDamaged',
        context: { side: event.side, lane: event.lane, damage: event.damage },
      };
    }
    case 'generatorUpgraded': {
      return {
        cue: 'generatorUpgraded',
        context: { level: event.level },
      };
    }
    case 'skillCast': {
      return {
        cue:
          event.skill === 'lightning'
            ? 'lightningStrike'
            : event.skill === 'fireball'
              ? 'fireballStrike'
              : 'beastClawStrike',
        context: { skillId: event.skill, damage: event.hits[0]?.damage },
      };
    }
    case 'waveStarted': {
      return {
        cue: WAVE_CUE[event.kind],
        context: { waveKind: event.kind },
      };
    }
    case 'bossIncoming': {
      return {
        cue: 'bossIncoming',
        context: { stage: event.stage, tier: event.tier, lane: event.lane, isBoss: true },
      };
    }
    case 'wavesCleared': {
      return {
        cue: 'wavesCleared',
        context: { stage: event.stage },
      };
    }
    case 'outcome': {
      return {
        cue: event.outcome === 'victory' ? 'victory' : 'defeat',
        context: {},
      };
    }
    case 'actionRejected': {
      return {
        cue: 'actionRejected',
        context: {},
      };
    }
  }
};
