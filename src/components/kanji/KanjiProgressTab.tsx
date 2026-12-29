import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, Layers, PenTool, RotateCcw } from 'lucide-react';
import type { KanjiProgress } from '../../types/models';
import {
  computeKanjiDashboardStats,
  getKanjiKey,
  getKanjiLocalizedMeaning,
  getKanjiProgressEntry,
  getKanjiStatus,
  type KanjiEntry,
  type KanjiLearningStatus,
} from './kanjiHelpers';
import type { KanjiWorkspaceTab } from './KanjiDashboardTab';

interface KanjiProgressTabProps {
  level: string;
  allLevelsKanji: Record<string, KanjiEntry[]>;
  unlockedLevels: string[];
  items: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  activeLang: string;
  onSelectLevel: (lvl: string) => void;
  onNavigateTab: (tab: KanjiWorkspaceTab, item?: KanjiEntry, opts?: { filter?: 'all' | 'learning' | 'unstarted' }) => void;
  onOpenModal: (item: KanjiEntry) => void;
}

export default function KanjiProgressTab({
  level,
  allLevelsKanji,
  unlockedLevels,
  items,
  progressMap,
  activeLang,
  onSelectLevel,
  onNavigateTab,
  onOpenModal,
}: KanjiProgressTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | KanjiLearningStatus>('all');
  const stats = useMemo(() => computeKanjiDashboardStats(items, progressMap), [items, progressMap]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => getKanjiStatus(item, progressMap) === statusFilter);
  }, [items, progressMap, statusFilter]);

  return (
    <div className="space-y-6">
      {/* ── Level Mastery Breakdown ── */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <h2 className="text-base font-bold text-foreground">JLPT Kanji Progress Overview</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {stats.learned} Known · {stats.learning} Learning · {stats.unstarted} New in {level}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(['N5', 'N4', 'N3', 'N2', 'N1'] as const).filter(lvl=>unlockedLevels.includes(lvl)).map((lvl) => {
            const list = allLevelsKanji[lvl] || [];
            const lvlStats = computeKanjiDashboardStats(list, progressMap);
            const unlocked = unlockedLevels.includes(lvl);
            const active = lvl === level;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => unlocked && onSelectLevel(lvl)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? 'border-purple-500 bg-purple-500/10'
                    : unlocked
                      ? 'border-border bg-surface hover:bg-muted/40'
                      : 'border-border bg-muted/30 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-foreground">{lvl}</span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {lvlStats.learned}/{lvlStats.total}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-purple-600"
                    style={{ width: `${lvlStats.percentMastered}%` }}
                  />
                </div>
                <div className="mt-1.5 text-2xs text-muted-foreground">
                  {unlocked ? `${lvlStats.percentMastered}% Known` : 'Locked'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Areas Needing Improvement ── */}
      {stats.needsPractice.length > 0 && (
        <div className="card p-5 border-amber-500/30 bg-amber-500/5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-800 dark:text-amber-300" />
              <h2 className="text-sm font-bold text-foreground">
                Focus Areas — Needs More Practice ({stats.needsPractice.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('flashcards', stats.needsPractice[0], { filter: 'learning' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Drill Weak Kanji</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {stats.needsPractice.map((item) => {
              const entry = getKanjiProgressEntry(item, progressMap);
              return (
                <div
                  key={getKanjiKey(item)}
                  className="rounded-xl border border-border bg-surface p-3 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onOpenModal(item)}
                    className="flex items-center gap-2.5 text-left min-w-0"
                  >
                    <span className="text-2xl font-bold text-foreground">{item.kanji}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground truncate">
                        {getKanjiLocalizedMeaning(item, activeLang)}
                      </div>
                      <div className="text-2xs text-muted-foreground">
                        Reviews: {entry?.reviewCount || 1}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Practice writing ${item.kanji}`}
                    onClick={() => onNavigateTab('stroke', item)}
                    className="p-1.5 rounded-lg bg-muted hover:bg-muted/80 text-foreground shrink-0"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Filterable Matrix ── */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <h2 className="text-sm font-bold text-foreground">{level} Kanji Matrix</h2>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Progress matrix filter">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'mastered', label: `Known (${stats.learned})` },
                { id: 'learning', label: `Learning (${stats.learning})` },
                { id: 'unstarted', label: `Not Started (${stats.unstarted})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-purple-600 text-white'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No {level} Kanji match this status yet.
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
            {filteredItems.slice(0, 160).map((item) => {
              const status = getKanjiStatus(item, progressMap);
              return (
                <button
                  key={getKanjiKey(item)}
                  type="button"
                  onClick={() => onOpenModal(item)}
                  title={`${item.kanji} — ${getKanjiLocalizedMeaning(item, activeLang)}`}
                  className={`rounded-xl border p-2.5 flex flex-col items-center justify-center transition-all hover:scale-105 ${
                    status === 'mastered'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : status === 'learning'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                        : 'border-border bg-surface text-foreground hover:border-purple-400'
                  }`}
                >
                  <span className="text-2xl font-bold leading-none">{item.kanji}</span>
                  <span className="text-3xs mt-1 truncate max-w-full opacity-80">
                    {getKanjiLocalizedMeaning(item, activeLang)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {stats.learned > 0 && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 pt-1">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Progress syncs automatically across Flashcards, Stroke Practice, and Quizzes.</span>
          </div>
        )}
      </div>
    </div>
  );
}
