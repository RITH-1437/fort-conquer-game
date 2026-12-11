# Starter Config Notes — Fort Conquer Rebuild

## 1. `package.json`

- Name `fort-conquer-rebuild`, `"private": true`, `"type": "module"`.
- Scripts:

  | Script      | Command                        |
  | ----------- | ------------------------------ |
  | `dev`       | `vite`                         |
  | `build`     | `tsc --noEmit && vite build`   |
  | `preview`   | `vite preview`                 |
  | `typecheck` | `tsc --noEmit`                 |
  | `check:sim` | `node scripts/sim-check.ts`    |

- Dependencies: `phaser` (`^3.90.0`).
- Dev dependencies: `typescript` (`^7.0.2`), `vite` (`^8.4.2`).

## 2. `tsconfig.json`

- **Target & module:** `"target": "ES2023"`, `"module": "ESNext"`, `"lib": ["ES2023", "DOM", "DOM.Iterable"]`, `"moduleResolution": "bundler"`, `"isolatedModules": true`, `"noEmit": true`.
- **Strict checks (multi-agent contract safety):** `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"noFallthroughCasesInSwitch": true`, `"forceConsistentCasingInFileNames": true`.
- **Headless-core options:** `"allowImportingTsExtensions": true`, `"erasableSyntaxOnly": true`, `"verbatimModuleSyntax": true`, so `src/core` and `scripts/` run in Node without a build step.
- **`"skipLibCheck": true`:** Phaser 3's bundled types reference `ActiveXObject`, which newer DOM libs dropped.
- **Path aliases** (relative `paths`, no `baseUrl`, which TypeScript 6+ deprecates):

  | Alias          | Path              |
  | -------------- | ----------------- |
  | `@core/*`      | `src/core/*`      |
  | `@data/*`      | `src/data/*`      |
  | `@ui/*`        | `src/ui/*`        |
  | `@rendering/*` | `src/rendering/*` |
  | `@audio/*`     | `src/audio/*`     |

- **Include:** `["src", "scripts"]`.

## 3. `vite.config.ts`

- Matching `resolve.alias` entries via `fileURLToPath(new URL(..., import.meta.url))` for `@core`, `@data`, `@ui`, `@rendering` and `@audio`.
- Dev server: `port: 5173`, `open: false`.
- Build: `target: 'es2023'`, `sourcemap: true`, `chunkSizeWarningLimit: 1500`.

## 4. Worktree Sync After Config Commit

Commit the starter config on `main`, run `npm install`, then merge `main` into `cc-work`, `codex-work`, `oc-work` and `agy-work` (`fc-cc`, `fc-codex`, `fc-oc`, `fc-agy`).
