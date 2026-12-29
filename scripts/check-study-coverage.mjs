import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'

const result=await build({stdin:{contents:"export {GRAMMAR,KANJI,VOCABULARY} from './src/data/index';export {kanjiDeck} from './src/components/kanji/studyDeck'",resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false})
const {GRAMMAR,VOCABULARY,kanjiDeck}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
if (process.argv.includes('--lessons')) {
  const rows = []
  for (const level of ['N5','N4','N3','N2','N1']) {
    for (const k of kanjiDeck(level)) rows.push([level,k.id,k.kanji,k.context.jp,k.context.en])
    for (const g of GRAMMAR[level]) rows.push([level,g.id,g.pattern,g.examples[0].jp,g.examples[0].en])
  }
  process.stdout.write(JSON.stringify(rows))
} else {
  const pictures=JSON.parse(readFileSync('src/content/practice/grammar-pictures.json','utf8'))
  const art=JSON.parse(readFileSync('public/data/memory/art.json','utf8'))
  assert.equal(Object.keys(pictures).length,769)
  assert.equal(new Set(Object.values(pictures).map(sequence=>sequence.join('/'))).size,769)
  const strokes=JSON.parse(readFileSync('src/data/kanji/verifiedKanjiStrokes.json','utf8'))
  const bank=[],seen=new Set()
  let count=0
  for(const level of ['N5','N4','N3','N2','N1']){
    const g=GRAMMAR[level],ks=kanjiDeck(level)
    bank.push(...VOCABULARY[level])
    assert(g.every(x=>x.examples.some(e=>e.en&&e.jp)&&x.formation&&!x.formation.includes('...')))
    for(const rule of g) {
      assert(pictures[rule.id]?.length>=2 && pictures[rule.id].every(key=>art[key]),rule.id)
      assert(!/[ぁ-鿿]/u.test(rule.examples[0].en),rule.id)
    }
    const missing=ks.filter(k=>!k.context?.jp?.includes(k.kanji)||!k.context.en)
    if(missing.length) console.log(missing.map(k=>k.id+':'+k.kanji))
    assert.equal(missing.length,0)
    for(const k of ks){
      seen.add(k.kanji)
      assert.equal(strokes[k.kanji].strokes.length,k.strokeCount,k.id)
    }
    for(const example of [...ks.map(k=>k.context), ...g.map(x=>x.examples[0])]) {
      const above=Array.from(example.jp).filter(c=>/\p{Script=Han}/u.test(c)&&!seen.has(c)&&c!=='々')
      assert.equal(above.length,0,level+' '+above.join('')+' '+example.jp)
    }
    count+=ks.length
    console.log({level,words:bank.length,kanji:ks.length,inContext:ks.length-missing.length,optional:ks.filter(k=>k.context?.optional).length,
      rules:g.length,examples:g.filter(x=>x.examples.length).length,translatedExamples:g.filter(x=>x.examples.some(e=>e.en)).length,
      genericFormation:g.filter(x=>!x.formation||/\.\.\./.test(x.formation)).length})
  }
  assert.equal(count,1880)
  assert.equal(seen.size,1751)
  assert.equal(bank.length,7805)

  // The early bootstrap must remain executable when the hashed asset URL changes.
  const policy=JSON.parse(readFileSync('vercel.json','utf8')).headers.flatMap(row=>row.headers).find(h=>h.key==='Content-Security-Policy').value
  const html=readFileSync('dist/index.html','utf8').replace(/\r\n/g,'\n')
  for(const [,attributes,script] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
    if(!script||attributes.includes('application/ld+json'))continue
    const hash=createHash('sha256').update(script).digest('base64')
    assert(policy.includes("'sha256-"+hash+"'"),'Missing script hash '+hash)
  }
}
