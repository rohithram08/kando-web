import React from 'react'
import { ArrowRight, BookOpen, Compass, Layers, Sparkles, Star } from 'lucide-react'

/**
 * Shared Graded Reader header unifying Level Practice Drills and Full Tadoku Stories
 * cleanly in a single workspace banner.
 */
export default function ReadingStudioHeader({
  mode = 'practice', // 'practice' | 'stories'
  level,
  unlocked = ['N5'],
  selectedLevel = 'ALL',
  onSelectLevel = /** @type {any} */ (undefined),
  levelCounts = /** @type {any} */ (undefined),
  starsEarned = 0,
  starsTotal = 0,
  completedLabel = /** @type {any} */ (undefined),
  onOpenStories = /** @type {any} */ (undefined),
  onBackToPractice = /** @type {any} */ (undefined),
  onContinueNext = /** @type {any} */ (undefined),
  continueLabel = /** @type {any} */ (undefined),
}) {
  const isStories = mode === 'stories'
  const starPercent = starsTotal > 0 ? Math.min(100, Math.round((starsEarned / starsTotal) * 100)) : 0
  const showLevelTabs = unlocked.length > 1
  const tabs = isStories ? (showLevelTabs ? ['ALL', ...unlocked] : []) : (showLevelTabs ? unlocked : [])

  return (
    <header className="relative overflow-hidden rounded-2xl p-4 sm:p-6 text-white bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 border border-teal-500/25 shadow-card-lg space-y-4 sm:space-y-5">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-start justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Graded Reading • 多読 (Tadoku)</span>
          </div>

          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white">
            {isStories ? 'Graded Japanese Reader' : `Reading practice · ${level}`}
          </h1>

          <p className="text-xs sm:text-sm text-teal-100/85 leading-relaxed">
            {isStories
              ? 'Full multi-paragraph stories with furigana toggles, native audio, tap-to-lookup dictionary, and comprehension quizzes. Original stories · May include advanced Japanese.'
              : `Master ${level} reading one 5-sentence checkpoint at a time on your zig-zag trail, or switch anytime to full Graded Reader stories with furigana and audio.`}
          </p>
        </div>

        {/* Unified Mode Switcher */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {!isStories ? (
            <>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-white whitespace-nowrap">
                <Layers className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>Level practice</span>
              </span>
              <button
                type="button"
                onClick={onOpenStories}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shadow-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Open original stories</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onBackToPractice}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>Back to level practice</span>
              </button>
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs shadow-md whitespace-nowrap">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Original stories</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Bottom Studio Controls: Unlocked Level Tabs + Progress + Quick Continue */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-3.5 sm:pt-4 border-t border-white/15">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.length > 0 && (
            <nav aria-label={isStories ? 'Story level filter' : 'Reading level'} className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/10">
              {tabs.map((lvl) => {
                const isSelected = isStories ? selectedLevel === lvl : level === lvl
                const count = levelCounts?.[lvl]
                return (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectLevel?.(lvl)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-teal-100 hover:bg-white/10'
                    }`}
                  >
                    <span>{lvl === 'ALL' ? 'All' : lvl}</span>
                    {typeof count === 'number' && (
                      <span className={`text-3xs px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-slate-900/10 text-slate-700' : 'bg-white/15 text-teal-100'}`}>
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          )}

          {starsTotal > 0 && (
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs">
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
              <span className="font-bold tabular-nums">{starsEarned} / {starsTotal} stars</span>
              <div className="w-16 h-1.5 rounded-full bg-white/20 overflow-hidden hidden sm:block">
                <div className="h-full rounded-full bg-amber-300 transition-all duration-500" style={{ width: `${starPercent}%` }} />
              </div>
              {completedLabel && (
                <span className="text-teal-200/80 hidden md:inline">· {completedLabel}</span>
              )}
            </div>
          )}
        </div>

        {onContinueNext && continueLabel && (
          <button
            type="button"
            onClick={onContinueNext}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-teal-50 text-xs font-bold shadow-md transition-colors cursor-pointer shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-teal-700" />
            <span>{continueLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </header>
  )
}
