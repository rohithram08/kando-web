import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, Layers, Lightbulb, PenTool, Target } from 'lucide-react';
import { get } from '../api/client';
import { KANJI, LEVEL_META } from '../data/index';
import LevelSelector from '../components/common/LevelSelector';
import { useLevelState } from '../hooks/useStudyLevel';
import { useThemeStore } from '../store/themeStore';
import { useSettingsStore } from '../store/settingsStore';
import { useAuthStore } from '../store/authStore';
import { useProgressStore } from '../store/progressStore';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { normalizeLocale } from '../i18n';
import SEO from '../components/common/SEO';
import KanjiDetailModal from '../components/kanji/KanjiDetailModal';
import { kanjiDeck } from '../components/kanji/studyDeck';
import KanjiDashboardTab from '../components/kanji/KanjiDashboardTab';
import KanjiMnemonicsTab from '../components/kanji/KanjiMnemonicsTab';
import KanjiFlashcardsTab from '../components/kanji/KanjiFlashcardsTab';
import KanjiStrokeLabTab from '../components/kanji/KanjiStrokeLabTab';
import KanjiQuizHubTab from '../components/kanji/KanjiQuizHubTab';
import KanjiProgressTab from '../components/kanji/KanjiProgressTab';
import {
  computeKanjiDashboardStats,
  dedupeKanjiList,
  getKanjiKey,
  getKanjiProgressEntry,
} from '../components/kanji/kanjiHelpers';

const optionalN5 = new Set(['n5k121', 'n5k122', 'n5k123', 'n5k124']);
const TABS = [
  { id: 'browse', label: 'Browse', icon: BookOpen },
  { id: 'mnemonics', label: 'Mnemonics', icon: Lightbulb },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'stroke', label: 'Stroke Practice', icon: PenTool },
  { id: 'quizzes', label: 'Quizzes', icon: Target },
  { id: 'progress', label: 'Progress', icon: Award },
];

export default function KanjiPage() {
  const { resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage);
  const activeLang = normalizeLocale(displayLanguage);
  const userId = useAuthStore((s) => s.user?.id);

  const kanjiProgress = useProgressStore((s) => s.kanjiProgress);
  const loadKanjiProgress = useProgressStore((s) => s.loadKanjiProgress);
  const recordKanjiProgress = useProgressStore((s) => s.recordKanjiProgress);

  const dailyGoalKanjiCount = useDailyGoalsStore((s) => s.kanji || 0);
  const dailyGoalKanjiTarget = useDailyGoalsStore((s) => s.targets?.kanji || 5);
  const addDailyKanji = useDailyGoalsStore((s) => s.addKanji);

  const [level, setLevel, { unlocked }] = useLevelState();
  const [activeTab, setActiveTab] = useState('browse');
  const [selectedKanji, setSelectedKanji] = useState(null);
  const [flashcardFilter, setFlashcardFilter] = useState('all');
  const [modalKanji, setModalKanji] = useState(null);
  const [modalTab, setModalTab] = useState('overview');

  useEffect(() => {
    loadKanjiProgress?.(userId);
  }, [userId, loadKanjiProgress]);

  const meta = LEVEL_META[level];
  const [catalog, setCatalog] = useState(null);
  const [attempt, retry] = useState(0);
  const source = useMemo(() => dedupeKanjiList(kanjiDeck(level)), [level]);
  useEffect(() => {
    const ctrl = new AbortController();
    setCatalog(null);
    get('/mnemonics/kanji/' + level, { signal: ctrl.signal }).then(rows => {
      if (ctrl.signal.aborted) return;
      const byId = new Map(rows.map(row => [row.id, row]));
      if (!source.every(row => {
        const cue = byId.get(row.id);
        return cue?.kanji === row.kanji && cue.level === level && cue.review === optionalN5.has(row.id) &&
          cue.hook && cue.parts?.length;
      })) throw Error('Incomplete mnemonic data');
      setCatalog({level, byId});
    }).catch(() => { if (!ctrl.signal.aborted) setCatalog({level, error:true}); });
    return () => ctrl.abort();
  }, [level, source, attempt, userId]);
  const cards = useMemo(() => source.map(item => ({
    ...item, mnemonic: catalog?.level === level ? catalog.byId?.get(item.id) : undefined,
  })), [source, catalog, level]);
  const allKanji = useMemo(() => cards.filter(k => !optionalN5.has(k.id)), [cards]);
  const review = cards.filter(k => optionalN5.has(k.id));
  const levelCounts = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(KANJI).map((lvl) => [lvl, dedupeKanjiList(KANJI[lvl] || []).filter(k => !optionalN5.has(k.id)).length])
      ),
    []
  );
  const stats = useMemo(
    () => computeKanjiDashboardStats(allKanji, kanjiProgress),
    [allKanji, kanjiProgress]
  );

  const handleLevelChange = useCallback(
    (nextLevel) => {
      setLevel(nextLevel);
      setSelectedKanji(null);
      setModalKanji(null);
      setFlashcardFilter('all');
    },
    [setLevel]
  );

  const handleOpenModal = useCallback((item, initialTab = 'overview') => {
    setModalKanji(item);
    setModalTab(initialTab);
  }, []);

  const handleNavigateTab = useCallback((tabId, kanjiItem, opts) => {
    setActiveTab(tabId === 'learn' ? 'mnemonics' : tabId);
    if (kanjiItem) setSelectedKanji(kanjiItem);
    if (opts?.filter) setFlashcardFilter(opts.filter);
  }, []);

  const handleRecordProgress = useCallback(
    async (item, recognitionLevel, mastered) => {
      const key = getKanjiKey(item);
      const prev = getKanjiProgressEntry(item, kanjiProgress);
      await recordKanjiProgress(userId, key, recognitionLevel, mastered);
      if (!prev || (!prev.mastered && mastered)) {
        addDailyKanji?.(1);
      }
    },
    [userId, kanjiProgress, recordKanjiProgress, addDailyKanji]
  );

  const handleMarkPracticed = useCallback(
    async (item) => {
      const prev = getKanjiProgressEntry(item, kanjiProgress);
      const nextLevel = Math.max(prev?.recognitionLevel || 0, 3);
      await recordKanjiProgress(userId, getKanjiKey(item), nextLevel, Boolean(prev?.mastered));
      if (!prev) {
        addDailyKanji?.(1);
      }
    },
    [userId, kanjiProgress, recordKanjiProgress, addDailyKanji]
  );

  const handleQuizOutcome = useCallback(
    async (item, correct) => {
      const prev = getKanjiProgressEntry(item, kanjiProgress);
      const currentLevel = prev?.recognitionLevel || 0;
      const nextLevel = correct
        ? Math.min(10, Math.max(3, currentLevel + 2))
        : Math.max(1, Math.min(3, currentLevel || 1));
      const mastered = correct ? Boolean(prev?.mastered || nextLevel >= 6) : false;
      await recordKanjiProgress(userId, getKanjiKey(item), nextLevel, mastered);
    },
    [userId, kanjiProgress, recordKanjiProgress]
  );

  const modalIndex = useMemo(() => {
    if (!modalKanji) return -1;
    return allKanji.findIndex((k) => getKanjiKey(k) === getKanjiKey(modalKanji));
  }, [modalKanji, allKanji]);

  const hasPrevModal = modalIndex > 0;
  const hasNextModal = modalIndex >= 0 && modalIndex < allKanji.length - 1;

  return (
    <div className="max-w-5xl mx-auto space-y-3 pb-16">
      <SEO
        title={`JLPT ${level} Kanji Study`}
        description={`Learn JLPT ${level} Japanese kanji with interactive flashcards, animated KanjiVG stroke orders, writing canvas, and 5 adaptive quiz modes.`}
        path="/kanji"
      />

      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
          <Layers className="w-5 h-5" aria-hidden="true" />Kanji Study
        </h1>
        <span className="text-sm text-muted-foreground">
          {stats.learned} / {allKanji.length} Known · {stats.percentMastered}% {level} mastery
        </span>
      </header>

      {/* ── JLPT Level Selector ── */}
      <LevelSelector
        selected={level}
        onChange={handleLevelChange}
        counts={levelCounts}
        isDark={isDark}
        levels={unlocked}
      />

      {level === 'N5' && <details className="rounded-2xl border border-border bg-surface px-4">
        <summary className="cursor-pointer py-3 font-semibold">120 core kanji · 4 optional review characters</summary>
        <p className="text-sm text-muted-foreground">These four keep your earlier progress. They are outside the core count.</p>
        <div className="grid grid-cols-4 gap-2 py-3">{review.map(item =>
          <button type="button" key={item.id} className="rounded-xl bg-muted p-2 hover:bg-primary/10" onClick={()=>handleOpenModal(item)}>
            <span lang="ja" className="block font-japanese text-3xl">{item.kanji}</span>
            <span className="block text-xs">{item.meaning}</span>
          </button>)}</div>
      </details>}
      {catalog?.level === level && catalog.error && <p role="alert">Memory clues could not load.{' '}
        <button className="min-h-11 underline" onClick={()=>retry(x=>x+1)}>Retry clues</button></p>}

      <nav
        aria-label="Kanji learning modes"
        className="grid grid-cols-3 sm:flex sm:flex-nowrap rounded-2xl border border-border bg-muted/40 p-1.5 gap-1"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-compact-control
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 min-w-20 flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                active
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-surface'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'browse' && (
        <KanjiDashboardTab
          level={level}
          levelLabel={meta.label}
          items={allKanji}
          progressMap={kanjiProgress}
          activeLang={activeLang}
          isDark={isDark}
          dailyGoalKanjiCount={dailyGoalKanjiCount}
          dailyGoalKanjiTarget={dailyGoalKanjiTarget}
          onNavigateTab={handleNavigateTab}
          onOpenModal={handleOpenModal}
        />
      )}

      {activeTab === 'mnemonics' && (
        <KanjiMnemonicsTab
          level={level}
          items={allKanji}
          progressMap={kanjiProgress}
          activeLang={activeLang}
          onOpenModal={handleOpenModal}
          onMarkPracticed={handleMarkPracticed}
          onRecordProgress={handleRecordProgress}
          onOpenFlashcards={(item) => handleNavigateTab('flashcards', item)}
          onOpenStrokeLab={(item) => handleNavigateTab('stroke', item)}
        />
      )}

      {activeTab === 'flashcards' && (
        <KanjiFlashcardsTab
          level={level}
          items={allKanji}
          progressMap={kanjiProgress}
          activeLang={activeLang}
          initialKanji={selectedKanji}
          initialFilter={flashcardFilter}
          onRecordProgress={handleRecordProgress}
          onOpenStrokeLab={(item) => handleNavigateTab('stroke', item)}
        />
      )}

      {activeTab === 'stroke' && (
        <KanjiStrokeLabTab
          level={level}
          items={allKanji}
          activeLang={activeLang}
          selectedKanji={selectedKanji}
          onSelectKanji={setSelectedKanji}
          onMarkPracticed={handleMarkPracticed}
        />
      )}

      {activeTab === 'quizzes' && (
        <KanjiQuizHubTab
          level={level}
          items={allKanji}
          activeLang={activeLang}
          onRecordQuizOutcome={handleQuizOutcome}
          onOpenStrokeLab={(item) => handleNavigateTab('stroke', item)}
        />
      )}

      {activeTab === 'progress' && (
        <KanjiProgressTab
          level={level}
          allLevelsKanji={Object.fromEntries(unlocked.map((l) => [l, dedupeKanjiList(KANJI[l] || [])]))}
          unlockedLevels={unlocked}
          items={allKanji}
          progressMap={kanjiProgress}
          activeLang={activeLang}
          onSelectLevel={handleLevelChange}
          onNavigateTab={handleNavigateTab}
          onOpenModal={(item) => handleOpenModal(item, 'overview')}
        />
      )}
      {/* ── Kanji Detail & Stroke Modal ── */}
      <KanjiDetailModal
        kanji={cards.find(k=>k.id===modalKanji?.id) ?? modalKanji}
        isOpen={Boolean(modalKanji)}
        onClose={() => setModalKanji(null)}
        initialTab={modalTab}
        hasPrev={hasPrevModal}
        hasNext={hasNextModal}
        onPrev={() => hasPrevModal && setModalKanji(allKanji[modalIndex - 1])}
        onNext={() => hasNextModal && setModalKanji(allKanji[modalIndex + 1])}
      />
    </div>
  );
}
