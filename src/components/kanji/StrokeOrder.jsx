import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Pencil,
  Eye,
  EyeOff,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
} from "lucide-react";
import { fetchKanjiStrokes, getKanjiStrokes } from "../../services/kanjiStrokeService";
import { evaluateKanjiDrawing } from "../../utils/strokeEvaluator";

// Fallback single stroke on standard 109x109 KanjiVG grid
const FALLBACK_STROKES = {
  strokes: ["M 15 54.5 L 94 54.5"],
  tips: ["Horizontal stroke — trace following stroke order guide"],
  numbers: [{ x: 15, y: 54.5, num: 1 }],
  viewBox: "0 0 109 109",
}

const StrokeOrder = ({
  character = "日",
  onComplete,
  isDark = true,
  compact = false,
  embedded = false,
}) => {
  const canvasRef     = useRef(null)
  const drawCanvasRef = useRef(null)
  const animationRef  = useRef(null)
  const isDrawingRef  = useRef(false)
  const lastPosRef    = useRef({ x: 0, y: 0 })

  const [activeStrokeData, setActiveStrokeData] = useState(() => getKanjiStrokes(character) || FALLBACK_STROKES)
  const [loadingKanji, setLoadingKanji] = useState(() => !getKanjiStrokes(character))

  const strokeData   = activeStrokeData
  const totalStrokes = strokeData.strokes.length
  const canvasSize   = compact ? 200 : 240
  const scale        = canvasSize / 109

  const [currentStroke,  setCurrentStroke]  = useState(0)
  const [isAnimating,    setIsAnimating]    = useState(false)
  const [isAutoPlaying,  setIsAutoPlaying]  = useState(false)
  const isAutoPlayingRef = useRef(false)
  const autoPlayTimerRef = useRef(null)
  const [animSpeed,      setAnimSpeed]      = useState(1)
  const [mode,           setMode]           = useState("watch")
  const [userStrokes,    setUserStrokes]    = useState([])
  const [showGuide,      setShowGuide]      = useState(true)
  const [completed,      setCompleted]      = useState(false)
  const [strokeProgress, setStrokeProgress] = useState(0)
  const [practiceResult, setPracticeResult] = useState(null)

  // ── Reset when character changes ─────────────────────────────
  useEffect(() => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    isAutoPlayingRef.current = false;
    setIsAutoPlaying(false);
    setIsAnimating(false);
    setCurrentStroke(0);
    setStrokeProgress(0);
    setCompleted(false);
    setUserStrokes([]);
    setPracticeResult(null);
  }, [character]);

  // ── Dynamically load authentic KanjiVG stroke data for any Joyo Kanji ──
  useEffect(() => {
    let isMounted = true
    const bundled = getKanjiStrokes(character)
    if (bundled && bundled.strokes && bundled.strokes.length > 0) {
      setActiveStrokeData(bundled)
      setLoadingKanji(false)
      return
    }

    setLoadingKanji(true)
    fetchKanjiStrokes(character).then((data) => {
      if (!isMounted) return
      if (data && data.strokes && data.strokes.length > 0) {
        setActiveStrokeData(data)
      } else {
        setActiveStrokeData(FALLBACK_STROKES)
      }
    }).catch(() => {
      if (isMounted) setActiveStrokeData(FALLBACK_STROKES)
    }).finally(() => {
      if (isMounted) setLoadingKanji(false)
    })

    return () => { isMounted = false }
  }, [character])

  // ── Draw guide numbers ────────────────────────────────────────
  const drawGuideNumbers = useCallback((ctx) => {
    if (!showGuide) return

    if (strokeData.numbers && strokeData.numbers.length > 0) {
      strokeData.numbers.forEach((n, i) => {
        const x = n.x * scale
        const y = n.y * scale
        ctx.fillStyle =
          i < currentStroke   ? "rgba(239,68,68,0.9)"  :
          i === currentStroke ? "rgba(59,130,246,0.9)"  :
                                "rgba(100,116,139,0.5)"
        ctx.beginPath()
        ctx.arc(x, y, 9, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = "white"
        ctx.font = "bold 9px sans-serif"
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(String(n.num), x, y)
      })
      return
    }

    strokeData.strokes.forEach((stroke, i) => {
      const coords = stroke.match(/\d+/g)?.map(Number) || [50, 50]
      const x = (coords[0] / 100) * canvasSize
      const y = (coords[1] / 100) * canvasSize
      ctx.fillStyle =
        i < currentStroke   ? "rgba(239,68,68,0.9)"  :
        i === currentStroke ? "rgba(59,130,246,0.9)"  :
                              "rgba(100,116,139,0.5)"
      ctx.beginPath()
      ctx.arc(x, y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "white"
      ctx.font = "bold 9px sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText(String(i + 1), x, y)
    })
  }, [currentStroke, showGuide, strokeData, canvasSize, scale])

  // ── Render strokes ────────────────────────────────────────────
  const renderStrokes = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    ctx.clearRect(0, 0, canvasSize, canvasSize)

    // Grid lines
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.12)" : "rgba(55,65,81,0.35)"
    ctx.lineWidth = 0.5
    if (ctx.setLineDash) ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(canvasSize / 2, 0)
    ctx.lineTo(canvasSize / 2, canvasSize)
    ctx.moveTo(0, canvasSize / 2)
    ctx.lineTo(canvasSize, canvasSize / 2)
    ctx.stroke()
    if (ctx.setLineDash) ctx.setLineDash([])

    // Completed strokes
    ctx.save()
    ctx.scale(scale, scale)
    strokeData.strokes.forEach((stroke, i) => {
      if (i >= currentStroke) return
      ctx.beginPath()
      ctx.strokeStyle = "rgba(239,68,68,0.9)"
      ctx.lineWidth = 4 / scale
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      try {
        if (typeof Path2D !== 'undefined') {
          ctx.stroke(new Path2D(stroke))
          return
        }
      } catch {
        // fallback
      }
      const coords = stroke.match(/\d+/g)?.map(Number) || []
      for (let j = 0; j < coords.length; j += 2) {
        if (j === 0) {
          ctx.moveTo(coords[j], coords[j + 1])
        } else {
          ctx.lineTo(coords[j], coords[j + 1])
        }
      }
      ctx.stroke()
    })
    ctx.restore()

    // Animated current stroke
    if (isAnimating && currentStroke < totalStrokes) {
      const stroke = strokeData.strokes[currentStroke]
      ctx.save()
      ctx.scale(scale, scale)
      ctx.strokeStyle = "rgba(59,130,246,0.95)"
      ctx.lineWidth = 5 / scale
      ctx.lineCap = "round"
      ctx.lineJoin = "round"

      let drawn = false
      try {
        if (typeof Path2D !== 'undefined') {
          const p = new Path2D(stroke)
          const approxLen = 140
          ctx.setLineDash([approxLen * strokeProgress, approxLen])
          ctx.stroke(p)
          drawn = true
        }
      } catch {
        drawn = false
      }

      if (!drawn) {
        const coords = stroke.match(/\d+/g)?.map(Number) || []
        const pairs = []
        for (let i = 0; i < coords.length; i += 2) {
          pairs.push([coords[i], coords[i + 1]])
        }

        if (pairs.length > 0) {
          const totalPairs  = Math.max(pairs.length - 1, 1)
          const progressIdx = strokeProgress * totalPairs
          const pairIdx     = Math.floor(progressIdx)
          const t           = progressIdx - pairIdx

          ctx.beginPath()
          ctx.moveTo(pairs[0][0], pairs[0][1])

          for (let i = 1; i <= Math.min(pairIdx + 1, totalPairs); i++) {
            if (i <= pairIdx) {
              ctx.lineTo(pairs[i][0], pairs[i][1])
            } else {
              const x = pairs[i-1][0] + (pairs[i][0] - pairs[i-1][0]) * t
              const y = pairs[i-1][1] + (pairs[i][1] - pairs[i-1][1]) * t
              ctx.lineTo(x, y)
            }
          }
          ctx.stroke()
        }
      }
      ctx.restore()
    }

    drawGuideNumbers(ctx)
  }, [
    currentStroke, isAnimating, strokeProgress,
    totalStrokes, strokeData, drawGuideNumbers, canvasSize, isDark, scale
  ])

  useEffect(() => { renderStrokes() }, [renderStrokes])

  // ── Animation loop ────────────────────────────────────────────
  useEffect(() => {
    if (!isAnimating) return;
    let start = null;
    const duration = 1000 / animSpeed;

    const animate = (timestamp) => {
      if (!start) start = timestamp;
      const elapsed  = timestamp - start;
      const progress = Math.min(elapsed / duration, 1);
      setStrokeProgress(progress);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      } else {
        setStrokeProgress(0);
        const next = currentStroke + 1;
        if (next < totalStrokes) {
          setCurrentStroke(next);
          if (isAutoPlayingRef.current) {
            autoPlayTimerRef.current = setTimeout(() => {
              if (isAutoPlayingRef.current) {
                setIsAnimating(true);
              }
            }, 250 / animSpeed);
            setIsAnimating(false);
          } else {
            setIsAnimating(false);
          }
        } else {
          setCurrentStroke(totalStrokes);
          setIsAnimating(false);
          setIsAutoPlaying(false);
          isAutoPlayingRef.current = false;
          setCompleted(true);
          onComplete?.();
        }
      }
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isAnimating, animSpeed, currentStroke, totalStrokes, onComplete]);

  // Clean up autoPlayTimer on unmount
  useEffect(() => {
    return () => {
      if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    };
  }, []);

  // ── Controls ──────────────────────────────────────────────────
  const playNext = () => {
    if (currentStroke < totalStrokes && !isAnimating) {
      if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
      isAutoPlayingRef.current = false;
      setIsAutoPlaying(false);
      setIsAnimating(true);
    }
  };

  const playAll = () => {
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    if (currentStroke >= totalStrokes) {
      setCurrentStroke(0);
      setCompleted(false);
    }
    isAutoPlayingRef.current = true;
    setIsAutoPlaying(true);
    setIsAnimating(true);
  };

  const pause = () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    if (autoPlayTimerRef.current) clearTimeout(autoPlayTimerRef.current);
    isAutoPlayingRef.current = false;
    setIsAutoPlaying(false);
    setIsAnimating(false);
  };

  const reset = () => {
    pause();
    setCurrentStroke(0);
    setStrokeProgress(0);
    setCompleted(false);
    setUserStrokes([]);
    setPracticeResult(null);
  };

  // ── Practice drawing ──────────────────────────────────────────
  const getPos = (e, canvas) => {
    const rect    = canvas.getBoundingClientRect()
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    return {
      x: ((clientX - rect.left) / rect.width)  * canvasSize,
      y: ((clientY - rect.top)  / rect.height) * canvasSize,
    }
  }

  const startDraw = (e) => {
    if (mode !== "practice") return
    e.preventDefault()
    isDrawingRef.current = true
    const pos = getPos(e, drawCanvasRef.current)
    lastPosRef.current = pos
    setUserStrokes(prev => [...prev, [pos]])
  }

  const draw = (e) => {
    if (!isDrawingRef.current || mode !== "practice") return
    e.preventDefault()
    const canvas = drawCanvasRef.current
    const ctx    = canvas.getContext("2d")
    const pos    = getPos(e, canvas)

    ctx.beginPath()
    ctx.strokeStyle = "#60a5fa"
    ctx.lineWidth   = 3
    ctx.lineCap     = "round"
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()

    lastPosRef.current = pos
    setUserStrokes(prev => {
      const updated = [...prev]
      updated[updated.length - 1] = [...updated[updated.length - 1], pos]
      return updated
    })
  }

  const endDraw = () => { isDrawingRef.current = false }

  const undoStroke = () => {
    const ctx = drawCanvasRef.current?.getContext('2d')
    if (!ctx || !userStrokes.length) return
    const remaining = userStrokes.slice(0, -1)
    ctx.clearRect(0, 0, canvasSize, canvasSize)
    for (const stroke of remaining) {
      ctx.beginPath()
      stroke.forEach(({ x, y }, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      ctx.stroke()
    }
    setUserStrokes(remaining)
  }

  const clearDrawing = () => {
    const canvas = drawCanvasRef.current
    if (canvas) canvas.getContext("2d").clearRect(0, 0, canvasSize, canvasSize)
    setUserStrokes([])
    setPracticeResult(null)
  }

  // ✅ Check practice result with authentic KanjiVG stroke verification
  const checkPractice = () => {
    if (userStrokes.length === 0) {
      setPracticeResult({ status: 'empty', message: '✏️ Draw something first!' });
      setTimeout(() => setPracticeResult(null), 2500);
      return;
    }

    const evalResult = evaluateKanjiDrawing(
      userStrokes,
      strokeData?.strokes || [],
      { canvasWidth: canvasSize, canvasHeight: canvasSize, targetCount: totalStrokes }
    );

    if (evalResult.status === 'perfect') {
      setPracticeResult({ status: 'good', message: `⭐ Great job! (${evalResult.score}%)` });
    } else if (evalResult.status === 'warning') {
      setPracticeResult({ status: 'warning', message: `⚠️ Check stroke shape & position (${evalResult.score}%)` });
    } else if (evalResult.status === 'incomplete') {
      setPracticeResult({ status: 'try-again', message: `💪 Draw all ${totalStrokes} stroke${totalStrokes > 1 ? 's' : ''}! (${userStrokes.length}/${totalStrokes})` });
    } else if (evalResult.status === 'over') {
      setPracticeResult({ status: 'try-again', message: `⚠️ Too many strokes (${userStrokes.length}). Target is ${totalStrokes}.` });
    } else {
      setPracticeResult({ status: 'incorrect', message: '❌ Strokes do not match. Follow the guide!' });
    }

    setTimeout(() => setPracticeResult(null), 3500);
  };

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className={embedded ? "space-y-2.5 flex flex-col justify-between h-full" : "bg-surface border border-border rounded-2xl p-6 space-y-4"}>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-foreground font-bold text-lg">Stroke Order</h3>
          <p className="text-muted-foreground text-sm">
            {character} — {totalStrokes} stroke{totalStrokes !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setMode("watch"); reset() }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                        text-xs font-medium transition-colors ${
              mode === "watch"
                ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Watch
          </button>
          <button
            onClick={() => { setMode("practice"); clearDrawing() }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                        text-xs font-medium transition-colors ${
              mode === "practice"
                ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Practice
          </button>
        </div>
      </div>

      {/* Canvas area */}
      <div className={`relative ${compact ? "w-[200px] h-[200px]" : "w-60 h-60"} mx-auto rounded-2xl border border-border bg-muted/20 overflow-hidden shadow-inner`}>

        {/* Loading overlay */}
        {loadingKanji && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 rounded-xl backdrop-blur-xs z-10">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Ghost character */}
        {showGuide && (
          <div className="absolute inset-0 flex items-center justify-center
                          pointer-events-none">
            <span className={`${compact ? "text-[115px]" : "text-[140px]"} text-foreground/10 font-bold select-none leading-none`}>
              {character}
            </span>
          </div>
        )}

        {/* Stroke canvas */}
        <canvas
          ref={canvasRef}
          width={canvasSize}
          height={canvasSize}
          className="absolute inset-0 rounded-xl"
        />

        {/* Drawing canvas */}
        <canvas
          ref={drawCanvasRef}
          width={canvasSize}
          height={canvasSize}
          className={`absolute inset-0 rounded-xl ${
            mode === "practice" ? "cursor-crosshair" : "pointer-events-none"
          }`}
          style={{ touchAction: "none" }}
          aria-label="Trace kanji"
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            startDraw(e)
          }}
          onPointerMove={e => { if (e.isPrimary) draw(e) }}
          onPointerUp={endDraw}
          onPointerCancel={endDraw}
          onLostPointerCapture={endDraw}
        />

        {/* Watch mode complete overlay */}
        <AnimatePresence>
          {completed && mode === "watch" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center
                         bg-green-500/20 rounded-xl backdrop-blur-sm"
            >
              <div className="text-center">
                <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-2" />
                <p className="text-green-400 font-bold text-sm">Complete!</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ✅ Practice result overlay on canvas */}
        <AnimatePresence>
          {practiceResult && practiceResult.status !== 'empty' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              className={`absolute inset-0 flex items-center justify-center
                         rounded-xl pointer-events-none ${
                practiceResult.status === 'good'
                  ? 'bg-green-500/20'
                  : practiceResult.status === 'warning'
                  ? 'bg-amber-500/20'
                  : 'bg-orange-500/10'
              }`}
            >
              <span className="text-6xl drop-shadow-lg">
                {practiceResult.status === 'good' ? '⭐' : practiceResult.status === 'warning' ? '⚠️' : '💪'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Stroke progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Stroke {Math.min(currentStroke + 1, totalStrokes)} of {totalStrokes}
          </span>
          <span>{Math.round((currentStroke / totalStrokes) * 100)}%</span>
        </div>
        <div className="flex items-center gap-1">
          {Array.from({ length: totalStrokes }).map((_, i) => (
            <button
              key={i}
              onClick={() => {
                if (!isAnimating) {
                  setCurrentStroke(i)
                  setCompleted(false)
                }
              }}
              className={`flex-1 h-2 rounded-full transition-all ${
                i < currentStroke   ? "bg-red-500"               :
                i === currentStroke ? "bg-blue-500 animate-pulse" :
                                      "bg-muted"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Stroke tip */}
      {currentStroke < totalStrokes && (
        <div className="bg-blue-500/10 border border-blue-500/20
                        rounded-xl px-4 py-2.5">
          <p className="text-xs text-blue-400 font-semibold mb-0.5">
            Stroke {currentStroke + 1} tip:
          </p>
          <p className="text-sm text-foreground/80">
            {strokeData.tips[currentStroke]}
          </p>
        </div>
      )}

      {/* ── Controls ── */}
      {mode === "watch" ? (

        // Watch mode controls
        <div className={compact ? "space-y-2" : "space-y-3"}>
          <div className={`flex items-center justify-center ${compact ? "gap-2" : "gap-3"}`}>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                pause();
                if (currentStroke > 0) {
                  setCurrentStroke(currentStroke - 1);
                  setCompleted(false);
                }
              }}
              disabled={currentStroke === 0 || isAnimating || isAutoPlaying}
              className={`${compact ? "w-8 h-8 rounded-lg" : "w-10 h-10 rounded-xl"} bg-muted hover:bg-muted/70
                         disabled:opacity-40 flex items-center justify-center
                         text-foreground/80 transition-colors`}
            >
              <ChevronLeft className={compact ? "w-4 h-4" : "w-5 h-5"} />
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={(isAnimating || isAutoPlaying) ? pause : playAll}
              className={`flex items-center gap-1.5 ${compact ? "px-4 py-2 text-xs" : "px-5 py-2.5 text-sm"}
                         bg-gradient-to-r from-blue-500 to-blue-600
                         text-white rounded-xl font-semibold
                         shadow-md shadow-blue-500/20 hover:opacity-90
                         transition-opacity`}
            >
              {(isAnimating || isAutoPlaying)
                ? <><Pause className="w-3.5 h-3.5" /> Pause</>
                : <><Play  className="w-3.5 h-3.5" /> Play All</>
              }
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={playNext}
              disabled={currentStroke >= totalStrokes || isAnimating || isAutoPlaying}
              className={`${compact ? "w-8 h-8 rounded-lg" : "w-10 h-10 rounded-xl"} bg-muted hover:bg-muted/70
                         disabled:opacity-40 flex items-center justify-center
                         text-foreground/80 transition-colors`}
            >
              <ChevronRight className={compact ? "w-4 h-4" : "w-5 h-5"} />
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={reset}
              className={`${compact ? "w-8 h-8 rounded-lg" : "w-10 h-10 rounded-xl"} bg-muted hover:bg-muted/70
                         flex items-center justify-center text-foreground/80
                         transition-colors`}
            >
              <RotateCcw className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
            </motion.button>
          </div>

          {/* Speed & Guide */}
          <div className={`flex items-center ${compact ? "justify-between px-1" : "justify-center gap-6"} text-xs text-muted-foreground`}>
            <div className="flex items-center gap-1.5">
              <span>Speed:</span>
              {[0.5, 1, 1.5, 2].map(speed => (
                <button
                  key={speed}
                  onClick={() => setAnimSpeed(speed)}
                  className={`text-2xs px-1.5 py-0.5 rounded font-medium
                             transition-colors ${
                    animSpeed === speed
                      ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowGuide(!showGuide)}
              className="text-2xs text-muted-foreground hover:text-foreground
                         flex items-center gap-1 transition-colors"
            >
              {showGuide
                ? <><Eye    className="w-3.5 h-3.5" /> Guide</>
                : <><EyeOff className="w-3.5 h-3.5" /> Guide</>
              }
            </button>
          </div>
        </div>

      ) : (

        // ✅ Practice mode controls
        <div className={compact ? "space-y-2" : "space-y-3"}>

          {/* Instruction banner */}
          <div className={`bg-purple-500/10 border border-purple-500/20 rounded-xl ${compact ? "px-3 py-1.5" : "px-4 py-2.5"}`}>
            <p className="text-xs text-purple-400 font-semibold mb-0.5">
              ✏️ Draw in the box above
            </p>
            <p className={`${compact ? "text-xs" : "text-sm"} text-foreground/80`}>
              {totalStrokes === 1
                ? "Draw 1 stroke following the guide."
                : `Draw ${totalStrokes} strokes in order. Lift between each stroke.`
              }
            </p>
          </div>

          {/* Stroke tip scroll (multi-stroke only) */}
          {totalStrokes > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {strokeData.tips.map((tip, i) => (
                <div key={i}
                  className="flex-shrink-0 bg-muted rounded-lg
                             px-2.5 py-1.5 text-xs text-foreground/80 max-w-[140px]">
                  <span className="text-blue-400 font-bold mr-1">{i + 1}.</span>
                  {tip}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">

            <button type="button" className="rounded-xl bg-muted px-2" disabled={!userStrokes.length} onClick={undoStroke}>Undo</button>
            {/* Clear */}
            <button
              onClick={clearDrawing}
              className={`flex items-center justify-center gap-1.5 ${compact ? "py-2" : "py-3"}
                         bg-muted hover:bg-muted/70 text-foreground/80
                         rounded-xl text-xs font-medium transition-colors`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>

            {/* Watch */}
            <button
              onClick={() => { clearDrawing(); setMode("watch"); reset() }}
              className={`flex items-center justify-center gap-1.5 ${compact ? "py-2" : "py-3"}
                         bg-purple-500/20 hover:bg-purple-500/30
                         text-purple-400 border border-purple-500/30
                         rounded-xl text-xs font-medium transition-colors`}
            >
              <Eye className="w-3.5 h-3.5" />
              Watch
            </button>

            {/* ✅ Check */}
            <button
              onClick={checkPractice}
              className={`flex items-center justify-center gap-1.5 ${compact ? "py-2" : "py-3"}
                         bg-purple-600 hover:bg-purple-700 text-white
                         rounded-xl text-xs font-semibold transition-colors shadow-sm`}
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Check
            </button>
          </div>

          {/* ✅ Feedback message */}
          <AnimatePresence>
            {practiceResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={`rounded-xl px-4 py-3 text-center text-sm font-semibold ${
                  practiceResult.status === 'good'
                    ? 'bg-green-500/20 border border-green-500/30 text-green-400'
                  : practiceResult.status === 'warning'
                    ? 'bg-amber-500/20 border border-amber-500/30 text-amber-400'
                  : practiceResult.status === 'empty'
                    ? 'bg-muted border border-border text-muted-foreground'
                  : 'bg-orange-500/20 border border-orange-500/30 text-orange-400'
                }`}
              >
                {practiceResult.message}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

export default StrokeOrder