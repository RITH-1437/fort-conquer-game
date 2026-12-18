# Fort Conquer bug and performance report

Dec 12, 2026 · @Hi

Site tested: https://fort-conquer-game.vercel.app/

## Summary

Fort Conquer runs smoothly on a desktop, but it cannot be played on a phone, and new players lose every beast reward they are promised. Battles held a steady 60 fps with no console errors. The biggest problems are the fixed 1280×720 screen and the storage that starts full.

| Area | Result | Score |
| --- | --- | --- |
| Bugs | 2 high, 2 medium, 2 low | — |
| Game accuracy | 8 of 11 rules match what the game does | 73% |
| Performance (desktop) | 60 fps, 1.3 s load, 12–13 MB memory | Good |
| Performance (first visit download) | About 6.4 MB, mostly images | Needs work |
| Mobile | Main menu buttons off-screen, cannot scroll to them | Not playable |

## Bugs found

Six bugs were confirmed, by playing the game and by reading its code. They are listed from most to least serious.

| # | Severity | Bug | How to reproduce | Cause |
| --- | --- | --- | --- | --- |
| 1 | High | Game does not fit the screen; unplayable on phones | Open the site on a phone, or in a window narrower than 1280 px. On a 375 px phone, Start Battle and Store are off-screen and cannot be scrolled to. On a narrow laptop window both forts are cut off and the menu shows a sideways scrollbar that cuts off "Reset progress". | The game is created at a fixed 1280×720 with no Phaser scale setting. The page centres it with flexbox, so the left side overflows past the edge where it cannot be scrolled. |
| 2 | High | Beast rewards are thrown away | Start a new profile (Storage 3/3), lose stage 1-1. The defeat screen says "+1 beast copy", but the saved profile still has 3 Hounds. | New players start with 3 Hounds and Fort Lv 1 storage holds 3, so storage is full from the first second. Rewards are trimmed to free space with no message. Wins ("+beast copies earned") go through the same code. |
| 3 | Medium | Summoning appears to freeze mid-battle | Keep sending Hounds. Once about 20 have reached the enemy fort, Q and card clicks stop working while enemies walk in. | Units that reach a fort stay there and keep counting toward the 6-per-lane and 20-total caps. They stack on one spot, so 20 look like 1. The "Lane is full" popup exists but is small, at the bottom, and lasts about 1.5 s. |
| 4 | Medium | Countdown shows over the main menu | Click Start Battle. "Get ready 3, 2, 1" plays on top of the menu, not the battlefield. | Seen on screen; the cause was not traced in the code. |
| 5 | Low | Boss rule text is wrong | Menu says "Every 5th stage has a boss", yet stage 1-1 is marked BOSS. | Code makes stage 1 and every 5th stage a boss. |
| 6 | Low | Lab hint points nowhere for new players | Menu says "No hybrids yet. Build one in the Monster Lab!" from the start. | The earliest recipe needs a Tiger, which unlocks at stage 4, and storage is full anyway (bug 2). |

Not a bug: one press of U upgrades the generator exactly once, and refused summons do not cost points.

## Game accuracy

8 of the 11 rules checked behave the way the game describes them (73%). Each rule was checked three ways: what the menu or card says, what the code does, and what happened in play.

| Rule | What the game says | What it does | Match |
| --- | --- | --- | --- |
| Point generator | 2/s → 3/s → 5/s | 2, 3, 5 points per second | Yes |
| Generator upgrade cost | 8 then 16 points | 8 and 16 points; 29 + 3 − 8 = 24 seen in play | Yes |
| Point cap | 99 | 99 | Yes |
| Scout Hound card | 20 HP, 3 attack, cost 2 | 20 HP, 3 attack, cost 2, 0.9 s cooldown | Yes |
| Lanes and keys | Lanes 1–5, cards Q–Y | Keys 1–5 and Q work | Yes |
| Player fort HP | Fort Lv 1 | 2,000 HP at Lv 1 (enemy 1,000) | Yes |
| Stage count | 10 worlds × 10 stages | 100 stages | Yes |
| Full-lane warning | "Lane is full" | Shown, but for about 1.5 s | Yes |
| Boss stages | Every 5th stage | Stage 1 and every 5th stage | No |
| Defeat reward | +4 coins, +1 beast copy | +4 coins; beast copy discarded when storage is full | No |
| Victory reward | Beast copies earned | Same trimming as defeat; lost when storage is full | No |

The victory result comes from reading the code; stage 1-1 was not won during testing.

## Performance

The game runs at a locked 60 fps on desktop; the weak spot is a first-visit download of about 6.4 MB.

| Measure | Result | Verdict |
| --- | --- | --- |
| Frame rate in battle (10 s sample, 600 frames) | 60 fps; slowest frame 17 ms; no frames over 33 ms | Good |
| Server response (time to first byte) | 112 ms | Good |
| Page load / first paint | 1.3 s / 1.3 s | Good |
| JavaScript heap | 12–13 MB | Good |
| Console errors | None | Good |
| JavaScript bundle | 366 KB compressed (1.3 MB unpacked), one file | OK |
| Total first-visit download | About 6.4 MB across 42 files; 41 are PNG images | Needs work |
| World backgrounds | All 10 loaded at start, about 4.3 MB, though only world 1 is unlocked | Needs work |
| Caching | All files, including the hashed JavaScript bundle, sent as `max-age=0, must-revalidate`, so the browser re-checks all 42 files on every visit | Needs work |

Ways to cut the download:

- Load each world's background only when that world opens, or when it unlocks.
- Convert the backgrounds and monster sprites to WebP; large PNG backgrounds usually shrink by more than half.
- Serve files under `/assets/` with `Cache-Control: public, max-age=31536000, immutable` (in `vercel.json`). The JavaScript name already changes on every build; give images a version in their name first, or they will not refresh after an update.

## Recommended fixes

Fix the screen scaling first: it is a one-line change and it opens the game to phone players.

1. **Make the game scale to the screen (bug 1).** Add a scale block to the game config:

```js
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // ...rest unchanged
});
```

2. **Stop losing rewards (bug 2).** Either raise Fort Lv 1 storage above 3, or start new players with 2 Hounds. When storage is full, the result screen should say "Storage full — beast copy not kept".
3. **Show the army caps (bug 3).** Add an "Army 14/20" counter to the HUD and a small count on each lane. Spread out units waiting at the enemy fort so players can see them, and keep the "Lane is full" popup up longer.
4. **Cut the first download.** Lazy-load world backgrounds, convert images to WebP, and set long cache headers (see Performance).
5. **Fix the small things.** Move the countdown onto the battlefield (bug 4); change the menu text to "Stage 1 and every 5th stage has a boss" (bug 5); hide the Lab hint until a recipe is possible (bug 6).

## How it was tested

Testing ran on 12 December 2026 in the Claude desktop app's built-in browser (Chromium), at window widths of 800–1,534 px and an emulated 375×812 phone.

- Played stage 1-1 three times with keyboard and mouse; one game was played to a defeat.
- Read the live JavaScript bundle (`index-CGQfA-iI.js`) to confirm caps, costs, boss rules and reward logic.
- Measured load timing and file sizes with the browser's Performance API, with caching turned off for the size check.
- Measured frame rate over 600 frames while a battle ran with no other input.
- Checked the saved profile in local storage after the defeat.

Not tested: stages past 1-1, the Monster Lab and Store screens in depth, Safari, and real phones (only emulated).
