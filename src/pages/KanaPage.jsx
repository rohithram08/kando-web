import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Layers,
  Swords,
  PenTool,
  BookmarkCheck,
  Search,
  Star,
  ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ProgressBar } from '../components/ui/ProgressBar';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/authStore';
import { useProgressStore } from '../store/progressStore';
import { useSRSStore } from '../store/srsStore';
import {
  getKanaByScript,
} from '../data/kana/kanaData';
import KanaGrid from '../components/kana/KanaGrid';
import KanaDetailModal from '../components/kana/KanaDetailModal';
import KanaQuiz from '../components/kana/KanaQuiz';
import KanaTracingCanvas from '../components/kana/KanaTracingCanvas';
import KanaSenseiGuide from '../components/kana/KanaSenseiGuide';
import SEO from '../components/common/SEO';
import toast from 'react-hot-toast';
import { useI18n } from '../i18n';

const STORAGE_KEY_PREFIX = 'nihongo_kana_mastery_';

export default function KanaPage() {
  const userId = useAuthStore(s => s.user?.id);
  return <KanaStudio key={userId || 'guest'} />;
}

function KanaStudio() {
  const { t } = useI18n();
  const { resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const user = useAuthStore((s) => s.user);
  const awardKanaXP = useProgressStore((s) => s.awardKanaXP);
  const srsDueCount = useProgressStore((s) => s.srsReviewsDue);
  const { cardRefIds, initSRSDeck } = useSRSStore();

  // Active Script & Sub-navigation
  const [script, setScript] = useState('hiragana'); // 'hiragana' | 'katakana'
  const [activeTab, setActiveTab] = useState('explorer'); // 'explorer' | 'quiz' | 'tracing' | 'guide'
  const [groupFilter, setGroupFilter] = useState('all'); // 'all' | 'gojuon' | 'dakuon' | 'handakuon' | 'yoon' | 'mastered' | 'srs'
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const syncing = React.useRef(false);

  // Modals & Active Characters
  const [selectedKana, setSelectedKana] = useState(null);
  const [tracingKana, setTracingKana] = useState(null);

  // Mastery state map: { [id: string]: { correct: number, mastered: boolean, lastStudied: string } }
  const storageKey = `${STORAGE_KEY_PREFIX}${user?.id || 'guest'}`;
  const [masteryMap, setMasteryMap] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      const data = saved ? JSON.parse(saved) : null;
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch {
      return {};
    }
  });

  // Persist the acknowledgement before painting a cleared retry notice. An
  // immediate reload after the save must not resurrect a pending XP request.
  React.useLayoutEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(masteryMap));
      setStorageFailed(false);
    } catch (e) {
      setStorageFailed(true);
      console.warn('Could not save kana mastery state:', e);
    }
  }, [masteryMap, storageKey]);

  // Keep missed acknowledgements visible across reloads. Replays use the same
  // kana ID, which the API credits once per account. Serialize server totals.
  const pending = useMemo(() => Object.keys(masteryMap).filter(id => masteryMap[id]?.pendingXP), [masteryMap]);
  const syncKana = useCallback(async ids => {
    if (!user?.id || syncing.current || !ids.length) return;
    syncing.current = true;
    setSaving(true);
    try {
      for (const id of ids) {
        if (useAuthStore.getState().user?.id !== user.id) break;
        await awardKanaXP(user.id, id, true);
        setMasteryMap(map => ({ ...map, [id]: { ...map[id], pendingXP: false } }));
      }
    } catch {
      toast.error('XP could not sync. Retry when connected.');
    } finally {
      syncing.current = false;
      setSaving(false);
    }
  }, [awardKanaXP, user?.id]);

  // Sync SRS deck on mount
  useEffect(() => {
    initSRSDeck();
  }, [initSRSDeck]);

  // Characters for active script
  const scriptKanaList = useMemo(() => {
    return getKanaByScript(script);
  }, [script]);

  const changeScript = (nextScript) => {
    if (nextScript === script) return;
    setScript(nextScript);
    setSelectedKana(null);
    setTracingKana(null);
    setSearchQuery('');
    setGroupFilter('all');
  };

  const needsPractice = useMemo(() => scriptKanaList.filter(k => masteryMap[k.id]?.missed),
    [scriptKanaList, masteryMap]);
  const nextKana = needsPractice[0] || scriptKanaList.find(k => !masteryMap[k.id]?.mastered);

  // Filtered kana list for explorer
  const filteredKanaList = useMemo(() => {
    let list = scriptKanaList;

    if (groupFilter !== 'all') {
      if (groupFilter === 'mastered') {
        list = list.filter((k) => masteryMap[k.id]?.mastered);
      } else if (groupFilter === 'practice') {
        list = needsPractice;
      } else if (groupFilter === 'srs') {
        list = list.filter((k) => cardRefIds.has(k.id) || cardRefIds.has(k.kana));
      } else {
        list = list.filter((k) => k.group === groupFilter);
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (k) =>
          k.kana.includes(q) ||
          k.romaji.toLowerCase().includes(q) ||
          k.examples?.some(
            (ex) =>
              ex.word.includes(q) ||
              ex.reading.toLowerCase().includes(q) ||
              ex.meaning.toLowerCase().includes(q)
          )
      );
    }

    return list;
  }, [scriptKanaList, groupFilter, searchQuery, masteryMap, cardRefIds, needsPractice]);

  // Calculate script progress
  const scriptStats = useMemo(() => {
    const total = scriptKanaList.length;
    const mastered = scriptKanaList.filter((k) => masteryMap[k.id]?.mastered).length;
    const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, percent };
  }, [scriptKanaList, masteryMap]);

  // Keep XP and notifications outside state updaters, which React may replay.
  const handleToggleMastery = useCallback((id) => {
    const previous = masteryMap[id] || { correct: 0 };
    const mastered = !previous.mastered;
    if (groupFilter === 'practice' && needsPractice.length === 1) setGroupFilter('all');
    setMasteryMap(map => ({ ...map, [id]: {
      ...map[id], mastered, pendingXP: mastered && !!user?.id, missed: false, lastStudied: new Date().toISOString(),
    } }));
    if (mastered) {
      toast.success('Kana marked as mastered!');
      if (user?.id) void syncKana([id]);
    }
  }, [masteryMap, user, syncKana, groupFilter, needsPractice.length]);

  const handleQuizCompletion = useCallback(({ answers }) => {
    const updated = { ...masteryMap };
    const earned = [];
    for (const answer of answers) {
      const id = answer.question.item.id;
      const curr = updated[id] || { correct: 0, mastered: false };
      const correct = curr.correct + Number(answer.isCorrect);
      const becameMastered = answer.isCorrect && !curr.mastered && correct >= 3;
      updated[id] = {
        correct, mastered: curr.mastered || becameMastered, missed: !answer.isCorrect,
        lastStudied: new Date().toISOString(),
      };
      if (becameMastered) {
        earned.push(id);
        updated[id].pendingXP = !!user?.id;
      }
    }
    setMasteryMap(updated);
    if (groupFilter === 'practice') setGroupFilter('all');
    if (earned.length) {
      toast.success(`Mastered ${earned.length} new kana!`);
      void syncKana(earned);
    }
  }, [masteryMap, user, syncKana, groupFilter]);

  return (
    <div className="max-w-7xl mx-auto px-1 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6 sm:space-y-8">
      <SEO
        title="Kana Studio - Learn Hiragana & Katakana"
        description="Master Japanese Hiragana and Katakana charts with interactive stroke orders, pronunciation audio, quizzes, and spaced repetition memory practice."
        path="/kana"
      />
      {/* ── Top Header & Script Selector ──────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-border">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Beginner Japanese Foundations
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            {t('kana.title', 'Kana Foundations Studio')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl leading-relaxed">
            {t('kana.subtitle', 'Master the core Japanese writing system. Learn Hiragana and Katakana through active recognition, pronunciation, stroke order, and spaced repetition.')}
          </p>
          {scriptStats.mastered === 0 && activeTab === 'explorer' && (
            <button type="button" onClick={() => setActiveTab('quiz')}
              className="mt-2 min-h-11 rounded-control bg-primary px-4 text-sm font-bold text-primary-foreground">
              Start with the 5 vowels
            </button>
          )}
          {storageFailed && <p role="alert">This browser couldn’t save your character progress on this device.</p>}
          {user?.id && pending.length > 0 && <p role="status" className="text-sm">
            {saving ? 'Syncing XP…' : <>XP pending for {pending.length} kana.{' '}
              <button type="button" className="min-h-11 underline" onClick={() => syncKana(pending)}>Retry XP sync</button></>}
          </p>}
        </div>

        {/* Script Switcher */}
        <div className="flex items-center p-1.5 rounded-2xl bg-muted/60 border border-border w-full sm:w-auto sm:shrink-0">
          <button
            aria-pressed={script === 'hiragana'}
            onClick={() => changeScript('hiragana')}
            className={`flex-1 sm:flex-none justify-center whitespace-nowrap px-3 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              script === 'hiragana'
                ? 'bg-rose-600 text-white shadow-md'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="font-japanese text-lg">あ</span>
            Hiragana<span className="hidden sm:inline"> ひらがな</span>
          </button>

          <button
            aria-pressed={script === 'katakana'}
            onClick={() => changeScript('katakana')}
            className={`flex-1 sm:flex-none justify-center whitespace-nowrap px-3 sm:px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              script === 'katakana'
                ? 'bg-rose-600 text-white shadow-md'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="font-japanese text-lg">ア</span>
            Katakana<span className="hidden sm:inline"> カタカナ</span>
          </button>
        </div>
      </div>

      {/* ── Progress Bar & Quick Stats ────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Mastery Progress Card */}
        <div className="md:col-span-2 p-5 rounded-3xl border border-border bg-surface flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {script === 'hiragana' ? 'Hiragana' : 'Katakana'} Mastery
              </span>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
                <span className="text-2xl font-black text-foreground whitespace-nowrap tabular-nums">
                  {scriptStats.mastered} / {scriptStats.total}
                </span>
                <span className="text-xs text-muted-foreground">
                  characters mastered ({scriptStats.percent}%)
                </span>
              </div>
            </div>

            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Star className="w-6 h-6 fill-current" />
            </div>
          </div>

          {/* Progress track */}
          <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
            <ProgressBar value={scriptStats.percent} label={`${script} mastery`} />
          </div>
        </div>

        {/* SRS Integration Badge Card */}
        <div className="p-5 rounded-3xl border border-border bg-surface flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Spaced Repetition
            </span>
            <BookmarkCheck className="w-5 h-5 text-amber-500" />
          </div>

          <div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Add difficult characters to your SRS deck to schedule automated retention reviews.
            </p>
          </div>

          <Link
            to="/review"
            className="inline-flex items-center justify-between w-full p-2.5 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/20 transition-colors"
          >
            <span>Review SRS Deck ({srsDueCount || 0} due)</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* ── Studio Navigation Tabs ───────────────────────────── */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 pb-2 border-b border-border">
        {[
          { id: 'explorer', label: t('kana.tab_explorer', 'Character Explorer'), icon: Layers },
          { id: 'quiz', label: t('kana.tab_quiz', 'Recognition Quiz'), icon: Swords },
          { id: 'tracing', label: t('kana.tab_tracing', 'Stroke Tracing'), icon: PenTool },
          { id: 'guide', label: t('kana.tab_guide', "Hana's Guide & Mnemonics"), icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              aria-pressed={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs font-bold transition-all min-w-0 ${
                isActive
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── Tab Content ──────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {/* TAB 1: EXPLORER */}
        {activeTab === 'explorer' && (
          <motion.div
            key="explorer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {nextKana && (
              <div className="flex flex-wrap items-center gap-4 rounded-card border border-border bg-surface p-4 shadow-card">
                <span lang="ja" className="grid h-14 w-14 place-items-center rounded-control bg-primary/10 text-2xl font-bold text-primary">{nextKana.kana}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{needsPractice.length ? 'Revisit a missed character' : 'Next character'}</p>
                  <p className="text-sm text-muted-foreground">{nextKana.romaji} · {nextKana.strokeCount} {nextKana.strokeCount === 1 ? 'stroke' : 'strokes'}</p>
                </div>
                <button type="button" onClick={() => setSelectedKana(nextKana)}
                  className="min-h-11 rounded-control bg-primary px-4 text-sm font-bold text-primary-foreground">
                  {t('common.practice')} {nextKana.kana}
                </button>
              </div>
            )}
            {/* Filter Pills & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {[
                  { id: 'all', label: t('kana.filter_all', 'All') },
                  ...(needsPractice.length ? [{ id: 'practice', label: `Missed (${needsPractice.length})` }] : []),
                  { id: 'gojuon', label: t('kana.filter_gojuon', 'Gojūon (46)') },
                  { id: 'dakuon', label: t('kana.filter_dakuten', 'Dakuon (20)') },
                  { id: 'handakuon', label: t('kana.filter_handakuten', 'Handakuon (5)') },
                  { id: 'yoon', label: t('kana.filter_combo', 'Yōon (36)') },
                  { id: 'mastered', label: `${t('common.mastered', 'Mastered')} ⭐` },
                  { id: 'srs', label: `${t('common.in_srs', 'In SRS')} 🗂️` },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    aria-pressed={groupFilter === pill.id}
                    onClick={() => setGroupFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                      groupFilter === pill.id
                        ? 'bg-foreground text-background'
                        : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {/* Search box */}
              <div className="relative min-w-[220px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  aria-label="Search kana, romaji or example words"
                  placeholder={t('common.search', 'Search kana, romaji, word...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-muted/40 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            {/* Kana Grid Component */}
            <KanaGrid
              kanaList={filteredKanaList}
              selectedKana={selectedKana}
              onSelectKana={(item) => setSelectedKana(item)}
              masteryMap={masteryMap}
              isDark={isDark}
            />
          </motion.div>
        )}

        {/* TAB 2: RECOGNITION QUIZ */}
        {activeTab === 'quiz' && (
          <motion.div
            key="quiz"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <KanaQuiz
              key={script}
              beginner={scriptStats.mastered === 0}
              kanaList={scriptKanaList}
              script={script}
              onCompleteQuiz={handleQuizCompletion}
            />
          </motion.div>
        )}

        {/* TAB 3: TRACING CANVAS */}
        {activeTab === 'tracing' && (
          <motion.div
            key="tracing"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Quick character selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              <span className="text-xs font-bold uppercase text-muted-foreground shrink-0 pr-2">
                Select Character:
              </span>
              {scriptKanaList.slice(0, 46).map((k) => (
                <button
                  key={k.id}
                  onClick={() => setTracingKana(k)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-japanese font-bold transition-all shrink-0 ${
                    (tracingKana?.id || scriptKanaList[0]?.id) === k.id
                      ? 'bg-purple-600 text-white shadow'
                      : 'bg-muted/40 border border-border text-foreground hover:bg-muted'
                  }`}
                >
                  {k.kana}
                </button>
              ))}
            </div>

            <KanaTracingCanvas
              key={tracingKana?.id || script}
              kana={tracingKana || scriptKanaList[0]}
              isDark={isDark}
              onCompletePractice={(k) => {
                if (!masteryMap[k.id]?.mastered) handleToggleMastery(k.id);
              }}
            />
          </motion.div>
        )}

        {/* TAB 4: HANA-SENSEI GUIDE */}
        {activeTab === 'guide' && (
          <motion.div
            key="guide"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <KanaSenseiGuide
              onStartQuiz={() => setActiveTab('quiz')}
              onSelectScript={changeScript}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Character Deep Dive Modal ────────────────────────── */}
      {selectedKana && (
        <KanaDetailModal
          kana={selectedKana}
          onClose={() => setSelectedKana(null)}
          onOpenTracing={(k) => {
            setSelectedKana(null);
            setTracingKana(k);
            setActiveTab('tracing');
          }}
          masteryStats={masteryMap[selectedKana.id]}
          onToggleMastery={handleToggleMastery}
        />
      )}
    </div>
  );
}
