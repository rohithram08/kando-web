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

const storageKey='kando.study.bookmark.v1'
const levels=['N5','N4','N3','N2','N1']
function readPlace(){
  const requested=new URLSearchParams(window.location.search).get('level')
  let saved
  try { saved=JSON.parse(localStorage.getItem(storageKey)||'null') } catch { /* device storage unavailable */ }
  const level=levels.includes(requested)?requested:levels.includes(saved?.level)?saved.level:'N5'
  return {remember:!!saved,level,i:Number.isInteger(saved?.i)&&(dialogues[level]||warmups)[saved.i]?saved.i:0,
    index:level===saved?.level && Number.isInteger(saved?.index) && saved.index>=0 && saved.index<8000?saved.index:0}
}

function WordPractice({level,index,move}){
  const language=normalizeLocale(useSettingsStore(s=>s.displayLanguage||'en'))
  const [terms,setTerms]=useState([])
  const [choice,choose]=useState('')
  const [failed,setFailed]=useState(false)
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
  },[level,language])
  if(failed)return <p>Practice could not load. Try the conversation below or reload this page.</p>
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
    <p className="font-japanese text-4xl text-center break-words py-3" lang="ja">{current.jp}</p>
    <div className="grid gap-2">{answers.slice(shift).concat(answers.slice(0,shift)).map(a=>
      <button key={a} disabled={correct} aria-pressed={a===choice} className={'rounded-xl p-3 border text-left '+(choice===a?'border-foreground bg-muted':'border-border')} onClick={()=>choose(a)}>{a}</button>)}</div>
    <div role="status" className="space-y-2">{choice && (correct?<><p>{choice===true?current.meaning:'Correct!'} <span lang="ja">{current.reading}</span></p>
      {current.example?.jp && <><p lang="ja">{current.example.jp}</p><p>{sentenceMeaning(current.id,current.example.en,language)}</p></>}</>:<p>Try again. You can also check the answer.</p>)}</div>
    <button className="p-3 underline" disabled={correct} onClick={()=>choose(true)}>Check answer</button>
    <button className="p-3 bg-foreground text-background rounded-xl" onClick={()=>{choose('');move((index+1)%terms.length)}}>Next word</button>
  </div>
}

export default function GuestStudy(){
  const [active,activate]=useState(null)
  const [status,notify]=useState('Saved here')
  const owner=React.useRef(null)
  const [place,update]=useState(readPlace)
  const [error,setError]=useState(false)
  const [board,show]=useState(false)
  const [answer,reveal]=useState(false)
  const {level,index,remember}=place
  const pairs=dialogues[level]||warmups
  const i=pairs[place.i]?place.i:0
  const [a,en,b,reply]=pairs[i]
  function switchProfile(profile){
    owner.current=profile
    activate(profile)
    notify('Saved here')
    reveal(false)
    show(false)
    update(profile?{level:profile.data.guestLevel||'N5',index:profile.data.word,i:profile.data.guided,remember:false}:readPlace())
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
    try {
      if(next.remember)localStorage.setItem(storageKey,JSON.stringify({level:next.level,i:next.i,index:next.index}))
      else if(remember)localStorage.removeItem(storageKey)
      setError(false)
    }catch{setError(true)}
  }
  return <main className="min-h-screen bg-background text-foreground px-5 py-10">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link className="underline" to="/">Kando · Home</Link>
      <h1 className="text-3xl font-bold">Learn Japanese</h1>
      <p>Start with N5 if you’re new. No account, name or email needed.</p>
      <div className="pm" style={{minHeight:0,padding:0,borderRadius:22}}>
        <Profiles key={active?.id??'guest'} active={active} status={status} onChange={switchProfile}/>
      </div>
      <Link to={'/pictures?level='+level} className="block rounded-3xl p-6 bg-[#192d4b] text-white">
        <span className="block text-sm text-pink-100">N5 · N4 · N3 · N2 · N1</span>
        <strong className="block text-2xl my-1">Picture words →</strong>
        <span>Learn with pictures, stories and quizzes. Create your own learner account on this device to save progress.</span>
      </Link>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <section className="card p-6 space-y-4">
          <h2 className="font-semibold text-xl">Word practice</h2>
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
      <section className="space-y-2">
        {!active && <><label className="flex gap-3 py-3"><input type="checkbox" checked={remember} onChange={e=>change({remember:e.target.checked})}/>Remember my place on this device</label>
        <p className="text-sm">Only your level and current word and conversation numbers are saved. Leave this off on a shared device. Uncheck to erase the bookmark.</p></>}
        {error && <p role="alert">This browser blocked storage. Check your site data before leaving.</p>}
        <Link to="/privacy" className="underline inline-block py-3">Privacy</Link>
      </section>
      {board && <PracticeBoard level={level} close={()=>show(false)}/>}
    </div>
  </main>
}
