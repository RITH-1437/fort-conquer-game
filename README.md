# 🏰 Fort Conquer

**5-lane monster strategy game** · summon beasts ➜ push lanes ➜ break the enemy fort.

[![Play](https://img.shields.io/badge/▶_Play_now-fort--conquer--game.vercel.app-2563eb)](https://fort-conquer-game.vercel.app/)
[![Version](https://img.shields.io/badge/version-v1.3.3-16a34a)](public/changelog.html)
[![CI](https://github.com/RITH-1437/fort-conquer-game/actions/workflows/ci.yml/badge.svg)](https://github.com/RITH-1437/fort-conquer-game/actions/workflows/ci.yml)

`TypeScript` · `Phaser 3` · `Vite` · `Supabase` · `Vercel`

---

## 🎮 Game Loop

```mermaid
flowchart LR
    H[🏠 Home] --> S[🛒 Store]
    H --> L[🧪 Monster Lab]
    H --> G[🗺️ Stage Select]
    S --> L
    L --> G
    G --> B[⚔️ Battle]
    B -->|🏆 Win| C[🪙 Coins + next stage]
    B -->|💀 Lose| H
    C --> H
```

---

## ⚔️ Battle

```mermaid
flowchart LR
    P[⚡ Points / sec] --> N[🛣️ Pick lane 1–5] --> K[🃏 Play card] --> U[🐺 Beast marches]
    U --> F{Meets enemy?}
    F -->|Yes| X[💥 Fight]
    F -->|No| E[🏰 Hits Enemy Fort]
    E -->|Fort HP 0| W[🏆 Victory]
```

**Waves per stage:** 🟢 Easy ➜ 🟡 Medium ➜ 🔴 Hard to Break ➜ 👹 **Final Boss**

| | 🐾 Walk | 🪽 Fly |
| --- | --- | --- |
| Lane layer | Ground | Air |
| Blocked by ground enemies | ✅ Yes | ❌ Flies over |
| Can attack | Walk only | Walk + Fly |

**Win** ➜ break the 🏰 Enemy Fort · **Lose** ➜ your 🏯 Fort reaches 0 HP

**Coin skills:** ⚡ Lightning (30) · 🔥 Fireball (50) · 🐾 Beast Claws (40)

---

## 🧪 Monster Lab (3 ➜ 1 fusion)

```mermaid
flowchart LR
    A[Slot 1 · 🧠 Head<br/>skill & element] --> F((🧪 Fuse))
    B[Slot 2 · 🛡️ Body<br/>HP & walk/fly] --> F
    C[Slot 3 · 🦶 Hand & Foot<br/>attack speed] --> F
    F --> H[✨ Hybrid ★1]
    H -->|fuse again| U[⭐ ★2 ➜ … ➜ ★10]
```

- 🔀 **Slot order matters:** `Dog + Lion + Tiger` ≠ `Lion + Dog + Tiger`
- 🐾 + 🐾 + 🐾 or 🪽 + 🪽 + 🪽 only (no mixing walk and fly)
- ♻️ All 3 ingredients are consumed · **22 beasts** ➜ **30 hybrids**

---

## 📈 Progression

| Upgrade | Path |
| --- | --- |
| ⚡ Point generator | Lv 1 ➜ Lv 10 · 1 ➜ 10 points/sec |
| 🏯 Player fort | Lv 1 ➜ Lv 10 · 1,000 ➜ 10,000 HP · more storage |
| 🏹 Hero rank | E ➜ D ➜ C ➜ B ➜ A ➜ S ➜ SS ➜ National ➜ Monarch |
| 🗺️ Campaign | 100 stages · 10 worlds · 👹 every stage ends with a Final Boss (🐾 walk ⇄ 🪽 fly, rotating); stage 1 and every 5th stage add a milestone boss |

🌍 Grassland ➜ Highway ➜ Desert ➜ Cloud Silk ➜ Glass Sea ➜ Frost Field ➜ Stone Waste ➜ Moon ➜ Lava Rift ➜ Sun Core

---

## ⌨️ Controls

| Where | Key | Action |
| --- | --- | --- |
| 🏠 Home | `Enter` · `L` · `S` | Start battle · Lab · Store |
| ⚔️ Battle | `1`–`5` | Pick lane |
| ⚔️ Battle | `Q` `W` `E` `R` `T` `Y` | Summon card 1–6 |
| ⚔️ Battle | `U` | Upgrade generator |
| ⚔️ Battle | `P` / `Esc` · `M` | Pause · Mute |
| 🏁 After battle | `Space` · `N` | Retry · Next stage |

📱 Touch: tap a lane ➜ tap a card.

---

## ☁️ Cloud Save

```mermaid
flowchart LR
    G[👤 Guest<br/>saved on device] -->|Sign in with Google| S[☁️ Auto-sync]
    S -->|new device| P[⬇️ Pull save]
    P -->|both differ| C{Choose save}
    C --> K[✅ Keep one]
```

Playing as a guest always works offline.

---

## 🛠️ Developers

**Requirements:** Node 22+

```sh
npm install
npm run dev        # ➜ http://localhost:5173
npm run build      # ➜ dist/
```

**Checks:**

```sh
npm run typecheck      # types
npm run check:sim      # battle simulation
npm run check:data     # roster, fusion, store
npm run check:profile  # progression and economy
npm run check:challenge && npm run check:guide
```

✅ CI runs ➜ typecheck · build · sim · data · profile · vitest (all tests)

**Cloud save (optional):** `.env.example` ➜ copy to `.env.local` ➜ add Supabase keys ➜ [setup guide](docs/agy/google-cloud-save.md)

> 🔒 Never commit `.env.local`, `secrets/` or OAuth files: they are git-ignored, and a pre-commit hook blocks them.

---

## 🤖 How It's Built

```mermaid
flowchart LR
    CC[CC · core] --> PR
    AGY[AGY · rendering & audio] --> PR
    CX[Codex · data] -->|push only| R[Ready for PR] --> PR
    PR[🔀 Pull request<br/>opened by CC or AGY] --> CI{✅ CI green?}
    CI -->|yes| M[main] --> V[🚀 Vercel deploy]
```

| Doc | What's inside |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Agent rules: ownership, git, Definition of Done |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture and shared contracts |
| [docs/rules.md](docs/rules.md) | Lab and economy rules |
| [docs/audit_report.md](docs/audit_report.md) | Latest project audit |
| [Changelog](public/changelog.html) | What's new in each version |
