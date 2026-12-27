import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, Compass, Layers, PenTool, Target } from 'lucide-react';
import { KANJI, VOCABULARY, LEVEL_META, DATA_COUNTS } from '../data/index';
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
import {referenceIds} from '../content/practice/recall.json';
import ShapeLessons from '../components/kanji/ShapeLessons';
import KanjiDashboardTab from '../components/kanji/KanjiDashboardTab';
import KanjiFlashcardsTab from '../components/kanji/KanjiFlashcardsTab';
import KanjiStrokeLabTab from '../components/kanji/KanjiStrokeLabTab';
import KanjiQuizHubTab from '../components/kanji/KanjiQuizHubTab';
import KanjiProgressTab from '../components/kanji/KanjiProgressTab';
import {
  computeKanjiDashboardStats,
  getKanjiKey,
  getKanjiProgressEntry,
} from '../components/kanji/kanjiHelpers';

const TABS = [
  { id: 'learn', label: 'Learn', icon: Compass },
  { id: 'flashcards', label: 'Flashcards', icon: BookOpen },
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
  const [activeTab, setActiveTab] = useState('learn');
  const [selectedKanji, setSelectedKanji] = useState(null);
  const [flashcardFilter, setFlashcardFilter] = useState('all');
  const [modalKanji, setModalKanji] = useState(null);
  const [modalTab, setModalTab] = useState('overview');

  useEffect(() => {
    loadKanjiProgress?.(userId);
  }, [userId, loadKanjiProgress]);

  const meta = LEVEL_META[level];
  const allKanji = useMemo(() => {
    // Bind by spelling AND pronunciation. Skip ambiguous senses.
    const matches = new Map();
    const references = new Set(referenceIds);
    const optionalWords = new Set();
    for (const rows of Object.values(VOCABULARY)) {
      for (const v of rows) {
        if (references.has(v.id)) optionalWords.add(v.word);
        if (v.level < level) continue;
        const key = v.word + '/' + v.reading;
        if (!matches.has(key)) matches.set(key, []);
        matches.get(key).push(v);
      }
    }
    return (KANJI[level] || []).map(item => ({
      ...item,
      examples: (item.examples || []).map(ex => {
        const rows = matches.get(ex.word + '/' + ex.reading);
        const row = rows?.length === 1 ? rows[0] : rows?.find(v => v.meaning === ex.meaning);
        const optional = optionalWords.has(ex.word) || /[銃弾酔裸虐殺死戦酒拷]/.test(ex.word);
        return {...ex, optional, vocabularyId:row?.id};
      }),
    }));
  }, [level]);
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
    setActiveTab(tabId);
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
          {stats.learned} / {DATA_COUNTS.kanji[level]} Known · {stats.percentMastered}% {level} mastery
        </span>
      </header>

      {/* ── JLPT Level Selector ── */}
      <LevelSelector
        selected={level}
        onChange={handleLevelChange}
        counts={DATA_COUNTS.kanji}
        isDark={isDark}
        levels={unlocked}
      />

      {/* ── Unified Navigation Tabs ── */}
      <nav
        aria-label="Kanji learning modes"
        className="flex flex-wrap sm:flex-nowrap rounded-2xl border border-border bg-muted/40 p-1.5 gap-1"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 min-w-[90px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                active
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-surface'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'learn' && (
        <ShapeLessons key={level + ':' + (userId || 'guest')} level={level}
          items={allKanji} activeLang={activeLang} onOpenModal={handleOpenModal}
          onPractice={handleMarkPracticed} />
      )}

      {/* ── Active Learning Mode ── */}
      {activeTab === 'learn' && (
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
          allLevelsKanji={KANJI}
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
        kanji={modalKanji}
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
