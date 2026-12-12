# Google Cloud Save Setup (Supabase)

Fort Conquer stores player progress (`PlayerProfile`) locally in `localStorage` and syncs it automatically to Supabase Postgres whenever the player signs in with Google.

## 1. Create the Database Table & RLS Policies

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`docs/agy/supabase-cloud-save.sql`](./supabase-cloud-save.sql).
   - Creates `public.player_profiles` (`user_id`, `profile jsonb`, `updated_at`).
   - Enables Row Level Security so each player can only read and write their own save.

## 2. Enable Google Sign-In

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** (Web application):
   - **Authorized JavaScript origins**:
     - `http://localhost:5173`
     - `https://fort-conquer-game.vercel.app`
   - **Authorized redirect URIs**:
     - `https://<your-project-ref>.supabase.co/auth/v1/callback`
2. In Supabase Dashboard → **Authentication → Providers → Google**:
   - Enable Google and paste your Google **Client ID** and **Client Secret**.
3. In Supabase Dashboard → **Authentication → URL Configuration**:
   - Set **Site URL** to `https://fort-conquer-game.vercel.app`
   - Add **Redirect URLs**:
     - `http://localhost:5173`
     - `https://fort-conquer-game.vercel.app`

## 3. Configure Environment Variables

Copy `.env.example` to `.env.local` for local testing and add the same two variables in **Vercel → Project Settings → Environment Variables**:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

Redeploy on Vercel (or restart `npm run dev`) so Vite bakes the `VITE_*` variables into the bundle.

## How Cross-Device Sync Works

- **Guest play**: Works offline with `localStorage` even without signing in (or when env vars are not set).
- **First sign-in**: Uploads your current device's progress to your Google account.
- **New device sign-in**: If the new device has only the default Stage 1 starter profile, your Google Cloud save is downloaded automatically.
- **Conflict resolution**: If both the device and Google Cloud have different progress, a side-by-side **Choose Which Save to Keep** modal lets you compare Stage, Coins, Fort Level, and Army and pick **Keep Cloud Save** or **Keep Local Save**.
- **Auto-sync**: Every battle result, Store purchase/upgrade, Lab fusion, and progress reset saves locally right away and syncs to Supabase in the background (with an automatic flush when closing or hiding the tab).
