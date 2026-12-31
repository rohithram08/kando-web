import { useEffect, useRef, useState } from 'react';
import { Volume2, Play, RotateCcw, AlertTriangle, Loader2 } from 'lucide-react';
import { t } from '../../i18n';
import { fetchSignedMockAudioBlobUrl } from '../../api/mockExams';
import type { MockExamMode } from '../../api/contracts/api-contracts';

interface ListeningAutoPlayerProps {
  questionId: string;
  audioUrl: string | null;
  answerPauseSec: number;
  mode: MockExamMode;
  autoAdvance: boolean;
  onTrackFinishedAndGapElapsed: () => void;
}

export function ListeningAutoPlayer({
  questionId,
  audioUrl,
  answerPauseSec,
  mode,
  autoAdvance,
  onTrackFinishedAndGapElapsed,
}: ListeningAutoPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const gapTimerRef = useRef<number | null>(null);
  const onAdvanceRef = useRef(onTrackFinishedAndGapElapsed);
  onAdvanceRef.current = onTrackFinishedAndGapElapsed;

  const [phase, setPhase] = useState<'loading' | 'playing' | 'needs_tap' | 'answering' | 'error'>('loading');
  const [gapLeft, setGapLeft] = useState(answerPauseSec);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const audioEl = audioRef.current;
    setPhase('loading');
    setGapLeft(answerPauseSec);
    if (gapTimerRef.current) {
      window.clearInterval(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    if (!audioUrl) {
      setPhase('error');
      return;
    }

    fetchSignedMockAudioBlobUrl(audioUrl)
      .then((objUrl) => {
        if (cancelled) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        blobUrlRef.current = objUrl;
        const el = audioRef.current;
        if (!el) return;
        el.src = objUrl;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!cancelled) setPhase('playing');
          }).catch(() => {
            if (!cancelled) setPhase('needs_tap');
          });
        } else {
          setPhase('playing');
        }
      })
      .catch(() => {
        if (!cancelled) setPhase('error');
      });

    return () => {
      cancelled = true;
      if (gapTimerRef.current) {
        window.clearInterval(gapTimerRef.current);
        gapTimerRef.current = null;
      }
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [questionId, audioUrl, answerPauseSec, reloadNonce]);

  const handleEnded = () => {
    if (mode !== 'official' || !autoAdvance) {
      setPhase('answering');
      setGapLeft(0);
      return;
    }
    setPhase('answering');
    setGapLeft(answerPauseSec);
    const startAt = Date.now();
    gapTimerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startAt) / 1000);
      const left = Math.max(0, answerPauseSec - elapsed);
      setGapLeft(left);
      if (left <= 0) {
        if (gapTimerRef.current) {
          window.clearInterval(gapTimerRef.current);
          gapTimerRef.current = null;
        }
        onAdvanceRef.current();
      }
    }, 250);
  };

  const handleManualPlay = () => {
    const el = audioRef.current;
    if (!el || !blobUrlRef.current) return;
    if (gapTimerRef.current) {
      window.clearInterval(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    el.currentTime = 0;
    void el.play().then(() => setPhase('playing')).catch(() => setPhase('needs_tap'));
  };

  return (
    <div className="mb-4 rounded-xl border border-cyan-200 bg-cyan-50/70 p-4 dark:border-cyan-800/70 dark:bg-cyan-950/30">
      <audio ref={audioRef} onEnded={handleEnded} className="hidden" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-cyan-900 dark:text-cyan-100">
          {phase === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
          {phase !== 'loading' && <Volume2 className="h-4 w-4" />}
          <span>
            {phase === 'loading' && t('common.loading', 'Loading...')}
            {phase === 'playing' && t('mockExam.listeningAutoStatus', 'Exam Audio Playing Automatically')}
            {phase === 'needs_tap' && t('mockExam.listeningTapToStart', 'Play Question Audio')}
            {phase === 'answering' &&
              (mode === 'official'
                ? `${t('mockExam.listeningAnswerGap', 'Answer Time Remaining')}: ${gapLeft}s`
                : t('mockExam.listeningReplayPractice', 'Replay Audio (Practice Mode)'))}
            {phase === 'error' && t('mockExam.audioLoadError', 'Could not load audio track.')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {phase === 'needs_tap' && (
            <button
              type="button"
              onClick={handleManualPlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
            >
              <Play className="h-3.5 w-3.5" />
              {t('mockExam.listeningTapToStart', 'Play Question Audio')}
            </button>
          )}
          {mode === 'practice' && (phase === 'answering' || phase === 'playing') && (
            <button
              type="button"
              onClick={handleManualPlay}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-50 dark:border-cyan-700 dark:bg-slate-900 dark:text-cyan-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('mockExam.listeningReplayPractice', 'Replay Audio (Practice Mode)')}
            </button>
          )}
          {phase === 'error' && (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {t('mockExam.retryAudio', 'Retry Audio')}
            </button>
          )}
        </div>
      </div>

      {mode === 'official' && (
        <p className="mt-2 text-xs text-cyan-800/80 dark:text-cyan-200/80">
          {t('mockExam.listeningLockedOfficial', 'Official Mode plays each listening item once automatically like the real exam.')}
        </p>
      )}
    </div>
  );
}
export default ListeningAutoPlayer;
