import { kanjiReading } from '../kanjiWords'
import scenes from './practice/grammar-scenes.json'
import n5 from './practice/n5.json'
import n4 from './practice/n4.json'
import n3 from './practice/n3.json'
import n2 from './practice/n2.json'
import n1 from './practice/n1.json'
import recall from './practice/recall.json'
import dialogues from './level-dialogues.json'
import warmups from './warmups.json'
import { safeExample, exampleWord } from '../levelGuard'

type Index = { compounds: Record<string,string[][]>; vocab: Record<string,string[]>; grammar: Record<string,string[]> }
const indexes: Record<string,Index> = { N5:n5,N4:n4,N3:n3,N2:n2,N1:n1 }
type Term = { id:string; word:string; reading?:string; example?:{jp:string;reading?:string;en?:string} }
export function contextFor(row: Term, level:string) {
  if (references.has(row.id)) return
  const entry = indexes[level]?.vocab[row.id]
  if (entry) {
    const [jp,reading,en,source] = entry
    return { jp,reading,en,original:source===row.id }
  }
  const text=row.example?.jp || ''
  if (/があります。$|を確認します。$|^よく|「|［|〜|～/.test(text) || !text.includes(row.word)) return
  const jp=safeExample(text,level,row.example?.reading)
  if (jp && !/[ぁ-鿿]/.test(row.example?.en||'')) return {jp,reading:row.example?.reading||'',en:row.example?.en||'',original:true}
}
export function translatedContext(row:Term,level:string,translations:{translated:string;en:string;ta:string;hi:string}) {
  const context=contextFor(row,level)
  if (!context) return {jp:'',reading:'',translated:'',en:'',ta:'',hi:''}
  const {jp,reading,en,original}=context
  return {jp,reading,...(original?translations:{translated:en,en,ta:'',hi:''})}
}
// Inflected target constructions are bound to this rule and this level only.
// They must not become generally allowed vocabulary or relax safeExample.
function grammarPair(id:string,i:number,level:string) {
  const line=i===0 && id.startsWith(level.toLowerCase()) ? scenes[id as keyof typeof scenes] : undefined
  return line || indexes[level]?.grammar[id+'.'+i]
}
export function grammarLine(id:string,i:number,level:string,line:{jp:string;reading?:string}) {
  const pair=grammarPair(id,i,level)
  if(pair) return {jp:pair[0],reading:pair[1]}
  if (/を使います。$|の表現です。$|〜|～/.test(line.jp)) return {jp:'',reading:''}
  return {jp:safeExample(line.jp,level,line.reading),reading:line.reading||''}
}
// A complete exchange is more useful than an isolated surviving reply.
// When a lesson lacks a safe dialogue, use a clearly labeled recap at the selected level.
export function lessonLines(lesson:{order:number;dialogue?:{jp:string;speaker:string}[]},level:string,translations:string[] = []) {
  const lines=(lesson.dialogue||[]).map((d,i)=>({speaker:d.speaker,
    jp:safeExample(d.jp,level), translated:translations[i]||''}))
  if(lines.length>=2 && lines.every(line=>line.jp) && !lines[0].jp.includes('について相談がある')) return lines
  const bank=(dialogues as Record<string,string[][]>)[level]||warmups
  const pair=bank[Math.max(0,lesson.order-1)%bank.length]
  if(!pair) return []
  return [{speaker:'A · '+level+' review',jp:pair[0],translated:pair[1]},
    {speaker:'B · '+level+' review',jp:pair[2],translated:pair[3]}]
}
const references=new Set(recall.referenceIds)
const fallback:Record<string,string[]>=recall.recallFallbacks
export function recallWord(term:Term,level:string){
  if(references.has(term.id))return ''
  if(exampleWord(term.word,level)) return term.word
  if(term.reading && /^[ぁ-ゖァ-ヶー]+$/.test(term.reading) && exampleWord(term.reading,level))return term.reading
  // Use only the normalized reading paired with this exact source row. Never
  // authorize a new kanji or add individual fragments to the level bank.
  const row=fallback[term.id]
  return row?.[0]===level && row[1]===term.word ? row[2] : ''
}

// Reuse catalog words only when the full compound and every character
// are available. Original examples keep their ordering.
type Compound = {word:string;reading?:string;meaning?:string;romaji?:string}
export function compoundsFor(row:{id?:string;kanji:string;examples?:Compound[]},level:string) {
  const entries=(row.examples||[]).filter(e=>e.word.includes(row.kanji) && exampleWord(e.word,level))
  for(const [word,reading,meaning,romaji] of indexes[level]?.compounds[row.kanji] || []){
    if(!entries.some(e=>e.word===word) && word.includes(row.kanji) && exampleWord(word,level))
      entries.push({word,reading,meaning,romaji})
  }
  if (!entries.length && row.id) {
    const reading = kanjiReading(row.id, level, row.kanji)
    if (reading) entries.push(reading)
  }
  return entries
}

export function grammarTranslation(id:string,i:number,level:string) {
  const en=grammarPair(id,i,level)?.[2]
  return en?{translated:en,en,ta:'',hi:''}:{}
}
