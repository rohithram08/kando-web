# Data & Asset Licences

## Clean-Room Policy
Kando Japanese does **not** copy any layout, illustration, UI text, audio, or word list from SakuraSpeak, Renshuu, Udoon, Onigiri Tango, or any other proprietary platform.

## Approved Data Sources & Attribution
Any future vocabulary, example sentences, audio, or kanji data added to Kando Japanese must come from an open-licenced source with attribution recorded below before merging:

| Asset / Dataset | Source | Licence | Status / Notes |
| --- | --- | --- | --- |
| Curated pronunciation tips (`koeLabTips.json`) | Original Kando Japanese copy | Proprietary (Kando Japanese) | Marked `needs_native_teacher_review` |
| Speech synthesis (`0.65x`–`1.0x`) | Browser Web Speech API (`speechSynthesis`) | Device/OS provided | Zero third-party audio files bundled |
| Mock exam listening audio | VOICEVOX Nemo (`https://voicevox.hiroshiba.jp/nemo/term/`) | VOICEVOX Nemo Terms | Required credit `"VOICEVOX Nemo"` shown on `/credits` & certificates; streamed from DB via signed API URLs only (zero files in `kando-web`) |
| *(Future)* Open vocabulary/sentences | e.g. JMdict / EDRDG, Tatoeba | CC-BY-SA / CC-BY 2.0 FR | Record exact snapshot date & attribution here before import |

## Audit status (2026-12-11)

Public attribution lives in `src/data/credits.js` and is shown at `/credits`. Every row below must be resolved before a store submission.

| Asset | Status | Action needed |
| --- | --- | --- |
| KanjiVG stroke data | CC BY-SA 3.0: attribution shown. Share-alike applies to the derived stroke data. | Decide whether the derived stroke JSON must be published under CC BY-SA 3.0, and note it here. |
| Jisho.org API / JMdict (`kando-api/src/services/dictionaryService.ts`) | Attributed. Jisho's API is unofficial. | Confirm Jisho permits production use, or switch to a self-hosted JMdict import (EDRDG licence). |
| OpenJLPT N1/N2 vocab | **POS tags normalized; upstream word-list order unverified.** | `n1.json`/`n2.json` contain only POS/level tags and Kando examples; regenerate from an official JMdict XML snapshot before store submission. |
| DiceBear styles (avataaars, lorelei, notionists, open-peeps) | Attributed. | Re-check each style's licence on dicebear.com before launch. |
| `public/audio/*.mp3` sound effects | **Removed (2026-12-12).** | Unused unverified `.mp3` files deleted; app uses procedural WebAudio (`soundEffects.js`) and Web Speech API only. |
| Picture Words illustrations (`public/data/memory/*`) | OpenMoji (`CC BY-SA 4.0`); attribution added to `credits.js` / `/credits`. | Share-alike applies to remixed artwork; verify `public/data/memory/art.json` attribution stays current. |
| Practice example sentences (`public/data/sentence-credits.txt`) | Selected Tatoeba pairs via ManyThings (`CC BY 2.0 France`); credited on `/credits`. | Keep `/data/sentence-credits.txt` synchronized when editing `scripts/extra-examples.json`. |
| `public/models/hana-sensei.glb` | **Blender-exported glTF 2.0 (`Khronos glTF Blender I/O v4.2.57`); VRM license metadata stripped.** | Confirm original VRoid Studio / BOOTH commercial-use receipt before store submission, or swap to a verified VRoid default sample. |
| Mascot (`public/favicon.svg`, `src/components/mascot/*`) | Replaced blue dome slime artwork with original Kando Kitsune-Daruma vector + 3D ears/bell on 2026-12-12. | Visual IP risk cleared; optional legal sign-off before store submission. |
