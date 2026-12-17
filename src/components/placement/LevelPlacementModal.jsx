import React, { useEffect, useState } from 'react';
import { X, GraduationCap, CheckCircle2, AlertCircle, Loader2, ChevronRight, ChevronLeft } from 'lucide-react';
import { useI18n } from '../../i18n';
import { startPlacementAttempt, submitPlacementAttempt } from '../../api/users';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';

export default function LevelPlacementModal({
  isOpen,
  targetLevel,
  onClose = /** @type {any} */ (undefined),
  onPassed = /** @type {any} */ (undefined),
}) {
  const { t } = useI18n();
  const { refreshProfile } = useAuthStore();
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!isOpen || !targetLevel) return;
    let active = true;
    setLoading(true);
    setErrorInfo(null);
    setAttempt(null);
    setResult(null);
    setCurrentIndex(0);
    setAnswers([]);

    startPlacementAttempt(targetLevel)
      .then((data) => {
        if (!active) return;
        setAttempt(data);
        setAnswers(new Array(data.questions.length).fill(null));
      })
      .catch((err) => {
        if (!active) return;
        setErrorInfo({
          code: err?.code || 'PLACEMENT_ERROR',
          message: err?.message || 'Unable to start placement test right now.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, targetLevel]);

  if (!isOpen || !targetLevel) return null;

  const currentQuestion = attempt?.questions?.[currentIndex] || null;
  const allAnswered = answers.length > 0 && answers.every((a) => Number.isInteger(a) && a >= 0);

  const handleSelectOption = (optionIdx) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIndex] = optionIdx;
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!attempt || !allAnswered || submitting) return;
    setSubmitting(true);
    setErrorInfo(null);
    try {
      const graded = await submitPlacementAttempt(attempt.attemptId, answers);
      setResult(graded);
      if (graded.passed) {
        if (graded.studyLevel) {
          updateSettings?.({ jlptLevel: graded.studyLevel });
        }
        onPassed?.(graded);
        void refreshProfile?.().catch(() => {});
      }
    } catch (err) {
      setErrorInfo({
        code: err?.code || 'PLACEMENT_SUBMIT_ERROR',
        message: err?.message || 'Could not grade your placement attempt.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="placement-modal-title"
    >
      <div className="w-full max-w-xl rounded-3xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 id="placement-modal-title" className="text-base font-bold text-white">
                {t('placement.title', `JLPT ${targetLevel} Placement Test`)}
              </h2>
              <p className="text-xs text-white/85">
                {attempt
                  ? `${t('placement.pass_requirement', 'Pass Requirement')}: ${attempt.passScore}/${attempt.totalQuestions}`
                  : t('placement.server_graded_badge', 'Server-verified qualification')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/35 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {loading && (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
              <span className="text-sm">Loading placement questions...</span>
            </div>
          )}

          {!loading && errorInfo && !attempt && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-foreground">
                  {errorInfo.code === 'PLACEMENT_POOL_INSUFFICIENT'
                    ? t('placement.pool_insufficient', 'This placement test is being prepared and is not ready yet.')
                    : errorInfo.code === 'PLACEMENT_DISABLED'
                      ? t('placement.disabled', 'Placement testing is currently disabled.')
                      : errorInfo.message}
                </p>
              </div>
            </div>
          )}

          {!loading && attempt && !result && currentQuestion && (
            <div className="space-y-4">
              {errorInfo && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  {errorInfo.message}
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="uppercase tracking-wider font-semibold">{currentQuestion.category}</span>
                <span>
                  {t('placement.question_step', 'Question')} {currentIndex + 1} / {attempt.questions.length}
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-lg font-bold text-foreground">{currentQuestion.question}</p>
                {currentQuestion.questionRomaji && (
                  <p className="text-xs text-muted-foreground">{currentQuestion.questionRomaji}</p>
                )}
              </div>

              <div className="space-y-2">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = answers[currentIndex] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium transition-all ${
                        selected
                          ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/30 text-purple-900 dark:text-purple-100'
                          : 'border-border hover:border-purple-400/60 hover:bg-muted/40 text-foreground'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  result.passed
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                }`}
              >
                {result.passed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {result.passed
                      ? t('placement.congrats', 'Congratulations!')
                      : `Score: ${result.score} / ${result.totalQuestions}`}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {result.passed
                      ? `${t('placement.congrats_desc', 'You passed the qualification test!')} (${result.score}/${result.totalQuestions})`
                      : `You needed ${result.passScore}/${result.totalQuestions} to unlock ${result.targetLevel}.`}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-muted/40 border-t border-border flex items-center justify-between gap-2">
          {attempt && !result ? (
            <>
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-border bg-surface hover:bg-muted disabled:opacity-40 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>

              {currentIndex < attempt.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(attempt.questions.length - 1, i + 1))}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white inline-flex items-center gap-1"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!allAnswered || submitting}
                  onClick={handleSubmit}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {t('placement.submit', 'Submit Test')}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="ml-auto px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition-colors"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
