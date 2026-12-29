import React from 'react'
import {Star} from 'lucide-react'
import FuriganaText from '../common/FuriganaText'
import './readingPath.css'

export function storyStars(progress){
  if(progress?.status!=='completed')return 0
  return progress.quizScore>=90?3:progress.quizScore>=60?2:1
}

export function ReadingNode({number,stars,onClick,children}){
  return <button type="button" className="reading-stop" onClick={onClick}>
    <span className="reading-node" data-mastered={stars===3}>{number}</span>
    <span className="min-w-0">{children}
      <span className="reading-stars" role="img" aria-label={stars+' of 3 stars'}>
        {[1,2,3].map(i=><Star aria-hidden="true" key={i} size={18} fill={i<=stars?'currentColor':'none'}/>)}
      </span>
    </span>
  </button>
}

export default function StoryCard({story,number,progress,onSelect}){
  const stars=storyStars(progress)
  return <ReadingNode number={number} stars={stars} onClick={()=>onSelect(story.id)}>
    <span lang="ja" className="block text-xl font-bold"><FuriganaText text={story.titleFurigana||story.title}/></span>
    <span className="block font-medium">{story.englishTitle}</span>
    <span className="text-sm text-muted-foreground">{story.level} · {story.estimatedMinutes} min read · {stars?'Review':progress?.status==='in_progress'?'Continue':'Start'}</span>
  </ReadingNode>
}
