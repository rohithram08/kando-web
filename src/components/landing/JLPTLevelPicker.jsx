// src/components/landing/JLPTLevelPicker.jsx
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, ArrowRight, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CONTENT_BY_LEVEL } from '../../data/contentCounts'
import { playPop } from '../../utils/soundEffects'
import { triggerRateLimitedConfetti } from '../../utils/confettiHelper'

export const JLPT_DETAILS = [
  {
    level: 'N5',
    title: 'Beginner Foundations',
    badgeColor: 'from-emerald-500 to-teal-600',
    bgColor: 'bg-emerald-500/10',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    description: 'Master Hiragana, Katakana, basic everyday phrases, and foundational sentence structures.',
    sampleSentence: {
      japanese: '毎朝七時に起きて、学校へ行きます。',
      furigana: '毎朝[まいあさ]七時[しちじ]に起[お]きて、学校[がっこう]へ行[い]きます。',
      translation: 'I wake up at 7:00 every morning and go to school.',
    },
    grammarKey: 'て-form sequencing, time particle に, directional へ',
  },
  {
    level: 'N4',
    title: 'Elementary Conversational',
    badgeColor: 'from-blue-500 to-cyan-600',
    bgColor: 'bg-blue-500/10',
    textColor: 'text-blue-700 dark:text-blue-400',
    description: 'Handle daily interactions, navigate train stations, shops, and read straightforward graded stories.',
    sampleSentence: {
      japanese: '京都駅に着いた時、少し心配になりました。',
      furigana: '京都駅[きょうとえき]に着[つ]いた時[とき]、少[すこ]し心配[しんぱい]になりました。',
      translation: 'When I arrived at Kyoto Station, I became a little worried.',
    },
    grammarKey: '〜た時 for time and 〜になる for a change of state',
  },
  {
    level: 'N3',
    title: 'Intermediate Bridging',
    badgeColor: 'from-amber-500 to-orange-600',
    bgColor: 'bg-amber-500/10',
    textColor: 'text-amber-700 dark:text-amber-400',
    description: 'Bridge textbook learning to natural Japanese with conversational fluency and contextual reading.',
    sampleSentence: {
      japanese: '日本の文化についてもっと深く理解したいです。',
      furigana: '日本[にほん]の文化[ぶんか]についてもっと深[ふか]く理解[りかい]したいです。',
      translation: 'I want to understand Japanese culture much more deeply.',
    },
    grammarKey: '〜について for topics and 〜たい for expressing a wish',
  },
  {
    level: 'N2',
    title: 'Advanced Fluency',
    badgeColor: 'from-orange-500 to-rose-600',
    bgColor: 'bg-orange-500/10',
    textColor: 'text-orange-700 dark:text-orange-400',
    description: 'Read news articles, understand workplace nuances, and converse comfortably in professional settings.',
    sampleSentence: {
      japanese: 'プロジェクトの進捗に応じて計画を見直す必要があります。',
      furigana: 'プロジェクトの進捗[しんちょく]に応[おう]じて計画[けいかく]を見直[みなお]す必要[ひつよう]があります。',
      translation: 'It is necessary to review the plan in accordance with project progress.',
    },
    grammarKey: '〜に応じて for adapting to circumstances and 必要がある for necessity',
  },
  {
    level: 'N1',
    title: 'Mastery & Nuance',
    badgeColor: 'from-purple-500 to-pink-600',
    bgColor: 'bg-purple-500/10',
    textColor: 'text-purple-700 dark:text-purple-400',
    description: 'Grasp subtle nuances, sophisticated literature, abstract discourse, and high-level debate.',
    sampleSentence: {
      japanese: '言葉の持つ多様な響きを味わいながら対話を深めます。',
      furigana: '言葉[ことば]の持[も]つ多様[たよう]な響[ひび]きを味[あじ]わいながら対話[たいわ]を深[ふか]めます。',
      translation: 'We deepen dialogue while appreciating the diverse resonances of language.',
    },
    grammarKey: '〜ながら for simultaneous actions and the phrase 対話を深める',
  },
]

export default function JLPTLevelPicker({
  selectedLevel,
  onSelectLevel,
  speakJapanese,
  isPlayingAudio,
}) {
  const navigate = useNavigate()
  const activeLevelData =
    JLPT_DETAILS.find((d) => d.level === selectedLevel) || JLPT_DETAILS[0]

  const handleCardClick = (level) => {
    playPop()
    onSelectLevel(level)
  }

  const handleStartJourney = () => {
    playPop()
    triggerRateLimitedConfetti()
    navigate('/get-started?level='+encodeURIComponent(selectedLevel||'N5'))
  }

  return (
    <section id="curriculum" className="scroll-mt-16 py-16 md:py-24 bg-surface/40 border-y border-border">
      <div className="max-w-[1440px] 2xl:max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="text-xs font-semibold uppercase tracking-widest text-primary mb-2.5">
            Structured Progression
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Designed for Every Step of Your Journey
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base mt-3 leading-relaxed">
            Choose a level to see the words and kanji in that part of Kando’s curriculum, then try a sentence.
          </p>
        </div>

        {/* Clean Level Selector Cards */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-center sm:text-left mb-3">
            I want to start at:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {JLPT_DETAILS.map((item) => {
              const isSelected = item.level === selectedLevel
              return (
                <button
                  key={item.level}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleCardClick(item.level)}
                  className={`p-3.5 sm:p-4 rounded-xl text-left border transition-all duration-150 cursor-pointer relative ${
                    isSelected
                      ? 'bg-primary/10 border-primary shadow-xs ring-1 ring-primary/25 text-primary'
                      : 'bg-surface border-border text-foreground hover:border-foreground/25 hover:bg-surface-muted/40'
                  }`}
                >
                  <span className="sr-only">Select JLPT level </span>
                  {/* Selected check badge */}
                  {isSelected && (
                    <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}

                  <div className="text-xl sm:text-2xl font-bold font-jp mb-0.5 tabular-nums">
                    {item.level}
                  </div>
                  <div className="text-xs font-semibold truncate">
                    {item.title.split(' ')[0]}
                  </div>
                  <div className="text-2xs text-muted-foreground font-mono mt-1 tabular-nums">
                    {CONTENT_BY_LEVEL[item.level].kanji} kanji
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Active Level Detail Card */}
        <div className="card p-6 sm:p-8 rounded-2xl border border-border shadow-card-md bg-surface max-w-4xl mx-auto overflow-hidden">
          <AnimatePresence>
            <motion.div
              key={activeLevelData.level}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
            >
              {/* Level Summary */}
              <div className="md:col-span-5 flex flex-col items-start text-left border-b md:border-b-0 md:border-r border-border pb-6 md:pb-0 md:pr-6">
                <div className="flex items-center gap-3 mb-3">
                  <span
                    className={`text-xl font-bold px-3 py-1.5 rounded-xl border ${activeLevelData.bgColor} ${activeLevelData.textColor} border-current/20 font-mono tabular-nums`}
                  >
                    {activeLevelData.level}
                  </span>
                  <div>
                    <h3 className="font-bold text-lg text-foreground">
                      {activeLevelData.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <span>{CONTENT_BY_LEVEL[activeLevelData.level].kanji} kanji</span>
                      <span>•</span>
                      <span>{CONTENT_BY_LEVEL[activeLevelData.level].words.toLocaleString('en-US')} words</span>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                  {activeLevelData.description}
                </p>

                <div className="w-full p-3 rounded-xl bg-muted/60 text-xs mb-4">
                  <span className="font-bold text-foreground">Key Focus: </span>
                  <span className="text-muted-foreground">
                    {activeLevelData.grammarKey}
                  </span>
                </div>

                {/* 3D Dynamic CTA Button */}
                <button
                  type="button"
                  onClick={handleStartJourney}
                  className="btn-3d-primary py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm"
                >
                  <span>Start {activeLevelData.level} Journey</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Sample Sentence Card with Pronunciation Audio */}
              <div className="md:col-span-7 flex flex-col items-start text-left">
                <div className="flex items-center justify-between w-full mb-3">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Sample Level Sentence
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakJapanese(activeLevelData.sampleSentence.japanese)
                    }
                    disabled={isPlayingAudio}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                    title="Play Japanese pronunciation"
                    aria-label="Listen Audio · Listen to sample sentence"
                  >
                    <Volume2
                      className={`w-3.5 h-3.5 ${
                        isPlayingAudio ? 'animate-bounce' : ''
                      }`}
                    />
                    <span>
                      {isPlayingAudio ? 'Playing...' : 'Listen Audio'}
                    </span>
                  </button>
                </div>

                <div className="w-full p-4 rounded-2xl bg-muted/40 border border-border/80">
                  <div
                    className="text-lg sm:text-xl font-bold text-foreground mb-2 leading-relaxed font-jp"
                    data-testid="sample-sentence"
                  >
                    {activeLevelData.sampleSentence.japanese}
                  </div>
                  <div className="text-xs sm:text-sm text-muted-foreground italic font-sans mb-3">
                    {activeLevelData.sampleSentence.translation}
                  </div>
                  <div className="text-2xs text-muted-foreground font-mono pt-2 border-t border-border/50">
                    Furigana: {activeLevelData.sampleSentence.furigana}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between w-full">
                  <a
                    href="#preview-reading"
                    className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                  >
                    <span>Try the interactive reader</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
