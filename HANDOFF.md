# AI Agent Handoff Log (`kando-web`)

> Prepend newest entries at the top. Both **Gemini Antigravity** and **ChatGPT Astra / Codex** read this before starting work and update it before pushing.

---

### 2026-12-31 | Antigravity | `feat/jlpt-mock-exam-m1`
- **Feature / Fix:** Built **Checkpoint M1** frontend (`Nihongo Master Mock Exam` at `/mock-exam`, **not** merged/deployed; **zero** exam questions, answers, explanations, or listening audio shipped in `kando-web`):
  - Synced `src/api/contracts/{openapi.json,api-contracts.ts}` from `kando-api`, added `src/api/mockExams.ts` (including Blob audio fetch with HttpOnly cookie auth), added `mock_exam` entry (`group: 'practice'`) in `src/config/sections.js`, wired `/mock-exam` in `src/App.tsx`, and added `nav.mock_exam` + `mockExam.*` keys across all 12 `src/locales/*/ui.json` files.
  - Built `src/pages/MockExamPage.tsx` and `src/components/mockExam/{ExamRubyText,MockExamIllustration,SectionTimerBar,SectionBreakModal,ListeningAutoPlayer,ExamScoreReport,ExamCertificate}.tsx`: authentic JLPT `{漢字|かな}` furigana + `[[underline]]` focus spans, programmatic geometric SVG listening scenarios/clocks/calendars/flyers, section-by-section server-synced countdown timer (Official) & untimed stopwatch (Practice), mandatory confirmation modal between sections, auto-playing locked listening tracks with fixed answer gap (Official) vs replayable practice mode, diagnostic breakdown bands (Unofficial / Estimated Score), Practice-only question-by-question explanations, and downloadable PNG/printable unofficial certificate on Official Pass crediting `"VOICEVOX Nemo"`.
  - Credited `"VOICEVOX Nemo"` in `src/data/credits.js` (`/credits`) and `docs/data-licences.md`; added mock-bank leak check to `scripts/dist-grep.mjs`.
  - Added synthetic unit tests `src/pages/__tests__/MockExamPage.test.tsx` and Playwright desktop/mobile E2E `tests/e2e/mockExam.spec.ts`.
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` branch `feat/jlpt-mock-exam-m1` (migration `0024_jlpt_mock_exams.sql` + `/api/mock-exams/*`).
  - Extended `src/components/mockExam/MockExamIllustration.tsx` with clean geometric SVG booklet tokens (`notebook`, `ruler`, `cake`, `cup`/`tea`, `flower`, `ticket`, `shoes`, `shirt`, `key`, `phone`, `letter`, `bus`, `glasses`, `box`, `map`, plus additional scene arrow hints) for N5 Papers 1–5 while keeping zero exam questions or scripts in `kando-web`.
- **Verification:** `level-bank.mjs --check`, `memory-cards.mjs --check`, `test-picture-catalog.mjs`, `npm run typecheck`, `npm run lint` (`0` errors / `0` warnings), `npx vitest run --maxWorkers=2`, `npm run build`, `npm run dist:grep`, `npm run check:bundle`, `4/4` Playwright `mockExam.spec.ts` desktop/mobile E2E, and `ZERO_EXAM_CONTENT_IN_KANDO_WEB` scan passed.

### 2026-12-31 | Antigravity | `fix/hana-sensei-3d-and-ui`
- **Feature / Fix:** Fixed blank white Hana-sensei 3D rendering under production CSP, resolved toolbar/bubble collisions, and hardened Sensei history parsing:
  - Updated `vercel.json` `Content-Security-Policy` to allow `blob:` in `connect-src` (fixes Three.js `ImageBitmapLoader` `fetch(blob:...)` failures that stripped all 18 embedded PNG textures on `/models/hana-sensei.glb`) and `'wasm-unsafe-eval'` in `script-src`.
  - Tuned `SenseiGLBLoader.tsx` (`emissiveIntensity = 0.35` on `emissiveMap` materials, balanced roughness/`envMapIntensity`, array-safe material iteration) and `SenseiCharacter.tsx` studio lighting (`toneMappingExposure = 1.02`, softer ambient/directional/point lights), re-positioned Hana (`[-0.76, 1.46, 0]`) & Slime (`[0.94, 0.90, 0]`) billboards with zero corner overlap, compact single-line Slime header, and non-clipped wrapping quick prompts.
  - Docked `SenseiActionStrip.tsx` cleanly above `<main>` in `SenseiPage.tsx` with `whitespace-nowrap` Japanese action buttons so the toolbar never overlaps Hana's speech bubble.
  - Hardened `senseiStore.ts` `fetchHistory` against `{ history: [...] }` / non-array payloads (`TypeError: reverse is not a function`).
- **Cross-Repo Impact (`kando-api`):** Paired with `kando-api` branch `fix/sensei-study-level-context` (`senseiContext` + `senseiPrompts` `studyLevel` priority).
- **Verification:** `vitest` (`SenseiPage`, `SenseiActionStrip`, `SenseiMobileDock`, `vercelConfig` — CSP regression test added), `typecheck`, `lint`, `build`, `dist:grep` (`179` files), `check-study-coverage.mjs`, and headless Chrome `diag-hana.cjs` WITH injected `vercel.json` CSP confirmed zero console errors, full kimono textures, and clean bubble spacing. Full CI + Playwright E2E run on PR.

### 2026-12-31 | Antigravity | `fix/kanji-vocab-mnemonics-ui`
- **Feature / Fix:** Unified Kanji & Vocabulary into deduplicated interactive mnemonic-driven studios and repaired corrupted meanings/picture mnemonics:
  - Fixed corrupted dictionary entries (`n5v1447` `放送`, `n4_973` `みんなの学校`, `n4k139` `太` in `en`/`ta`/`hi` dictionaries & `curriculum.json`), fixed 7 `scripts/picture-bridges.json` icons, added explicit `scripts/illustration-overrides.json` entries, fixed `ん`/`づ`/`ず`/`ぢ`/`しょ` sound-clue collisions + parenthetical `coreMeaning` parsing + ambiguous kanji component exclusions in `scripts/memory-cards.mjs`, and rebuilt `public/data/memory/*.json` and `public/data/vocab/v1/n{4,5}_units.json`.
  - Added `cleanMnemonicDeck` & cleaner `story()` in `src/features/pictures/cards.js`, interactive `.pm-path` beats & indoor/city scenes in `Scene.jsx`, dark-mode path contrast in `pictures.css`, and `VocabMnemonicStudio.tsx` (`Explore & Recall`, `Sound Builder`, `Picture → Word`, `Fill Sentence`, `InlineWordMnemonic`). Unified `/vocabulary` onto `VocabUnitsPage.tsx` (removing `(Approximate)` noise, `/pictures` links, machine-translation badge spam, and nested `role="button"` on flip cards; guest `/pictures` & `/guest` preserved).
  - Created `src/components/kanji/kanjiMnemonics.ts` and `KanjiMnemonicsTab.tsx` (`Visual Shape Stories`, `Parts & Memory`, `Combine Parts Game`), added `dedupeKanjiList` + `aliasIds` lookup in `kanjiHelpers.ts`, added `Visual Parts & Memory Cue` to `KanjiDetailModal.jsx` and `KanjiFlashcardsTab.tsx`, unified `KanjiPage.jsx` around 6 top-level tabs (`Browse`, `Mnemonics`, `Flashcards`, `Stroke Practice`, `Quizzes`, `Progress`) without `<details>` or duplicate controls, and added `kanji.memory_cue` to all 12 `src/locales/*/ui.json` files.
- **Cross-Repo Impact (`kando-api`):** Requires companion PR `fix/sync-corrupted-vocab-kanji-meanings` syncing `n5v1447`, `n4_973`, `n4k139`.
- **Verification:** `level-bank.mjs --check`, `memory-cards.mjs --check`, `test-picture-catalog.mjs ../kando-api`, `check-meanings.mjs ../kando-api`, `check-study-coverage.mjs`, `typecheck`, `lint`, `build`, `dist:grep` (`179` files), `check:bundle` (`198 KB` / `238 KB` gzipped), targeted Vitest (`KanjiModule`, `VocabUnitsPage`, `VocabularyStudy`, `KanjiDetailModal`, `shapeLessons`, `vocabUnits`, `kanjiCoverage`, `GrammarAndKanjiPages`, `keyCoverage`, `localizationParity`), and `18/18` targeted Playwright desktop/Pixel 7 E2E tests via Chrome. `test-picture-render.mjs` & full Linux CI run on PR.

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
