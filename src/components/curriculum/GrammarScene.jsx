import React,{useEffect,useState} from 'react'
import pictures from '../../content/practice/grammar-pictures.json'
import GrammarIllustration from './GrammarIllustration'

let artwork
function getArtwork(){
  artwork ??= fetch('/data/memory/art.json').then(response=>{
    if (!response.ok) throw new Error('Illustrations unavailable')
    return response.json()
  }).catch(error=>{artwork=undefined;throw error})
  return artwork
}

export default function GrammarScene({grammar}){
  const [art,setArt]=useState(null)
  const [attempt,retry]=useState(0)
  const sequence=pictures[grammar.id]
  useEffect(()=>{
    if(!sequence)return
    let active=true
    getArtwork().then(data=>{if(active)setArt(data)}).catch(()=>{if(active)setArt(false)})
    return ()=>{active=false}
  },[sequence,attempt])
  const first=grammar.examples?.[0]
  const line=typeof first==='string'?first:first?.jp||first?.japanese
  const pieces=(grammar.formation||grammar.pattern).split(/\s*\+\s*/u)
  const key=grammar.pattern.split(/[〜～…/ ]/).filter(Boolean).sort((a,b)=>b.length-a.length).find(k=>line?.includes(k))
  const at=key?line.indexOf(key):0
  return <figure className="rounded-2xl bg-muted/60 p-4 space-y-4">
    <figcaption className="text-xs font-bold uppercase tracking-wider">4 · Visual example</figcaption>
    {art && sequence?.every(key=>art[key]) &&
      <GrammarIllustration art={art} sequence={sequence} description={first?.en||line||grammar.pattern}/>}
    {art===false&&<button className="underline p-2" onClick={()=>retry(x=>x+1)}>Retry illustration</button>}
    <p className="rounded-2xl bg-background p-3 text-lg leading-loose" lang="ja">
      {key?<>{line.slice(0,at)}<mark>{key}</mark>{line.slice(at+key.length)}</>:line||grammar.pattern}
    </p>
    <div className="flex flex-wrap gap-2 items-center text-sm">{pieces.map((part,i)=><React.Fragment key={i}>
      {i>0&&<span aria-hidden="true">→</span>}<span className="rounded-lg border border-border p-2 break-words min-w-0">{part}</span>
    </React.Fragment>)}</div>
  </figure>
}
