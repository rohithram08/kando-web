import React, {useEffect, useMemo, useRef, useState} from 'react'
import {ArrowLeft, ArrowRight, Volume2, RotateCcw} from 'lucide-react'
import {audioService} from '../../services/audioService'
import {toRomaji} from '../../utils/romaji'
import {paths, lessonSteps} from './lessonPaths.js'
import {wordMeaning, machineMeaning} from '../../content/wordLanguage'
import {useLocaleDataStore} from '../../i18n/translationResolver'
import Scene from './KanjiScene'
import './shapeLessons.css'

const meanings = {
  ta:['வாய்','நாள்','கண்','வெள்ளை','நூறு','பழைய','அதிகாலை / சீக்கிரம்','காலை','மலர்','மலை','செவ்வாய்க்கிழமை','நெருப்பு','வாணவேடிக்கை','எரிமலை','தீச்சுடர்','மரம்','ஓய்வெடுக்க','தோப்பு','காடு'],
  hi:['मुँह','दिन','आँख','सफ़ेद','सौ','पुराना','जल्दी','सुबह','फूल','पहाड़','मंगलवार','आग','आतिशबाज़ी','ज्वालामुखी','लौ','पेड़','आराम करना','उपवन','जंगल'],
}
const all = paths.flatMap(p=>p.steps)
const canPractice = ex => !ex.optional && ex.meaning && /^[ぁ-ゖァ-ヶー]+$/.test(ex.reading || '')

export default function ShapeLessons({level, activeLang, items, onOpenModal, onPractice}) {
  const [path, setPath] = useState(0)
  const [index, setIndex] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [saved, setSaved] = useState({})
  const [romaji, setRomaji] = useState(false)
  const start = useRef(null)
  const [group,setGroup] = useState(0)
  const practiceMode = path === paths.length
  const deck = useMemo(()=>{
    if (!practiceMode) return []
    return items.flatMap(k=>{
      const ex = k.examples?.find(canPractice)
      if (!ex) return []
      return [[ex.word,ex.reading,ex.meaning,'Find the highlighted character in the word and say the whole reading.',ex.vocabularyId,null,null,k]]
    })
  },[items,practiceMode])
  const steps = practiceMode ? deck.slice(group*10, group*10+10) : lessonSteps(path,level)
  const step = steps[index]
  useLocaleDataStore(state=>state.version)
  useEffect(()=>{
    if(!playing) return
    const timer = window.setTimeout(()=>{
      if(index+1 >= steps.length) setPlaying(false)
      else setIndex(index+1)
    }, 6000)
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause)
    return ()=>{
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', pause)
    }
  },[playing,index,steps.length])

  if (!step) return <button type="button" onClick={()=>go(0,0)}>Back to picture lessons</button>
  const [word,kana,en,hint,id,scene,formula] = step
  const item = step[7] || items.find(k=>k.kanji===word[0])
  const label = !practiceMode && meanings[activeLang]?.[all.indexOf(step)]
  const gloss = label || (id ? wordMeaning(id,en,activeLang) : en)
  const draft = !label && id && machineMeaning(id,activeLang)
  const isLast = index===steps.length-1
  function go(i,p=path) {
    setPlaying(false)
    audioService.stop()
    setPath(p)
    setIndex(i)
    setHidden(false)
  }
  function move(by) {
    if(index+by>=0 && index+by<steps.length) go(index+by)
  }
  async function practice() {
    if(!item || saved[item.id]==='saving' || saved[item.id]==='done') return
    setPlaying(false)
    const id=item.id
    setSaved(old=>({...old,[id]:'saving'}))
    try {
      await onPractice(item)
      setSaved(old=>({...old,[id]:'done'}))
    } catch {
      setSaved(old=>({...old,[id]:'retry'}))
    }
  }
  return <section className="ks-panel" aria-label="Kanji picture lessons"
    onKeyDown={event=>{
      if(event.target.tagName==='SELECT') return
      if(event.key==='ArrowLeft' || event.key==='ArrowRight') {
        event.preventDefault()
        move(event.key==='ArrowLeft'?-1:1)
      }
    }}>
    <div className="ks-top">
      <div className="ks-options">
        <h2>Picture lessons</h2>
        <button type="button" onClick={()=>{
          if(isLast&&!playing) setIndex(0)
          setHidden(false)
          setPlaying(!playing)
        }}>{playing?'Pause':'Play lesson'}</button>
      </div>
      <div className="ks-options">{paths.map((p,i)=><button key={p.title} type="button"
        aria-pressed={path===i} onClick={()=>go(0,i)}>{p.title}</button>)}
        {items.some(k=>k.examples?.some(canPractice))&&<button type="button" aria-pressed={practiceMode} onClick={()=>go(0,paths.length)}>{level} words</button>}
      </div>
    </div>
    <div className="ks-body" onTouchStart={event=>{
      start.current=event.touches.length===1?event.touches[0]:null
    }} onTouchEnd={event=>{
      const a=start.current,b=event.changedTouches[0]
      start.current=null
      if(!a || !b) return
      const dx=b.clientX-a.clientX
      if(Math.abs(dx)>54 && Math.abs(dx)>Math.abs(b.clientY)*1.5)move(dx<0?1:-1)
    }}>
      <div className="ks-art">{practiceMode
        ? <div className="ks-glyph" lang="ja">{item.kanji}</div>
        : hidden && path===0 ? <div className="ks-glyph" aria-hidden="true">?</div>
        : <Scene name={scene} key={scene}/>}</div>
      <div className="ks-copy">
        <div className="ks-head">{practiceMode&&<select aria-label="Word set" value={group} onChange={e=>{setGroup(Number(e.target.value));go(0)}}>
            {Array.from({length:Math.ceil(deck.length/10)},(_,i)=><option key={i} value={i}>Set {i+1}</option>)}
          </select>}
          <span>{level} · {index+1} of {steps.length}</span>
          <label><input type="checkbox" checked={romaji} onChange={e=>setRomaji(e.target.checked)}/> Romaji</label>
        </div>
        <div className="ks-rail" aria-hidden="true">{steps.map(([name],i)=><i key={name+i} className={i<=index?'ks-lit':''}/>)}</div>
        <div aria-live="polite" aria-atomic="true" className="ks-prompt">
          {formula && <div className="ks-formula" lang="ja">{formula} = {hidden?'?':word}</div>}
          {hidden ? <><strong dir="auto">{gloss}</strong>{draft&&<small>Machine translation · {en}</small>}<p>{practiceMode?'Which word uses this character? Say the reading.':'Can you write it and say it from memory?'}</p></> :
            <><div className="ks-word"><strong lang="ja">{practiceMode ? [...word].map((c,i)=>c===item.kanji?<span className="ks-highlight" key={i}>{c}</span>:c) : word}</strong>
              <span lang="ja">{kana}{romaji&&<small>{toRomaji(kana)}</small>}</span>
              <button type="button" aria-label="Hear the reading" onClick={()=>{setPlaying(false);audioService.speak(kana)}}><Volume2 size={19}/></button></div>
              <b dir="auto">{gloss}</b>{draft&&<small>Machine translation · {en}</small>}<p>{hint}</p></>}
        </div>
        <div className="ks-controls">
          <button type="button" aria-label="Previous picture" disabled={!index} onClick={()=>move(-1)}><ArrowLeft size={17}/></button>
          <button type="button" className="ks-main" onClick={()=>{setPlaying(false);audioService.stop();setHidden(!hidden)}}>{hidden?'Reveal answer':'Test myself'}</button>
          <button type="button" onClick={()=>isLast?go(0):move(1)}>{isLast?'Replay':'Next'}{isLast?<RotateCcw size={16}/>:<ArrowRight size={16}/>}</button>
        </div>
      </div>
    </div>
    {!hidden && item && <div className="ks-footer">
      <button type="button" onClick={()=>{setPlaying(false);onOpenModal(item,'overview')}}>Explore {item.kanji} · words & strokes</button>
      <button type="button" disabled={['saving','done'].includes(saved[item.id])} onClick={practice}>
        {({saving:'Saving…',done:'Practiced ✓',retry:'Try saving again'})[saved[item.id]]||'Mark practiced'}
      </button>
    </div>}
  </section>
}
