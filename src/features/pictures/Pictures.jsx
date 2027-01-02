import React,{useEffect,useRef,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {useAuthStore} from '../../store/authStore'
import {cardSwipe} from '../../utils/cardSwipe'
import {useSettingsStore} from '../../store/settingsStore'
import {useLocaleDataStore} from '../../i18n/translationResolver'
import {normalizeLocale,SUPPORTED_LOCALES} from '../../i18n/languageUtils'
import {wordMeaning,sentenceMeaning,machineMeaning} from '../../content/wordLanguage'
import Profiles from './Profiles.jsx'
import {avatars,emptyProgress} from './profiles'
import Scene from './Scene'
import {choices,gap,modes,story,note,classroomLine} from './cards'
import './pictures.css'

const levels=['N5','N4','N3','N2','N1']
export async function load(name,signal,device=false){
  const path=name==='art'?'art':(device?'device/':'')+'vocabulary/'+name
  const response=await fetch('/api/mnemonics/'+path,{signal})
  if(response.status===401&&!device){
    // Let the shared client rotate an expired session and replay this read.
    const {get}=await import('../../api/client')
    return get('/mnemonics/'+path,{signal})
  }
  if(!response.ok)throw Error('Could not load the memory deck')
  return response.json()
}
export function Audio({reading}){
  const [voice,select]=useState()
  const [failed,fail]=useState(false)
  useEffect(()=>{
    const audio=window.speechSynthesis
    if(!audio)return
    const ready=()=>select(audio.getVoices().find(v=>v.localService&&/^ja(-|$)/i.test(v.lang)))
    ready()
    audio.addEventListener?.('voiceschanged',ready)
    return ()=>{audio.cancel();audio.removeEventListener?.('voiceschanged',ready)}
  },[])
  if(!voice||failed)return <small>Japanese audio unavailable on this device</small>
  return <button onClick={()=>{
    const audio=window.speechSynthesis
    audio.cancel()
    const line=new SpeechSynthesisUtterance(reading.split(' / ')[0])
    line.lang='ja-JP';line.voice=voice;line.rate=.8
    line.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))fail(true)}
    audio.speak(line)
  }}>Hear the word</button>
}
function Reference({card,art}){
  return <details className="pm-reference">
    <summary>Optional reference · sensitive topic. Open to see the definition.</summary>
    <div className="pm-layout">
      <div><Scene card={card} art={art}/></div>
      <div><h2 lang="ja">{card.word}</h2><p lang="ja">{card.reading}</p>
        <strong dir="auto" lang={card.language}>{card.meaning}</strong>{card.machine&&<small> · Machine translation</small>}</div>
    </div>
  </details>
}
export function Card({card,art,romaji}){
  const example=card.example
  const prompt=classroomLine(card)
  return <div className="pm-layout">
    <div><Scene card={card} art={art}/>
      <small>{card.cue==='meaning'?'Meaning and sound clues':'Picture association · the symbol is a memory aid'}</small>
      <p>{note(card)}</p>
      <details><summary>How the pictures sound</summary>
        {card.clue.map((hint,i)=><span className="pm-cue" key={i}>{card.beats[i]} · {hint}{romaji&&card.keys?.[i]?' ('+card.keys[i]+')':''}</span>)}
        <p>These are sound reminders, not translations. Use the reading for pronunciation.</p>
      </details>
    </div>
    <div className="pm-copy">
      <div><h2 lang="ja">{card.word}</h2><div className="pm-reading" lang="ja">{card.reading}</div>
      {romaji&&<small>{card.romaji}</small>}</div>
      <div><strong dir="auto" lang={card.language}>{card.meaning}</strong>{card.machine&&<small> · Machine translation</small>}</div>
      <Audio key={card.id} reading={card.reading}/>
      <div className="pm-story"><b>Make it stick</b><p>{card.language==='ta'?(`${story(card)} — நினைவுப் பொருள்: “${card.meaning}”`):card.language==='hi'?(`${story(card)} — मुख्य अर्थ: “${card.meaning}”`):story(card)}</p></div>
      {example?<div>{card.practiceKind&&<small>{card.practiceKind==='expression'?'Expression':card.practiceKind==='topic'?'Discussion topic':card.practiceKind==='pattern'?'Sentence pattern':'Usage'}</small>}<p className="pm-example" lang="ja">{example[0]}</p>
        {example[1]!==example[0]&&<small lang="ja">{example[1]}</small>}<p>{example[2]}</p></div>:
        prompt&&<div>
          <small>Classroom Japanese · quoted word</small>
          <p className="pm-example" lang="ja">{prompt[0]}</p>
          <details key={card.id}><summary>Check the question</summary>
            <p>{prompt[1]}</p><small>{prompt[2]}</small>
          </details>
        </div>}
      {card.duplicate&&<small>This spelling also appears elsewhere in the catalog.</small>}
    </div>
  </div>
}
export default function Pictures(){
  const [params,setParams]=useSearchParams()
  const user=useAuthStore(s=>s.user)
  const display=normalizeLocale(useSettingsStore(s=>s.displayLanguage||'en'))
  const language=display
  const localeVersion=useLocaleDataStore(state=>state.version)
  const switchLanguage=useSettingsStore(s=>s.setDisplayLanguage)
  useEffect(()=>{setQuiz(null);search('')},[language])
  const index=levels.indexOf(user?.studyLevel||'N5')
  const authLoading=useAuthStore(s=>s.loading)
  const available=authLoading?['N5']:user?levels.slice(0,Math.max(index,0)+1):levels
  const [active,activate]=useState(null)
  const allowed=!authLoading && !!(active||user)
  const [progress,setProgress]=useState(emptyProgress)
  const [status,setStatus]=useState('Saved here')
  const [deck,setDeck]=useState(null)
  const [failed,setFailed]=useState(false)
  const [romaji,toggle]=useState(false)
  const [quiz,setQuiz]=useState(null)
  const [review,showReview]=useState(false)
  const [jump,setJump]=useState('')
  const [find,search]=useState('')
  const owner=useRef(null)
  const level=available.includes(params.get('level'))?params.get('level'):available[0]
  const requested=params.has('word')?deck?.rows.findIndex(row=>row.id===params.get('word')):-1
  const position=progress.place[level]||0
  const i=deck?.level===level && deck.rows[requested]?requested:deck?.rows[position]?position:0
  const rows=React.useMemo(()=>{
    // Rebuild English fallbacks when the selected language finishes loading.
    void localeVersion
    if (deck?.level!==level) return []
    return deck.rows.map(row=>{
    const meaning=wordMeaning(row.id,row.meaning,language)
    const example=row.example?[row.example[0],row.example[1],sentenceMeaning(row.id,row.example[2],language)]:undefined
    return {...row,example,meaning,machine:machineMeaning(row.id,language),language:meaning===row.meaning?'en':language}
    })
  },[deck,level,language,localeVersion])
  const card=rows[i]
  useEffect(()=>{setQuiz(null);showReview(false)},[card?.id])
  useEffect(()=>{
    if(!allowed)return
    const ctrl=new AbortController()
    setFailed(false)
    Promise.all([load(level,ctrl.signal,!user?.id),load('art',ctrl.signal)]).then(([words,art])=>{
      if(!ctrl.signal.aborted)setDeck({level,rows:words,art})
    }).catch(()=>{if(!ctrl.signal.aborted)setFailed(true)})
    return ()=>ctrl.abort()
  },[level,allowed,user?.id])
  const switchRef=useRef(switchProfile)
  useEffect(()=>{ switchRef.current=switchProfile })
  useEffect(()=>{
    if(!active)return
    let timer
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>switchRef.current(null),300000)}
    reset()
    window.addEventListener('pointerdown',reset)
    window.addEventListener('keydown',reset)
    return ()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset)}
  },[active])
  function switchProfile(profile){
    activate(profile);owner.current=profile
    const next=profile?.data||emptyProgress()
    setProgress(next);setQuiz(null);showReview(false);setStatus('Saved here');search('')
    // Preserve a deep-linked card through the initial device sign-in only.
    if (profile && !active && params.has('word') && available.includes(params.get('level'))) return
    setParams({level:available.includes(next.level)?next.level:'N5'},{replace:true})
  }
  function update(fields){
    const next={...progress,level,...fields}
    setProgress(next)
    if(active){
      setStatus('Saving…')
      active.save(next).then(()=>{if(owner.current===active)setStatus('Saved here')})
        .catch(()=>{if(owner.current===active)setStatus('Save failed. Reopen your profile.')})
    }
  }
  function go(n){
    if(n<0||n>=rows.length)return
    if(params.has('word'))setParams({level},{replace:true})
    setQuiz(null);showReview(false);setJump('');search('')
    update({place:{...progress.place,[level]:n}})
  }
  function begin(m){
    setQuiz({mode:m,options:choices(card,rows),selected:null})
  }
  function answer(id){
    if(quiz?.selected)return
    setQuiz({...quiz,selected:id})
    if(id==='reveal')return
    const pass=id===card.id
    const keep=xs=>xs.filter(x=>x!==card.id)
    update({known:pass?[...keep(progress.known),card.id]:keep(progress.known),
      review:pass?keep(progress.review):[...keep(progress.review),card.id]})
  }
  const selected=quiz?.selected
  const mode=quiz?.mode
  const missing=card&&gap(card)
  const ready=card&&!card.flag
  const nextReview=rows.findIndex((v,k)=>k!==i&&!v.flag&&progress.review.includes(v.id))
  const results=find.trim()?rows.filter(c=>!c.flag&&[c.word,c.reading,c.meaning,c.romaji].join(' ').toLowerCase().includes(find.toLowerCase().trim())).slice(0,10):[]
  const mastered=new Set(progress.known)
  const end=i===rows.length-1
  const batch=rows.slice(Math.floor(i/10)*10,Math.floor(i/10)*10+10).filter(c=>!c.flag)
  if(!allowed)return <main className="pm"><div className="pm-wrap">
    <Link to="/get-started">← Kana preview</Link>
    {authLoading?<p role="status">Loading account…</p>:<>
      <h1>Sign in to study picture words</h1>
      <Link to="/login?start=pictures">Sign in online</Link>
      <Profiles active={null} status={status} onChange={switchProfile}/>
    </>}
  </div></main>
  return <main className="pm"><div className="pm-wrap">
    <header><Link to={user?'/dashboard':'/guest'}>← {user?'Dashboard':'Learn Japanese'}</Link>
      <span aria-live="polite">{active?avatars[active.id]+' · '+status:'Open a device profile to save picture progress'}</span></header>
    <h1>Picture words</h1>
    <p>Follow the pictures, say each sound and try it from memory.</p>
    <Profiles key={active?.id??'guest'} active={active} status={status} onChange={switchProfile} collapsed={!!user}/>
    <div className="pm-row">
      <label>Level <select aria-label="Level" value={level} onChange={e=>{
        const value=e.target.value
        update({level:value});setParams({level:value},{replace:true});setQuiz(null);showReview(false);search('');setJump('')
      }}>{available.map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Meanings <select aria-label="Meanings" value={language} onChange={e=>switchLanguage(e.target.value)}>
        {SUPPORTED_LOCALES.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}
      </select></label>
      <label><input type="checkbox" checked={romaji} onChange={()=>toggle(!romaji)}/> Romaji</label>
      <input type="search" aria-label="Find a word" placeholder="Find a word" value={find} onChange={e=>search(e.target.value)}/>
    </div>
    <details className="pm-panel" key={level+'-'+(active?.id??'guest')}>
      <summary>Optional reference · sensitive topics ({rows.filter(x=>x.flag).length})</summary>
      <p>Some terms involve loss, weapons, alcohol or other sensitive topics. They are excluded from quizzes and group review.</p>
      {rows.filter(x=>x.flag).map(x=><button key={x.id} onClick={()=>go(x.index)}>#{x.index+1} · {x.word}</button>)}
    </details>
    {find.trim()&&<div className="pm-panel">{results.length?results.map(x=><button key={x.id} onClick={()=>go(x.index)}>{x.index+1} · {x.word} · {x.meaning}</button>):'No practice words found in this level.'}</div>}
    {failed?<p role="alert">This level could not load. Check your connection and reload.</p>:!card?<p role="status">Opening picture cards…</p>:<>
      <div className="pm-row"><strong>{level} · {i+1} / {rows.length}</strong>
        <progress value={i+1} max={rows.length} aria-label="Catalog position"/>
        <span>{rows.filter(x=>mastered.has(x.id)).length} recalled</span>
        <form onSubmit={e=>{e.preventDefault();go(Number(jump)-1)}}><input aria-label="Go to card number" type="number" min="1" max={rows.length} value={jump} placeholder="#" onChange={e=>setJump(e.target.value)}/><button>Go</button></form>
      </div>
      <section className="pm-panel pm-stage" aria-live="polite" style={{touchAction:'pan-y pinch-zoom'}}
        {...cardSwipe(step=>{if(!quiz&&!review)go(i+step)})}>
        {review?<><h2>Picture review</h2><p>Try saying each word before opening the picture.</p>
          <div className="pm-grid">{batch.map(x=><button key={x.id} onClick={()=>go(x.index)}><Scene card={x} art={deck.art} hide/>{mastered.has(x.id)?'Recalled':'Practise'}</button>)}</div></>:
          !ready?<Reference key={card.id+'-'+(active?.id??'guest')} card={card} art={deck.art}/>:
          !quiz?<Card card={card} art={deck.art} romaji={romaji}/>:
          <><h2>{modes[mode]}</h2>
            {mode===0||mode===4||mode===5?<div className="pm-quiz-art"><Scene card={card} art={deck.art} hide/></div>:
              mode===3?<><p className="pm-example" lang="ja">{missing[0]}</p><p>{missing[1]}</p></>:
              <p className="pm-example">{mode===1?card.word:card.meaning}</p>}
            {!selected&&mode!==4&&<div className="pm-grid">{quiz.options.map(x=><button key={x.id} onClick={()=>answer(x.id)}>{mode===1?x.meaning:mode===5?x.reading:x.word}</button>)}</div>}
            {!selected&&mode===4&&<button onClick={()=>answer('reveal')}>Reveal answer</button>}
            {selected&&<div className="pm-story"><b>{selected===card.id?'Correct!':selected==='reveal'?'Your answer key':'Try this one again'}</b><p>{card.word} · {card.reading} · {card.meaning}</p>
              {mode===3&&<p>{card.example[0]}</p>}<button onClick={()=>setQuiz(null)}>Back to card</button></div>}
          </>}
      </section>
      <div className="pm-row">
        <button disabled={i===0} onClick={()=>go(i-1)}>← Previous</button>
        <button onClick={()=>{showReview(!review);setQuiz(null)}}>{review?'Back to card':'Review group'}</button>
        <button className="pm-dark" onClick={()=>{if(!review&&((i+1)%10===0||end))showReview(true);else go(end?0:i+1)}}>{review&&end?'Start again':!review&&((i+1)%10===0||end)?'Review these words':'Next →'}</button>
      </div>
      {ready&&!review&&<div className="pm-panel"><b>Test your memory</b><div className="pm-row">
        {modes.map((label,m)=>m===3&&!missing?null:<button key={m} aria-pressed={mode===m} onClick={()=>begin(m)}>{label}</button>)}
        {nextReview>=0&&<button onClick={()=>go(nextReview)}>Review a missed word</button>}</div>
      </div>}
    </>}
    <footer><a href="/data/sentence-credits.txt" target="_blank" rel="noreferrer">Sentence credits · Tatoeba via ManyThings</a>. Sound puzzles use illustrated clues. Some words have several meanings. Artwork adapted from <a href="https://openmoji.org/" rel="noreferrer" target="_blank">OpenMoji</a> under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Composed illustrations share the same license.</footer>
  </div></main>
}
