/**
 * Player-facing app version — the SINGLE source of truth.
 *
 * MANDATORY AGENT MEMORY: every update ships with
 *   - a bump of `APP_VERSION` here,
 *   - a matching top entry in `src/core/changelog.ts`,
 *   - mirrors in `docs/agy/CHANGELOG.md` and `public/changelog.html`.
 * `npm run check:profile` fails when the changelog and this constant drift.
 * See `docs/VERSIONING.md`.
 */
export const APP_VERSION = '1.3.1';
export const APP_VERSION_LABEL = `v${APP_VERSION}`;
