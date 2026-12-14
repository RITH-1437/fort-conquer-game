/**
 * Player-facing update timeline (single source of truth for the in-game
 * UPDATES card). Phaser-free so headless checks can import it.
 *
 * MANDATORY AGENT MEMORY — every shipped update must:
 *   1. bump `APP_VERSION` in `src/core/version.ts`,
 *   2. add a new entry at the TOP of this list with `version: APP_VERSION_LABEL`,
 *   3. mirror it in `docs/agy/CHANGELOG.md` and `public/changelog.html`.
 * See `docs/VERSIONING.md`.
 */
import { APP_VERSION_LABEL } from './version.ts';

export interface ChangelogEntry {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly tag: 'NEW' | 'FIX' | 'ART' | 'PERF';
  readonly highlights: readonly string[];
}

export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: APP_VERSION_LABEL,
    date: 'Dec 15, 2026',
    title: 'A Different Final Boss Every Stage',
    tag: 'NEW',
    highlights: [
      'Final Bosses now alternate between walking and flying beasts, instead of almost always flying.',
      'The boss changes from stage to stage, with 15 different beasts across the campaign.',
      'Milestone stages (every 5th) still bring the strongest boss of their type.',
    ],
  },
  {
    version: 'v1.3.2',
    date: 'Dec 15, 2026',
    title: 'Store Intros for Every Hero & Monster',
    tag: 'NEW',
    highlights: [
      'Tap any monster card in the Store to watch its intro, then see its full sheet.',
      'Tap the hero card or any rank card (E to Monarch) to watch that Archer or Wizard intro.',
      'Intros are skippable with a tap, Esc, Space or Enter.',
    ],
  },
  {
    version: 'v1.3.1',
    date: 'Dec 14, 2026',
    title: 'Faster Loading, Smoother Battles & Skill Effects',
    tag: 'PERF',
    highlights: [
      'The game opens faster: its start-up code is about half its previous size.',
      'Smoother walking and flying animations, new skill effects, and polished wave, boss and Lab reveals.',
      'The Stages button now always shows on first launch, and Cloud Save explains clearly when it is off.',
    ],
  },
  {
    version: 'v1.3.0',
    date: 'Dec 14, 2026',
    title: 'First-Battle Guide & Weekly Challenge',
    tag: 'NEW',
    highlights: [
      'New players get a skippable three-step guide before their first Stage 1 battle.',
      'A deterministic challenge rule rotates every Monday UTC and applies to the next campaign stage.',
      'Track a personal best clear time for each weekly challenge and stage on this device.',
    ],
  },
  {
    version: 'v1.2.0',
    date: 'Dec 14, 2026',
    title: '10-Star Hybrid Ascension, Final Boss Intros & Full Monster Art',
    tag: 'NEW',
    highlights: [
      'Hybrids can now ascend from ★5 to ★10 by fusing three copies at the same star tier.',
      'Every stage now features a Final Boss intro, with custom art coverage expanded to all 52 monsters.',
      "Gorilla's attack range now exceeds four-foot walkers, while Stage 9 enemy waves mix ground, two-foot, and flying units.",
    ],
  },
  {
    version: 'v1.1.0',
    date: 'Dec 13, 2026',
    title: 'Coin Skills, 5-Star Fusions, Attack Flair & Installable App',
    tag: 'NEW',
    highlights: [
      '⚡ Lightning (30 coins) and 🔥 Fireball (50 coins) buttons in the battle dock — spend coins, not battle points.',
      'Hybrids now fuse up to ★5 (Gold → Cyan MAX), and a maxed signature combo keeps forging other hybrids.',
      'Dragon fire/ice breath, tiger maul & two-foot claw attack effects, SELL in the monster sheet, and Install App support.',
    ],
  },
  {
    version: 'v1.0.0',
    date: 'Dec 12, 2026',
    title: 'Mobile Play, 10-Lv Generator, Endless Siege & Sell-Back',
    tag: 'NEW',
    highlights: [
      'Responsive Phaser FIT scaling (playable on phones & tablets) + Stage Select unlocked on Home.',
      '10-level Point Generator (1 → 1.2 → 1.5 → 2 → 2.5 → 3 → 3.5 → 4 → 4.5 → 5/s) & Town Hall Lv1 1000 vs Enemy 2000 HP (×1.5/world).',
      'Tough Final Boss on every stage, infinite enemy beasts while Enemy Fort stands, Tier-3 cap, Dog-only Stage 1, and beast sell-back.',
    ],
  },
  {
    version: 'v0.9.0',
    date: 'Dec 12, 2026',
    title: 'QA Polish, Army Caps & Lazy Backgrounds',
    tag: 'PERF',
    highlights: [
      'Added live Army X/20 cap indicator in Battle HUD and per-lane 0/6..FULL counts.',
      'Spread stacked units visually at forts and extended warning popups to 2.6s.',
      'Lazy-loaded world backgrounds (cuts ~3.6 MB on first visit) & added Changelog timeline.',
    ],
  },
  {
    version: 'v0.8.0',
    date: 'Dec 12, 2026',
    title: 'Colossal Final Bosses & 10-Level Town Halls',
    tag: 'ART',
    highlights: [
      'Upgraded Final Bosses to 1.78× scale with dread halo, enraged <50% HP state, and Boss HP Bar.',
      'Replaced 404 base PNG fetches with instant 2.5D illustrated Town Halls (Player & Enemy Lv 1–10).',
      'Added live evolving Town Hall preview inside the Monster Store.',
    ],
  },
  {
    version: 'v0.7.0',
    date: 'Dec 12, 2026',
    title: 'Stage Select, Lab Fixes & Ranged Projectiles',
    tag: 'NEW',
    highlights: [
      'Built 100-stage Stage Select screen across all 10 Worlds with Intro & Tier Boss badges.',
      'Fixed Monster Lab negative counts, duplicate anatomy tags on repeat recipes, and blocked FUSE popups.',
      'Added elemental ranged attack projectiles and victory coin reward pills.',
    ],
  },
  {
    version: 'v0.6.0',
    date: 'Dec 12, 2026',
    title: '31 Custom Monster Sprites & Animated GIFs',
    tag: 'ART',
    highlights: [
      'Completed custom 2D transparent PNG sprites and animated GIF previews for all 31 monsters.',
      'Added glowing 3-level strength card borders (Blue Weak → Purple Medium → Red Strong).',
      'Polished Battle HUD gauges, 3-wave progress pills, and drag-to-lane summoning.',
    ],
  },
  {
    version: 'v0.5.0',
    date: 'Dec 11, 2026',
    title: '100-Stage Campaign, Store, Fort & Storage',
    tag: 'NEW',
    highlights: [
      'Expanded campaign to 10 Worlds × 10 Stages (100 stages) with unique world backgrounds.',
      'Added Monster Store, Coins, Fort Lv 1–10 upgrades, and tied Storage capacity (3 → 25 beasts).',
      'Added 12 new Walk/Fly beasts, 3 hybrids, PopupCard notifications, and Pause menu.',
    ],
  },
  {
    version: 'v0.1.0 – v0.4.0',
    date: 'Dec 11, 2026',
    title: 'Core Engine, 5-Lane Arena & Monster Lab',
    tag: 'NEW',
    highlights: [
      'Built deterministic 5-lane headless battle simulation, Walk/Fly combat rules, and fort sieging.',
      'Built Phaser 5-lane renderer, Battle VFX, procedural Web Audio SFX, and 3-slot Monster Lab.',
      'Added 3-wave escalating stage runner, replay verification, and Home menu.',
    ],
  },
];
