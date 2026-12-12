# Mobile performance notes

Run `npm run build && npm run check:bundle` (CI should too). The script fails if first-load JS exceeds its
budget or if a heavy chunk is statically imported by the entry or the public landing page.

## Measured (production build, gzipped)

| | Before | After |
| --- | --- | --- |
| Entry chunk (`index-*.js`) | 2,797 KB raw / **765 KB gz** | 459 KB raw / **142 KB gz** |
| First-load graph (entry + router/query/zustand) | ~830 KB gz | **209 KB gz** |
| Landing page extra downloads | pulled the 4.6 MB content provider (951 KB gz) | none |
| Kanji page chunk | 1,620 KB raw | stroke data (1.3 MB) split out, fetched on first stroke view |
| Fonts | duplicate load, one render-blocking CSS `@import` | one non-blocking `<link>` |

## What changed

1. **Locales are lazy** (`src/i18n/translationResolver.ts`). Every language's UI strings and all curriculum
   translations used to be `import.meta.glob(..., { eager: true })`, i.e. 2.4 MB of JSON in the entry chunk.
   English UI (40 KB) stays bundled as the fallback; the active language is fetched before first render
   (`main.jsx`, 2.5 s cap); curriculum loads on first use and re-renders subscribers via `useLocaleDataStore`.
2. **Landing page no longer imports the content provider.** It needed one number (`BUNDLED_KANJI_COUNT`);
   a test keeps it in sync with the real data. Note `content/manifest.json` `stats.kanji` is stale (960 vs 1,880 real).
3. **Kanji stroke database is lazy** (`ensureVerifiedStrokes()` in `kanjiStrokeService.js`).
4. **Listening fallback scenarios (130 KB) load on demand**; `api/listening.ts` is imported by a global hook.
5. **Graded Reader page is a lazy route** like every other page.
6. **Fonts**: removed the CSS `@import`; the `index.html` link is non-blocking with a `<noscript>` fallback.

## Remaining work, biggest first

- **Content provider is one 4.6 MB chunk (951 KB gz)** containing all five JLPT levels of vocabulary, kanji,
  grammar and lessons plus every language's translations. An N5 learner downloads N1. Splitting per level
  needs an async API: `data/index.js` builds `VOCABULARY` / `KANJI` / `GRAMMAR` at import time and ~10 pages read
  them synchronously.
- **`public/models/hana-sensei.glb` is 15.8 MB** (loaded only on the Sensei page). Compress with meshopt/Draco
  and WebP textures, but verify the VRM extensions survive and check it visually. `public/models/candidates/*.glb`
  and ~6 MB of `public/data/reading/v1/*.json` also ship; confirm each is actually used.
- **three.js (716 KB) and recharts (329 KB)** are correctly on-demand; keep them that way (the budget script enforces it).
- Self-host Inter and Noto Sans JP (e.g. `@fontsource`) to remove the Google Fonts round trips entirely.
- Add a Lighthouse CI run on `/` and `/dashboard` with a throttled mobile profile.
