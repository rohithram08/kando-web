// Curated visual memory hooks and structural component guides for Kanji.
// Note: These are visual study cues to aid recall, not etymological claims.

export interface KanjiPart {
  glyph: string;
  label: string;
}

export interface KanjiMnemonicInfo {
  kanji: string;
  parts: KanjiPart[];
  equation?: string;
  hook: string;
}

// Character-specific hooks are served by the API. Keep a readable character
// while a request is in flight without inventing a decomposition.
export function getKanjiMnemonic(item: {
  kanji: string; mnemonic?: KanjiMnemonicInfo; strokeCount?: number;
  meaning?: string; radical?: string;
}): KanjiMnemonicInfo {
  if (item.mnemonic?.kanji === item.kanji) return item.mnemonic
  return { kanji:item.kanji, parts:[{glyph:item.kanji,label:item.meaning || item.kanji}], hook:'Waiting for the visual clue…' }
}
