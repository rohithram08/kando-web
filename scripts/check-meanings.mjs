// Run with an optional sibling API checkout to verify the exact artifacts.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const read=path=>readFileSync(path,'utf8').replace(/\r\n/g,'\n')
const json=path=>JSON.parse(read(path))
const api=process.argv[2]
const ids=[5,4,3,2,1].flatMap(n=>json('content/vocabulary/n'+n+'.json').map(v=>v.id)).sort()
assert.equal(ids.length,7805)
assert.equal(new Set(ids).size,ids.length)
const languages=Array.from(read('src/i18n/languageUtils.ts').matchAll(/code: '([^']+)'/g),m=>m[1])
assert.equal(languages.length,26)
if(api){
  assert.deepEqual(languages.slice(3),json(join(api,'content/translations/drafts.json')))
  assert.equal(read('src/kanjiWords.ts'),read(join(api,'src/kanjiWords.ts')))
}
for(const language of languages){
  const base=['en','ta','hi'].includes(language)
  const path='content/translations/'+language+'/vocabulary.json'
  const pack=json(base?path:'public/data/meanings/v1/'+language+'.json')
  assert.deepEqual(Object.keys(pack).sort(),ids)
  if(api)assert.deepEqual(pack,json(join(api,path)))
  const locale=base?json('src/locales/'+language+'/curriculum.json'):null
  let count=0
  for(const id of ids){
    const entry=pack[id]
    if(!base && entry===null)continue
    const meaning=base?entry.meaning:entry
    assert(typeof meaning==='string' && meaning.trim() && !/TODO|[<>⁇�]|^\/$/.test(meaning),language+' '+id)
    if(base)assert.equal(locale[id].meaning,meaning)
    count++
  }
  assert.equal(count,ids.length,language+' has missing vocabulary meanings')
  console.log(language,count,'meanings,',ids.length-count,'English fallbacks')
}
