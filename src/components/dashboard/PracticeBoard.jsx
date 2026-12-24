import {useSettingsStore} from '../../store/settingsStore'
import {normalizeLocale} from '../../i18n/languageUtils'
import {wordMeaning,sentenceMeaning} from '../../content/wordLanguage'
import {cardSwipe} from '../../utils/cardSwipe'
import React, { useEffect, useRef, useState } from 'react'
import { fetchUnitsByLevel } from '../../api/vocabUnits'
import { recallWord } from '../../content/practice'

// Deliberately independent of learner history. The same board can be projected
// or used for ungraded recall without changing XP, review dates or progress.
export default function PracticeBoard({ level, close }) {
  const language=normalizeLocale(useSettingsStore(s=>s.displayLanguage||'en'))
  const dialog = useRef(null)
  const [cards, setCards] = useState([])
  const [error, setError] = useState(false)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    let active = true
    fetchUnitsByLevel(level).then(bundle => {
      if (!active) return
      const items = bundle.units.flatMap(u => u.words).map(w=>({...w,word:recallWord(w,level)})).filter(w=>w.word)
      setCards(items)
      setError(!items.length)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false; el.close() }
  }, [level])
  const move = delta => {
    if (!cards.length) return
    setRevealed(false)
    setIndex(i => (i + delta + cards.length) % cards.length)
  }
  const card = cards[index]
  return <dialog aria-label="Practice board" ref={dialog} onCancel={close}
    onKeyDown={e => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1) }}
    className="m-0 h-dvh w-screen max-w-none max-h-none bg-background text-foreground p-6">
    <div className="mx-auto max-w-4xl min-h-full flex flex-col justify-between gap-8">
      <header className="flex items-center justify-between"><strong>{level} · Practice board</strong>
        <button onClick={close} className="px-4 py-3 rounded-xl bg-muted">Close</button></header>
      <div className="space-y-6 text-center" style={{userSelect:'none', touchAction:'pan-y pinch-zoom'}} {...cardSwipe(step=>{if(!revealed)setRevealed(true);else move(step)})} aria-live="polite">
        {card ? <>
          <p className="text-muted-foreground">Read aloud and recall the meaning</p>
          <p lang="ja" className="font-japanese text-5xl sm:text-7xl leading-relaxed">{card.word}</p>
          {revealed && <><p className="text-2xl">{card.reading} · {wordMeaning(card.id,card.meaning,language)}</p>
            {card.example?.jp && <><p className="text-3xl" lang="ja">{card.example.jp}</p><p>{sentenceMeaning(card.id,card.example.en,language)}</p></>}</>}
        </> : <p>{error ? 'No cards available. Close and try again.' : 'Loading practice cards…'}</p>}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button disabled={!card} className="bg-muted rounded-xl px-5 py-3" onClick={() => move(-1)}>Previous</button>
        <button disabled={!card} className="bg-foreground text-background rounded-xl px-5 py-3" onClick={() => setRevealed(!revealed)}>{revealed ? 'Hide answer' : 'Show answer'}</button>
        <button disabled={!card} className="bg-muted rounded-xl px-5 py-3" onClick={() => move(1)}>Next</button>
      </div>
    </div>
  </dialog>
}
