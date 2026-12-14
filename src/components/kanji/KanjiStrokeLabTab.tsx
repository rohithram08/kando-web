import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Search,
  StepForward,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  ensureVerifiedStrokes,
  fetchKanjiStrokes,
  getKanjiStrokes,
} from '../../services/kanjiStrokeService';
import { evaluateKanjiDrawing } from '../../utils/strokeEvaluator';
import { audioService } from '../../services/audioService';
import {
  getCleanReadings,
  getKanjiKey,
  getKanjiLocalizedMeaning,
  getPrimaryReadingInfo,
  type KanjiEntry,
} from './kanjiHelpers';

interface Point {
  x: number;
  y: number;
}

interface StrokeData {
  strokes: string[];
  tips?: string[];
  numbers?: Array<{ x: number; y: number; num: number }>;
  viewBox?: string;
}

interface PracticeFeedback {
  status: 'empty' | 'good' | 'warning' | 'incomplete' | 'over' | 'incorrect' | 'visual-only';
  title: string;
  detail: string;
}

interface KanjiStrokeLabTabProps {
  level: string;
  items: KanjiEntry[];
  activeLang: string;
  selectedKanji?: KanjiEntry | null;
  onSelectKanji: (item: KanjiEntry) => void;
  onMarkPracticed: (item: KanjiEntry) => Promise<void>;
}

const CANVAS_SIZE = 240;

export default function KanjiStrokeLabTab({
  level,
  items,
  activeLang,
  selectedKanji,
  onSelectKanji,
  onMarkPracticed,
}: KanjiStrokeLabTabProps) {
  const activeItem = selectedKanji || items[0] || null;
  const activeIdx = useMemo(() => {
    if (!activeItem) return -1;
    return items.findIndex((k) => getKanjiKey(k) === getKanjiKey(activeItem));
  }, [items, activeItem]);

  const [quickFilter, setQuickFilter] = useState('');
  const filteredPicker = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    if (!q) return items.slice(0, 36);
    return items
      .filter((k) => {
        const m = getKanjiLocalizedMeaning(k, activeLang).toLowerCase();
        return k.kanji.includes(quickFilter.trim()) || m.includes(q);
      })
      .slice(0, 36);
  }, [items, quickFilter, activeLang]);

  // Verified KanjiVG stroke state
  const [strokeData, setStrokeData] = useState<StrokeData | null>(() =>
    activeItem ? getKanjiStrokes(activeItem.kanji) : null
  );
  const [loadingStrokes, setLoadingStrokes] = useState(false);

  // Player controls
  const [visibleStrokeCount, setVisibleStrokeCount] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [showNumbers, setShowNumbers] = useState(true);

  // Canvas practice state
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingActiveRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const [userStrokes, setUserStrokes] = useState<Point[][]>([]);
  const [showGuideOverlay, setShowGuideOverlay] = useState(true);
  const [showCompare, setShowCompare] = useState(false);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [saving, setSaving] = useState(false);

  const activeCharacter = activeItem?.kanji;

  // Load KanjiVG stroke data lazily when character changes
  useEffect(() => {
    let mounted = true;
    if (!activeCharacter) {
      setStrokeData(null);
      return;
    }

    const syncCached = getKanjiStrokes(activeCharacter);
    if (syncCached?.strokes?.length) {
      setStrokeData(syncCached);
      setLoadingStrokes(false);
      setVisibleStrokeCount(0);
      setIsPlaying(false);
      return;
    }

    setLoadingStrokes(true);
    setStrokeData(null);
    setVisibleStrokeCount(0);
    setIsPlaying(false);

    ensureVerifiedStrokes()
      .then(() => fetchKanjiStrokes(activeCharacter))
      .then((data: StrokeData | null) => {
        if (!mounted) return;
        if (data?.strokes?.length) {
          setStrokeData(data);
        } else {
          setStrokeData(null);
        }
      })
      .catch(() => {
        if (mounted) setStrokeData(null);
      })
      .finally(() => {
        if (mounted) setLoadingStrokes(false);
      });

    return () => {
      mounted = false;
    };
  }, [activeCharacter]);

  // Clear drawing canvas whenever Kanji changes
  const clearCanvas = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
    setUserStrokes([]);
    setFeedback(null);
    setShowCompare(false);
  }, []);

  useEffect(() => {
    clearCanvas();
  }, [activeItem?.kanji, clearCanvas]);

  const totalStrokes = strokeData?.strokes?.length || activeItem?.strokeCount || 0;
  const hasVerifiedData = Boolean(strokeData?.strokes?.length);

  // Step-by-step playback timer
  useEffect(() => {
    if (!isPlaying || !hasVerifiedData) return;
    const target = strokeData?.strokes.length || 0;
    if (visibleStrokeCount >= target) {
      setIsPlaying(false);
      return;
    }

    const delayMs = Math.round(850 / speed);
    const timer = window.setTimeout(() => {
      setVisibleStrokeCount((prev) => {
        const next = prev + 1;
        if (next >= target) {
          setIsPlaying(false);
        }
        return next;
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, hasVerifiedData, visibleStrokeCount, strokeData, speed]);

  const handlePlayPause = () => {
    if (!hasVerifiedData) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (visibleStrokeCount >= (strokeData?.strokes.length || 0)) {
      setVisibleStrokeCount(0);
    }
    setIsPlaying(true);
  };

  const handleReplay = () => {
    if (!hasVerifiedData) return;
    setVisibleStrokeCount(0);
    setIsPlaying(true);
  };

  const handleNextStroke = () => {
    if (!hasVerifiedData) return;
    setIsPlaying(false);
    setVisibleStrokeCount((c) => Math.min(strokeData!.strokes.length, c + 1));
  };

  const handlePrevStroke = () => {
    if (!hasVerifiedData) return;
    setIsPlaying(false);
    setVisibleStrokeCount((c) => Math.max(0, c - 1));
  };

  // Canvas redraw helper (used cleanly after Undo / Clear)
  const redrawCanvasStrokes = useCallback((strokesToDraw: Point[][]) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of strokesToDraw) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length; i++) {
          ctx.lineTo(stroke[i].x, stroke[i].y);
        }
      }
      ctx.stroke();
    }
  }, []);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? CANVAS_SIZE / rect.width : 1;
    const scaleY = rect.height > 0 ? CANVAS_SIZE / rect.height : 1;
    return {
      x: Math.max(0, Math.min(CANVAS_SIZE, (e.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(CANVAS_SIZE, (e.clientY - rect.top) * scaleY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = drawCanvasRef.current;
    if (canvas?.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
    }
    drawingActiveRef.current = true;
    activePointerIdRef.current = e.pointerId;
    const pos = getPointerPos(e);
    setFeedback(null);

    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = '#7c3aed';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
      }
    }

    setUserStrokes((prev) => [...prev, [pos]]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingActiveRef.current || activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const canvas = drawCanvasRef.current;
    const pos = getPointerPos(e);
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      }
    }
    setUserStrokes((prev) => {
      if (prev.length === 0) return [[pos]];
      const next = [...prev];
      next[next.length - 1] = [...next[next.length - 1], pos];
      return next;
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    drawingActiveRef.current = false;
    activePointerIdRef.current = null;
  };

  const handleUndo = () => {
    if (userStrokes.length === 0) return;
    const next = userStrokes.slice(0, -1);
    setUserStrokes(next);
    redrawCanvasStrokes(next);
    setFeedback(null);
  };

  const handleCheckPractice = () => {
    if (userStrokes.length === 0) {
      setFeedback({
        status: 'empty',
        title: 'Canvas is empty',
        detail: 'Draw the character using mouse, touch, or stylus before checking.',
      });
      return;
    }

    setShowCompare(true);

    if (!hasVerifiedData || !strokeData) {
      setFeedback({
        status: 'visual-only',
        title: 'Compare Visually',
        detail: `You drew ${userStrokes.length} stroke${userStrokes.length === 1 ? '' : 's'}. Automatic stroke checking is unavailable for this character — compare proportions directly with "${activeItem?.kanji}".`,
      });
      return;
    }

    const result = evaluateKanjiDrawing(userStrokes, strokeData.strokes, {
      canvasWidth: CANVAS_SIZE,
      canvasHeight: CANVAS_SIZE,
      targetCount: strokeData.strokes.length,
    }) as { status?: string; score?: number; isValid?: boolean; message?: string };

    if (result.status === 'perfect') {
      setFeedback({
        status: 'good',
        title: `Stroke Order Match (${userStrokes.length}/${strokeData.strokes.length} strokes)`,
        detail: 'Stroke directions and order look well aligned. Compare balance side-by-side with the guide.',
      });
    } else if (result.status === 'incomplete') {
      setFeedback({
        status: 'incomplete',
        title: `${userStrokes.length} / ${strokeData.strokes.length} strokes drawn`,
        detail: result.message || 'Continue drawing the remaining strokes in order.',
      });
    } else if (result.status === 'over') {
      setFeedback({
        status: 'over',
        title: `Extra strokes (${userStrokes.length} drawn vs ${strokeData.strokes.length} expected)`,
        detail: 'Use Undo or Retry to lift your pen cleanly only between strokes.',
      });
    } else {
      setFeedback({
        status: result.status === 'warning' ? 'warning' : 'incorrect',
        title: 'Adjust Stroke Shape or Order',
        detail: `${result.message}. Toggle the stroke guide or replay the animation above to check each stroke's starting corner.`,
      });
    }
  };

  const handleMarkPracticed = async () => {
    if (!activeItem || saving) return;
    setSaving(true);
    try {
      await onMarkPracticed(activeItem);
      toast.success(`Recorded writing practice for ${activeItem.kanji}`);
    } catch {
      toast.error('Could not save practice progress.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeItem) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-semibold text-foreground">No Kanji available for {level}.</p>
      </div>
    );
  }

  const { on, kun } = getCleanReadings(activeItem);
  const meaning = getKanjiLocalizedMeaning(activeItem, activeLang);
  const audioText = getPrimaryReadingInfo(activeItem).hiragana || activeItem.kanji;

  return (
    <div className="space-y-5">
      {/* ── Character Header & Quick Picker ── */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-3xl font-bold text-foreground">
              {activeItem.kanji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">{meaning}</h2>
                <button
                  type="button"
                  aria-label={`Pronounce ${activeItem.kanji}`}
                  onClick={() => audioService.speak(audioText)}
                  className="p-1.5 rounded-lg bg-muted hover:bg-muted/80 text-foreground transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {activeItem.level} · {totalStrokes || '—'} strokes
                {activeItem.radical?.trim() ? ` · Radical: ${activeItem.radical}` : ''}
                {kun.length ? ` · Kun: ${kun.slice(0, 2).join('・')}` : ''}
                {on.length ? ` · On: ${on.slice(0, 2).join('・')}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => activeIdx > 0 && onSelectKanji(items[activeIdx - 1])}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={activeIdx < 0 || activeIdx >= items.length - 1}
              onClick={() => activeIdx < items.length - 1 && onSelectKanji(items[activeIdx + 1])}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-border/60">
          <div className="relative sm:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder={`Jump to ${level} kanji…`}
              aria-label="Filter kanji in stroke lab"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-border bg-muted/40 text-xs text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {filteredPicker.map((item) => {
              const selected = getKanjiKey(item) === getKanjiKey(activeItem);
              return (
                <button
                  key={getKanjiKey(item)}
                  type="button"
                  onClick={() => onSelectKanji(item)}
                  className={`px-2.5 py-1 rounded-lg text-sm font-bold shrink-0 transition-colors ${
                    selected
                      ? 'bg-purple-600 text-white'
                      : 'bg-muted/70 text-foreground hover:bg-muted'
                  }`}
                >
                  {item.kanji}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Two-Column Studio: Stroke Animation Left + Practice Canvas Right ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT: Authentic Stroke Order Player */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground">1. Stroke Order Demonstration</h3>
              <p className="text-xs text-muted-foreground">
                {loadingStrokes
                  ? 'Loading verified KanjiVG strokes…'
                  : hasVerifiedData
                    ? `Step ${visibleStrokeCount} of ${strokeData!.strokes.length} (${speed}x speed)`
                    : 'Verified stroke data unavailable for this character'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNumbers((s) => !s)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground"
            >
              {showNumbers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Numbers</span>
            </button>
          </div>

          <div className="flex justify-center">
            <div className="relative w-60 h-60 rounded-2xl border-2 border-border bg-surface overflow-hidden flex items-center justify-center">
              {/* Quadrant crosshair */}
              <svg
                viewBox="0 0 109 109"
                className="w-full h-full"
                aria-label={`Stroke order diagram for ${activeItem.kanji}`}
              >
                <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 3" />
                <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 3" />

                {hasVerifiedData && strokeData ? (
                  <>
                    {/* Ghost preview of full character */}
                    {strokeData.strokes.map((d, i) => (
                      <path
                        key={`ghost-${i}`}
                        d={d}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity="0.15"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {/* Animated / stepped strokes */}
                    {strokeData.strokes.slice(0, visibleStrokeCount).map((d, i) => {
                      const isLatest = i === visibleStrokeCount - 1;
                      return (
                        <path
                          key={`active-${i}`}
                          d={d}
                          fill="none"
                          stroke={isLatest ? '#2563eb' : '#ef4444'}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      );
                    })}

                    {/* Stroke numbers */}
                    {showNumbers &&
                      (strokeData.numbers && strokeData.numbers.length > 0
                        ? strokeData.numbers
                        : strokeData.strokes.map((_, i) => ({ x: 14 + (i % 6) * 14, y: 14, num: i + 1 }))
                      ).map((n, i) => {
                        const active = i === visibleStrokeCount;
                        const done = i < visibleStrokeCount;
                        return (
                          <g key={`num-${n.num}-${i}`}>
                            <circle
                              cx={n.x}
                              cy={n.y}
                              r="5.5"
                              fill={done ? '#ef4444' : active ? '#2563eb' : '#64748b'}
                              fillOpacity={done || active ? 0.95 : 0.7}
                            />
                            <text
                              x={n.x}
                              y={n.y}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="#ffffff"
                              fontSize="6"
                              fontWeight="bold"
                            >
                              {n.num}
                            </text>
                          </g>
                        );
                      })}
                  </>
                ) : (
                  <text
                    x="54.5"
                    y="62"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.35"
                    fontSize="64"
                    fontWeight="bold"
                  >
                    {activeItem.kanji}
                  </text>
                )}
              </svg>
            </div>
          </div>

          {/* Animation controls */}
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                disabled={!hasVerifiedData || visibleStrokeCount === 0}
                onClick={handlePrevStroke}
                aria-label="Previous stroke"
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Step</span>
              </button>

              <button
                type="button"
                disabled={!hasVerifiedData}
                onClick={handlePlayPause}
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-40"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                disabled={!hasVerifiedData || visibleStrokeCount >= (strokeData?.strokes.length || 0)}
                onClick={handleNextStroke}
                aria-label="Next stroke"
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground disabled:opacity-40"
              >
                <StepForward className="w-3.5 h-3.5" />
                <span>Next Stroke</span>
              </button>

              <button
                type="button"
                disabled={!hasVerifiedData}
                onClick={handleReplay}
                className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-muted-foreground">Animation Speed:</span>
              <div className="flex items-center gap-1.5">
                {([0.5, 1, 1.5] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                      speed === s
                        ? 'bg-purple-600 text-white'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {s === 0.5 ? '0.5x Slow' : s === 1 ? '1x' : '1.5x'}
                  </button>
                ))}
              </div>
            </div>

            {hasVerifiedData && strokeData?.tips && strokeData.tips.length > 0 && (
              <div className="rounded-xl bg-muted/40 border border-border px-3 py-2 text-xs text-foreground">
                <span className="font-bold text-purple-700 dark:text-purple-300 mr-1.5">
                  Stroke Guidance:
                </span>
                <span>
                  {strokeData.tips[Math.max(0, Math.min(visibleStrokeCount, strokeData.tips.length - 1))]}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Interactive Writing Canvas */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                <PenTool className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>2. Interactive Writing Practice</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                Drawn strokes: {userStrokes.length}
                {totalStrokes > 0 ? ` / ${totalStrokes} expected` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideOverlay((g) => !g)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground"
            >
              {showGuideOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showGuideOverlay ? 'Hide Guide' : 'Show Guide'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="relative w-60 h-60 rounded-2xl border-2 border-purple-500/40 bg-surface overflow-hidden">
              {/* Background Guide Layer */}
              <svg
                viewBox="0 0 109 109"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 3" />
                <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 3" />
                {showGuideOverlay &&
                  (hasVerifiedData && strokeData ? (
                    strokeData.strokes.map((d, i) => (
                      <path
                        key={`canvas-guide-${i}`}
                        d={d}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity="0.18"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))
                  ) : (
                    <text
                      x="54.5"
                      y="62"
                      textAnchor="middle"
                      fill="currentColor"
                      fillOpacity="0.15"
                      fontSize="64"
                      fontWeight="bold"
                    >
                      {activeItem.kanji}
                    </text>
                  ))}
              </svg>

              {/* Drawing Canvas */}
              <canvas
                ref={drawCanvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                aria-label={`Writing practice canvas for ${activeItem.kanji}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative z-10 w-full h-full touch-none cursor-crosshair"
              />
            </div>

            {showCompare && (
              <div className="w-32 h-60 rounded-2xl border border-border bg-muted/30 flex flex-col items-center justify-center p-3 text-center">
                <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  Reference
                </span>
                <span className="text-6xl font-bold text-foreground my-3">{activeItem.kanji}</span>
                <span className="text-xs text-muted-foreground">{meaning}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={userStrokes.length === 0}
              onClick={handleUndo}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>

            <button
              type="button"
              onClick={clearCanvas}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={clearCanvas}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>

            <button
              type="button"
              onClick={handleCheckPractice}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Check</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-xl border p-3 text-xs space-y-1 ${
                feedback.status === 'good'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : feedback.status === 'visual-only' || feedback.status === 'empty'
                    ? 'border-border bg-muted/40 text-foreground'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }`}
            >
              <div className="font-bold text-sm">{feedback.title}</div>
              <p className="opacity-90">{feedback.detail}</p>
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleMarkPracticed}
            className="w-full py-2.5 px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors disabled:opacity-50"
          >
            Save Writing Practice Progress
          </button>
        </div>
      </div>
    </div>
  );
}
