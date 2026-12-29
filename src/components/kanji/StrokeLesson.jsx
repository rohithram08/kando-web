import React, {useEffect, useState} from 'react'
import {ensureVerifiedStrokes, getKanjiStrokes} from '../../services/kanjiStrokeService'

export default function StrokeLesson({character, onInteract}) {
  const [data,setData] = useState(() => getKanjiStrokes(character))
  const [failed,setFailed] = useState(false)
  const [run,setRun] = useState(0)
  const [paused,setPaused] = useState(false)
  const [count,setCount] = useState(null)
  useEffect(() => {
    let current = true
    ensureVerifiedStrokes().then(db => {
      if (!current) return
      if (db?.[character]) setData(db[character])
      else setFailed(true)
    })
    return () => { current = false }
  },[character,run])
  function replay() {
    onInteract()
    setCount(null)
    setPaused(false)
    setFailed(false)
    setRun(previous=>previous+1)
  }
  if (!data) return <div className="ks-glyph" lang="ja">{character}
    {failed && <button type="button" onClick={replay}>Retry animation</button>}</div>
  const n=data.strokes.length
  const duration=Math.min(850,4200/n)
  return <div className="ks-animation">
    <svg key={run} viewBox={data.viewBox} role="img" aria-label={character+' · '+n+' strokes'} fill="none">
      <path d="M54.5 0V109M0 54.5H109M0 0L109 109M109 0L0 109" stroke="#ffffff30" strokeDasharray="2 3"/>
      <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.5">
        {data.strokes.map((d,i)=><path key={i} d={d} stroke="#ffffff25"/>)}
        {data.strokes.map((d,i)=><path key={i} pathLength="1" d={d}
          stroke={i===count-1?'#ffbd76':'#fff4d6'}
          className={count===null?'ks-trace':''}
          visibility={count===null||i<count?'visible':'hidden'}
          style={{animationDuration:duration+'ms', animationDelay:i*duration+'ms',animationPlayState:paused?'paused':'running'}}/>)}
      </g>
    </svg>
    <div className="ks-options">
      <button type="button" onClick={replay}>{count===null?'Replay strokes':'Animate'}</button>
      {count===null&&<button type="button" className="ks-motion" onClick={()=>{onInteract();setPaused(!paused)}}>{paused?'Resume strokes':'Pause strokes'}</button>}
      <a href="/data/kanjivg-credits.txt" target="_blank" rel="noreferrer">KanjiVG</a>
    </div>
    <label>Stroke {count??n} / {n}
      <input type="range" min="1" max={n} value={count??n} aria-label="Show strokes through"
        onChange={event=>{onInteract();setCount(Number(event.target.value))}}/>
    </label>
  </div>
}
