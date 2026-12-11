import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Mic, MicOff, RotateCcw, Keyboard } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useI18n } from '../../i18n'
import { acquireMicStream, classifyMicError } from '../../utils/audioMic'

const BAR_COUNT = 5

const SpeechInput = ({
  onTranscript = /** @type {any} */ (undefined),
  onTextOnlyFallback = /** @type {any} */ (undefined),
  language = 'ja-JP',
  disabled = false,
}) => {
  const { t } = useI18n()

  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [errorInfo, setErrorInfo] = useState(null)
  const [audioLevel, setAudioLevel] = useState(0)

  const recognitionRef = useRef(null)
  const analyserRef = useRef(null)
  const animationRef = useRef(null)
  const micHandleRef = useRef(null)
  const audioCtxRef = useRef(null)
  const mountedRef = useRef(true)

  const isSupported =
    typeof window !== 'undefined' &&
    ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)

  const teardownAudioAnalyser = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }
    micHandleRef.current?.release()
    micHandleRef.current = null
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    analyserRef.current = null
    setAudioLevel(0)
  }, [])

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop()
    } catch {
      // ignore stop errors
    }
    setIsListening(false)
    teardownAudioAnalyser()
  }, [teardownAudioAnalyser])

  const handleDeviceLost = useCallback(() => {
    if (!mountedRef.current) return
    try {
      recognitionRef.current?.abort()
    } catch {
      // ignore abort errors
    }
    setIsListening(false)
    teardownAudioAnalyser()
    setErrorInfo(classifyMicError('device_unplugged'))
  }, [teardownAudioAnalyser])

  const startListening = useCallback(async () => {
    if (disabled) return
    if (!isSupported) {
      setErrorInfo(classifyMicError('unsupported'))
      return
    }

    setErrorInfo(null)
    setTranscript('')
    teardownAudioAnalyser()

    try {
      const handle = await acquireMicStream(handleDeviceLost)
      if (!mountedRef.current) {
        handle.release()
        return
      }
      micHandleRef.current = handle

      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (AudioCtx) {
        const ctx = new AudioCtx()
        audioCtxRef.current = ctx
        const source = ctx.createMediaStreamSource(handle.stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.8
        source.connect(analyser)
        analyserRef.current = analyser

        const buffer = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          if (!mountedRef.current || !analyserRef.current) return
          analyser.getByteFrequencyData(buffer)
          const avg = buffer.reduce((a, b) => a + b, 0) / buffer.length
          setAudioLevel(avg)
          animationRef.current = requestAnimationFrame(tick)
        }
        tick()
      }
    } catch (err) {
      teardownAudioAnalyser()
      setIsListening(false)
      setErrorInfo(classifyMicError(err))
      return
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SR()
    recognition.lang = language
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onresult = (e) => {
      let interim = ''
      let final = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) final += r[0].transcript
        else interim += r[0].transcript
      }
      const text = final || interim
      setTranscript(text)
      if (final) onTranscript?.(final)
    }

    recognition.onerror = (e) => {
      if (e.error && e.error !== 'no-speech') {
        setErrorInfo(classifyMicError(e.error))
      }
      setIsListening(false)
      teardownAudioAnalyser()
    }

    recognition.onend = () => {
      setIsListening(false)
      teardownAudioAnalyser()
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setIsListening(true)
    } catch (err) {
      setIsListening(false)
      teardownAudioAnalyser()
      setErrorInfo(classifyMicError(err))
    }
  }, [isSupported, disabled, language, onTranscript, handleDeviceLost, teardownAudioAnalyser])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      teardownAudioAnalyser()
      try {
        recognitionRef.current?.abort()
      } catch {
        // ignore
      }
      window.speechSynthesis?.cancel()
    }
  }, [teardownAudioAnalyser])

  const handleTextFallback = () => {
    setErrorInfo(null)
    onTextOnlyFallback?.()
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        <AnimatePresence>
          {isListening && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-end gap-[3px] h-6 overflow-hidden"
            >
              {Array.from({ length: BAR_COUNT }, (_, i) => {
                const norm = Math.min(audioLevel / 180, 1)
                const h = Math.max(4, norm * 22 + Math.sin(i * 1.2) * 3)
                return (
                  <motion.div
                    key={i}
                    className="w-[3px] rounded-full bg-red-500 dark:bg-red-400"
                    animate={{ height: [4, h, 4] }}
                    transition={{
                      duration: 0.45,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: i * 0.07,
                    }}
                  />
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {transcript && (
            <motion.span
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.15 }}
              className="inline-block text-[11px] leading-tight font-medium px-2.5 py-1 rounded-lg max-w-[140px] truncate select-none bg-gray-100 text-gray-600 ring-1 ring-gray-200 dark:bg-gray-700/80 dark:text-gray-300 dark:ring-1 dark:ring-gray-600/50"
            >
              {transcript}
            </motion.span>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          whileHover={!disabled && isSupported ? { scale: 1.08 } : {}}
          whileTap={!disabled && isSupported ? { scale: 0.9 } : {}}
          onClick={isListening ? stopListening : startListening}
          disabled={disabled || !isSupported}
          aria-label={isListening ? 'Stop listening' : 'Start voice input'}
          title={
            !isSupported
              ? t('audio.err_unsupported', 'Voice input is not supported in this browser. Please use text-only mode.')
              : isListening
                ? 'Stop listening'
                : 'Start voice input'
          }
          className={`
            relative flex items-center justify-center
            w-9 h-9 rounded-xl transition-all duration-200 outline-none
            focus-visible:ring-2 focus-visible:ring-offset-2
            ${isListening
              ? 'bg-red-600 text-white shadow-lg shadow-red-600/25 focus-visible:ring-red-400'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 focus-visible:ring-gray-400 dark:bg-white/[0.06] dark:text-gray-400 dark:hover:bg-white/[0.1] dark:hover:text-gray-200 dark:focus-visible:ring-gray-500'}
            ${disabled || !isSupported ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
          `}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isListening && (
            <motion.span
              className="absolute inset-0 rounded-xl border-2 border-red-400/60 pointer-events-none"
              animate={{ scale: [1, 1.4], opacity: [0.6, 0] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
        </motion.button>
      </div>

      {errorInfo && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-900/40 dark:text-red-200 dark:ring-red-800/60 max-w-xs"
        >
          <span>{t(errorInfo.i18nKey, errorInfo.fallback)}</span>
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={startListening}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-black/30 border border-red-200 dark:border-red-700 hover:bg-red-100 text-[10px] font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              {t('audio.retry', 'Retry mic')}
            </button>
            <button
              type="button"
              onClick={handleTextFallback}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-black/30 border border-border text-foreground text-[10px] font-semibold"
            >
              <Keyboard className="w-3 h-3" />
              {t('audio.use_text_only', 'Type instead')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default SpeechInput
