import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw, Sparkles, Star } from 'lucide-react'
import { fetchUnitsByLevel } from '../../api/vocabUnits'
import AudioButton from '../common/AudioButton'
import ReadingStudioHeader from './ReadingStudioHeader'
import ReadingZigZagPath from './ReadingZigZagPath'
import { ReadingNode, storyStars } from './StoryCard'
import { useReadingStars } from './useReadingStars'
import { focusReaderItem, readerKey, usePathFocus } from './readerNavigation'

const SIZE = 5
const SETS_PER_PAGE = 10

export default function ReadingPractice({
  level,
  owner,
  unlocked = ['N5'],
  onSelectLevel,
  openLibrary,
}) {
  const { stars, award, status, sync } = useReadingStars(owner, level)
  const [group, choose] = useState(null)
  const [lastGroup, setLastGroup] = useState(null)
  const [points, score] = useState(0)
  const [page, paginate] = useState(0)
  const [answer, pick] = useState(null)
  const [result, finish] = useState(null)
  const [examples, setExamples] = useState([])
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [show, setShow] = useState(false)
  const { path, pending } = usePathFocus()
  const sentence = React.useRef(null)
  const advance = React.useRef(null)
  const summary = React.useRef(null)

  React.useLayoutEffect(() => {
    if (group !== null) focusReaderItem(show ? advance.current : sentence.current)
    else if (result !== null) focusReaderItem(summary.current)
  }, [group, index, show, result])

  useEffect(() => {
    setError(false)
    let active = true
    fetchUnitsByLevel(level)
      .then((bundle) => {
        if (!active) return
        const unique = new Map()
        for (const word of bundle.units.flatMap((u) => u.words)) {
          if (word.example?.jp && word.example.en && !unique.has(word.example.jp)) {
            unique.set(word.example.jp, word.example)
          }
        }
        setExamples([...unique.values()])
        setError(!unique.size)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [level, attempt])

  const card = examples[index]
  const count = Math.ceil(examples.length / SIZE)

  const options = useMemo(() => {
    if (!card) return []
    const choices = [...new Set(examples.map((x) => x.en))].filter((x) => x !== card.en)
    // Sample without replacement so the same three distractors do not give
    // away the answer on every sentence.
    const list = []
    while (choices.length && list.length < 3) {
      const at = Math.floor(Math.random() * choices.length)
      list.push(choices[at])
      choices[at] = choices[choices.length - 1]
      choices.pop()
    }
    list.splice(Math.floor(Math.random() * (list.length + 1)), 0, card.en)
    return list
  }, [card, examples])

  const { totalStarsEarned, setsCompleted, nextUnfinishedSet } = useMemo(() => {
    let earned = 0
    let done = 0
    let firstOpen = 0
    let foundOpen = false
    for (let g = 0; g < count; g++) {
      const s = stars[g] || 0
      earned += s
      if (s > 0) done += 1
      if (!foundOpen && s === 0) {
        firstOpen = g
        foundOpen = true
      }
    }
    return {
      totalStarsEarned: earned,
      setsCompleted: done,
      nextUnfinishedSet: foundOpen ? firstOpen : 0,
    }
  }, [count, stars])

  const startSet = (g) => {
    paginate(Math.floor(g / SETS_PER_PAGE))
    choose(g)
    setLastGroup(g)
    score(0)
    setIndex(g * SIZE)
    pick(null)
    setShow(false)
    finish(null)
  }

  function next() {
    const total = points + Number(answer === card.en)
    setShow(false)
    pick(null)
    if (index + 1 === Math.min((group + 1) * SIZE, examples.length)) {
      const earned = storyStars({
        status: 'completed',
        quizScore: (100 * total) / (index + 1 - group * SIZE),
      })
      award(group, earned)
      finish(earned)
      choose(null)
    } else {
      score(total)
      setIndex(index + 1)
    }
  }

  const visibleCount = Math.min(SETS_PER_PAGE, Math.max(0, count - page * SETS_PER_PAGE))
  const totalPages = Math.ceil(count / SETS_PER_PAGE)

  function turnPage(step) {
    if (page + step < 0 || page + step >= totalPages) return
    pending.current = step > 0 ? 0 : -1
    finish(null)
    paginate(page + step)
  }

  function backToPath() {
    pending.current = group % SETS_PER_PAGE
    choose(null)
  }

  function selectAnswer(option) {
    if (show) return
    pick(option)
    setShow(true)
  }

  function practiceKey(event) {
    if (!readerKey(event)) return
    if (event.repeat && event.key === 'Enter') {
      event.preventDefault()
      return
    }
    if (event.repeat) return
    if (event.key === 'Escape') {
      event.preventDefault()
      backToPath()
      return
    }
    const key = event.key.toUpperCase()
    const choice = /^[1-4]$/.test(key) ? Number(key) - 1 : ['A', 'B', 'C', 'D'].indexOf(key)
    if (!show && options[choice]) {
      event.preventDefault()
      selectAnswer(options[choice])
    }
  }

  return (
    <section className="max-w-5xl mx-auto px-1 sm:px-6 py-2 sm:py-6 space-y-5 sm:space-y-6">
      <ReadingStudioHeader
        mode="practice"
        level={level}
        unlocked={unlocked}
        onSelectLevel={(nextLvl) => {
          if (nextLvl === level) return
          choose(null)
          paginate(0)
          onSelectLevel?.(nextLvl)
        }}
        starsEarned={totalStarsEarned}
        starsTotal={count * 3}
        completedLabel={count > 0 ? `${setsCompleted}/${count} sets` : undefined}
        onOpenStories={openLibrary}
        onContinueNext={
          examples.length > 0 && group === null
            ? () => startSet(nextUnfinishedSet)
            : undefined
        }
        continueLabel={examples.length > 0 && group === null ? `Start Set ${nextUnfinishedSet + 1}` : undefined}
      />

      {group === null && examples.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground px-1">
            <p>
              Finish a set for one star. Score 60% for two or 90% for three.{' '}
              <span className="font-medium text-foreground" aria-live="polite">{status}</span>{' '}
              {status.startsWith('Sync pending') && (
                <button type="button" className="underline text-teal-600 dark:text-teal-400 font-semibold ml-1" onClick={sync}>
                  Retry sync
                </button>
              )}
            </p>
            {count > SETS_PER_PAGE && (
              <span className="tabular-nums font-medium" aria-live="polite">
                Sets {page * SETS_PER_PAGE + 1}–{page * SETS_PER_PAGE + visibleCount} of {count}
              </span>
            )}
          </div>

          {result !== null && (
            <div
              role="status"
              ref={summary}
              tabIndex={-1}
              className="card p-4 border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {[1, 2, 3].map((s) => (
                    <Star key={s} className="w-5 h-5" fill={s <= result ? 'currentColor' : 'none'} />
                  ))}
                </div>
                <span className="font-bold text-sm text-foreground">
                  Set complete · {result} / 3 stars
                </span>
              </div>
              {lastGroup !== null && lastGroup + 1 < count && (
                <button
                  type="button"
                  onClick={() => startSet(lastGroup + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Practice Set {lastGroup + 2}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <ReadingZigZagPath pathRef={path} onTurn={turnPage}>
            {Array.from({ length: visibleCount }, (_, i) => page * SETS_PER_PAGE + i).map((g, idx) => {
              const previewSample = examples[g * SIZE]?.jp
              const nodeStars = stars[g] || 0
              return (
                <ReadingNode
                  key={g}
                  number={g + 1}
                  stars={nodeStars}
                  index={idx}
                  isNextUp={g === nextUnfinishedSet}
                  badge={nodeStars === 3 ? 'Mastered' : g === nextUnfinishedSet ? 'Up next' : undefined}
                  audioText={previewSample}
                  onClick={() => startSet(g)}
                >
                  <strong className="block text-sm sm:text-base font-bold text-foreground">
                    Sentences {g * SIZE + 1} – {Math.min((g + 1) * SIZE, examples.length)}
                  </strong>
                  {previewSample && (
                    <span lang="ja" className="block text-xs text-muted-foreground mt-0.5 truncate font-japanese">
                      {previewSample}
                    </span>
                  )}
                </ReadingNode>
              )
            })}
          </ReadingZigZagPath>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-border">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                disabled={!page}
                onClick={() => turnPage(-1)}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous sets</span>
              </button>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                disabled={(page + 1) * SETS_PER_PAGE >= count}
                onClick={() => turnPage(1)}
              >
                <span>Next sets</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : card ? (
        (() => {
          const stepIndex = index - group * SIZE
          const setLength = Math.min(SIZE, examples.length - group * SIZE)
          const stepPercent = Math.round(((stepIndex + (show ? 1 : 0)) / Math.max(1, setLength)) * 100)

          return (
            <article className="card p-5 sm:p-8 space-y-6 max-w-3xl mx-auto" onKeyDown={practiceKey}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer py-1"
                  onClick={backToPath}
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to path</span>
                </button>
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                  Set {group + 1} · {stepIndex + 1} / {setLength} · Read aloud, then choose the meaning.
                </span>
              </div>

              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${stepPercent}%` }}
                />
              </div>

              <div className="p-5 rounded-2xl bg-muted/40 border border-border flex items-start justify-between gap-4">
                <p ref={sentence} tabIndex={-1} lang="ja" className="reading-line font-japanese text-foreground flex-1">
                  {card.jp}
                </p>
                <AudioButton text={card.jp} size="lg" />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {options.map((option, idx) => {
                  const isPicked = answer === option
                  const isCorrect = option === card.en
                  let optionStyle = 'bg-muted/60 hover:bg-muted border-border text-foreground'
                  if (show) {
                    if (isCorrect) {
                      optionStyle = 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 font-semibold'
                    } else if (isPicked) {
                      optionStyle = 'bg-rose-500/15 border-rose-500 text-rose-800 dark:text-rose-200'
                    } else {
                      optionStyle = 'bg-muted/30 border-border text-muted-foreground opacity-60'
                    }
                  }

                  return (
                    <button
                      type="button"
                      className={`rounded-xl border p-4 text-left text-sm transition-all flex items-start gap-3 cursor-pointer disabled:cursor-default ${optionStyle}`}
                      key={option}
                      disabled={show}
                      aria-keyshortcuts={String.fromCharCode(65 + idx) + ' ' + (idx + 1)}
                      onClick={() => selectAnswer(option)}
                    >
                      <span className="w-6 h-6 rounded-lg bg-surface border border-border text-2xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1">{option}</span>
                      {show && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
                    </button>
                  )
                })}
              </div>

              {show && (
                <div
                  role="status"
                  className="p-4 rounded-2xl border border-teal-500/30 bg-teal-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    {card.reading && (
                      <p lang="ja" className="text-sm font-semibold text-teal-800 dark:text-teal-200 font-japanese">
                        {card.reading}
                      </p>
                    )}
                    <p className="text-sm text-foreground">
                      <span className="font-bold">
                        {answer === card.en ? 'Correct!' : 'Answer'}
                      </span>{' '}
                      · {card.en}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground text-background px-5 py-3 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                    ref={advance}
                    onClick={next}
                  >
                    <span>{index + 1 === Math.min((group + 1) * SIZE, examples.length) ? 'Finish set' : 'Next sentence'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </article>
          )
        })()
      ) : error ? (
        <div role="alert" className="card p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-foreground">Could not load sentences.</p>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
            onClick={() => setAttempt((a) => a + 1)}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="card p-12 text-center text-sm text-muted-foreground animate-pulse">
          Loading sentences…
        </div>
      )}
    </section>
  )
}
