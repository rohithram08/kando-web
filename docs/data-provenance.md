# Kando Japanese — Data & Asset Provenance Audit

> **Policy:** Kando Japanese separates application source code from derived open-licensed datasets. Derived dictionary/stroke/pitch datasets (JMdict/EDRDG, KanjiVG, Kanjium) are published/attributed under their respective Share-Alike licences (`CC BY-SA 4.0` / `CC BY-SA 3.0`) without encumbering the application code. No proprietary competitor word lists, unit names, layouts, or illustrations are used.

| Dataset / Asset | Location | Origin / Upstream | Licence | Share-Alike / Obligation | Verification Status |
| --- | --- | --- | --- | --- | --- |
| **G3 N5 Vocab Units** | `public/data/vocab/v1/n5_units.json` & `CREDITS.json` | Derived from `content/vocabulary/n5.json` + `content/translations/{en,ta,hi,...}/vocabulary.json` (JMdict/EDRDG-aligned tags, original unit grouping & metadata) | **CC BY-SA 4.0** (for derived dictionary data) | Attribution to EDRDG/JMdict on `/credits`; link to CC BY-SA 4.0; JLPT level tagged as *approximate* | **Verified (2026-12-12)** for G3 N5 pilot |
| **Existing N5–N3 Vocab** | `content/vocabulary/n{3,4,5}.json` | Community JLPT tags (`tanos_n5`, `genki`, `minna`) + internal examples | **Needs upstream JMdict normalization** | Tagging references textbook/Tanos indices; replace/normalize against JMdict XML snapshot in next data pass | **Tracked for JMdict replacement** |
| **Existing N1–N2 Vocab** | `content/vocabulary/n{1,2}.json` | Legacy `evanclan/OpenJLPT` word list + Kando examples (`tags` contain only POS/level) | **Normalized POS tags; upstream list unverified** | Regenerate N1/N2 word selection from an official JMdict XML snapshot (`ftp.edrdg.org`) before store submission | **POS normalized (2026-12-14); JMdict XML swap pending** |
| **Kanji Stroke Data** | `src/data/kanji/verifiedKanjiStrokes.json` | KanjiVG (Ulrich Apel & contributors) | **CC BY-SA 3.0** | Attributed on `/credits`; derived stroke JSON subject to CC BY-SA 3.0 | **Confirmed** |
| **Pitch Accent Data** | `src/data/pitch/pitchData.js` | Kanjium / NHK pitch accent dataset | **CC BY-SA 4.0** | Attributed in file header & `/credits` | **Confirmed** |
| **Graded Reader Stories** | `public/data/reading/v1/n{1..5}_stories.json` | Original Kando Japanese corpus | Proprietary (Kando Japanese) | N/A | **Confirmed** |
| **Koe Lab Tips** | `src/data/speech/koeLabTips.json` | Original Kando Japanese copy | Proprietary (Kando Japanese) | Gated behind `KOE_TIPS_REVIEWED` until native-teacher review | **Needs native review** |
| **Mascot Artwork** | `public/favicon.svg`, `src/components/mascot/*`, `public/icons/*` | Original Kando Kitsune-Daruma SVG & "K" PWA lettermark (replaced legacy slime dome on 2026-12-12) | Proprietary (Kando Japanese) | N/A | **Replaced (2026-12-12)** |
| **Sound Effects** | `public/audio/*.mp3` | Unused legacy files | **Removed (2026-12-12)** | Deleted all 5 unused `.mp3` files (`0` references in `src/`); app uses procedural WebAudio | **Cleared (2026-12-12)** |
| **3D Sensei Model** | `public/models/hana-sensei.glb` | Exported via `Khronos glTF Blender I/O v4.2.57` (no `VRM`/`VRMC_vrm` license meta in binary) | **Unverified** | Confirm original VRoid Studio / BOOTH commercial licence or replace with verified VRoid sample before store submission | **Inspected (2026-12-14); owner receipt needed** |

## Non-English Translation Review
- G3 unit titles, goals, and non-English (`ta`, `hi`, etc.) meanings/examples are marked `needsNativeReview: true` in `CREDITS.json` / UI beta badge until reviewed by a native Tamil/Hindi teacher.
