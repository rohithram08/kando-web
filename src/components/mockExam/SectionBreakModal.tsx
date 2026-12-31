import { ArrowRight, Volume2 } from 'lucide-react';
import { t } from '../../i18n';
import type { MockSectionKey } from '../../api/contracts/api-contracts';

interface SectionBreakModalProps {
  nextSectionKey: MockSectionKey;
  nextSectionTitleEn: string;
  nextSectionTitleJa: string;
  nextDurationMinutes: number;
  timed: boolean;
  onConfirm: () => void;
}

export function SectionBreakModal({
  nextSectionKey,
  nextSectionTitleEn,
  nextSectionTitleJa,
  nextDurationMinutes,
  timed,
  onConfirm,
}: SectionBreakModalProps) {
  const isListening = nextSectionKey === 'listening';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
          {t('mockExam.title', 'Nihongo Master Mock Exam')}
        </div>
        <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
          {t('mockExam.confirmNextTitle', 'Confirm Next Exam Section')}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {t('mockExam.confirmNextBody', 'You have submitted this section. Ready to begin the next timed section?')}
        </p>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="text-xs text-slate-500 dark:text-slate-400">{nextSectionTitleJa}</div>
          <div className="text-lg font-bold text-slate-900 dark:text-white">{nextSectionTitleEn}</div>
          {timed && (
            <div className="mt-1 text-sm font-medium text-red-600 dark:text-red-400">
              {nextDurationMinutes} min timer starts on confirmation
            </div>
          )}
        </div>

        {isListening && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <Volume2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t(
                'mockExam.confirmListeningHint',
                'Clicking below unlocks sequential Listening audio playback for the listening booklet.',
              )}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onConfirm}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
        >
          <span>{t('mockExam.confirmAndStart', 'Confirm & Start Next Section')}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
export default SectionBreakModal;
