# Fort Conquer Game

A 5-lane strategy game about capturing and defending forts. Built with TypeScript, Phaser 3, Vite, and Supabase (Google Account cloud save).

Play online: https://fort-conquer-game.vercel.app/

## Current Release — v1.3.0

- New players get a skippable guide before their first battle.
- The weekly challenge rotates its deterministic battle rule each Monday UTC and tracks personal best times locally.
- Existing campaign stages, rewards, and progression remain available from the challenge mode.

See the [full changelog](public/changelog.html).

## Google Account & Cloud Save

- Click **Sign in with Google** in the top bar of the Home screen to back up your progress (stages cleared, coins, beasts, hybrids, fort level, and generator level) and continue on any device.
- Progress saves locally right away and syncs automatically to Supabase Postgres after battles, Store purchases, and Monster Lab fusions.
- Signing in on a new device pulls your cloud save automatically. If both the device and Google Cloud have different progress, a side-by-side **Choose Which Save to Keep** dialog lets you pick which one to keep.
- Playing without signing in (guest mode) continues to work offline with `localStorage`.

### Local Cloud-Save Setup

Create `.env.local` (see `.env.example`) with your Supabase credentials:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-publishable-or-anon-key>
```

Then run [`docs/agy/supabase-cloud-save.sql`](docs/agy/supabase-cloud-save.sql) in Supabase and enable the Google Auth provider — full steps are in [`docs/agy/google-cloud-save.md`](docs/agy/google-cloud-save.md).

## Run

Requires Node 22+.

```sh
npm install
npm run dev     # http://localhost:5173
npm run build
```

## Checks

```sh
npm run typecheck
npm run check:sim
npm run check:data
npm run check:profile
npm run check:challenge
npm run check:guide
```

## Docs

- [AGENTS.md](AGENTS.md): rules for the AI agents building the game
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): architecture and contracts
- [docs/agy/google-cloud-save.md](docs/agy/google-cloud-save.md): Google Sign-In & Supabase cloud save setup
- [docs/](docs/): design notes
