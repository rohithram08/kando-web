import React,{useEffect,useMemo,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {Card,Audio,load} from './Pictures'
import {choices} from './cards'
import {useLevelState} from '../../hooks/useStudyLevel'
import {unlockedLevels} from '../../utils/levelAccess'
import {useI18n} from '../../i18n'
import {wordMeaning,sentenceMeaning,machineMeaning} from '../../content/wordLanguage'
import {cardSwipe} from '../../utils/cardSwipe'
import {recallWord} from '../../content/practice'
import '../../components/kanji/study.css'

export function studyPool(selected,decks) {
  return unlockedLevels(selected).flatMap(level=>(decks[level]||[]).filter(row=>row.level===level))
    .map((row,index)=>({...row,index}))
}

function Recall({row,pool}){
  const [answer,setAnswer]=useState(null)
  const options=useMemo(()=>choices(row,pool),[row,pool])
  return <>
    <div className="study-face"><h2 lang="ja">{row.word}</h2><p lang="ja">{row.reading}</p><Audio reading={row.reading}/></div>
    <fieldset><legend>Choose the English meaning</legend>
      <div className="study-options">{options.map(option=><button key={option.id} disabled={!!answer}
        data-state={!answer?'':option.id===row.id?'correct':option.id===answer?'wrong':''}
        onClick={()=>setAnswer(option.id)}>{option.meaning}</button>)}</div>
    </fieldset>
    {answer&&<p role="status">{answer===row.id?'Correct!':'Review this one'} · {row.word} — {row.meaning}</p>}
  </>
}

export default function VocabularyStudy(){
  const [params]=useSearchParams()
  const [level,select,{unlocked}]=useLevelState()
  const {locale}=useI18n()
  const [recall,toggle]=useState(params.get('mode')==='recall')
  const [deck,setDeck]=useState(null)
  const [index,setIndex]=useState(0)
  const [retry,setRetry]=useState(0)
  const [search,find]=useState('')
  useEffect(()=>{
    const ctrl=new AbortController()
    const levels=unlockedLevels(level)
    setDeck(null)
    Promise.all([load('art',ctrl.signal),...levels.map(l=>load(l,ctrl.signal))]).then(([art,...files])=>{
      if(ctrl.signal.aborted)return
      const pool=studyPool(level,Object.fromEntries(levels.map((l,i)=>[l,files[i]])))
      setDeck({level,art,pool:pool.filter(x=>!x.flag).map((x,i)=>({...x,index:i,word:recallWord(x,level)||x.reading})),references:pool.filter(x=>x.flag)})
      setIndex(0)
    }).catch(()=>{if(!ctrl.signal.aborted)setDeck({level,error:true})})
    return ()=>ctrl.abort()
  },[level,retry])
  const current=deck?.level===level?deck:null
  const row=current?.pool?.[index]
  const move=i=>{if(i>=0&&i<current.pool.length){setIndex(i);find('')}}
  const card=row&&{...row,language:locale,meaning:wordMeaning(row.id,row.meaning,locale),
    machine:machineMeaning(row.id,locale),example:row.example&&[row.example[0],row.example[1],sentenceMeaning(row.id,row.example[2],locale)]}
  return <div className="study-page">
    <header><h1>Vocabulary</h1><select aria-label="JLPT level" value={level} onChange={e=>{find('');select(e.target.value)}}>
      {unlocked.map(l=><option key={l} value={l}>{l==='N5'?l:'N5 – '+l}</option>)}
    </select></header>
    <div className="study-switch" role="group" aria-label="Vocabulary modes">
      <button aria-pressed={!recall} onClick={()=>toggle(false)}>Full Mnemonic</button>
      <button aria-pressed={recall} onClick={()=>toggle(true)}>Flashcard + Instant Recall</button>
    </div>
    {current?.error?<button onClick={()=>setRetry(retry+1)}>Retry vocabulary</button>:!row?<p role="status">Opening vocabulary…</p>:<>
      <header><span>{row.level} · {index+1} / {current.pool.length}</span>
      <input type="search" value={search} aria-label="Find a word" placeholder="Find a word" onChange={e=>find(e.target.value)}/></header>
      {search.trim()&&<div className="study-options">{current.pool.filter(x=>[x.word,x.reading,x.meaning,wordMeaning(x.id,x.meaning,locale)].join(' ').toLowerCase().includes(search.trim().toLowerCase())).slice(0,8).map(x=>
        <button key={x.id} onClick={()=>move(x.index)}>{x.word} · {x.reading}</button>)}</div>}
      <section className="study-paper" {...cardSwipe(step=>move(index+step))}>
        {recall?<Recall key={row.id} row={row} pool={current.pool}/>:<div className="pm"><Card card={card} art={current.art} romaji={false}/></div>}
      </section>
      <header><button disabled={index===0} onClick={()=>move(index-1)}>Previous</button>
        <button onClick={()=>move((index+1)%current.pool.length)}>{index+1===current.pool.length?'Start again':'Next'}</button></header>
      {!recall&&<details key={level}><summary>Optional reference · sensitive topics ({current.references.length})</summary>
        {current.references.map(x=><p key={x.id}>{x.word} · {x.reading} · {wordMeaning(x.id,x.meaning,locale)} {machineMeaning(x.id,locale)&&' · Machine translation'}</p>)}
      </details>}
    </>}
  </div>
}
