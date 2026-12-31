import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { t } from '../../i18n';
import type { MockExamMode } from '../../api/contracts/api-contracts';

interface SectionTimerBarProps {
  mode: MockExamMode;
  sectionIndex: number;
  totalSections: number;
  sectionTitleEn: string;
  sectionTitleJa: string;
  sectionDeadlineAt: string | null;
  sectionStartedAt: string;
  onExpire?: () => void;
  onElapsedChange?: (elapsedMs: number) => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SectionTimerBar({
  mode,
  sectionIndex,
  totalSections,
  sectionTitleEn,
  sectionTitleJa,
  sectionDeadlineAt,
  sectionStartedAt,
  onExpire,
  onElapsedChange,
}: SectionTimerBarProps) {
  const expiredFiredRef = useRef(false);
  const [tickMs, setTickMs] = useState(() => Date.now());

  useEffect(() => {
    expiredFiredRef.current = false;
    setTickMs(Date.now());
    const id = window.setInterval(() => setTickMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [sectionDeadlineAt, sectionStartedAt, sectionIndex]);

  const startedMs = new Date(sectionStartedAt).getTime();
  const elapsedMs = Math.max(0, tickMs - (Number.isFinite(startedMs) ? startedMs : tickMs));
  const deadlineMs = sectionDeadlineAt ? new Date(sectionDeadlineAt).getTime() : null;
  const remainingSec = deadlineMs ? Math.max(0, Math.ceil((deadlineMs - tickMs) / 1000)) : null;

  useEffect(() => {
    onElapsedChange?.(elapsedMs);
  }, [elapsedMs, onElapsedChange]);

  useEffect(() => {
    if (mode === 'official' && remainingSec === 0 && !expiredFiredRef.current) {
      expiredFiredRef.current = true;
      onExpire?.();
    }
  }, [mode, remainingSec, onExpire]);

  const lowTime = remainingSec !== null && remainingSec <= 120;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-red-600 dark:text-red-400">
          {t('mockExam.sectionProgress', 'Section')} {sectionIndex + 1} / {totalSections} · {sectionTitleJa}
        </div>
        <div className="text-base font-bold text-slate-900 dark:text-white">{sectionTitleEn}</div>
      </div>

      <div
        className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 font-mono text-sm font-bold ${
          lowTime
            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
            : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
        }`}
      >
        <Clock className="h-4 w-4" />
        <span>
          {mode === 'official' && remainingSec !== null
            ? `${t('mockExam.timeLeft', 'Time Left')}: ${formatClock(remainingSec)}`
            : `${t('mockExam.elapsed', 'Elapsed')}: ${formatClock(Math.floor(elapsedMs / 1000))}`}
        </span>
      </div>
    </div>
  );
}
export default SectionTimerBar;
