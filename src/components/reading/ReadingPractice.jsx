import React, { useEffect, useState } from 'react'
import { fetchUnitsByLevel } from '../../api/vocabUnits'

export default function ReadingPractice({ level, openLibrary }) {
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
  return <section className="max-w-3xl mx-auto space-y-5">
    <aside className="card flex items-center justify-between flex-wrap gap-4 p-5">
      <div className="max-w-md space-y-1">
        <h2 className="text-xl font-bold">Graded Reader</h2>
        <p className="text-sm text-muted-foreground">Full stories, saved reading progress and quizzes. Original texts may include Japanese above your level.</p>
      </div>
      <button className="bg-teal-700 hover:bg-teal-800 rounded-xl px-5 py-3 font-semibold text-white" onClick={openLibrary}>Open original stories</button>
    </aside>
    <h1 className="text-2xl font-bold">Reading practice · {level}</h1>
    <div className="card p-6 space-y-5">
      <p className="text-muted-foreground">{card && (index + 1) + ' / ' + examples.length + ' · '}Read aloud, then check your understanding.</p>
      {card ? <>
        <div aria-live="polite" className="space-y-3">
          <p lang="ja" className="text-3xl font-japanese leading-relaxed">{card.jp}</p>
          {show && <><p lang="ja">{card.reading}</p><p>{card.en}</p></>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="bg-muted rounded-xl p-3" onClick={() => setShow(!show)}>{show ? 'Hide meaning' : 'Check meaning'}</button>
          <button className="bg-foreground text-background rounded-xl p-3" onClick={() => { setShow(false); setIndex((index+1)%examples.length) }}>Next sentence</button>
        </div>
      </> : <p>{error ? <span role="alert">Could not load sentences. <button className="underline p-3" onClick={() => setAttempt(a => a + 1)}>Retry</button></span> : 'Loading sentences…'}</p>}
    </div>

  </section>
}
