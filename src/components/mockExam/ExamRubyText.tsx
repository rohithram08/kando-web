import React from 'react';

interface ExamRubyTextProps {
  text: string;
  className?: string;
}

/**
 * Renders JLPT-authentic exam text supporting inline `{漢字|かな}` furigana annotations
 * and `[[target]]` double-underlined focus spans.
 * Note: Unlike casual study furigana, official exam furigana (`{漢字|かな}`) stays visible
 * regardless of the learner's study furigana toggle, while Vocab 問題1/2 omit `{|}` intentionally.
 */
export function ExamRubyText({ text, className = '' }: ExamRubyTextProps) {
  if (!text) return null;

  const segments: React.ReactNode[] = [];
  const tokenRe = /(\[\[[^\]]+\]\]|\{[^|{}]+\|[^|{}]+\})/g;
  let lastIndex = 0;
  let keyCounter = 0;

  for (const match of text.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push(
        <React.Fragment key={`t-${keyCounter++}`}>{text.slice(lastIndex, idx)}</React.Fragment>,
      );
    }

    const token = match[0];
    if (token.startsWith('[[')) {
      const inner = token.slice(2, -2);
      segments.push(
        <span
          key={`u-${keyCounter++}`}
          className="border-b-2 border-double border-current px-0.5 font-semibold"
        >
          {inner}
        </span>,
      );
    } else {
      const barIdx = token.indexOf('|');
      const base = token.slice(1, barIdx);
      const reading = token.slice(barIdx + 1, -1);
      segments.push(
        <ruby key={`r-${keyCounter++}`} className="mx-0.5">
          {base}
          <rp>(</rp>
          <rt className="text-[0.58em] font-normal tracking-normal text-slate-600 dark:text-slate-300 select-none">
            {reading}
          </rt>
          <rp>)</rp>
        </ruby>,
      );
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    segments.push(<React.Fragment key={`t-${keyCounter++}`}>{text.slice(lastIndex)}</React.Fragment>);
  }

  return <span className={`whitespace-pre-line leading-relaxed ${className}`}>{segments}</span>;
}
export default ExamRubyText;
