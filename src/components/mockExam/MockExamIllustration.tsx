import React from 'react';
import ExamRubyText from './ExamRubyText';

interface MockExamIllustrationProps {
  illustrationKey?: string | null;
  passageRuby?: string | null;
}

function renderClockSvg(hhmm: string) {
  const digits = hhmm.replace(/\D/g, '');
  const h = Number(digits.slice(0, 2) || '9');
  const m = Number(digits.slice(2, 4) || '0');
  const label = `${h}:${String(m).padStart(2, '0')}`;
  const minAngle = m * 6;
  const hourAngle = ((h % 12) + m / 60) * 30;
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 mx-auto" role="img" aria-label={label}>
      <circle cx="40" cy="40" r="32" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="40" cy="40" r="2.2" fill="currentColor" />
      <line x1="40" y1="11" x2="40" y2="15" stroke="currentColor" strokeWidth="2" />
      <line x1="69" y1="40" x2="65" y2="40" stroke="currentColor" strokeWidth="2" />
      <line x1="40" y1="69" x2="40" y2="65" stroke="currentColor" strokeWidth="2" />
      <line x1="11" y1="40" x2="15" y2="40" stroke="currentColor" strokeWidth="2" />
      <line
        x1="40"
        y1="40"
        x2="40"
        y2="23"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 40 40)`}
      />
      <line
        x1="40"
        y1="40"
        x2="40"
        y2="16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 40 40)`}
      />
      <text x="40" y="77" textAnchor="middle" fontSize="9" fill="currentColor" fontWeight="600">
        {label}
      </text>
    </svg>
  );
}

function renderCalendarSvg(day: string) {
  const num = Number(day.replace(/\D/g, '') || '1');
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 mx-auto" role="img" aria-label={`${num}`}>
      <rect x="14" y="14" width="52" height="54" rx="4" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <rect x="14" y="14" width="52" height="14" fill="currentColor" opacity="0.14" />
      <line x1="26" y1="9" x2="26" y2="19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="54" y1="9" x2="54" y2="19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="14" y1="28" x2="66" y2="28" stroke="currentColor" strokeWidth="1.8" />
      <text x="40" y="54" textAnchor="middle" fontSize="22" fontWeight="700" fill="currentColor">
        {num}
      </text>
    </svg>
  );
}

function renderPictogram(token: string) {
  if (token.startsWith('clock_')) return renderClockSvg(token.slice(6));
  if (token.startsWith('cal_')) return renderCalendarSvg(token.slice(4));

  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 mx-auto" role="img" aria-label={token}>
      {token === 'bread' && (
        <>
          <path d="M16 42 C16 26, 64 26, 64 42 L60 58 H20 Z" {...common} />
          <line x1="28" y1="34" x2="34" y2="41" {...common} />
          <line x1="40" y1="32" x2="46" y2="40" {...common} />
          <line x1="51" y1="34" x2="56" y2="41" {...common} />
        </>
      )}
      {token === 'milk' && (
        <>
          <path d="M27 28 L33 16 H47 L53 28 V64 H27 Z" {...common} />
          <line x1="27" y1="28" x2="53" y2="28" {...common} />
          <rect x="33" y="37" width="14" height="14" {...common} />
        </>
      )}
      {token === 'apple' && (
        <>
          <path d="M40 24 C30 20, 19 30, 22 46 C24 58, 34 62, 40 58 C46 62, 56 58, 58 46 C61 30, 50 20, 40 24 Z" {...common} />
          <path d="M40 24 Q42 15 47 13" {...common} />
          <path d="M41 19 Q50 16 51 22 Q45 24 41 19 Z" {...common} />
        </>
      )}
      {token === 'banana' && (
        <path d="M20 52 C28 60, 52 54, 60 22 C54 34, 42 46, 20 52 Z" {...common} />
      )}
      {token === 'dictionary' && (
        <>
          <rect x="20" y="16" width="38" height="48" rx="3" {...common} />
          <line x1="28" y1="16" x2="28" y2="64" {...common} />
          <line x1="34" y1="30" x2="50" y2="30" {...common} />
          <line x1="34" y1="38" x2="48" y2="38" {...common} />
        </>
      )}
      {token === 'umbrella' && (
        <>
          <path d="M16 40 C18 22, 62 22, 64 40 Z" {...common} />
          <line x1="40" y1="18" x2="40" y2="58" {...common} />
          <path d="M40 58 C40 65, 32 65, 32 59" {...common} />
        </>
      )}
      {token === 'camera' && (
        <>
          <rect x="16" y="26" width="48" height="34" rx="4" {...common} />
          <path d="M30 26 L34 19 H46 L50 26" {...common} />
          <circle cx="40" cy="43" r="10" {...common} />
        </>
      )}
      {token === 'bag' && (
        <>
          <rect x="18" y="28" width="44" height="32" rx="4" {...common} />
          <path d="M31 28 V21 C31 17, 49 17, 49 21 V28" {...common} />
          <line x1="18" y1="40" x2="62" y2="40" {...common} />
        </>
      )}
      {token === 'car' && (
        <>
          <path d="M16 46 L22 30 H54 L62 46 H66 V55 H14 V46 Z" {...common} />
          <circle cx="26" cy="56" r="5" fill="currentColor" />
          <circle cx="54" cy="56" r="5" fill="currentColor" />
        </>
      )}
      {token === 'bicycle' && (
        <>
          <circle cx="22" cy="52" r="10" {...common} />
          <circle cx="58" cy="52" r="10" {...common} />
          <path d="M22 52 L36 32 H50 L58 52 M36 32 L40 52 H22" {...common} />
          <line x1="48" y1="27" x2="54" y2="27" {...common} />
        </>
      )}
      {token === 'train' && (
        <>
          <rect x="22" y="16" width="36" height="40" rx="5" {...common} />
          <rect x="28" y="24" width="24" height="14" {...common} />
          <circle cx="30" cy="48" r="2.5" fill="currentColor" />
          <circle cx="50" cy="48" r="2.5" fill="currentColor" />
          <line x1="26" y1="56" x2="20" y2="66" {...common} />
          <line x1="54" y1="56" x2="60" y2="66" {...common} />
        </>
      )}
      {token === 'walk' && (
        <>
          <circle cx="42" cy="18" r="5" {...common} />
          <path d="M40 24 L35 42 L26 62 M35 42 L48 48 L52 62 M28 36 L40 30 L52 36" {...common} />
        </>
      )}
      {token === 'desk' && (
        <>
          <rect x="14" y="28" width="52" height="8" {...common} />
          <line x1="19" y1="36" x2="19" y2="62" {...common} />
          <line x1="61" y1="36" x2="61" y2="62" {...common} />
        </>
      )}
      {token === 'chair' && (
        <>
          <path d="M28 18 V44 H52 M28 44 V62 M52 44 V62" {...common} />
        </>
      )}
      {token === 'window' && (
        <>
          <rect x="18" y="18" width="44" height="44" {...common} />
          <line x1="40" y1="18" x2="40" y2="62" {...common} />
          <line x1="18" y1="40" x2="62" y2="40" {...common} />
        </>
      )}
      {token === 'door' && (
        <>
          <rect x="24" y="14" width="32" height="52" {...common} />
          <circle cx="50" cy="41" r="2.2" fill="currentColor" />
        </>
      )}
      {token === 'hat' && (
        <>
          <path d="M22 44 C22 25, 58 25, 58 44" {...common} />
          <ellipse cx="40" cy="45" rx="26" ry="6" {...common} />
        </>
      )}
      {token === 'coat' && (
        <path d="M28 18 L14 34 L22 40 L26 34 V62 H54 V34 L58 40 L66 34 L52 18 L40 24 Z" {...common} />
      )}
      {token === 'book' && (
        <>
          <path d="M16 24 Q28 20 40 26 Q52 20 64 24 V58 Q52 54 40 60 Q28 54 16 58 Z" {...common} />
          <line x1="40" y1="26" x2="40" y2="60" {...common} />
        </>
      )}
      {token === 'pen' && (
        <>
          <path d="M22 58 L26 44 L54 16 L64 26 L36 54 Z" {...common} />
          <line x1="48" y1="22" x2="58" y2="32" {...common} />
        </>
      )}
      {token === 'cake' && (
        <>
          <path d="M18 38 H62 V58 H18 Z" {...common} />
          <path d="M18 38 L52 22 L62 38" {...common} />
          <circle cx="44" cy="24" r="3.5" fill="currentColor" />
        </>
      )}
      {(token === 'cup' || token === 'tea') && (
        <>
          <path d="M22 26 H52 V46 C52 56, 22 56, 22 46 Z" {...common} />
          <path d="M52 30 H59 C63 30, 63 44, 52 44" {...common} />
          <line x1="18" y1="58" x2="56" y2="58" {...common} />
        </>
      )}
      {token === 'flower' && (
        <>
          <circle cx="40" cy="30" r="6" {...common} />
          <circle cx="40" cy="18" r="6" {...common} />
          <circle cx="51" cy="27" r="6" {...common} />
          <circle cx="29" cy="27" r="6" {...common} />
          <line x1="40" y1="36" x2="40" y2="64" {...common} />
        </>
      )}
      {token === 'ticket' && (
        <>
          <path d="M14 28 H66 V36 C62 36, 62 44, 66 44 V52 H14 V44 C18 44, 18 36, 14 36 Z" {...common} />
          <line x1="34" y1="28" x2="34" y2="52" strokeDasharray="3 3" {...common} />
        </>
      )}
      {token === 'shoes' && (
        <>
          <path d="M16 48 V34 H28 L38 42 H58 C64 42, 64 52, 58 52 H16 Z" {...common} />
          <line x1="16" y1="56" x2="62" y2="56" {...common} />
        </>
      )}
      {token === 'shirt' && (
        <path d="M28 18 L14 28 L20 38 L26 34 V62 H54 V34 L60 38 L66 28 L52 18 L40 24 Z" {...common} />
      )}
      {token === 'key' && (
        <>
          <circle cx="27" cy="40" r="10" {...common} />
          <line x1="37" y1="40" x2="64" y2="40" {...common} />
          <line x1="54" y1="40" x2="54" y2="50" {...common} />
          <line x1="62" y1="40" x2="62" y2="48" {...common} />
        </>
      )}
      {token === 'phone' && (
        <>
          <rect x="26" y="14" width="28" height="52" rx="5" {...common} />
          <circle cx="40" cy="57" r="2.2" fill="currentColor" />
        </>
      )}
      {token === 'letter' && (
        <>
          <rect x="16" y="24" width="48" height="32" rx="2" {...common} />
          <path d="M16 24 L40 43 L64 24" {...common} />
        </>
      )}
      {token === 'bus' && (
        <>
          <rect x="16" y="22" width="48" height="32" rx="4" {...common} />
          <line x1="16" y1="40" x2="64" y2="40" {...common} />
          <circle cx="26" cy="57" r="4.5" fill="currentColor" />
          <circle cx="54" cy="57" r="4.5" fill="currentColor" />
        </>
      )}
      {token === 'glasses' && (
        <>
          <circle cx="26" cy="42" r="10" {...common} />
          <circle cx="54" cy="42" r="10" {...common} />
          <line x1="36" y1="42" x2="44" y2="42" {...common} />
        </>
      )}
      {token === 'box' && (
        <>
          <rect x="20" y="28" width="40" height="32" {...common} />
          <path d="M20 28 L30 18 H64 L60 28" {...common} />
        </>
      )}
      {token === 'map' && (
        <>
          <polygon points="16,22 32,16 48,22 64,16 64,58 48,64 32,58 16,64" {...common} />
          <line x1="32" y1="16" x2="32" y2="58" {...common} />
          <line x1="48" y1="22" x2="48" y2="64" {...common} />
        </>
      )}
      {token === 'notebook' && (
        <>
          <rect x="22" y="16" width="38" height="48" rx="3" {...common} />
          <line x1="17" y1="26" x2="25" y2="26" {...common} />
          <line x1="17" y1="40" x2="25" y2="40" {...common} />
          <line x1="17" y1="54" x2="25" y2="54" {...common} />
        </>
      )}
      {token === 'ruler' && (
        <>
          <rect x="14" y="30" width="52" height="20" rx="2" {...common} />
          <line x1="26" y1="30" x2="26" y2="39" {...common} />
          <line x1="38" y1="30" x2="38" y2="42" {...common} />
          <line x1="50" y1="30" x2="50" y2="39" {...common} />
        </>
      )}
    </svg>
  );
}

function renderSceneArrow(sceneId: string) {
  return (
    <div className="rounded-xl border-2 border-slate-700 bg-slate-50 p-4 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100">
      <svg viewBox="0 0 320 130" className="w-full max-w-sm mx-auto" role="img" aria-label={sceneId}>
        {/* Minimal clean JLPT booklet line-art scene: Speaker (left) with bold arrow pointing right toward listener / object */}
        <rect x="10" y="10" width="300" height="110" rx="8" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
        {/* Speaker figure (arrow target) */}
        <circle cx="88" cy="42" r="14" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path d="M64 102 C64 74, 112 74, 112 102" fill="none" stroke="currentColor" strokeWidth="2.4" />
        {/* Exam Booklet Arrow pointing cleanly to the speaker */}
        <line x1="30" y1="42" x2="66" y2="42" stroke="currentColor" strokeWidth="3.2" />
        <polygon points="68,42 57,36 57,48" fill="currentColor" />
        {/* Listener / Context Icon on right */}
        <circle cx="222" cy="46" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M200 102 C200 76, 244 76, 244 102" fill="none" stroke="currentColor" strokeWidth="2" />
        {/* Context hint icon */}
        {sceneId.includes('pen') && (
          <path d="M148 76 L176 48 L182 54 L154 82 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('room') && (
          <rect x="255" y="28" width="32" height="72" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('water') && (
          <path d="M150 64 H174 L170 90 H154 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('bag') && (
          <rect x="144" y="64" width="36" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('gift') && (
          <>
            <rect x="145" y="58" width="30" height="26" fill="none" stroke="currentColor" strokeWidth="2" />
            <line x1="160" y1="58" x2="160" y2="84" stroke="currentColor" strokeWidth="2" />
            <line x1="145" y1="71" x2="175" y2="71" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {sceneId.includes('price') && (
          <rect x="144" y="62" width="34" height="22" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('morning') && (
          <circle cx="160" cy="36" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('photo') && (
          <>
            <rect x="142" y="60" width="36" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="160" cy="72" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {sceneId.includes('seat') && (
          <path d="M148 56 V78 H172 M172 78 V94 M148 78 V94" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('umbrella') && (
          <>
            <path d="M142 68 C144 54, 176 54, 178 68 Z" fill="none" stroke="currentColor" strokeWidth="2" />
            <line x1="160" y1="68" x2="160" y2="92" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {sceneId.includes('phone') && (
          <rect x="150" y="54" width="20" height="36" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('book') && (
          <rect x="144" y="58" width="32" height="26" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('shoe') && (
          <path d="M142 82 V70 H152 L162 76 H178 V84 H142 Z" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
        {sceneId.includes('clock') && (
          <circle cx="160" cy="72" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
      </svg>
    </div>
  );
}

/**
 * Pure geometric JLPT-booklet illustration & notice flyer renderer.
 * Zero exam questions or audio scripts are embedded here — every label & notice comes
 * dynamically from the authenticated API payload (`passageRuby`, `illustrationKey`).
 */
function splitFlyerCells(rowText: string): string[] {
  const cells: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < rowText.length; i++) {
    const ch = rowText[i];
    if (ch === '{') depth += 1;
    else if (ch === '}' && depth > 0) depth -= 1;
    else if (ch === '|' && depth === 0) {
      cells.push(rowText.slice(start, i).trim());
      start = i + 1;
    }
  }
  cells.push(rowText.slice(start).trim());
  return cells;
}

export function MockExamIllustration({ illustrationKey, passageRuby }: MockExamIllustrationProps) {
  if (passageRuby && passageRuby.startsWith('[FLYER]')) {
    const lines = passageRuby.split('\n').slice(1);
    let title = '';
    const rows: string[][] = [];
    const notes: string[] = [];
    for (const line of lines) {
      if (line.startsWith('TITLE:')) title = line.slice(6).trim();
      else if (line.startsWith('ROW:')) rows.push(splitFlyerCells(line.slice(4)));
      else if (line.startsWith('NOTE:')) notes.push(line.slice(5).trim());
    }
    return (
      <div className="mb-4 rounded-xl border-2 border-slate-700 bg-white p-4 text-slate-900 shadow-sm dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100">
        {title && (
          <div className="border-b-2 border-slate-700 pb-2 text-center text-base font-bold dark:border-slate-500">
            <ExamRubyText text={title} />
          </div>
        )}
        {rows.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {rows.map((cells, rIdx) => (
                  <tr key={rIdx} className="border-b border-slate-300 dark:border-slate-700">
                    {cells.map((cell, cIdx) => (
                      <td key={cIdx} className={`px-3 py-2 ${cIdx === 0 ? 'font-semibold' : ''}`}>
                        <ExamRubyText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {notes.length > 0 && (
          <div className="mt-3 rounded-lg bg-slate-100 p-2.5 text-xs dark:bg-slate-800">
            {notes.map((n, i) => (
              <p key={i}>
                <ExamRubyText text={n} />
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!illustrationKey) return null;

  if (illustrationKey.startsWith('grid4:')) {
    const items = illustrationKey.slice(6).split('|').slice(0, 4);
    return (
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl border-2 border-slate-700 bg-slate-50 p-4 text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 sm:grid-cols-4">
        {items.map((tok, i) => (
          <div
            key={`${tok}-${i}`}
            className="flex flex-col items-center justify-center rounded-lg border border-slate-400 bg-white p-3 dark:border-slate-600 dark:bg-slate-950"
          >
            <span className="mb-1 self-start text-xs font-bold">{i + 1}</span>
            {renderPictogram(tok)}
          </div>
        ))}
      </div>
    );
  }

  if (illustrationKey.startsWith('scene:')) {
    return <div className="mb-4">{renderSceneArrow(illustrationKey.slice(6))}</div>;
  }

  if (illustrationKey === 'quick_response_sheet') {
    return (
      <div className="mb-4 rounded-xl border border-dashed border-slate-400 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600 dark:border-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
        1 · 2 · 3
      </div>
    );
  }

  return null;
}
export default MockExamIllustration;
