import { useRef } from 'react';
import { Award, Download, Printer } from 'lucide-react';
import { t } from '../../i18n';
import type { MockExamResultDto } from '../../api/contracts/api-contracts';

interface ExamCertificateProps {
  certificate: NonNullable<MockExamResultDto['certificate']>;
}

export function ExamCertificate({ certificate }: ExamCertificateProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 10;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(46, 46, canvas.width - 92, canvas.height - 92);

    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NIHONGO MASTER MOCK EXAM — UNOFFICIAL ASSESSMENT', 600, 125);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px serif';
    ctx.fillText('Certificate of Completion', 600, 200);

    ctx.fillStyle = '#475569';
    ctx.font = '24px sans-serif';
    ctx.fillText('This acknowledges that', 600, 280);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 54px serif';
    ctx.fillText(certificate.learnerName, 600, 360);

    ctx.fillStyle = '#334155';
    ctx.font = '26px sans-serif';
    ctx.fillText(
      `passed the JLPT ${certificate.level}-format Nihongo Master Mock Exam`,
      600,
      440,
    );

    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(
      `Estimated Score: ${certificate.estimatedScore} / ${certificate.maxScore}`,
      600,
      515,
    );

    ctx.fillStyle = '#64748b';
    ctx.font = '18px monospace';
    ctx.fillText(
      `Code: ${certificate.certificateCode} · Issued ${certificate.issuedAt.slice(0, 10)}`,
      600,
      625,
    );
    ctx.font = '16px sans-serif';
    ctx.fillText(
      `Unofficial study credential (not an official JEES/JLPT certificate). Audio: ${certificate.audioCredit}.`,
      600,
      680,
    );

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${certificate.certificateCode}.png`;
    a.click();
  };

  return (
    <div
      ref={cardRef}
      className="rounded-2xl border-4 border-double border-amber-500 bg-gradient-to-br from-amber-50 via-white to-rose-50 p-6 text-center shadow-lg dark:border-amber-600 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/30"
    >
      <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
        <Award className="h-4 w-4" />
        {t('mockExam.unofficialBadge', 'UNOFFICIAL ESTIMATE')}
      </div>
      <h3 className="mt-3 font-serif text-2xl font-bold text-slate-900 dark:text-white">
        {t('mockExam.certificateTitle', 'Certificate of Achievement (Unofficial)')}
      </h3>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        Nihongo Master Mock Exam · JLPT {certificate.level} Format
      </p>
      <div className="mt-4 text-3xl font-bold text-slate-900 dark:text-white">{certificate.learnerName}</div>
      <div className="mt-2 text-lg font-bold text-red-700 dark:text-red-400">
        {t('mockExam.estimatedScore', 'Estimated Score')}: {certificate.estimatedScore} / {certificate.maxScore}
      </div>
      <div className="mt-3 font-mono text-xs text-slate-500 dark:text-slate-400">
        {certificate.certificateCode} · {certificate.issuedAt.slice(0, 10)} · Audio: {certificate.audioCredit}
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-3 print:hidden">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
        >
          <Download className="h-4 w-4" />
          {t('mockExam.downloadCertificate', 'Download PNG Certificate')}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Printer className="h-4 w-4" />
          {t('mockExam.printCertificate', 'Print / Save PDF')}
        </button>
      </div>
    </div>
  );
}
export default ExamCertificate;
