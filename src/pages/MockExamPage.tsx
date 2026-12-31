import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, ClipboardCheck, Lock, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { t } from '../i18n';
import {
  abandonMockAttemptApi,
  fetchActiveMockSectionApi,
  fetchMockExamOverview,
  fetchMockExamResultApi,
  startMockExamAttemptApi,
  submitMockSectionApi,
  type ActiveMockSectionResponse,
  type MockExamOverviewResponse,
} from '../api/mockExams';
import type { JlptLevel, MockExamResultDto } from '../api/contracts/api-contracts';
import ExamRubyText from '../components/mockExam/ExamRubyText';
import MockExamIllustration from '../components/mockExam/MockExamIllustration';
import SectionTimerBar from '../components/mockExam/SectionTimerBar';
import SectionBreakModal from '../components/mockExam/SectionBreakModal';
import ListeningAutoPlayer from '../components/mockExam/ListeningAutoPlayer';
import ExamScoreReport from '../components/mockExam/ExamScoreReport';

export default function MockExamPage() {
  const [overview, setOverview] = useState<MockExamOverviewResponse | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel>('N5');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<ActiveMockSectionResponse | null>(null);
  const [pendingNextSection, setPendingNextSection] = useState<ActiveMockSectionResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [elapsedMs, setElapsedMs] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Listening sequential focus index (one active question audio at a time)
  const [listeningCursor, setListeningCursor] = useState(0);
  const [result, setResult] = useState<MockExamResultDto | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchMockExamOverview();
      setOverview(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load mock exams');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleStart = async (level: JlptLevel, mode: 'official' | 'practice', paperNumber?: number) => {
    setErrorMsg(null);
    try {
      const sectionData = await startMockExamAttemptApi({ level, mode, paperNumber });
      setAnswers({});
      setElapsedMs(0);
      setListeningCursor(0);
      setResult(null);
      setPendingNextSection(null);
      setActiveSection(sectionData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start attempt');
    }
  };

  const handleResume = async (attemptId: string) => {
    setErrorMsg(null);
    try {
      const sec = await fetchActiveMockSectionApi(attemptId);
      setAnswers({});
      setElapsedMs(0);
      setListeningCursor(0);
      setResult(null);
      setPendingNextSection(null);
      setActiveSection(sec);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resume active attempt');
    }
  };

  const handleAbandon = async (attemptId: string) => {
    setErrorMsg(null);
    try {
      await abandonMockAttemptApi(attemptId);
      setActiveSection(null);
      setPendingNextSection(null);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not abandon attempt');
    }
  };

  const handleSubmitSection = useCallback(async () => {
    if (!activeSection || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await submitMockSectionApi(activeSection.attemptId, activeSection.sectionKey, {
        answers,
        elapsedMs,
      });
      if (!res.completed) {
        setPendingNextSection(res.nextSection);
      } else {
        setActiveSection(null);
        setPendingNextSection(null);
        setResult(res.result);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit section');
    } finally {
      setSubmitting(false);
    }
  }, [activeSection, answers, elapsedMs, submitting]);

  const handleConfirmNextSection = () => {
    if (!pendingNextSection) return;
    setAnswers({});
    setElapsedMs(0);
    setListeningCursor(0);
    setActiveSection(pendingNextSection);
    setPendingNextSection(null);
  };

  const handleViewResult = async (attemptId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetchMockExamResultApi(attemptId);
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load score report');
    }
  };

  if (loading && !overview) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-center text-sm text-slate-500">
        {t('common.loading', 'Loading...')}
      </div>
    );
  }

  if (result) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <ExamScoreReport
          result={result}
          onBackToLobby={() => {
            setResult(null);
            void loadOverview();
          }}
        />
      </div>
    );
  }

  if (activeSection) {
    const isListening = activeSection.sectionKey === 'listening';
    const currentQuestions = isListening
      ? [activeSection.questions[listeningCursor]].filter(Boolean)
      : activeSection.questions;

    return (
      <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <SectionTimerBar
          mode={activeSection.mode}
          sectionIndex={activeSection.currentSectionIndex}
          totalSections={3}
          sectionTitleEn={activeSection.sectionTitleEn}
          sectionTitleJa={activeSection.sectionTitleJa}
          sectionDeadlineAt={activeSection.sectionDeadlineAt}
          sectionStartedAt={activeSection.sectionStartedAt}
          onElapsedChange={setElapsedMs}
          onExpire={handleSubmitSection}
        />

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {isListening && activeSection.questions.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Track {listeningCursor + 1} / {activeSection.questions.length}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeSection.questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  disabled={activeSection.mode === 'official' && idx !== listeningCursor}
                  onClick={() => setListeningCursor(idx)}
                  className={`h-7 w-7 rounded-md font-bold transition ${
                    idx === listeningCursor
                      ? 'bg-red-600 text-white'
                      : answers[q.id] !== undefined && answers[q.id] !== null
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                        : 'bg-slate-100 text-slate-600 disabled:opacity-45 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          {currentQuestions.map((q, idx) => {
            const prevPassageId = idx > 0 ? currentQuestions[idx - 1].passageId : null;
            const showPassage = Boolean(q.passageRuby && q.passageId !== prevPassageId);

            return (
              <div key={q.id} className="space-y-3">
                {showPassage && (
                  <div className="rounded-2xl border border-slate-300 bg-amber-50/40 p-5 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                    {q.passageRuby?.startsWith('[FLYER]') ? (
                      <MockExamIllustration illustrationKey={q.illustrationKey} passageRuby={q.passageRuby} />
                    ) : (
                      <ExamRubyText text={q.passageRuby || ''} />
                    )}
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>
                      問題{q.mondaiNo} · Q{q.questionOrder}
                    </span>
                  </div>

                  {isListening && (
                    <ListeningAutoPlayer
                      questionId={q.id}
                      audioUrl={q.audioUrl}
                      answerPauseSec={q.answerPauseSec}
                      mode={activeSection.mode}
                      autoAdvance={activeSection.mode === 'official'}
                      onTrackFinishedAndGapElapsed={() => {
                        if (listeningCursor < activeSection.questions.length - 1) {
                          setListeningCursor((c) => c + 1);
                        } else {
                          void handleSubmitSection();
                        }
                      }}
                    />
                  )}

                  {!q.passageRuby?.startsWith('[FLYER]') && (
                    <MockExamIllustration illustrationKey={q.illustrationKey} />
                  )}

                  <div className="text-base font-medium text-slate-900 dark:text-white">
                    <ExamRubyText text={q.promptRuby} />
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const chosen = answers[q.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                            chosen
                              ? 'border-red-600 bg-red-50 font-semibold text-red-900 dark:border-red-500 dark:bg-red-950/50 dark:text-red-100'
                              : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                              chosen
                                ? 'border-red-600 bg-red-600 text-white'
                                : 'border-slate-400 text-slate-600 dark:border-slate-500 dark:text-slate-300'
                            }`}
                          >
                            {optIdx + 1}
                          </span>
                          <ExamRubyText text={opt} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => handleAbandon(activeSection.attemptId)}
            className="text-xs font-semibold text-slate-500 underline hover:text-red-600"
          >
            {t('mockExam.abandonAttempt', 'Abandon Attempt')}
          </button>

          <div className="flex items-center gap-3">
            {isListening && activeSection.mode === 'practice' && listeningCursor < activeSection.questions.length - 1 && (
              <button
                type="button"
                onClick={() => setListeningCursor((c) => Math.min(activeSection.questions.length - 1, c + 1))}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {t('common.next', 'Next')} Track
              </button>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitSection}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {activeSection.currentSectionIndex < 2
                ? t('mockExam.submitSection', 'Submit Section & Continue')
                : t('mockExam.finishExam', 'Submit Listening & View Results')}
            </button>
          </div>
        </div>

        {pendingNextSection && (
          <SectionBreakModal
            nextSectionKey={pendingNextSection.sectionKey}
            nextSectionTitleEn={pendingNextSection.sectionTitleEn}
            nextSectionTitleJa={pendingNextSection.sectionTitleJa}
            nextDurationMinutes={Math.round(pendingNextSection.durationSec / 60)}
            timed={pendingNextSection.mode === 'official'}
            onConfirm={handleConfirmNextSection}
          />
        )}
      </div>
    );
  }

  const activeLvlData = overview?.levels.find((l) => l.level === selectedLevel) ?? overview?.levels[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              <ClipboardCheck className="h-3.5 w-3.5" />
              JLPT N5–N1
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {t('mockExam.title', 'Nihongo Master Mock Exam')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t('mockExam.subtitle', 'Timed JLPT-style mock papers & disjoint practice drills with automated listening')}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {overview?.officialDisclaimer || t('mockExam.disclaimer', 'Unofficial assessment')}
            </p>
          </div>
        </div>

        {/* Level Selector Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(overview?.levels ?? []).map((lvl) => (
            <button
              key={lvl.level}
              type="button"
              onClick={() => setSelectedLevel(lvl.level)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                selectedLevel === lvl.level
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{lvl.level}</span>
              {!lvl.levelUnlocked && <Lock className="h-3.5 w-3.5 opacity-70" />}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {overview?.activeAttempt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
          <div>
            <div className="text-sm font-bold text-amber-950 dark:text-amber-100">
              Active {overview.activeAttempt.level} {overview.activeAttempt.mode} attempt ({overview.activeAttempt.sectionTitleEn})
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleResume(overview.activeAttempt!.attemptId)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <Play className="h-4 w-4" />
              {t('mockExam.resumeActive', 'Resume Active Attempt')}
            </button>
            <button
              type="button"
              onClick={() => handleAbandon(overview.activeAttempt!.attemptId)}
              className="rounded-xl border border-amber-400 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
            >
              {t('mockExam.abandonAttempt', 'Abandon Attempt')}
            </button>
          </div>
        </div>
      )}

      {activeLvlData && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Official Exam Mode Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <Award className="h-5 w-5" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t('mockExam.officialMode', 'Official Exam Mode')} · {activeLvlData.level}
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {t(
                'mockExam.officialDesc',
                'Individually timed sections with confirmation breaks, locked audio progression, summary diagnostics & pass certificate.',
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
              {activeLvlData.sections.map((s) => (
                <span key={s.key} className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                  {s.titleJa}: {Math.round(s.durationSec / 60)}m
                </span>
              ))}
            </div>

            {!activeLvlData.levelUnlocked && (
              <div className="mt-4 rounded-xl bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {t(
                  'mockExam.levelLocked',
                  'Unlock this study level in Progression/Placement to take Official Papers. Practice Mode is open.',
                )}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {activeLvlData.officialPapers.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {t('mockExam.noPaperYet', 'Papers for this level are coming in an upcoming milestone.')}
                </p>
              ) : (
                activeLvlData.officialPapers.map((p) => (
                  <div
                    key={p.paperId}
                    className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{p.title}</div>
                        <div className="text-xs text-slate-500">
                          {p.questionCount} Qs · {p.totalMinutes} min
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!activeLvlData.levelUnlocked || Boolean(p.cooldownRetryAt)}
                        onClick={() => handleStart(activeLvlData.level, 'official', p.paperNumber)}
                        className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t('mockExam.startOfficial', 'Begin Official Exam')}
                      </button>
                    </div>
                    {p.cooldownRetryAt && (
                      <div className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                        {t('mockExam.cooldownLocked', 'Retake available after cooldown')}: {p.cooldownRetryAt.slice(0, 10)}
                      </div>
                    )}
                    {p.latestSummary && (
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                        <span>
                          Last score: <strong>{p.latestSummary.scaledTotal}/180</strong> ({p.latestSummary.passed ? 'Passed' : 'Not passed'})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleViewResult(p.latestSummary!.attemptId)}
                          className="font-semibold text-red-600 underline dark:text-red-400"
                        >
                          View Report
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Practice Mode Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400">
              <BookOpen className="h-5 w-5" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {t('mockExam.practiceMode', 'Practice Mode')} · {activeLvlData.level}
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {t(
                'mockExam.practiceDesc',
                'Open for all levels. Untimed stopwatch, disjoint shuffled questions (max 3 views each), and full post-exam explanations.',
              )}
            </p>

            {activeLvlData.practicePool.available ? (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {activeLvlData.practicePool.remainingEligibleQuestions} / {activeLvlData.practicePool.totalQuestions}{' '}
                  {t('mockExam.poolRemaining', 'practice questions available')} (max {activeLvlData.practicePool.maxExposuresPerQuestion} views each)
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={activeLvlData.practicePool.remainingEligibleQuestions === 0}
                    onClick={() => handleStart(activeLvlData.level, 'practice')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t('mockExam.startPractice', 'Start Practice Drill')}
                  </button>
                  {activeLvlData.practicePool.latestAttemptId && (
                    <button
                      type="button"
                      onClick={() => handleViewResult(activeLvlData.practicePool.latestAttemptId!)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200"
                    >
                      Last Review
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                {t('mockExam.noPaperYet', 'Papers for this level are coming in an upcoming milestone.')}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-500 dark:text-slate-400">
        {t('mockExam.voiceCredit', 'Listening audio powered by VOICEVOX Nemo.')}{' '}
        <Link to="/credits" className="underline hover:text-slate-800 dark:hover:text-white">
          Credits &amp; Licences
        </Link>
      </div>
    </div>
  );
}
