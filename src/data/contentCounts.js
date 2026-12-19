// Small, test-verified landing page counts. Keep large curriculum bundles off this route.
export const CONTENT_BY_LEVEL = {
  N5: { words: 1570, kanji: 124, stories: 50 },
  N4: { words: 1553, kanji: 190, stories: 50 },
  N3: { words: 1682, kanji: 239, stories: 50 },
  N2: { words: 1500, kanji: 367, stories: 50 },
  N1: { words: 1500, kanji: 960, stories: 50 },
}

const count = key => Object.values(CONTENT_BY_LEVEL).reduce((sum, item) => sum + item[key], 0)
export const BUNDLED_KANJI_COUNT = count('kanji')
export const STORY_COUNT = count('stories')
export const WORD_COUNT = count('words')
