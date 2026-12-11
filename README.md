# kando-web

Separated Frontend Web repository for Kando Japanese.

## Modular Layout
- `src/main.tsx` / `src/App.tsx` — Root entrypoints
- `src/app/` — App shell setup, section config, PWA registration & chunk recovery
- `src/auth/` — Cookie/hint auth store, `AuthGuard`, login/register flows
- `src/api/` — Typed Axios HTTP client (`withCredentials`, CSRF, single-flight refresh, `Retry-After` parsing) + `contracts/progress-contract.json`
- `src/shell/` — `Layout`, `Navbar`, `MobileNav`, `CommandPalette`, `UpdatePrompt`, `InstallBanner`
- `src/screens/` — Route screen barrels (transition target for R3 `JSX -> TSX` migration)
- `src/ui/` & `src/styles/` — Shared UI controls and design tokens
- `src/mocks/` & `mock-public/` — Static mock fixtures for offline/E2E harnesses
- `tests/` & `playwright.config.ts` — Contract/architecture tests + R4 Playwright E2E config
- `docker/` & `Dockerfile` — Static Nginx deployment container

## Commands
- `npm run dev` — Local Vite dev server (proxies `/api` to `VITE_DEV_API_TARGET`)
- `npm run lint` — ESLint across `src` and `tests`
- `npm test` — Run full Vitest suite
- `npm run build && npm run dist:grep` — Production bundle + secret/leak gate
