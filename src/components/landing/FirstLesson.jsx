import React, { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Volume2 } from 'lucide-react'
import { VowelBoard } from './KanaPreview'

const prompts = [
  { word: '水', reading: 'みず', romaji: 'mizu', hint: 'You drink it when you’re thirsty. It falls as rain.', meaning: 'Water', choices: ['Tea', 'Water', 'Rice'] },
  { word: '猫', reading: 'ねこ', romaji: 'neko', hint: 'This animal purrs.', meaning: 'Cat', choices: ['Cat', 'Bird', 'Dog'] },
  { word: '学校', reading: 'がっこう', romaji: 'gakkō', hint: 'Students go here for class.', meaning: 'School', choices: ['Library', 'Station', 'School'] },
]

export default function FirstLesson({ onSpeak }) {
  const [words, showWords] = useState(false)
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const item = prompts[index]
  const correct = answer === item.meaning
  const complete = correct && index === prompts.length - 1
  const prompt = useRef(null)

  return (
    <div className="kp kp-first w-full max-w-lg">
      <div role="group" className="kp-switch" aria-label="Try a first lesson">
        <button type="button" aria-pressed={!words} onClick={() => showWords(false)}>First sounds</button>
        <button type="button" aria-pressed={words} onClick={() => showWords(true)}>Try a word</button>
      </div>
      {!words ? <VowelBoard/> : (
      <section aria-label="Japanese vocabulary preview">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
        <span>JLPT N5</span>
        <span className="tabular-nums">{index + 1} / {prompts.length}</span>
      </div>
      <div className="flex items-center gap-3 my-3">
        <span ref={prompt} tabIndex={-1} lang="ja" className="font-jp text-3xl font-bold">{item.word}</span>
        <span className="text-base text-muted-foreground"><span lang="ja" className="font-jp">{item.reading}</span>
          <span lang="ja-Latn" className="block text-sm">{item.romaji}</span>
        </span>
        <button type="button" onClick={() => onSpeak(item.reading)} aria-label={`Listen to ${item.word}`}
          className="ml-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15">
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div role="group" aria-label={`Choose the meaning of ${item.word}`} className="grid grid-cols-3 gap-2">
        {item.choices.map(choice => (
          <button key={choice} type="button" disabled={correct} aria-pressed={choice === answer}
            onClick={() => setAnswer(choice)}
            className={`min-h-11 rounded-control border text-sm font-semibold transition-colors ${answer === choice
              ? correct ? 'bg-primary text-primary-foreground border-primary' : 'border-destructive bg-destructive/10'
              : 'border-border hover:bg-muted'}`}>
            {choice}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-1 min-h-10 text-xs sm:text-sm">
        <span role="status" className="flex items-center gap-1.5 text-muted-foreground">
          {correct && <Check aria-hidden="true" className="h-4 w-4" />}
          {!answer ? 'Choose the meaning.' : correct ? `Correct! ${item.word} means ${item.meaning.toLowerCase()}.` :
            <span><strong>Try another answer.</strong> {item.hint}</span>}
        </span>
        {correct && (
          <button type="button" className="inline-flex min-h-10 items-center gap-1 font-bold text-primary"
            onClick={() => { setAnswer(''); setIndex((index + 1) % prompts.length); prompt.current?.focus() }}>
            {index === prompts.length - 1 ? 'Try again' : 'Next word'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {complete && <Link to="/get-started?level=N5"
        className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-control bg-primary px-3 text-sm font-bold text-primary-foreground">
        Start learning kana <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>}
      </section>
      )}
    </div>
  )
}
