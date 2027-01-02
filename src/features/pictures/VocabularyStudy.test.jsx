import {describe,it,expect} from 'vitest'
import {studyPool} from './VocabularyStudy'
import {cleanMnemonicDeck, story} from './cards'
import {readFileSync} from 'node:fs'

describe('vocabulary boundaries',()=>{
  const order=['N5','N4','N3','N2','N1']
  const decks=Object.fromEntries(order.map(level=>[level,JSON.parse(readFileSync('content/memory/'+level+'.json','utf8'))]))
  it.each(order.map((level,i)=>[level,i]))('caps all words, references and answer choices at %s',(level,i)=>{
    const pool=studyPool(level,decks)
    expect([...new Set(pool.map(x=>x.level))]).toEqual(order.slice(0,i+1))
    expect(new Set(pool.map(x=>x.id)).size).toBe([1570,3123,4805,6305,7805][i])
    expect(pool.filter(x=>!x.flag).length).toBe([1562,3109,4775,6267,7755][i])
  })

  it('preserves every distinct course ID, including named examples and repeated spellings',()=>{
    const all=studyPool('N1',decks)
    const cleaned=cleanMnemonicDeck([...all, ...decks.N5])
    const keys=cleaned.map(c=>c.id)
    expect(keys).toEqual(all.filter(c=>!c.flag).map(c=>c.id))
    expect(keys).toHaveLength(7755)
    expect(new Set(keys).size).toBe(cleaned.length)
    expect(cleaned.some(c=>Boolean(c.flag))).toBe(false)

    const ashtray=decks.N5.find(x=>x.id==='n5v439')
    expect(ashtray?.cue).toBe('association')
    expect(ashtray?.scene?.[1]).toBe('cigarette')
    const broadcast=decks.N5.find(x=>x.id==='n5v1447')
    expect(broadcast?.meaning).toBe('broadcast / broadcasting')
    expect(story(ashtray)).not.toContain('touches')
  })
})
