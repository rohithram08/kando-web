import {describe,it,expect} from 'vitest'
import {studyPool} from './VocabularyStudy'
import {readFileSync} from 'node:fs'

describe('vocabulary boundaries',()=>{
  const order=['N5','N4','N3','N2','N1']
  const decks=Object.fromEntries(order.map(level=>[level,JSON.parse(readFileSync('public/data/memory/'+level+'.json','utf8'))]))
  it.each(order.map((level,i)=>[level,i]))('caps all words, references and answer choices at %s',(level,i)=>{
    const pool=studyPool(level,decks)
    expect([...new Set(pool.map(x=>x.level))]).toEqual(order.slice(0,i+1))
    expect(new Set(pool.map(x=>x.id)).size).toBe([1570,3123,4805,6305,7805][i])
    expect(pool.filter(x=>!x.flag).length).toBe([1562,3109,4775,6267,7755][i])
  })
})
