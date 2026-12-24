import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {story,choices,gap,classroomLine} from '../src/features/pictures/cards.js'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const art=read('public/data/memory/art.json')
const scenes=new Set(),ids=new Set()
let drills=0,questions=0,gaps=0,references=0,contexts=0
const allowed=new Set()
const credits=readFileSync('public/data/sentence-credits.txt','utf8')
const sources=read('scripts/extra-examples.json')
const englishUi=read('src/locales/en/curriculum.json')
const en=read('content/translations/en/vocabulary.json')
for(const n of [5,4,3,2,1]){
 const rows=read('public/data/memory/N'+n+'.json'),catalog=read('content/vocabulary/n'+n+'.json')
 for(const item of read('content/kanji/n'+n+'.json'))allowed.add(item.kanji)
 const units=read('public/data/vocab/v1/n'+n+'_units.json').units.flatMap(u=>u.words)
 const lookup=new Map(units.map(x=>[x.id,x]))
 assert.equal(lookup.size,catalog.length)
 assert.deepEqual(rows.map(c=>[c.id,c.word]),catalog.map(c=>[c.id,c.word]))
 for(const [i,c] of rows.entries()){
   assert.equal(c.index,i)
   assert(!ids.has(c.id));ids.add(c.id)
   assert(c.scene.every(key=>art[key]))
   const sig=c.scene.join('|')
   assert(!scenes.has(sig));scenes.add(sig)
   const source=catalog[i]
   const unit=lookup.get(c.id)
   assert.equal(source.reading,unit.reading,c.id)
   assert.equal(en[c.id].meaning,unit.meaning,c.id)
   assert.equal(englishUi[c.id].meaning,unit.meaning,c.id)
   assert(!/https?:|Resources/.test(c.meaning),c.id)
   assert.match(c.reading,/^[ぁ-ゖー]+(?: \/ [ぁ-ゖー]+)*$/,c.id)
   const drill=classroomLine(c)
   if(c.flag || c.example)assert.equal(drill,null)
   else {
     drills++
     assert(drill.every(Boolean))
     assert(drill[0].includes('「'+c.reading.split(' / ')[0]+'」'),c.id)
     assert.equal(gap(c),null)
     for(const char of drill[0].match(/\p{Script=Han}/gu)||[])assert(allowed.has(char),c.id+' '+char)
   }
   if(c.flag){
     references++
     assert.equal(c.flag,'Reference')
     assert.equal(c.cue,'reference')
     assert.deepEqual(choices(c,rows),[])
     assert.equal(story(c),'')
     assert.equal(gap(c),null)
     assert.equal(c.example,undefined)
     continue
   }
   if(c.example){
     contexts++
     assert(c.example.every(Boolean))
     if(c.example[0].includes('何を'))assert(c.example[1].includes('なにを'),c.id)
     assert(!/^ここに.*[。、].*があります。$/.test(c.example[0]))
     for(const char of c.example[0].match(/\p{Script=Han}/gu)||[])assert(allowed.has(char),c.id+' '+char)
     if(sources[c.id]) assert(credits.includes(sources[c.id][5]),c.id)
   }
   assert(['meaning','association'].includes(c.cue))
   assert.equal(c.beats.length,c.clue.length)
   assert.equal(c.beats.join(''),c.reading.split(' / ')[0])
   assert(!/undefined|https?:/.test(story(c)))
   const options=choices(c,rows)
   assert.equal(new Set(options.map(x=>x.word)).size,4)
   assert.equal(new Set(options.map(x=>x.meaning)).size,4)
   assert.equal(new Set(options.map(x=>x.reading)).size,4)
   assert(options.includes(c)&&!options.some(x=>x.flag))
   questions++
   if(gap(c))gaps++
 }
}
assert.equal(ids.size,7805)
assert.equal(questions+references,ids.size)
assert(contexts>=5966&&gaps>=5231)
assert.equal(contexts+drills,questions)
assert.equal(references,50)
assert.equal(Object.keys(read('scripts/picture-bridges.json')).length,998)
console.log({entries:ids.size,scenes:scenes.size,questions,references,contexts,drills,gaps})
