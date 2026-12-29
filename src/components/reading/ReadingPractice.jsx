import React, { useEffect, useState } from 'react'
import { fetchUnitsByLevel } from '../../api/vocabUnits'

import {ReadingNode,storyStars} from './StoryCard'

import {useReadingStars} from './useReadingStars'

const SIZE=5

export default function ReadingPractice({ level, owner, openLibrary }) {
  const {stars,award,status,sync}=useReadingStars(owner,level)
  const [group,choose]=useState(null)
  const [points,score]=useState(0)
  const [page,paginate]=useState(0)
  const [answer,pick]=useState(null)
  const [result,finish]=useState(null)
  const [examples, setExamples] = useState([])
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [show, setShow] = useState(false)
  useEffect(() => {
    setError(false)
    let active = true
    fetchUnitsByLevel(level).then(bundle => {
      if (!active) return
      const unique = new Map()
      for (const word of bundle.units.flatMap(u => u.words)) {
        if (word.example?.jp && word.example.en && !unique.has(word.example.jp)) unique.set(word.example.jp, word.example)
      }
      setExamples([...unique.values()])
      setError(!unique.size)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [level, attempt])
  const card = examples[index]
  const count=Math.ceil(examples.length/SIZE)
  const options=React.useMemo(()=>{
    if(!card)return []
    const choices=[...new Set(examples.map(x=>x.en))].filter(x=>x!==card.en)
    const list=choices.slice(0,3)
    list.splice(Math.floor(Math.random()*(list.length+1)),0,card.en)
    return list
  },[card,examples])
  function next(){
    const total=points+Number(answer===card.en)
    setShow(false);pick(null)
    if(index+1===Math.min((group+1)*SIZE,examples.length)){
      const earned=storyStars({status:'completed',quizScore:100*total/(index+1-group*SIZE)})
      award(group,earned)
      finish(earned);choose(null)
    }else{score(total);setIndex(index+1)}
  }
  return <section className="max-w-3xl mx-auto space-y-5">
    <aside className="card flex items-center justify-between flex-wrap gap-4 p-5">
      <div className="max-w-md space-y-1">
        <h2 className="text-xl font-bold">Graded Reader</h2>
        <p className="text-sm text-muted-foreground">Full stories, saved reading progress and quizzes. Original texts may include Japanese above your level.</p>
      </div>
      <button className="bg-teal-700 hover:bg-teal-800 rounded-xl px-5 py-3 font-semibold text-white" onClick={openLibrary}>Open original stories</button>
    </aside>
    <h1 className="text-2xl font-bold">Reading practice · {level}</h1>
    {group===null&&examples.length>0?<div>
      <p className="text-sm">Finish a set for one star. Score 60% for two or 90% for three. {status} {status.startsWith('Sync pending')&&<button className="underline p-2" onClick={sync}>Retry sync</button>}</p>
      {result!==null&&<p role="status">Set complete · {result} / 3 stars</p>}
      <div className="reading-path">
        {Array.from({length:Math.min(10,count-page*10)},(_,i)=>page*10+i).map(g=>
          <ReadingNode key={g} number={g+1} stars={stars[g]||0} onClick={()=>{choose(g);score(0);setIndex(g*SIZE);pick(null);setShow(false);finish(null)}}>
            <strong>Sentences {g*SIZE+1} – {Math.min((g+1)*SIZE,examples.length)}</strong>
          </ReadingNode>)}
      </div>
      <div className="flex justify-between"><button className="p-3" disabled={!page} onClick={()=>paginate(page-1)}>Previous sets</button>
        <button className="p-3" disabled={(page+1)*10>=count} onClick={()=>paginate(page+1)}>Next sets</button></div>
    </div>:card?<article className="card p-5 sm:p-8 space-y-6">
      <button className="py-3 underline" onClick={()=>choose(null)}>Back to path</button>
      <p>{index-group*SIZE+1} / {Math.min(SIZE,examples.length-group*SIZE)} · Read aloud, then choose the meaning.</p>
      <p lang="ja" className="reading-line font-japanese">{card.jp}</p>
      <div className="grid gap-3">{options.map(option=><button className="rounded-xl bg-muted p-4 text-left" key={option} disabled={show} onClick={()=>{pick(option);setShow(true)}}>{option}</button>)}</div>
      {show&&<div role="status"><p lang="ja">{card.reading}</p><p>{answer===card.en?'Correct!':'Answer'} · {card.en}</p>
        <button className="mt-4 rounded-xl bg-foreground text-background p-3" onClick={next}>{index+1===Math.min((group+1)*SIZE,examples.length)?'Finish set':'Next sentence'}</button></div>}
    </article>:error?<span role="alert">Could not load sentences. <button className="underline p-3" onClick={()=>setAttempt(a=>a+1)}>Retry</button></span>:<p>Loading sentences…</p>}
  </section>
}
