import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Grid3X3,
  Layers,
  Lightbulb,
  PenTool,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  Volume2,
  X,
} from 'lucide-react';
import { audioService } from '../../services/audioService';
import { KANJI_CATEGORIES, categorizeItems } from '../../data/categories';
import CategoryView from '../curriculum/CategoryView';
import type { KanjiProgress } from '../../types/models';
import {
  computeKanjiDashboardStats,
  getCleanReadings,
  getKanjiKey,
  getKanjiLocalizedMeaning,
  getKanjiStatus,
  getPrimaryReadingInfo,
  type KanjiEntry,
} from './kanjiHelpers';

export type KanjiWorkspaceTab =
  | 'browse'
  | 'mnemonics'
  | 'learn'
  | 'flashcards'
  | 'stroke'
  | 'quizzes'
  | 'progress';

interface KanjiDashboardTabProps {
  level: string;
  levelLabel: string;
  items: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  activeLang: string;
  isDark: boolean;
  dailyGoalKanjiCount: number;
  dailyGoalKanjiTarget: number;
  onNavigateTab: (tab: KanjiWorkspaceTab, kanji?: KanjiEntry, opts?: { filter?: 'all' | 'learning' | 'unstarted' }) => void;
  onOpenModal: (item: KanjiEntry, initialTab?: 'overview' | 'stroke') => void;
}

const GROUPS_PER_PAGE = 10;

export default function KanjiDashboardTab({
  level,
  levelLabel,
  items,
  progressMap,
  activeLang,
  isDark,
  dailyGoalKanjiCount,
  dailyGoalKanjiTarget,
  onNavigateTab,
  onOpenModal,
}: KanjiDashboardTabProps) {
  const [limit, setLimit] = useState(48);
  const [search, setSearch] = useState('');
  const [browseMode, setBrowseMode] = useState<'categories' | 'sets'>('sets');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeSetIdx, setActiveSetIdx] = useState(0);

  const stats = useMemo(
    () => computeKanjiDashboardStats(items, progressMap),
    [items, progressMap]
  );

  const dailyPct = dailyGoalKanjiTarget > 0
    ? Math.min(100, Math.round((dailyGoalKanjiCount / dailyGoalKanjiTarget) * 100))
    : 0;

  const getMeaning = useMemo(
    () => (item: KanjiEntry) => getKanjiLocalizedMeaning(item, activeLang),
    [activeLang]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    const qClean = q.replace(/[-・.\s]/g, '');
    return items.filter((k) => {
      const locMeaning = getKanjiLocalizedMeaning(k, activeLang).toLowerCase();
      const { on, kun, allHiragana } = getCleanReadings(k);
      const onStr = on.join(' ').toLowerCase();
      const kunStr = kun.join(' ').toLowerCase();
      const hiraStr = allHiragana.join(' ').toLowerCase();
      return (
        k.kanji.includes(search.trim()) ||
        (k.meaning || '').toLowerCase().includes(q) ||
        locMeaning.includes(q) ||
        k.examples?.some(ex => [ex.word, ex.reading, ex.meaning, ex.romaji]
          .some(value => value?.toLowerCase().includes(q))) ||
        onStr.includes(q) ||
        kunStr.includes(q) ||
        (qClean && (hiraStr.includes(qClean) || onStr.includes(qClean) || kunStr.includes(qClean)))
      );
    });
  }, [items, search, activeLang]);

  const categorizedMap = useMemo(
    () => categorizeItems(items, KANJI_CATEGORIES, getMeaning, 'kanji'),
    [items, getMeaning]
  );

  const studySets = useMemo(() => {
    const chunks: KanjiEntry[][] = [];
    for (let i = 0; i < filtered.length; i += GROUPS_PER_PAGE) {
      chunks.push(filtered.slice(i, i + GROUPS_PER_PAGE));
    }
    return chunks;
  }, [filtered]);

  const safeSetIdx = Math.min(activeSetIdx, Math.max(0, studySets.length - 1));
  const currentSetItems = studySets[safeSetIdx] || [];

  const currentCategoryDef = selectedCategory
    ? KANJI_CATEGORIES.find((c) => c.id === selectedCategory) || null
    : null;

  const recommendedActivity = useMemo(() => {
    if (stats.needsPractice.length > 0) {
      return {
        title: `Review ${stats.needsPractice.length} Tough Kanji`,
        description: `Focus on characters marked for extra practice in ${level} before moving ahead.`,
        cta: 'Practice Weak Cards',
        onClick: () => onNavigateTab('flashcards', stats.needsPractice[0], { filter: 'learning' }),
      };
    }
    if (stats.learned === 0 && items.length > 0) {
      return {
        title: `Begin ${level} Kanji Journey`,
        description: `Start with interactive flashcards or trace your first character "${items[0].kanji}" step-by-step.`,
        cta: 'Start First Flashcard',
        onClick: () => onNavigateTab('flashcards', items[0], { filter: 'unstarted' }),
      };
    }
    if (stats.unstarted > 0 && items.length > 0) {
      return {
        title: `Learn New ${level} Kanji`,
        description: `${stats.unstarted} characters left to discover in ${levelLabel}.`,
        cta: 'Launch Flashcards',
        onClick: () => onNavigateTab('flashcards', undefined, { filter: 'unstarted' }),
      };
    }
    return {
      title: `Test ${level} Mastery`,
      description: 'Challenge recall, hiragana matching, readings, and compound vocabulary.',
      cta: 'Start a Quiz',
      onClick: () => onNavigateTab('quizzes'),
    };
  }, [stats, level, levelLabel, items, onNavigateTab]);

  const renderKanjiTile = (item: KanjiEntry) => {
    const status = getKanjiStatus(item, progressMap);
    const { on, kun } = getCleanReadings(item);
    const meaning = getKanjiLocalizedMeaning(item, activeLang);
    const audioText = getPrimaryReadingInfo(item).hiragana || item.kanji;

    return (
      <div
        key={getKanjiKey(item)}
        className="card p-3.5 flex flex-col justify-between gap-2.5 transition-all hover:shadow-card-md hover:border-purple-400 dark:hover:border-purple-500/50"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenModal(item, 'overview')}
            className="text-left flex items-center gap-3 min-w-0 flex-1 group"
          >
            <span className="w-12 h-12 rounded-xl bg-muted/70 border border-border flex items-center justify-center text-3xl font-bold text-foreground shrink-0 group-hover:border-purple-400 transition-colors">
              {item.kanji}
            </span>
            <div className="min-w-0">
              <div className="font-bold text-sm text-foreground truncate">{meaning}</div>
              <div className="text-xs text-muted-foreground truncate mt-0.5">
                {kun[0] ? `Kun: ${kun.slice(0, 2).join('・')}` : on[0] ? `On: ${on.slice(0, 2).join('・')}` : '—'}
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-label={`Listen to ${item.kanji}`}
            onClick={() => audioService.speak(audioText)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
              status === 'mastered'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : status === 'learning'
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'bg-muted text-muted-foreground'
            }`}
          >
            {status === 'mastered' ? 'Known' : status === 'learning' ? 'Learning' : 'New'}
            {item.strokeCount ? ` · ${item.strokeCount}s` : ''}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavigateTab('stroke', item)}
              className="px-2 py-1 rounded-lg bg-muted hover:bg-muted/80 text-foreground font-medium transition-colors"
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => onOpenModal(item, 'overview')}
              className="px-2 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-700 dark:text-purple-300 font-medium transition-colors"
            >
              Details
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* ── Learning Stats Overview ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>{level} Total Kanji</span>
            <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">{stats.total}</div>
          <div className="mt-1 text-xs text-muted-foreground">{stats.percentMastered}% mastered in {level}</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <span>Learned (Known)</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">{stats.learned}</div>
          <div className="mt-1 text-xs text-muted-foreground">{stats.learning} currently in practice</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-700 dark:text-sky-300">
            <span>Not Yet Learned</span>
            <Compass className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">{stats.unstarted}</div>
          <div className="mt-1 text-xs text-muted-foreground">Ready for flashcards & stroke study</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300">
            <span>Daily Kanji Goal</span>
            <Flame className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {dailyGoalKanjiCount} / {dailyGoalKanjiTarget}
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${dailyPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Recommended Next Activity & Quick Launchers ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card p-5 lg:col-span-1 border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-surface to-surface flex flex-col justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recommended Next</span>
            </div>
            <h2 className="text-lg font-bold text-foreground">{recommendedActivity.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">{recommendedActivity.description}</p>
          </div>
          <button
            type="button"
            onClick={recommendedActivity.onClick}
            className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors shadow-sm"
          >
            {recommendedActivity.cta}
          </button>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('mnemonics', items[0])}
            className="card p-4 text-left hover:border-amber-400 dark:hover:border-amber-500/50 transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Visual Mnemonics
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Interactive shape stories, radical breakdown hooks & combine-parts game.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('flashcards', items[0])}
            className="card p-4 text-left hover:border-blue-400 dark:hover:border-blue-500/50 transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-700 dark:text-blue-300 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                Flashcard Deck
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Flip through readings, radicals, compound words & mark Known / Practice.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('stroke', stats.needsPractice[0] || items[0])}
            className="card p-4 text-left hover:border-purple-400 dark:hover:border-purple-500/50 transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-foreground group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                Stroke Lab & Canvas
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Animated KanjiVG stroke order player with slow-mo & interactive drawing canvas.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('quizzes')}
            className="card p-4 text-left hover:border-emerald-400 dark:hover:border-emerald-500/50 transition-all flex flex-col justify-between gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                5 Kanji Quiz Modes
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Recall, Hiragana-to-Kanji Match, Meaning, Reading & Compound Vocabulary drills.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* ── Recently Studied / Needs Practice Shelf ── */}
      {(stats.recentlyStudied.length > 0 || stats.needsPractice.length > 0) && (
        <div className="card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <h2 className="text-sm font-bold text-foreground">Recently Studied & Focus Characters</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('progress')}
              className="text-xs font-semibold text-purple-700 dark:text-purple-300 hover:underline"
            >
              View full progress →
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(stats.recentlyStudied.length > 0 ? stats.recentlyStudied : stats.needsPractice).map((k) => {
              const status = getKanjiStatus(k, progressMap);
              return (
                <button
                  key={getKanjiKey(k)}
                  type="button"
                  onClick={() => onOpenModal(k, 'overview')}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-muted/40 hover:bg-muted transition-colors text-sm"
                >
                  <span className="text-lg font-bold text-foreground">{k.kanji}</span>
                  <span className="text-xs text-muted-foreground">{getKanjiLocalizedMeaning(k, activeLang)}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      status === 'mastered' ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Discover & Explore Kanji ── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(48);
                setActiveSetIdx(0);
              }}
              placeholder={`Search ${level} Kanji by character, meaning, or reading…`}
              aria-label={`Search ${level} Kanji`}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-border bg-surface text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear kanji search"
                onClick={() => setSearch('')}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBrowseMode('categories');
                setSelectedCategory(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                browseMode === 'categories' && !search
                  ? 'bg-surface text-foreground shadow-xs border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>By Topic</span>
            </button>
            <button
              type="button"
              onClick={() => setBrowseMode('sets')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                browseMode === 'sets' || Boolean(search)
                  ? 'bg-surface text-foreground shadow-xs border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Study Sets</span>
            </button>
          </div>
        </div>

        {search ? (
          filtered.length === 0 ? (
            <div className="card p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-foreground">No Kanji matched "{search}"</p>
              <p className="text-xs text-muted-foreground">Try searching an English meaning, kanji character, or hiragana reading.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.slice(0, limit).map((item) => renderKanjiTile(item))}
              {filtered.length > limit && <button type="button" className="p-3 rounded-xl border border-border text-foreground"
                onClick={()=>setLimit(n=>n+48)}>Show more matches ({filtered.length-limit} left)</button>}
            </div>
          )
        ) : browseMode === 'categories' ? (
          selectedCategory ? (
            <CategoryView
              category={currentCategoryDef}
              items={categorizedMap.get(selectedCategory) || []}
              onBack={() => setSelectedCategory(null)}
              renderCard={(item: KanjiEntry) => renderKanjiTile(item)}
              searchFn={(item: KanjiEntry, q: string) => {
                const m = getKanjiLocalizedMeaning(item, activeLang).toLowerCase();
                const { on, kun } = getCleanReadings(item);
                return (
                  item.kanji.includes(q) ||
                  (item.meaning || '').toLowerCase().includes(q) ||
                  m.includes(q) ||
                  on.join(' ').toLowerCase().includes(q) ||
                  kun.join(' ').toLowerCase().includes(q)
                );
              }}
              searchPlaceholder="Filter Kanji in this category…"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {KANJI_CATEGORIES.map((cat) => {
                const catItems = categorizedMap.get(cat.id) || [];
                if (catItems.length === 0) return null;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className="card p-4 text-left hover:border-purple-400 dark:hover:border-purple-500/50 transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${cat.gradient} flex items-center justify-center text-lg shrink-0 shadow-xs`}
                        aria-hidden="true"
                      >
                        {cat.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-foreground group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors truncate">
                          {cat.label}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {catItems.slice(0, 5).map((k) => k.kanji).join(' ')}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-muted border border-border text-xs font-bold text-foreground shrink-0">
                      {catItems.length}
                    </span>
                  </button>
                );
              })}
              {(categorizedMap.get('other') || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('other')}
                  className="rounded-2xl p-4 text-left border border-border bg-muted/40 hover:bg-muted transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-foreground">More {level} Kanji</div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {(categorizedMap.get('other') || []).slice(0, 5).map((k) => k.kanji).join(' ')}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-surface border border-border text-xs font-bold text-foreground shrink-0">
                    {(categorizedMap.get('other') || []).length}
                  </span>
                </button>
              )}
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {studySets.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSetIdx(idx)}
                  aria-pressed={safeSetIdx === idx}
                  className={`px-3 min-h-11 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                    safeSetIdx === idx
                      ? 'bg-purple-600 text-white'
                      : isDark
                        ? 'bg-muted text-muted-foreground hover:text-foreground'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {idx * GROUPS_PER_PAGE + 1}–{idx * GROUPS_PER_PAGE + studySets[idx].length}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentSetItems.map((item) => renderKanjiTile(item))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
