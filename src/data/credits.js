// src/data/credits.js
//
// Single source of truth for third-party attribution shown on /credits.
// Rule: nothing third-party ships in the app until it has an entry here AND a
// matching row in docs/data-licences.md. `status: 'under-review'` entries are
// shown honestly; they must be resolved (confirmed or removed) before any
// store submission.

export const CREDIT_GROUPS = [
  {
    id: 'content',
    title: 'Learning content & data',
    entries: [
      {
        name: 'KanjiVG',
        use: 'Kanji stroke-order diagrams',
        author: 'Ulrich Apel and KanjiVG contributors',
        licence: 'CC BY-SA 3.0',
        url: 'https://kanjivg.tagaini.net/',
        status: 'confirmed',
      },
      {
        name: 'Jisho.org / JMdict',
        use: 'Dictionary look-ups',
        author: 'Jisho.org; JMdict is © the Electronic Dictionary Research and Development Group (EDRDG)',
        licence: 'EDRDG licence (CC BY-SA)',
        url: 'https://www.edrdg.org/edrdg/licence.html',
        status: 'confirmed',
      },
      {
        name: 'Tatoeba / ManyThings Japanese-English Corpus',
        use: 'Selected bilingual example sentences in Picture Words and practice cards',
        author: 'Tatoeba contributors via ManyThings.org',
        licence: 'CC BY 2.0 France',
        url: 'https://tatoeba.org/',
        status: 'confirmed',
      },
      {
        name: 'VOICEVOX Nemo',
        use: 'Japanese listening mock exam audio voices',
        author: 'Hiroshiba / VOICEVOX Nemo contributors',
        licence: 'VOICEVOX Nemo Terms (credit required: VOICEVOX Nemo)',
        url: 'https://voicevox.hiroshiba.jp/nemo/term/',
        status: 'confirmed',
      },
      {
        name: 'OpenJLPT',
        use: 'Some JLPT N1/N2 vocabulary lists',
        author: 'evanclan and contributors',
        licence: 'Licence being verified',
        url: 'https://github.com/evanclan/OpenJLPT',
        status: 'under-review',
      },
    ],
  },
  {
    id: 'art',
    title: 'Artwork & avatars',
    entries: [
      {
        name: 'OpenMoji',
        use: 'Illustrated icon compositions in Picture Words',
        author: 'OpenMoji designers and contributors',
        licence: 'CC BY-SA 4.0',
        url: 'https://openmoji.org/',
        status: 'confirmed',
      },
      {
        name: 'DiceBear',
        use: 'Profile avatar generator (library)',
        author: 'DiceBear contributors',
        licence: 'MIT',
        url: 'https://www.dicebear.com/',
        status: 'confirmed',
      },
      {
        name: 'Avataaars / Open Peeps',
        use: 'Avatar styles',
        author: 'Pablo Stanley',
        licence: 'See style page on dicebear.com',
        url: 'https://www.dicebear.com/styles/',
        status: 'confirmed',
      },
      {
        name: 'Lorelei',
        use: 'Avatar style',
        author: 'Lisa Wischofsky',
        licence: 'CC0 1.0',
        url: 'https://www.dicebear.com/styles/lorelei/',
        status: 'confirmed',
      },
      {
        name: 'Notionists',
        use: 'Avatar style',
        author: 'Zoish',
        licence: 'CC0 1.0',
        url: 'https://www.dicebear.com/styles/notionists/',
        status: 'confirmed',
      },
    ],
  },
  {
    id: 'software',
    title: 'Open-source software',
    entries: [
      {
        name: 'React, Vite, Tailwind CSS, Three.js, Framer Motion, Zustand, TanStack Query and others',
        use: 'Application framework and tooling',
        author: 'Their respective maintainers',
        licence: 'MIT and similar permissive licences',
        url: 'https://github.com/rohithram08/kando-japanese/blob/main/package.json',
        status: 'confirmed',
      },
    ],
  },
]

export const ORIGINAL_WORK_NOTE =
  'Lessons, pronunciation tips, the “K” lettermark and the Kando interface are original work by the Kando Japanese team.'
