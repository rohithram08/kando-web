import React from 'react'
import { Crown, Star } from 'lucide-react'
import AudioButton from '../common/AudioButton'
import FuriganaText from '../common/FuriganaText'
import './readingPath.css'

export function storyStars(progress) {
  if (progress?.status !== 'completed') return 0
  return progress.quizScore >= 90 ? 3 : progress.quizScore >= 60 ? 2 : 1
}

export function ReadingNode({
  number,
  stars,
  index = 0,
  isNextUp = false,
  badge = '',
  audioText = '',
  onClick,
  children,
}) {
  const side = index % 2 === 0 ? 'left' : 'right'
  const state =
    stars === 3 ? 'mastered' : stars > 0 ? 'completed' : isNextUp ? 'active' : 'upcoming'

  return (
    <div className="zigzag-row" data-zigzag-side={side}>
      <button
        type="button"
        className="reading-stop"
        data-active={isNextUp && stars === 0 ? 'true' : 'false'}
        onClick={onClick}
      >
        <span
          className="reading-node"
          data-zigzag-circle
          data-zigzag-state={state}
          data-state={state}
          data-mastered={stars === 3}
        >
          {stars === 3 ? (
            <span className="flex flex-col items-center leading-none">
              <Crown aria-hidden="true" className="w-3.5 h-3.5 text-amber-100 mb-0.5" />
              <span>{number}</span>
            </span>
          ) : (
            number
          )}
        </span>

        <span className="min-w-0 flex-1">
          {(badge || (isNextUp && stars === 0)) && (
            <span
              className={`inline-flex items-center gap-1 text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-1 ${
                stars === 3
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : isNextUp && stars === 0
                  ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {badge || 'Up next'}
            </span>
          )}
          {children}
          <span className="reading-stars" role="img" aria-label={stars + ' of 3 stars'}>
            {[1, 2, 3].map((i) => (
              <Star aria-hidden="true" key={i} size={16} fill={i <= stars ? 'currentColor' : 'none'} />
            ))}
          </span>
        </span>
      </button>

      {audioText && (
        <div className="shrink-0 flex items-center">
          <AudioButton text={audioText} size="md" />
        </div>
      )}
    </div>
  )
}

export default function StoryCard({ story, number, index = 0, isNextUp = false, progress, onSelect }) {
  const stars = storyStars(progress)
  const actionLabel = stars ? 'Review' : progress?.status === 'in_progress' ? 'Continue' : 'Start'
  const badge =
    stars === 3
      ? 'Mastered'
      : progress?.status === 'in_progress'
      ? 'In progress'
      : isNextUp
      ? 'Up next'
      : undefined

  return (
    <ReadingNode
      number={number}
      stars={stars}
      index={index}
      isNextUp={isNextUp}
      badge={badge}
      audioText={story.title}
      onClick={() => onSelect(story.id)}
    >
      <span lang="ja" className="block text-lg sm:text-xl font-bold text-foreground leading-snug">
        <FuriganaText text={story.titleFurigana || story.title} />
      </span>
      <span className="block text-sm font-medium text-foreground/90 mt-0.5">
        {story.englishTitle}
      </span>
      <span className="block text-xs text-muted-foreground mt-0.5">
        {story.level}{story.provenance?.verified === false ? ' · Draft' : ''} · {story.estimatedMinutes} min read · {actionLabel}
      </span>
    </ReadingNode>
  )
}
