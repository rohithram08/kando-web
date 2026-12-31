import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, ArrowRight, RotateCcw, Clock } from 'lucide-react';
import { t } from '../../i18n';
import type { MockExamResultDto } from '../../api/contracts/api-contracts';
import ExamRubyText from './ExamRubyText';
import ExamCertificate from './ExamCertificate';

interface ExamScoreReportProps {
  result: MockExamResultDto;
  onBackToLobby: () => void;
}

function formatDurationMinSec(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function ExamScoreReport({ result, onBackToLobby }: ExamScoreReportProps) {
  const { report, certificate, questionReview } = result;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {t('mockExam.unofficialBadge', 'UNOFFICIAL ESTIMATE')} · {report.level}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {t('mockExam.reportTitle', 'Nihongo Master Mock Exam — Score Report')}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{report.paperTitle}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{report.officialNotice}</p>
          </div>

          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold ${
                report.passed
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              }`}
            >
              {report.passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {report.passed
                ? t('mockExam.passedBadge', 'PASSED')
                : t('mockExam.notPassedBadge', 'NOT YET PASSED')}
            </span>
            <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {report.scaledTotal} <span className="text-base font-normal text-slate-500">/ {report.scaledMax}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t('mockExam.estimatedScore', 'Estimated Score')} (min {report.passScoreMin})
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              {formatDurationMinSec(report.totalElapsedMs)}
            </div>
          </div>
        </div>

        {/* Section Scores Grid */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {t('mockExam.langReadCombined', 'Vocabulary, Grammar & Reading')}
              </span>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                {report.sectionScores.langAndReadingCombined.scaledScore} / {report.sectionScores.langAndReadingCombined.scaledMax}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('mockExam.minimumRequired', 'Minimum required')}: {report.sectionScores.langAndReadingCombined.minRequired} ·
              Vocab {report.sectionScores.vocabulary.rawCorrect}/{report.sectionScores.vocabulary.rawTotal} ({report.sectionScores.vocabulary.accuracyPct}%) ·
              Grammar & Reading {report.sectionScores.grammar_reading.rawCorrect}/{report.sectionScores.grammar_reading.rawTotal} ({report.sectionScores.grammar_reading.accuracyPct}%)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {t('mockExam.listeningScore', 'Listening Comprehension')}
              </span>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                {report.sectionScores.listening.scaledScore} / {report.sectionScores.listening.scaledMax}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('mockExam.minimumRequired', 'Minimum required')}: {report.sectionScores.listening.minRequired} ·
              Raw {report.sectionScores.listening.rawCorrect}/{report.sectionScores.listening.rawTotal}
            </div>
          </div>
        </div>

        {/* Sub-area Diagnostic Table */}
        <div className="mt-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {t('mockExam.diagnosticBreakdown', 'Diagnostic Sub-Area Breakdown')}
          </h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {report.subAreaBands.map((item) => (
              <div
                key={item.subArea}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-700"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.correct}/{item.total} ({item.accuracyPct}%)
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    item.band === 'A'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : item.band === 'B'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {item.band}
                </span>
              </div>
            ))}
          </div>
        </div>

        {report.weakAreaLinks.length > 0 && (
          <div className="mt-5 rounded-xl bg-amber-50 p-4 dark:bg-amber-950/30">
            <div className="text-sm font-bold text-amber-900 dark:text-amber-200">
              {t('mockExam.recommendedStudy', 'Recommended Focus Areas')}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {report.weakAreaLinks.map((w) => (
                <Link
                  key={w.subArea}
                  to={w.route}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm hover:bg-amber-100 dark:bg-slate-900 dark:text-amber-200"
                >
                  <span>{w.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {certificate && <ExamCertificate certificate={certificate} />}

      {report.mode === 'official' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {t(
            'mockExam.officialNoKeyNotice',
            'Official Exam Mode keeps question items and answer keys private; use Practice Mode for full question-by-question explanations.',
          )}
        </div>
      )}

      {report.mode === 'practice' && questionReview && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('mockExam.practiceReviewTitle', 'Practice Question-by-Question Review')}
          </h2>
          <div className="mt-4 space-y-4">
            {questionReview.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-4 ${
                  item.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/20'
                    : 'border-rose-200 bg-rose-50/40 dark:border-rose-800/60 dark:bg-rose-950/20'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-500">
                    {item.sectionKey.toUpperCase()} · 問題{item.mondaiNo} #{item.questionOrder}
                  </span>
                  <span className={item.isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
                    {item.isCorrect ? '✓ Correct' : '✗ Incorrect'}
                  </span>
                </div>
                <div className="mt-2 text-base font-medium text-slate-900 dark:text-white">
                  <ExamRubyText text={item.promptRuby} />
                </div>
                <div className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                  {item.options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-3 py-1.5 ${
                        idx === item.correctAnswerIndex
                          ? 'bg-emerald-100 font-semibold text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100'
                          : idx === item.userAnswerIndex
                            ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-100'
                            : 'bg-white/70 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300'
                      }`}
                    >
                      {idx + 1}. <ExamRubyText text={opt} />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">{item.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('mockExam.voiceCredit', 'Listening audio powered by VOICEVOX Nemo.')}{' '}
          <Link to="/credits" className="underline hover:text-slate-800 dark:hover:text-white">
            Credits &amp; Licences
          </Link>
        </p>
        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
        >
          <RotateCcw className="h-4 w-4" />
          {t('mockExam.backToLobby', 'Back to Exam Lobby')}
        </button>
      </div>
    </div>
  );
}
export default ExamScoreReport;
