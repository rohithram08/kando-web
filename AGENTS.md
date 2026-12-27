# AGENTS.md — kando-web Collaboration & Engineering Rules

This repository (`rohithram08/kando-web`) is co-developed by **Gemini Antigravity** and **ChatGPT Astra / OpenAI Codex** alongside the companion backend repository **`rohithram08/kando-api`**.

## 1. Session Start Protocol (Mandatory)
Before editing any file:
1. Run `git pull` and inspect recent history (`git log -n 5 --stat`).
2. Read `HANDOFF.md` to see the latest changes, active branches, and next tasks from the other AI agent.
3. If your task touches API payloads, auth, progress/XP, vocabulary units, or curriculum content, also check `../kando-api/HANDOFF.md` (or `rohithram08/kando-api` on GitHub).

## 2. Branching & Coordination Rules
- **Never push directly to `main`** when collaborating asynchronously; create a clear feature branch (e.g., `feat/antigravity-<topic>` or `codex/<topic>`) and open a Pull Request.
- State clearly in PR descriptions whether a companion `kando-api` change must be deployed or tested together (see `docs/practice-review.md` and `kando-api/docs/learner-release.md`).

## 3. Cross-Repo Sync Rules (`kando-web` ↔ `kando-api`)
Whenever you modify any of the following, keep both repos synchronized:
- **JLPT Vocabulary / Kanji Lists (`content/vocabulary/n*.json`, `content/kanji/n*.json`):**
  Run `node scripts/level-bank.mjs --write ../kando-api` (or verify `node scripts/level-bank.mjs --check`) so `src/levelBank.ts` matches in both repos.
- **Vocabulary Units (`public/data/vocab/v1/n*_units.json`):**
  After regenerating units, run `node scripts/index-vocab-units.mjs ../kando-web` from `../kando-api` and commit the updated `src/data/vocabUnitIds.json` in `kando-api`.
- **Graded Dialogues / Guided Topics / Listening Scenarios:**
  - `src/content/level-dialogues.json` ↔ `kando-api/src/services/gradedDialogues.ts`
  - 50 guided conversation pairs ↔ `kando-api/src/services/guidedTopics.ts`
  - `src/data/listening/scenarios.ts` ↔ `kando-api/src/services/listeningContentService.ts`
- **API & Progress Contracts (`src/api/contracts/`):**
  Keep `api-contracts.ts`, `openapi.json`, and `progress-contract.json` aligned with `kando-api/openapi/`.

## 4. Verification Gate Before Pushing
Run the CI checks from `.github/workflows/ci-web.yml`:
```bash
node scripts/level-bank.mjs --check
node scripts/memory-cards.mjs --check
node scripts/test-picture-catalog.mjs
npm run typecheck
npm run lint
npm test
npm run build
npm run dist:grep
```
Run `npm run test:e2e` for UI/auth/landing/practice flow changes.

## 5. Session End Protocol (Mandatory)
Before finishing or opening a PR:
1. Prepend a concise entry to the top of `HANDOFF.md` (Agent name, Date, Branch, Summary, Files touched, Cross-repo impact, Next steps).
2. Write clear commit messages explaining **what** changed and **why**.
