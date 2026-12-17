// src/components/levels/LevelProgressCard.jsx
// ─────────────────────────────────────────────────────────────
// Shows progress through the learner's active study level and provides
// both verified promotion paths:
//   1. Curriculum Mastery Promotion (>= 70% weighted coverage) -> POST /api/users/promote-level
//   2. Server-Graded Placement Test (anytime jump to nextLevel) -> LevelPlacementModal
// ─────────────────────────────────────────────────────────────

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { ArrowRight, CheckCircle2, GraduationCap, Lock, Sparkles } from 'lucide-react';
import { LEVEL_META } from '../../data/levels';
import { useStudyLevel } from '../../hooks/useStudyLevel';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { getLevelStatus, getPlacementStatus, promoteLevel } from '../../api/users';
import { triggerRateLimitedConfetti } from '../../utils/confettiHelper';
import LevelPlacementModal from '../placement/LevelPlacementModal';

const CATEGORY_LABELS = {
  vocabulary: 'Vocabulary',
  kanji: 'Kanji',
  grammar: 'Grammar',
  reading: 'Reading',
};

export default function LevelProgressCard({ className = '' }) {
  const { user, refreshProfile } = useAuthStore();
  const userId = user?.id;
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const { studyLevel, nextLevel } = useStudyLevel();

  const [status, setStatus] = useState(null);
  const [placementStatus, setPlacementStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [placementOpen, setPlacementOpen] = useState(false);

  const reloadStatus = useCallback(async () => {
    if (!userId) return;
    try {
      const [lvlRes, plcRes] = await Promise.all([
        getLevelStatus().catch(() => null),
        getPlacementStatus().catch(() => null),
      ]);
      if (lvlRes) setStatus(lvlRes);
      if (plcRes) setPlacementStatus(plcRes);
    } catch {
      // keep existing fallback state
    }
  }, [userId]);

  useEffect(() => {
    void reloadStatus();
  }, [reloadStatus, studyLevel]);

  const meta = LEVEL_META[studyLevel];
  const coverage = status?.coverage;
  const percent = coverage?.percent ?? 0;
  const ready = Boolean(status?.readyToLevelUp && nextLevel);
  const poolCount = nextLevel ? Number(placementStatus?.poolCounts?.[nextLevel] ?? 0) : 0;
  const minPool = Number(placementStatus?.minPoolPerLevel ?? 24);
  const placementEnabled = placementStatus?.enabled !== false;
  const poolReady = poolCount >= minPool;

  const handlePromote = async () => {
    if (!nextLevel || busy) return;
    setBusy(true);
    try {
      const res = await promoteLevel();
      updateSettings?.({ jlptLevel: res.studyLevel });
      await Promise.all([refreshProfile?.().catch(() => {}), reloadStatus()]);
      triggerRateLimitedConfetti();
      toast.success(`${res.studyLevel} unlocked! ${res.previousLevel} stays available for review.`);
    } catch (err) {
      toast.error(err?.message || 'Could not promote level right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePlacementPassed = async (graded) => {
    setPlacementOpen(false);
    if (graded?.studyLevel) {
      updateSettings?.({ jlptLevel: graded.studyLevel });
    }
    await Promise.all([refreshProfile?.().catch(() => {}), reloadStatus()]);
    triggerRateLimitedConfetti();
    toast.success(`${graded?.targetLevel || nextLevel} unlocked! ${studyLevel} stays available for review.`);
  };

  return (
    <>
      <section
        aria-label={`${studyLevel} progress`}
        className={`rounded-2xl border border-border bg-surface p-5 ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Study Level &amp; Promotion
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-foreground">{meta?.label || studyLevel}</h2>
          </div>
          {coverage && (
            <span className="text-2xl font-extrabold tabular-nums text-foreground">{percent}%</span>
          )}
        </div>

        {coverage ? (
          <>
            <div
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`${studyLevel} mastery progress`}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className={`h-full rounded-full bg-gradient-to-r ${meta?.gradient || 'from-indigo-500 to-violet-500'}`}
                initial={{ width: 0 }}
                animate={{ width: `${percent}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
              {Object.entries(coverage.categories).map(([key, c]) => (
                <div key={key}>
                  <dt className="text-xs text-muted-foreground">{CATEGORY_LABELS[key]}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">
                    {c.done}
                    <span className="text-muted-foreground"> / {c.total}</span>
                  </dd>
                </div>
              ))}
            </dl>

            {nextLevel ? (
              <p className="mt-4 text-sm text-muted-foreground">
                {ready
                  ? `You passed the ${coverage.threshold}% mastery threshold! Promote to ${nextLevel} now.`
                  : `Reach ${coverage.threshold}% mastery or pass the ${nextLevel} Placement Test to unlock `}
                {!ready && <strong className="text-foreground">{nextLevel}</strong>}
                {!ready && '.'}
              </p>
            ) : (
              <p className="mt-4 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                You have unlocked all JLPT levels through N1.
              </p>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Study {studyLevel} lessons, kanji, grammar and stories to unlock {nextLevel || 'mastery'} or test ahead.
          </p>
        )}

        {nextLevel && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {ready && (
              <button
                type="button"
                onClick={handlePromote}
                disabled={busy}
                className="btn-3d-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                <span>Promote to {nextLevel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            )}

            {userId && placementEnabled && (
              <button
                type="button"
                onClick={() => setPlacementOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 px-4 py-2.5 text-sm font-semibold text-purple-700 dark:text-purple-300 transition-colors"
              >
                {poolReady ? (
                  <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
                ) : (
                  <Lock className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <span>Take {nextLevel} Placement Test</span>
              </button>
            )}
          </div>
        )}

        {nextLevel && placementStatus && placementEnabled && !poolReady && (
          <p className="mt-2.5 text-xs text-muted-foreground">
            {nextLevel} placement question bank: {poolCount} / {minPool} questions imported (admin CLI setup required).
          </p>
        )}
      </section>

      <LevelPlacementModal
        isOpen={placementOpen}
        targetLevel={nextLevel || 'N4'}
        onClose={() => setPlacementOpen(false)}
        onPassed={handlePlacementPassed}
      />
    </>
  );
}
