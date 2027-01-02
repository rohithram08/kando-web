import {useSettingsStore} from '../store/settingsStore'
import {normalizeLocale} from '../i18n/languageUtils'
import {wordMeaning,sentenceMeaning} from '../content/wordLanguage'
import React,{useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import PracticeBoard from '../components/dashboard/PracticeBoard'
import Profiles from '../features/pictures/Profiles.jsx'
import '../features/pictures/pictures.css'
import dialogues from '../content/level-dialogues.json'
import warmups from '../content/warmups.json'
import {fetchUnitsByLevel} from '../api/vocabUnits'
import {recallWord} from '../content/practice'
import {toRomaji} from '../utils/romaji'

import KanaPreview from '../components/landing/KanaPreview'

const levels=['N5','N4','N3','N2','N1']
const start={level:'N5',index:0,i:0}

function WordPractice({level,index,move}){
  const language=normalizeLocale(useSettingsStore(s=>s.displayLanguage||'en'))
  const [terms,setTerms]=useState([])
  const [choice,choose]=useState('')
  const [failed,setFailed]=useState(false)
  const [attempt,retry]=useState(0)
  const prompt=React.useRef(null)
  useEffect(()=>{
    let active=true
    choose('')
    setTerms([])
    setFailed(false)
    fetchUnitsByLevel(level).then(bundle=>{
      if(!active)return
      const available=[]
      for(const term of bundle.units.flatMap(u=>u.words)){
        const jp=recallWord(term,level)
        if(jp && term.meaning)available.push({...term,jp,meaning:wordMeaning(term.id,term.meaning,language)})
      }
      setTerms(available)
      setFailed(available.length<3)
    }).catch(()=>{if(active)setFailed(true)})
    return ()=>{active=false}
  },[level,language,attempt])
  if(failed)return <div role="alert">
    <p>Words couldn’t load. Check your connection or try the conversation.</p>
    <button className="min-h-11 underline" onClick={()=>retry(n=>n+1)}>Retry word practice</button>
  </div>
  if(!terms.length)return <p role="status">Getting words ready…</p>
  const current=terms[index%terms.length]
  const correct=choice===current.meaning || choice===true
  const options=new Set([current.meaning])
  for(let j=1;j<terms.length && options.size<3;j++){
    const other=terms[(index+j)%terms.length]
    if(other.jp!==current.jp && other.reading!==current.reading)options.add(other.meaning)
  }
  const answers=[...options]
  const shift=(index+current.jp.charCodeAt(0))%answers.length
  return <div className="space-y-4">
    <p className="text-sm">Word {index%terms.length+1} of {terms.length} · Choose a meaning</p>
    <div ref={prompt} tabIndex={-1} aria-live="polite" className="text-center break-words py-3 scroll-mt-6">
      <p className="font-japanese text-4xl" lang="ja">{current.jp}</p>
      {level==='N5' && current.reading && <p className="mt-2 text-base text-muted-foreground">
        {current.jp!==current.reading && <span lang="ja">{current.reading} · </span>}
        <span lang="ja-Latn">{current.reading.split(/[/／]/).map(toRomaji).join(' / ')}</span>
      </p>}
    </div>
    <div className="grid gap-2">{answers.slice(shift).concat(answers.slice(0,shift)).map(a=>
      <button key={a} disabled={correct} aria-pressed={a===choice} className={'rounded-xl p-3 border text-left '+(choice===a?'border-foreground bg-muted':'border-border')} onClick={()=>choose(a)}>{a}</button>)}</div>
    <div role="status" className="space-y-2">{choice && (correct?<><p>{choice===true?'Answer':'Correct!'} <strong>{current.meaning}</strong> {level!=='N5' && <span lang="ja">{current.reading}</span>}</p>
      {current.example?.jp && <><p lang="ja">{current.example.jp}</p><p>{sentenceMeaning(current.id,current.example.en,language)}</p></>}</>:<p>Try again. You can also check the answer.</p>)}</div>
    <button className="p-3 underline" disabled={correct} onClick={()=>choose(true)}>Check answer</button>
    <button className="p-3 bg-foreground text-background rounded-xl" onClick={()=>{choose('');move((index+1)%terms.length);prompt.current?.focus()}}>Next word</button>
  </div>
}

export default function GuestStudy(){
  const [active,activate]=useState(null)
  const [status,notify]=useState('Saved here')
  const owner=React.useRef(null)
  const [place,update]=useState(start)
  const [board,show]=useState(false)
  const [answer,reveal]=useState(false)
  const {level,index}=place
  const pairs=dialogues[level]||warmups
  const i=pairs[place.i]?place.i:0
  const [a,en,b,reply]=pairs[i]
  function switchProfile(profile){
    owner.current=profile
    activate(profile)
    notify('Saved here')
    reveal(false)
    show(false)
    update(profile?{level:profile.data.guestLevel||'N5',index:profile.data.word,i:profile.data.guided}:start)
  }
  useEffect(()=>{
    if(!active)return
    let timer
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>switchProfile(null),300000)}
    reset()
    window.addEventListener('pointerdown',reset)
    window.addEventListener('keydown',reset)
    return ()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)}
  },[active])
  function change(fields){
    const next={...place,...fields}
    update(next)
    if(active){
      notify('Saving…')
      active.save({...active.data,guestLevel:next.level,word:next.index,guided:next.i})
        .then(()=>{if(owner.current===active)notify('Saved here')})
        .catch(()=>{if(owner.current===active)notify('Could not save. Reopen your profile.')})
      return
    }
  }
  const profiles=<div className="pm" style={{minHeight:0,padding:0,borderRadius:22}}>
    <Profiles key={active?.id??'locked'} active={active} status={status} onChange={switchProfile}/>
  </div>
  return <main className="min-h-screen bg-[#f3f6fb] text-[#162b45] dark:bg-background dark:text-foreground px-4 py-3 sm:py-5">
    <div className={'mx-auto space-y-5 '+(active?'max-w-4xl':'max-w-5xl')}>
      <Link className="inline-flex min-h-11 items-center font-bold" to="/">感 · Kando Japanese</Link>
      {!active ? <KanaPreview>{profiles}</KanaPreview> : <>
      <h1 className="text-3xl font-bold">Learn Japanese</h1>
      {profiles}
      <Link to={'/pictures?level='+level} className="block rounded-3xl p-6 bg-[#192d4b] text-white">
        <span className="block text-sm text-pink-100">N5 · N4 · N3 · N2 · N1</span>
        <strong className="block text-2xl my-1">Picture words →</strong>
        <span>Learn with pictures, stories and quizzes. Reopen your device profile to continue.</span>
      </Link>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <section className="card min-w-0 p-4 sm:p-6 space-y-4">
          <h2 id="word-practice" tabIndex={-1} className="font-semibold text-xl scroll-mt-4">Word practice</h2>
          <label>Study level <select className="bg-muted p-3 rounded-lg" value={level} onChange={e=>{change({level:e.target.value,index:0,i:0});reveal(false)}}>
            {levels.map(n=><option key={n}>{n}</option>)}</select></label>
          <WordPractice key={level+(active?.id??'guest')} level={level} index={index} move={index=>change({index})}/>
          <button className="block underline py-3" onClick={()=>show(true)}>Open practice cards</button>
        </section>
        <section className="card p-6 space-y-4">
          <h2 className="text-xl font-semibold">Guided conversation · {level}</h2>
          <p>{i+1} of {pairs.length} · Read aloud and try a reply. Then compare it with the sample.</p>
          <div aria-live="polite" className="space-y-3">
            <p className="text-2xl" lang="ja">{a}</p>
            {answer && <><p>{en}</p><p className="text-2xl" lang="ja">{b}</p><p>{reply}</p></>}
          </div>
          <button className="bg-muted p-3 rounded-xl" onClick={()=>reveal(!answer)}>{answer?'Hide reply':'Show reply'}</button>
          <button className="p-3 underline" onClick={()=>{change({i:(i+1)%pairs.length});reveal(false)}}>Next conversation</button>
        </section>
      </div>
      {board && <PracticeBoard level={level} close={()=>show(false)}/>}
      </>}
      <Link to="/privacy" className="underline inline-block py-3">Privacy</Link>
    </div>
  </main>
}
