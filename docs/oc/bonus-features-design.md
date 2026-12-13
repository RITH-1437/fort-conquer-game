# Bonus Feature Designs (OC batch — best first)

---

## 1. Daily Quests + Rewards

**Why first:** Daily retention loop, gives players a reason to open the app every day, reuses existing profile/coin/battle systems, zero new dependencies.

### Player-facing summary
- **3 quests per day** (refresh at 00:00 local).
- Each quest → **coins** (100–500) + **XP toward a weekly streak chest**.
- Quest types: *Win N battles*, *Summon X beasts*, *Deal Y total damage*, *Fuse a hybrid*, *Upgrade generator*, *Sell a beast*, *Clear stage N*.
- UI: new **QUESTS** pill in Home top bar (next to UPDATES) → opens a compact modal with 3 cards.
- Completion auto-claims coins; streak chest (7 days) gives a **guaranteed hybrid ingredient** or **storage upgrade**.

### Data model (add to `src/ui/profile/profile.ts`)
```ts
export interface DailyQuest {
  readonly id: string;            // stable key: 'win-3', 'summon-10', 'damage-5000', etc.
  readonly title: string;
  readonly target: number;
  readonly rewardCoins: number;
}

export interface DailyQuestsState {
  readonly date: string;          // 'YYYY-MM-DD' local
  readonly quests: readonly DailyQuest[];
  readonly progress: Record<string, number>;
  readonly claimed: readonly string[];
  readonly streakDays: number;    // consecutive days with ≥1 quest done
  readonly lastStreakClaim: number; // streakDays when weekly chest was claimed
}
```
Stored in `PlayerProfile.dailyQuests` (optional, default = fresh state).

### Generation (deterministic, seeded by date + profile ID)
```ts
function generateDailyQuests(profile: PlayerProfile, date: string): DailyQuest[] {
  const pool = [
    { id: 'win',       title: 'Win {n} battles',       base: 3,  coin: 150 },
    { id: 'summon',    title: 'Summon {n} beasts',     base: 10, coin: 120 },
    { id: 'damage',    title: 'Deal {n} total damage', base: 5000, coin: 200 },
    { id: 'fuse',      title: 'Fuse a hybrid',         base: 1,  coin: 300 },
    { id: 'upgrade',   title: 'Upgrade generator',     base: 1,  coin: 250 },
    { id: 'sell',      title: 'Sell a beast',          base: 1,  coin: 100 },
    { id: 'stage',     title: 'Clear stage {n}',       base: 1,  coin: 400 },
  ];
  // Seeded shuffle by hash(profile.id + date), pick first 3, scale base by fortLevel.
}
```

### Integration points
- **Battle events** → `recordBattle` increments `progress['win']` and `progress['damage']`.
- **DeckBar summon** → increments `progress['summon']`.
- **LabScene fuse** → increments `progress['fuse']`.
- **StoreScene sell/upgrade** → increments `progress['sell']` / `progress['upgrade']`.
- **Stage clear** → increments `progress['stage']`.
- **HomeScene create** → if `date !== state.date`, regenerate quests, reset progress/claimed, increment streak if yesterday had a claim.

### UI (AGY-owned: `src/rendering/scenes/HomeScene.ts` or new `src/ui/home/DailyQuestsModal.ts`)
- Top-bar pill `QUESTS • 2/3` (shows completed count).
- Modal: 3 cards, each shows title, progress bar, coin reward, ✅ when claimed.
- Streak line at bottom: `Day 4/7 • Next: Hybrid ingredient`.
- Claim button per quest + Claim All.

### Acceptance checklist
- [ ] Quests generate daily, persist across reloads.
- [ ] Progress tracks correctly from battle/deck/lab/store/stage.
- [ ] Coins awarded on claim, profile saved.
- [ ] Streak increments on any claim, resets on missed day.
- [ ] Weekly chest (day 7) grants hybrid ingredient or storage+5.
- [ ] No new deps; all TS types in `profile.ts`.

---

## 2. Settings Menu

**Why second:** Quality-of-life, accessibility, respects player preferences, reuses existing audio/motion configs.

### Player-facing summary
- Gear ⚙️ icon in Home top bar (left of cloud pill) → opens Settings modal.
- Toggles persist in `PlayerProfile.settings` (synced to cloud).

### Data model (add to `src/ui/profile/profile.ts`)
```ts
export interface PlayerSettings {
  readonly soundEnabled: boolean;       // default true
  readonly musicEnabled: boolean;       // default true
  readonly vibrationEnabled: boolean;   // default true (mobile)
  readonly gameSpeed: 1 | 1.5 | 2;      // default 1 (battle time scale)
  readonly reducedVfx: boolean;         // default false (disables particle bursts, screen shake, boss enrage glow)
  readonly autoTargetLowestHp: boolean; // default false (hero/deck AI hint)
}
```
Default = all defaults above. Stored as `profile.settings`.

### UI (AGY-owned: `src/ui/home/SettingsModal.ts`)
| Section | Controls |
|---------|----------|
| **Audio** | 🔊 Sound FX toggle · 🎵 Music toggle |
| **Feel** | 📳 Vibration toggle · ⚡ Game Speed: 1× / 1.5× / 2× |
| **Visuals** | 🎭 Reduced VFX toggle (disables: summon dust, attack flares, wave sweeps, boss halo, screen shake) |
| **Gameplay** | 🎯 Auto-target lowest-HP enemy (hero/deck suggestion glow) |
| **Account** | ☁️ Cloud Save status (link to existing cloud modal) |
| **Danger** | 🗑️ Reset Progress (same double-click confirm as footer) |

### Integration points
- **AudioManager** reads `profile.settings.soundEnabled/musicEnabled` → `setMuted` / per-cue gain.
- **BattleScene** reads `gameSpeed` → multiplies `delta` passed to `session.advance()`.
- **BattleVfx** reads `reducedVfx` → early-returns on particle bursts, screen shake, boss glow tweens.
- **DefenderHeroView / DeckBar** reads `autoTargetLowestHp` → shows a subtle reticle on the suggested lane/card.

### Acceptance checklist
- [ ] Modal opens from Home top bar ⚙️.
- [ ] All 6 toggles persist in profile + cloud sync.
- [ ] Sound/music mute works immediately.
- [ ] Game speed 1.5× / 2× speeds up battle simulation + animations.
- [ ] Reduced VFX disables particle bursts, screen shake, boss enrage glow.
- [ ] Auto-target shows a hint glow on the lowest-HP enemy lane.
- [ ] No new deps; settings type in `profile.ts`.

---

## Implementation Order

1. **Daily Quests** — higher retention impact, reuses more existing hooks.
2. **Settings Menu** — smaller scope, good follow-up for accessibility.

Both are `[OPEN]` tasks for the OC lane (or AGY/Codex handoff per Task 06 rules).