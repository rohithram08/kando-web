import React, { useState } from 'react'
import { ArrowRight, Check, Volume2 } from 'lucide-react'

const prompts = [
  { word: '水', reading: 'みず', meaning: 'Water', choices: ['Tea', 'Water', 'Rice'] },
  { word: '猫', reading: 'ねこ', meaning: 'Cat', choices: ['Cat', 'Bird', 'Dog'] },
  { word: '学校', reading: 'がっこう', meaning: 'School', choices: ['Library', 'Station', 'School'] },
]

export default function FirstLesson({ onSpeak }) {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const item = prompts[index]
  const correct = answer === item.meaning

  return (
    <section aria-label="Japanese vocabulary preview" className="w-full max-w-lg rounded-sheet border border-border bg-surface p-4 sm:p-5 shadow-card">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
        <span>Try a word · JLPT N5</span>
        <span className="tabular-nums">{index + 1} / {prompts.length}</span>
      </div>
      <div className="flex items-center gap-3 my-3">
        <span lang="ja" className="font-jp text-3xl font-bold">{item.word}</span>
        <span lang="ja" className="font-jp text-base text-muted-foreground">{item.reading}</span>
        <button type="button" onClick={() => onSpeak(item.word)} aria-label={`Listen to ${item.word}`}
          className="ml-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15">
          <Volume2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div role="group" aria-label={`Choose the meaning of ${item.word}`} className="grid grid-cols-3 gap-2">
        {item.choices.map(choice => (
          <button key={choice} type="button" aria-pressed={choice === answer}
            onClick={() => setAnswer(choice)}
            className={`min-h-11 rounded-control border text-sm font-semibold transition-colors ${answer === choice
              ? correct ? 'bg-primary text-primary-foreground border-primary' : 'border-destructive bg-destructive/10'
              : 'border-border hover:bg-muted'}`}>
            {choice}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 mt-1 min-h-10 text-xs sm:text-sm">
        <span role="status" className="flex items-center gap-1.5 text-muted-foreground">
          {correct && <Check aria-hidden="true" className="h-4 w-4" />}
          {!answer ? 'Choose the meaning.' : correct ? `Correct! ${item.word} means ${item.meaning.toLowerCase()}.` : 'Try another answer.'}
        </span>
        {correct && (
          <button type="button" className="inline-flex min-h-10 items-center gap-1 font-bold text-primary"
            onClick={() => { setAnswer(''); setIndex((index + 1) % prompts.length) }}>
            {index === prompts.length - 1 ? 'Try again' : 'Next word'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  )
}
