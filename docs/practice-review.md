# Practice content maintenance

The vocabulary and kanji source lists are in content. The original story library remains optional. The generated practice index reuses individual sentences from those stories and Kando's vocabulary translations. Sources are local IDs. Retain the original attribution and check content permissions before distribution. This index is a study aid, not an official JLPT list.

## Rebuild

Run from kando-web with Python 3.12 and an isolated environment containing SudachiPy 0.7.0 and SudachiDict-core 20261015. These are authoring tools only. The app needs no Python installation or dictionary downloads.

1. Run `node scripts/level-bank.mjs --check ../kando-api` to compare both catalogs with the source lists. Use --write after reviewing intentional changes.
2. Run `python scripts/build-practice.py --check`. Omit --check to regenerate after a curriculum change.
3. Run `npm test -- src/content`. The coverage test compares displayed kanji to the cumulative sets. Review vocabulary, meanings, inflections, furigana, age suitability and the entire exchange separately.
4. Run both repositories' listening regression tests when changing the 26 scenario scripts. Keep the 50 guided conversation pairs synchronized with the API's guidedTopics.ts. Their first field is a question, the second its translation, the third a model answer and the fourth its translation.

## Editorial limits

A surface word or dictionary root must be present at the selected or easier level, apart from the listed grammatical forms. Kana conversion can change nuance or hide ambiguous readings. One sentence can illustrate multiple words. English replacements do not inherit translations from unrelated originals. Unavailable examples remain blank.

Incomplete dialogues use the selected level’s review bank. N5 has 50 warm-ups. N4 through N1 each have six additional exchanges in src/content/level-dialogues.json mirrored in kando-api/src/services/gradedDialogues.ts. Guest bookmarks stay local. Optional passphrase-protected profiles also save picture practice positions and recall results. Export an encrypted backup before clearing site data. The guardian backup option requires separate server approval and never uploads progress automatically.

## Picture words

Run node scripts/memory-cards.mjs to regenerate public/data/memory after changes to vocabulary or examples. Add --report review.json to inspect held rows. Run node scripts/memory-cards.mjs --check and node scripts/test-picture-catalog.mjs before release. Retain duplicate source IDs in their original positions. Inspect flagged readings, meanings and child suitability before making a card playable. These static files can be accessed directly, so filtering in the practice interface is not access control.

Keep English as the initial meaning language. Display one translation at a time according to the selected display language, with English fallback for missing entries. Recheck mixed-coverage quizzes and sentence translations when adding languages. A replacement example needs its own matching translation.

Illustrations combine [OpenMoji](https://openmoji.org/) artwork under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Preserve credit and the same license on remixed artwork. Unique compositions may share icons and story patterns. Inspect meaning cues and sound associations independently of automated scene uniqueness checks.

### Editorial workflow and attribution

The repair log in scripts/catalog-repairs.json stores the ID, original spelling, original reading, original meaning, replacement spelling, replacement reading and replacement meaning. The source had two resource headers and several continuation lines. Repairs include teaching replacements in the same slots. The log is for editorial review. The existing order and saved IDs are unchanged. A course position may represent a phrase, variant or second sense.

The additional file scripts/usage-examples.json stores headword, reading, Japanese, pronunciation, English and category. The compiler validates character level and checks headword binding for framed lines. Topic and sentence patterns are reusable examples. When a usage example is unavailable, picture cards use a labeled classroom question that quotes the reading. Those questions stay out of the fill-in-the-blank pool and are counted separately. These checks do not constitute independent language review.

Kando's short-examples.json contains authored examples. The additional bilingual pairs in scripts/extra-examples.json were selected from the 2026-02-13 Japanese export at [ManyThings](https://www.manythings.org/anki/) from [Tatoeba](https://tatoeba.org/) under [CC BY 2.0 France](https://creativecommons.org/licenses/by/2.0/fr/). Each selected pair retains both authors, original IDs and original Japanese. Kando added readings and substituted kana when needed. Keep public/data/sentence-credits.txt updated when editing pairs. To prepare a fresh candidate file use python scripts/select-practice.py path/to/jpn-eng.zip candidates.json in a clean source-only build with extra-examples.json temporarily set to an empty object. Apply editorial filters to candidates before promotion. The practice builder rechecks the selected Japanese against the local vocabulary and kanji bank. These checks cannot establish that two homographs have the same sense or that a sentence is pedagogically ideal.

Picture assets use a mixture of direct symbols, editorial overrides, associations and sound reminders. scripts/meaning-cues.json is a frozen set of suggestions from English gloss keywords and local MiniLM similarity against topic terms and an allowlist of OpenMoji icons. Review these choices against the primary Japanese sense, especially abstract words. Correct them in scripts/illustration-overrides.json. Do not promote sound clues to definitions. A component gloss is just one kanji's meaning. The neutral reference list is explicit in scripts/memory-cards.mjs. Its entries are excluded from the picture games. The filter is scoped to this feature. Review other exercises separately for younger learners.

For a synchronized release check the canonical vocabulary, locale strings, unit IDs, source glosses and lesson arrays with node scripts/test-picture-catalog.mjs and node scripts/level-bank.mjs --check ../kando-api. Then run node scripts/index-vocab-units.mjs from kando-api and verify the generated diff. Preserve the original source order and the stable slot ID when correcting a source row.
