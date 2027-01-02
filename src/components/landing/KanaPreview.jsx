import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Volume2, BookOpen, Headphones, PenLine, Languages, LockKeyhole } from 'lucide-react'
import './kanaPreview.css'
import { audioService } from '../../services/audioService'

const vowels = ['a','i','u','e','o']
const scripts = [['Hiragana','あいうえお'], ['Katakana','アイウエオ']]
const steps = [
  ['kana','Kana','Trace your first letters',PenLine],
  ['kanji','Kanji','Explore 120 core N5 kanji',Languages],
  ['listening','Listening','Catch a phrase by ear',Headphones],
  ['reading','Graded Reader','Read a story at your level',BookOpen],
]

function Mountain() {
  return <svg className="kp-landscape" viewBox="0 0 400 196" aria-hidden="true">
    <circle cx="273" cy="86" r="64" fill="#fe9974"/>
    <g fill="none" stroke="#fff4d5" strokeLinecap="round" strokeWidth="2" opacity=".68">
      <path d="M110 48h48m10 0h20m-60 7h45M290 71h77m-31-6h-15m24 0h44"/>
      <path d="M172 23q9-4 14 4q3-6 13-3M215 43q6-3 11 3q4-5 10-3"/>
    </g>
    <path d="M0 173Q95 149 176 72Q184 63 191 64L217 66Q267 124 400 165V196H0Z" fill="#6991ad"/>
    <path d="M57 183L198 65L177 129L205 116L166 175Z" fill="#426087"/>
    <path d="M123 117L179 69Q184 63 193 64L217 66L268 112L233 94L237 106L208 87L195 104L193 88L163 112L171 96Z" fill="#fff4da"/>
    <path d="M0 165Q48 131 99 157T208 159T321 150T400 129V196H0Z" fill="#294666"/>
    <path d="M0 186Q92 158 168 182T300 176Q350 149 400 151V196H0Z" fill="#132c4a"/>
    <g stroke="#ff8074" strokeWidth="6"><path d="M302 114l-4 56m44-56l4 52M285 125h73M290 112h64M322 112v13"/></g>
    <path d="M278 102Q320 111 365 102L359 110Q320 116 284 110Z" fill="#14253e"/>
  </svg>
}

export function VowelBoard() {
  const [sound, select] = useState(0)
  const [failed, fail] = useState(false)
  function listen(character, i) {
    select(i)
    if (!audioService.isSupported()) return fail(true)
    fail(false)
    audioService.speak(character,{lang:'ja-JP',onError:()=>fail(true)})
  }
  return <section aria-label="Japanese vowels" className="kp-panel">
    {scripts.map(([name,chars]) => <div key={name}>
      <h2>{name}</h2>
      <div className="kp-tiles">
        {[...chars].map((ch,i) =>
          <button type="button" key={ch} aria-pressed={sound===i} onClick={()=>listen(ch,i)}>
            <span className="sr-only">Listen to </span>
            <span lang="ja" className="font-japanese">{ch}</span>
            <span>{vowels[i]}</span>
          </button>)}
      </div>
    </div>)}
    <button type="button" className="kp-sound" onClick={()=>listen(scripts[0][1][sound],sound)}>
      <Volume2 aria-hidden="true" size={19}/>
      <span className="sr-only">Replay the “{vowels[sound]}” sound. </span>
      <span aria-live="polite">
      {failed?'Audio unavailable. Try again or use the letters below each character.':
        <><span lang="ja">{scripts[0][1][sound]} · {scripts[1][1][sound]}</span> Both sound like “{vowels[sound]}”.</>}
      </span>
    </button>
  </section>
}

export default function KanaPreview({children}) {
  const {hash} = useLocation()
  const device = useRef(null)
  useEffect(() => {
    if (hash === '#device' && device.current) {
      device.current.open = true
      device.current.focus()
    }
  }, [hash])
  return <div className="kp">
    <header className="kp-cover">
      <Mountain/>
      <div>
        <p className="kp-kicker">Getting started</p>
        <h1>Five sounds, two scripts</h1>
        <p className="kp-note">Tap a character to hear its sound. Look for its partner in the other row.</p>
      </div>
    </header>
    <div className="kp-columns">
      <VowelBoard/>
      <section className="kp-panel">
        <h2>Choose your first lesson</h2>
        <nav aria-label="Learning path" className="kp-lessons">
          {steps.map(([path,title,description,Icon],i)=><Link key={path} to={'/login?start='+path}>
            <span className={'kp-icon kp-i'+i}><Icon size={19} aria-hidden="true"/></span>
            <span><strong>{title}</strong><small>{description}</small></span>
            <ArrowRight aria-hidden="true" size={16}/>
          </Link>)}
        </nav>
        <div className="kp-actions">
          <Link to="/register?start=kana">Create a free account</Link>
          <Link to="/login?start=kana">Sign in</Link>
        </div>
      </section>
    </div>
    <details id="device" tabIndex={-1} ref={device} className="kp-device">
      <summary><LockKeyhole size={16} aria-hidden="true"/>Use a private device profile</summary>
      <p className="mb-3 text-sm">For learners of any age. Use a character and a passphrase. Progress stays in this browser.</p>
      {children}
    </details>
  </div>
}
