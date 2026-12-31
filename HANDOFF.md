# AI Agent Handoff Log (`kando-web`)

> Prepend newest entries at the top. Both **Gemini Antigravity** and **ChatGPT Astra / Codex** read this before starting work and update it before pushing.

---

### 2026-12-30 | Astra / Codex | `codex/reader-interactions`

ReadingPractice, ReadingZigZagPath, StoryReader, ReadingPage and readerNavigation.js add scoped keyboard controls, touch paging, sentence navigation, focus return, varied answer choices and safer story progress rendering. ReadingZigZag.test.tsx and smoke.spec.ts cover the flows. Practice and library path geometry matched main at 1366, 390 and 320px. No CSS, dashboard, API or environment changes. Next step is review before release, then physical device verification.

### 2026-12-30 | Astra / Codex | `codex/dashboard-interaction`

Based on main at 3d74d18, including the restored reader. Dashboard.jsx and ProgressChart.jsx improve keyboard tabs, loading, focus return and screen reader feedback. DashboardInteractive.test.tsx and smoke.spec.ts cover the controls. No API, environment, CSS or reader changes. Compare the dashboard and reader with the live desktop and phone baseline after release.

### 2026-12-29 | Astra / Codex | `codex/study-release-0023`

Rebuilt vocabulary and Kanji study, grammar pictures, graded reading, auth, dashboard and mobile navigation. Updated src, scripts, content, public assets, tests, Vercel headers and API contract mirrors. No new environment variables. Requires kando-api with 0023 and reader sync first. Web type checks, lint, build, catalog, Vitest and desktop/mobile browser tests passed. Verify the production course, login and reader stars after deployment.

## Current Baseline
- **Default Branch (`main`):** `fe46fbc` (2026-12-27) — Teach Kanji through illustrated lessons and localize vocabulary across 26 languages.
- **CI Status:** `CI (kando-web)` passing on `main` (`fe46fbc`).
- **Active Open Questions / Next:**
  - Coordinate with `kando-api` on `Email Delivery Retry Cron` secret configuration (`API_CRON_URL`, `CRON_SECRET`).
  - Keep `src/api/contracts/` synced with `kando-api/openapi/` and `content/translations/` aligned with `kando-api/content/translations/`.

---

## Entry Template (Copy for New Entries)
```markdown
### YYYY-MM-DD | <Antigravity / Astra> | `<branch-name>`
- **Feature / Fix:** Short summary
- **Files Changed:** Key files/directories modified
- **Cross-Repo Impact (`kando-api`):** None / Requires companion PR or script sync (`level-bank.mjs`, `index-vocab-units.mjs`, `openapi`, etc.)
- **Verification:** Commands run & results (`npm test`, `typecheck`, `test:e2e`, etc.)
- **Next / Notes for Other Agent:** What remains or must not be overwritten
```

---

## History
### 2026-12-27 | Baseline Snapshot | `main` (`fe46fbc`)
- **Feature / Fix:** Added illustrated Kanji lessons and localized vocabulary across 26 languages.
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` commit `52f663b` (`Add multilingual vocabulary dictionaries and 568 graded Kanji study lookups`).

### 2026-12-26 | Milestone Snapshot | `main` (`d09e3b7`)
- **Feature / Fix:** Refreshed account pages, restored Graded Reader links, and completed picture practice contexts.
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` commit `11518a8` (`Simplify returning sign-in, guard account setup and align JLPT vocabulary contexts`).

### 2026-12-24 | Milestone Snapshot | `main` (`8227ce3`)
- **Feature / Fix:** Shipped graded picture study (`public/data/memory/N1..N5.json`, `src/features/pictures/`), local learner profiles, TOTP MFA (`FactorSettings.jsx`), and Guardian backup UI (`GuardianBackups.jsx`).
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` commit `8d297c7` (migrations `0020`–`0022`, `docs/learner-release.md`).

### 2026-12-19 | ChatGPT Astra / Codex | `codex/study-experience` (PR #1 Merged)
- **Feature / Fix:** Added public 3-word N5 first lesson (`FirstLesson.jsx`), Kana Studio next/missed filters, offline/online dictionary alignment, legacy SRS card resolution, and 12-item individual vocab answer submission.
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` PR #1 (`codex/learner-progress`).
