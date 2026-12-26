import {describe,it,expect} from 'vitest'
import {bank} from '../../levelBank'
import {contentProvider} from '../provider'
import {recallWord,lessonLines} from '../practice'
import {referenceIds} from '../practice/recall.json'
import warmups from '../warmups.json'

describe('practice coverage',()=>{
  it('cycles through six graded exchanges for each level beyond N5',()=>{
    for(const level of ['N4','N3','N2','N1']){
      const rows=Array.from({length:7},(_,i)=>lessonLines({order:i+1},level))
      expect(new Set(rows.map(pair=>pair[0].jp)).size).toBe(6)
      expect(rows[6]).toEqual(rows[0])
      expect(rows.flat().every(line=>line.translated && line.speaker.includes(level))).toBe(true)
    }
  })
  it('keeps the complete level catalog and checks every displayed character',()=>{
    const allowed=new Set<string>()
    for(const [number,chars] of bank){
      for(const c of chars)allowed.add(c)
      const level=('N'+number) as 'N5'|'N4'|'N3'|'N2'|'N1'
      const words=contentProvider.getVocabulary(level,'en')
      const sentences=words.map(v=>v.example.jp).filter(Boolean)
      expect(words.filter(v=>v.example.jp).map(v=>v.id))
        .toEqual(words.filter(v=>!referenceIds.includes(v.id)).map(v=>v.id))
      const grammar=contentProvider.getGrammar(level,'en').flatMap(g=>g.examples).map(e=>e.jp)
      const compounds=contentProvider.getKanji(level,'en').flatMap(k=>k.examples||[]).map(e=>e.word)
      const lessons=contentProvider.getLessons(level,'en')
      const lines=lessons.flatMap(l=>l.dialogue||[])
      const recall=words.map(w=>recallWord(w,level)).filter(Boolean)
      const excluded=words.filter(w=>!recallWord(w,level)).map(w=>w.id)
      expect(excluded.sort()).toEqual(words.filter(w=>referenceIds.includes(w.id)).map(w=>w.id).sort())
      expect(lessons.every(l=>(l.dialogue||[]).length>=2)).toBe(true)
      const bad=new Set<string>()
      for(const text of [...recall,...sentences,...grammar,...compounds,...lines.map(x=>x.jp),...warmups.flatMap(p=>[p[0],p[2]])]){
        for(const c of text) if(/\p{Script=Han}/u.test(c)&&!allowed.has(c))bad.add(c)
      }
      expect([...bad],level).toEqual([])
      expect(sentences.some(s=>s.endsWith('を確認します。'))).toBe(false)
      console.log('PRACTICE',level,words.length,recall.length,sentences.length,new Set(sentences).size,compounds.length,grammar.length,lessons.length,lines.length,lines.filter(l=>l.speaker.includes('review')).length)
    }
  })
})
