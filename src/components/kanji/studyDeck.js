import {GRAMMAR,KANJI,VOCABULARY} from '../../data/index'
import {referenceIds} from '../../content/practice/recall.json'
import scenes from '../../content/practice/kanji-scenes.json'
import {unlockedLevels} from '../../utils/levelAccess'

const sensitive=/[銃弾酔裸虐殺死戦酒拷]|兵器|砲|武器|飲酒|妊娠|殉職|堕胎|奴隷|硝煙/
function contextFor(item, sentences){
  const scene=scenes[item.id]
  if(scene?.[0].includes(item.kanji))return {jp:scene[0],en:scene[1],optional:scene[2]}
  return sentences.get(item.kanji)
}

export function kanjiDeck(level){
  const grades=new Set(unlockedLevels(level))
  // Bind by spelling AND pronunciation. Skip ambiguous senses.
  const matches = new Map();
  const references = new Set(referenceIds);
  const sentences = new Map()
  const optionalWords = new Set();
  for (const rows of Object.values(VOCABULARY)) {
    for (const v of rows) {
      if (references.has(v.id)) optionalWords.add(v.word);
      if (!grades.has(v.level)) continue;
      if (!references.has(v.id) && v.example?.jp && v.example?.en && !sensitive.test(v.example.jp)) {
        for(const glyph of v.example.jp) if(!sentences.has(glyph))sentences.set(glyph,v.example)
      }
      const key = v.word + '/' + v.reading;
      if (!matches.has(key)) matches.set(key, []);
      matches.get(key).push(v);
    }
  }
  for(const [grade,rules] of Object.entries(GRAMMAR||{})){
    if(!grades.has(grade))continue
    for(const rule of rules)for(const example of rule.examples||[]){
      if(!example.jp||!example.en||/[銃弾酔裸虐殺死戦酒拷]/.test(example.jp))continue
      for(const glyph of example.jp)if(!sentences.has(glyph))sentences.set(glyph,example)
    }
  }
  return (KANJI[level] || []).map(item => ({
    ...item,
    context:contextFor(item,sentences),
    examples: (item.examples || []).map(ex => {
      const rows = matches.get(ex.word + '/' + ex.reading);
      const row = rows?.length === 1 ? rows[0] : rows?.find(v => v.meaning === ex.meaning);
      const optional = optionalWords.has(ex.word) || (ex.word!=='弾く'&&sensitive.test(ex.word)) || !!scenes[item.id]?.[2];
      return {...ex, optional, vocabularyId:row?.id, sentence:!optional&&!sensitive.test(row?.example?.jp)&&row?.example?.jp?.includes(ex.word) ? row.example : undefined};
    }),
  }));
}
