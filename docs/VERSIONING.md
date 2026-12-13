# Versioning & Changelog Procedure (Agent Memory)

**Every shipped update MUST:**

1. **Bump `src/core/version.ts`** — increment `APP_VERSION` (`1.x.x` semver).
2. **Add a top entry in `src/core/changelog.ts`** — `version: APP_VERSION_LABEL`, date, title, tag (`NEW` | `FIX` | `ART` | `PERF`), 2–3 highlights.
3. **Mirror in `docs/agy/CHANGELOG.md`** — same entry, Markdown format.
4. **Mirror in `public/changelog.html`** — same entry, HTML timeline format (optional but preferred).
5. **Run `npm run check:profile`** — it enforces the drift guard (`latest changelog entry matches APP_VERSION`).

---

## Versioning Rules

| Change type | Version bump |
|-------------|--------------|
| New feature / content | Minor (1.x → 1.x+1) |
| Bug fix / polish | Patch (1.x.y → 1.x.y+1) |
| Breaking data/contract migration | Major (1.x → 2.0) — rare, needs user OK |

---

## Changelog Entry Template

```ts
{
  version: 'v1.1.0',              // MUST equal APP_VERSION_LABEL
  date: 'Dec 13, 2026',           // ship date
  title: 'Short descriptive title',
  tag: 'NEW',                     // NEW | FIX | ART | PERF
  highlights: [
    'Player-facing bullet 1',
    'Player-facing bullet 2',
    'Player-facing bullet 3',
  ],
}
```

---

## File Ownership

| File | Owner |
|------|-------|
| `src/core/version.ts` | CC (core config) |
| `src/core/changelog.ts` | AGY (rendering/vfx) |
| `docs/agy/CHANGELOG.md` | AGY |
| `public/changelog.html` | CC (root/public) |

---

## Enforcement

- `src/ui/profile/profile-check.ts` runs at `npm run check:profile` and fails if the newest `CHANGELOG_ENTRIES` entry doesn't match `APP_VERSION_LABEL`.
- PR description must list the version bump and changelog entry.
- Do NOT ship without all four steps above.