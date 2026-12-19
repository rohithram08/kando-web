// src/pages/SpeechPage.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Kando Japanese — Speech Lab & Daily 10 Pronunciation Studio
// Level-aware speech training powered by 7,800+ curriculum words (1,500+ per JLPT level),
// deterministic Daily 10 random word draws, Tokyo pitch contours, mora timing,
// and real-time speech recognition feedback.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic,
  MicOff,
  Volume2,
  ChevronLeft,
  ChevronRight,
  Award,
  Calendar,
  BookOpen,
  MessageSquare,
  AudioLines,
  Zap,
  Repeat,
  RefreshCw,
  Check,
  Search,
  Dices,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Bookmark,
  Trash2,
} from 'lucide-react'
import { useI18n } from '../i18n'
import { useStudyLevel } from '../hooks/useStudyLevel'
import { useAuthStore } from '../store/authStore'
import { useProgressStore } from '../store/progressStore'
import PitchContourVisualizer from '../components/pitch/PitchContourVisualizer'
import { getPitchAccent } from '../data/pitch/pitchData'
import { analyzeMoraPronunciation, tokenizeMorae } from '../utils/moraDiff'
import { acquireMicStream, classifyMicError, listAudioInputDevices } from '../utils/audioMic'
import toast from 'react-hot-toast'
import {
  checkPronunciation,
  getKoeConsent,
  getKoeToughWords,
  removeKoeToughWord,
  setKoeConsent as updateKoeConsentApi,
} from '../api/ai'
import {
  SPEECH_TRACK_ORDER,
  getDailyRandomWords,
  getLevelWordCount,
  getLevelWordPool,
  getLocalDateKey,
  getStaticTrackItems,
} from '../data/speech/speechCorpus'
import { playSuccess, playError, playSwoosh, playClick } from '../utils/soundEffects'
import SEO from '../components/common/SEO'
import KoeTips from '../components/speech/KoeTips'

const DAILY_STORAGE_KEY = 'kando_speech_daily_progress_v1'

const TRACK_ICONS = {
  daily_10: Calendar,
  word_bank: BookOpen,
  sentences: MessageSquare,
  minimal_pairs: AudioLines,
  verbs: Zap,
  shadowing: Repeat,
}

const POS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'noun', label: 'Nouns' },
  { id: 'verb', label: 'Verbs' },
  { id: 'adjective', label: 'Adjectives' },
  { id: 'other', label: 'Other' },
]

function normalizeJapaneseSpeech(text = '') {
  return String(text)
    .replace(/[、。！？\s.,!?「」『』・]/g, '')
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .trim()
}

function levenshtein(a, b) {
  const matrix = Array.from({ length: b.length + 1 }, (_, i) => [i])
  for (let j = 0; j <= a.length; j += 1) {
    matrix[0][j] = j
  }
  for (let i = 1; i <= b.length; i += 1) {
    for (let j = 1; j <= a.length; j += 1) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        )
      }
    }
  }
  return matrix[b.length][a.length]
}

function calculateSimilarity(spoken, targetJp, targetReading) {
  const normSpoken = normalizeJapaneseSpeech(spoken)
  if (!normSpoken) return 0

  const candidates = [normalizeJapaneseSpeech(targetJp), normalizeJapaneseSpeech(targetReading)].filter(Boolean)
  let bestScore = 0

  for (const target of candidates) {
    if (normSpoken === target) return 100
    const longer = normSpoken.length >= target.length ? normSpoken : target
    const shorter = normSpoken.length >= target.length ? target : normSpoken
    const distance = levenshtein(longer, shorter)
    const ratio = Math.max(0, Math.round(((longer.length - distance) / longer.length) * 100))
    if (ratio > bestScore) bestScore = ratio
  }

  return bestScore
}

function readDailyStorage() {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function writeDailyStorage(data) {
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export default function SpeechPage() {
  const { t, locale, displayLanguage } = useI18n()
  const { studyLevel, unlocked } = useStudyLevel()
  const user = useAuthStore((s) => s.user)
  const userId = user?.id
  const userNativeLanguage = user?.nativeLanguage || (displayLanguage === 'ta' ? 'Tamil' : 'English')
  const addXP = useProgressStore((s) => s.addXP)

  const effectiveLocale = useMemo(() => {
    const raw = displayLanguage || locale || 'en'
    return raw === 'ta' || raw === 'hi' ? raw : 'en'
  }, [displayLanguage, locale])

  const todayKey = useMemo(() => getLocalDateKey(), [])
  const unlockedCounts = useMemo(
    () =>
      unlocked.reduce((acc, lvl) => {
        acc[lvl] = getLevelWordCount(lvl)
        return acc
      }, {}),
    [unlocked]
  )

  const [pickedLevel, setPickedLevel] = useState(studyLevel)
  const hasPickedLevelRef = useRef(false)
  const selectedLevel = unlocked.includes(pickedLevel) ? pickedLevel : studyLevel

  const [activeTrack, setActiveTrack] = useState('daily_10')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [dailyBatchOffset, setDailyBatchOffset] = useState(0)

  // Word Explorer state (1,500+ words per level)
  const [explorerQuery, setExplorerQuery] = useState('')
  const [explorerPos, setExplorerPos] = useState('all')
  const [explorerLimit, setExplorerLimit] = useState(24)

  // Daily progress state persisted per day + level
  const [dailyProgressMap, setDailyProgressMap] = useState(() => readDailyStorage())

  // Audio + Speech recognition state
  const [playbackRate, setPlaybackRate] = useState(0.95)
  const [isListening, setIsListening] = useState(false)
  const [result, setResult] = useState(null)
  const [supported] = useState(
    () => typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)
  )
  const recognitionRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const micHandleRef = useRef(null)
  const recordTimeoutRef = useRef(null)
  const recordStartedAtRef = useRef(0)

  // Koe Lab AI consent, tough words, slow-mo voice availability & fallback notice
  const [koeConsented, setKoeConsented] = useState(false)
  // Server flag KOE_TIPS_REVIEWED; unknown (e.g. offline) means unreviewed.
  const [koeTipsReviewed, setKoeTipsReviewed] = useState(false)
  const [showConsentModal, setShowConsentModal] = useState(false)
  const [consentSaving, setConsentSaving] = useState(false)
  const [toughWords, setToughWords] = useState([])
  const [aiChecking, setAiChecking] = useState(false)
  const [aiFallbackNotice, setAiFallbackNotice] = useState(null)
  const [missingJaVoice, setMissingJaVoice] = useState(false)
  const [micErrorMsg, setMicErrorMsg] = useState(null)
  const [micDevices, setMicDevices] = useState([])
  const [selectedMicId, setSelectedMicId] = useState('')
  const [showTypedFallback, setShowTypedFallback] = useState(false)
  const [typedInput, setTypedInput] = useState('')

  const canRecordAudio = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined',
    []
  )

  // Keep default level synced to studyLevel until user picks an unlocked tab manually
  useEffect(() => {
    if (!hasPickedLevelRef.current || !unlocked.includes(pickedLevel)) {
      setPickedLevel(studyLevel)
    }
  }, [studyLevel, unlocked, pickedLevel])

  useEffect(() => {
    if (!userId) return
    let active = true
    getKoeConsent()
      .then((res) => {
        if (active) {
          setKoeConsented(Boolean(res?.consented))
          setKoeTipsReviewed(res?.tipsReviewed === true)
        }
      })
      .catch(() => {})
    getKoeToughWords()
      .then((res) => {
        if (active && Array.isArray(res?.words)) setToughWords(res.words)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined
    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices?.() || []
      if (voices.length > 0) {
        const hasJa = voices.some((v) => String(v.lang || '').toLowerCase().startsWith('ja'))
        setMissingJaVoice(!hasJa)
      }
    }
    checkVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', checkVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', checkVoices)
    }
  }, [])

  useEffect(() => {
    let active = true
    const refreshDevices = () => {
      listAudioInputDevices().then((devices) => {
        if (!active) return
        setMicDevices(devices)
        setSelectedMicId((prev) =>
          prev && devices.some((d) => d.deviceId === prev) ? prev : devices[0]?.deviceId || ''
        )
      })
    }
    refreshDevices()
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices)
    return () => {
      active = false
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices)
    }
  }, [])

  useEffect(() => {
    const releaseActiveCapture = () => {
      try {
        recognitionRef.current?.stop?.()
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop()
        }
        micHandleRef.current?.release?.()
        micHandleRef.current = null
        if (recordTimeoutRef.current) {
          clearTimeout(recordTimeoutRef.current)
          recordTimeoutRef.current = null
        }
        setIsListening(false)
      } catch {
        // Ignore cleanup errors
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        releaseActiveCapture()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      releaseActiveCapture()
      try {
        window.speechSynthesis?.cancel?.()
      } catch {
        // Ignore speech synthesis cleanup errors
      }
    }
  }, [])

  const dailyBucketKey = `${userId || "guest"}:${todayKey}:${selectedLevel}:b${dailyBatchOffset}`
  const dailyBucket = useMemo(
    () => dailyProgressMap[dailyBucketKey] || { completedIds: [], xpAwarded: false },
    [dailyProgressMap, dailyBucketKey]
  )
  const completedDailySet = useMemo(() => new Set(dailyBucket.completedIds || []), [dailyBucket])

  const dailyWords = useMemo(
    () => getDailyRandomWords(selectedLevel, todayKey, effectiveLocale, dailyBatchOffset, 10),
    [selectedLevel, todayKey, effectiveLocale, dailyBatchOffset]
  )

  const levelWordPool = useMemo(
    () => getLevelWordPool(selectedLevel, effectiveLocale),
    [selectedLevel, effectiveLocale]
  )

  const filteredExplorerWords = useMemo(() => {
    const q = explorerQuery.trim().toLowerCase()
    return levelWordPool.filter((item) => {
      if (explorerPos !== 'all') {
        const pos = String(item.pos || '').toLowerCase()
        if (explorerPos === 'other') {
          if (pos.includes('noun') || pos.includes('verb') || pos.includes('adj')) return false
        } else if (!pos.includes(explorerPos)) {
          return false
        }
      }
      if (!q) return true
      return (
        item.jp.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.romaji.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q)
      )
    })
  }, [levelWordPool, explorerPos, explorerQuery])

  const toughTrackItems = useMemo(
    () =>
      toughWords.map((w) => ({
        id: `tough-${w.wordKey}`,
        wordKey: w.wordKey,
        jp: w.japanese,
        reading: w.reading,
        romaji: w.romaji,
        en: w.meaning || w.romaji || w.japanese,
        lastScore: w.lastScore,
        mastered: w.mastered,
        level: selectedLevel,
      })),
    [toughWords, selectedLevel]
  )

  const activeItems = useMemo(() => {
    if (activeTrack === 'daily_10') return dailyWords
    if (activeTrack === 'tough_words') return toughTrackItems
    if (activeTrack === 'word_bank') {
      return filteredExplorerWords.length > 0 ? filteredExplorerWords : levelWordPool
    }
    return getStaticTrackItems(activeTrack, selectedLevel, unlocked)
  }, [activeTrack, dailyWords, toughTrackItems, filteredExplorerWords, levelWordPool, selectedLevel, unlocked])

  const safeIndex = Math.min(currentIndex, Math.max(0, activeItems.length - 1))
  const current = activeItems[safeIndex] || (activeTrack === 'tough_words' ? null : dailyWords[0] || levelWordPool[0])
  const activeTrackMeta =
    activeTrack === 'tough_words'
      ? {
          id: 'tough_words',
          description: t('koe.tough_words_desc', 'Words you scored under 75% — drill them with slow-mo & mora feedback.'),
        }
      : SPEECH_TRACK_ORDER.find((tr) => tr.id === activeTrack) || SPEECH_TRACK_ORDER[0]

  const pitchData = useMemo(() => {
    if (!current) return null
    return getPitchAccent(current.word || current.jp, current.reading)
  }, [current])

  const moraeList = useMemo(() => {
    if (!current) return []
    const src = current.reading || current.jp || ''
    return tokenizeMorae(src)
  }, [current])

  const savingDaily = useRef(new Set())
  const [pendingDaily, setPendingDaily] = useState(() => new Set())
  const markItemCompleted = useCallback(async (itemId) => {
    if (!itemId || savingDaily.current.has(dailyBucketKey)) return
    const ids = [...new Set([...dailyBucket.completedIds, itemId])]
    if (dailyBucket.xpAwarded) return
    const save = (xpAwarded, gain) => {
      setDailyProgressMap(prev => ({
        ...prev, [dailyBucketKey]: { completedIds: ids, xpAwarded, gain },
      }))
    }
    save(false, 0)
    if (ids.length < 10) return
    savingDaily.current.add(dailyBucketKey)
    setPendingDaily(new Set(savingDaily.current))
    try {
      const reward = await addXP(30, userId, { event: 'koe_daily', wordIds: ids })
      save(true, reward.xpGained)
      playSuccess()
    } catch {
      toast.error('Could not save daily XP. Retry to finish.')
    } finally {
      savingDaily.current.delete(dailyBucketKey)
      setPendingDaily(new Set(savingDaily.current))
    }
  }, [dailyBucket, dailyBucketKey, addXP, userId])

  useEffect(() => { writeDailyStorage(dailyProgressMap) }, [dailyProgressMap])

  const handleSelectLevel = (lvl) => {
    if (!unlocked.includes(lvl) || lvl === selectedLevel) return
    hasPickedLevelRef.current = true
    playClick()
    setPickedLevel(lvl)
    setCurrentIndex(0)
    setDailyBatchOffset(0)
    setExplorerQuery('')
    setExplorerLimit(24)
    setResult(null)
  }

  const handleSelectTrack = (trackId) => {
    playClick()
    setActiveTrack(trackId)
    setCurrentIndex(0)
    setResult(null)
  }

  const handleShuffleDaily = () => {
    playSwoosh()
    setDailyBatchOffset((prev) => prev + 1)
    setCurrentIndex(0)
    setResult(null)
  }

  const handleRandomBankWord = () => {
    const source = filteredExplorerWords.length > 0 ? filteredExplorerWords : levelWordPool
    if (source.length === 0) return
    playSwoosh()
    const randomIdx = Math.floor(Math.random() * source.length)
    setCurrentIndex(randomIdx)
    setResult(null)
  }

  const speak = useCallback((text, rate = playbackRate) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      setMissingJaVoice(true)
      return
    }
    try {
      const voices = window.speechSynthesis.getVoices?.() || []
      const jaVoice = voices.find((v) => String(v.lang || '').toLowerCase().startsWith('ja'))
      if (voices.length > 0 && !jaVoice) {
        setMissingJaVoice(true)
      }
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'ja-JP'
      if (jaVoice) utterance.voice = jaVoice
      utterance.rate = rate
      window.speechSynthesis.speak(utterance)
    } catch {
      // Ignore speech synthesis errors in restricted environments
    }
  }, [playbackRate])

  const refreshToughWords = useCallback(() => {
    if (!userId) return
    getKoeToughWords()
      .then((res) => {
        if (Array.isArray(res?.words)) setToughWords(res.words)
      })
      .catch(() => {})
  }, [userId])

  const handleToggleConsent = async (consented, autoStart = false) => {
    setConsentSaving(true)
    try {
      const res = await updateKoeConsentApi(consented)
      const isConsented = Boolean(res?.consented)
      setKoeConsented(isConsented)
      setShowConsentModal(false)
      if (isConsented && autoStart) {
        void startAiAudioRecording()
      }
    } catch (err) {
      toast.error(err?.message || t('koe.consent_save_failed', 'Could not save audio preference. Please try again.'))
    } finally {
      setConsentSaving(false)
    }
  }

  const handleRemoveToughWord = async (wordKey) => {
    try {
      await removeKoeToughWord(wordKey)
      setToughWords((prev) => prev.filter((w) => w.wordKey !== wordKey))
    } catch {
      // Ignore delete error
    }
  }

  const runClientFallbackAnalysis = useCallback(
    (spokenText, notice) => {
      if (!current) return
      const analysis = analyzeMoraPronunciation({
        targetJapanese: current.jp,
        targetReading: current.reading || current.jp,
        heardTranscript: spokenText,
        nativeLanguage: userNativeLanguage,
      })
      setAiFallbackNotice(notice || null)
      setResult({
        spoken: spokenText,
        similarity: analysis.score,
        estimateLabel: analysis.estimateLabel,
        moraResults: analysis.moraResults,
        tips: analysis.tips,
        source: 'client',
      })
      if (analysis.score >= 75) {
        playSuccess()
        if (activeTrack === 'daily_10') markItemCompleted(current.id)
      } else {
        playError()
      }
    },
    [current, userNativeLanguage, activeTrack, markItemCompleted]
  )

  const startBrowserSpeechRecognition = useCallback(
    (fallbackNotice = null) => {
      if (!supported || !current) {
        setIsListening(false)
        return
      }
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      const recognition = new SpeechRecognition()
      recognition.lang = 'ja-JP'
      recognition.interimResults = false
      recognition.maxAlternatives = 1

      setResult(null)
      setMicErrorMsg(null)
      setIsListening(true)
      playClick()

      recognition.onresult = (event) => {
        const spoken = event.results[0][0].transcript
        runClientFallbackAnalysis(spoken, fallbackNotice)
        setIsListening(false)
      }

      recognition.onerror = (event) => {
        setIsListening(false)
        const classified = classifyMicError(event?.error)
        setMicErrorMsg(t(classified.i18nKey, classified.fallback))
        playError()
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognitionRef.current = recognition
      try {
        recognition.start()
      } catch {
        setIsListening(false)
        playError()
      }
    },
    [supported, current, runClientFallbackAnalysis]
  )

  const startAiAudioRecording = async () => {
    if (!current || !canRecordAudio) return
    setResult(null)
    setMicErrorMsg(null)
    setAiFallbackNotice(null)

    let micRes
    try {
      micRes = await acquireMicStream(() => {
        setIsListening(false)
        setMicErrorMsg(t('audio.err_device_unplugged', 'Microphone was disconnected or changed. Reconnect your mic and tap Retry.'))
      }, selectedMicId || undefined)
    } catch (micErr) {
      const classified = classifyMicError(micErr)
      setMicErrorMsg(t(classified.i18nKey, classified.fallback))
      playError()
      return
    }

    micHandleRef.current = micRes
    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
    const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported?.(type)) || ''
    const chunks = []

    try {
      // 64 kbps keeps a 10 s clip near ~80 KB, well under the server's 240 KB duration-budget cap
      // (backend KOE_MAX_COMPRESSED_BYTES). Browsers may ignore the hint; the server never trusts it.
      const recorderOptions = mimeType ? { mimeType, audioBitsPerSecond: 64000 } : { audioBitsPerSecond: 64000 }
      const recorder = new MediaRecorder(micRes.stream, recorderOptions)
      const actualMime = recorder.mimeType || mimeType || 'audio/webm'
      mediaRecorderRef.current = recorder
      recordStartedAtRef.current = Date.now()
      setIsListening(true)
      playClick()

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data)
      }

      recorder.onstop = async () => {
        if (recordTimeoutRef.current) {
          clearTimeout(recordTimeoutRef.current)
          recordTimeoutRef.current = null
        }
        micHandleRef.current?.release?.()
        micHandleRef.current = null
        setIsListening(false)

        const blob = new Blob(chunks, { type: actualMime })
        if (blob.size === 0) {
          setMicErrorMsg(t('koe.no_audio_captured', 'No audio was captured. Speak clearly into your microphone and try again.'))
          return
        }
        const durationSeconds = Math.max(0.2, Math.min(10, (Date.now() - recordStartedAtRef.current) / 1000))

        setAiChecking(true)
        try {
          const res = await checkPronunciation({
            audioBlob: blob,
            mimeType: actualMime,
            durationSeconds,
            targetJapanese: current.jp,
            targetReading: current.reading || current.jp,
            targetRomaji: current.romaji,
            meaning: current.en,
            nativeLanguage: userNativeLanguage,
          })
          setResult({
            spoken: res.transcript,
            similarity: res.score,
            estimateLabel: res.estimateLabel,
            moraResults: res.moraResults,
            tips: res.tips,
            tipsReviewed: res.tipsReviewed === true,
            advisoryDurationSec: res.advisoryDurationSec,
            source: 'ai',
          })
          if (res.score >= 75) {
            playSuccess()
            if (activeTrack === 'daily_10') markItemCompleted(current.id)
          } else {
            playError()
          }
          refreshToughWords()
        } catch (err) {
          const code = err?.code
          const notice =
            code === 'KOE_USER_QUOTA_EXCEEDED' || code === 'KOE_GLOBAL_QUOTA_EXCEEDED'
              ? t('koe.quota_fallback', 'Daily AI quota reached — using offline mora analyzer.')
              : t('koe.ai_fallback', 'AI speech check unavailable — using offline mora analyzer.')
          setAiFallbackNotice(notice)
          // Fall back cleanly to browser recognition or prompt user to retry in browser mode
          if (supported) {
            startBrowserSpeechRecognition(notice)
          }
        } finally {
          setAiChecking(false)
        }
      }

      recorder.start()
      recordTimeoutRef.current = setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop()
        }
      }, 10_000)
    } catch {
      micHandleRef.current?.release?.()
      micHandleRef.current = null
      setIsListening(false)
      startBrowserSpeechRecognition()
    }
  }

  const startListening = () => {
    if (!current) return
    if (userId && canRecordAudio) {
      if (!koeConsented) {
        setShowConsentModal(true)
        return
      }
      void startAiAudioRecording()
      return
    }
    startBrowserSpeechRecognition()
  }

  const stopListening = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    recognitionRef.current?.stop?.()
    setIsListening(false)
  }

  const handleNext = useCallback(() => {
    if (activeItems.length === 0) return
    playSwoosh()
    setResult(null)
    setCurrentIndex((prev) => (prev + 1) % activeItems.length)
  }, [activeItems.length])

  const handlePrev = useCallback(() => {
    if (activeItems.length === 0) return
    playSwoosh()
    setResult(null)
    setCurrentIndex((prev) => (prev - 1 + activeItems.length) % activeItems.length)
  }, [activeItems.length])

  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return
      if (e.key === 'ArrowRight') handleNext()
      if (e.key === 'ArrowLeft') handlePrev()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleNext, handlePrev])

  const getScoreColor = (score) => {
    if (score >= 85) return 'text-emerald-500'
    if (score >= 65) return 'text-amber-500'
    return 'text-rose-500'
  }

  const isCurrentDailyCompleted = activeTrack === 'daily_10' && current && completedDailySet.has(current.id)
  const dailyDoneCount = Math.min(completedDailySet.size, dailyWords.length)
  const explorerVisibleItems = useMemo(
    () => filteredExplorerWords.slice(0, explorerLimit),
    [filteredExplorerWords, explorerLimit]
  )

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-24 pt-2 space-y-5">
      <SEO
        title="Koe Lab (声ラボ) — AI Pronunciation & Mora Studio"
        description="Practice Japanese pronunciation with Koe Lab (声ラボ): AI-estimated mora breakdown, slow-mo audio, curated coaching tips, and My Tough Words drills."
        path="/koe-lab"
      />

      {/* Studio Header Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 text-white shadow-lg border border-indigo-400/20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-orange-500/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {t('koe.title', 'Koe Lab (声ラボ)')}
              </h1>
              <p className="text-xs sm:text-sm text-indigo-100/80 mt-0.5">
                {activeTrackMeta.description}
              </p>
            </div>

            {/* Daily 10 Status Badge & Equalizer Animation */}
            <div className="flex items-center gap-3 self-start sm:self-auto bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-3.5 py-2.5">
              <div className="flex items-end gap-0.5 h-5" aria-hidden="true">
                {[0.55, 1, 0.7, 0.9, 0.45].map((h, i) => (
                  <motion.span
                    key={i}
                    animate={{ scaleY: [h, 1, h * 0.5, 0.9, h] }}
                    transition={{
                      repeat: Infinity,
                      duration: 1.5,
                      delay: i * 0.14,
                      ease: 'easeInOut',
                    }}
                    className="w-1 h-5 rounded-full bg-amber-300 origin-bottom"
                  />
                ))}
              </div>
              <div className="leading-tight">
                <div className="text-2xs font-bold uppercase tracking-wider text-indigo-200">
                  Daily 10 ({selectedLevel})
                </div>
                <div className="text-sm font-extrabold text-white">
                  {dailyDoneCount} / {dailyWords.length || 10} Done
                </div>
              </div>
            </div>
          </div>

          {/* Unlocked JLPT Level Selector */}
          {unlocked.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10" role="group" aria-label="JLPT Level">
              <span className="text-xs font-semibold text-indigo-200 mr-1">
                {t('speech.your_level', 'Level')}:
              </span>
              {unlocked.map((lvl) => {
                const active = selectedLevel === lvl
                const count = unlockedCounts[lvl] || 0
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSelectLevel(lvl)}
                    aria-label={`${lvl} (${count.toLocaleString()} words)`}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                        : 'bg-white/10 text-indigo-100 hover:bg-white/20'
                    }`}
                  >
                    <span>{lvl}</span>
                    <span
                      className={`text-3xs font-semibold ${
                        active ? 'text-slate-800' : 'text-indigo-200/75'
                      }`}
                    >
                      {count.toLocaleString()}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : null}

          {/* Track Navigation Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1" role="tablist" aria-label="Koe Lab Tracks">
            {SPEECH_TRACK_ORDER.map((track) => {
              const Icon = TRACK_ICONS[track.id] || MessageSquare
              const active = activeTrack === track.id
              return (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectTrack(track.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'bg-white/10 text-indigo-100 hover:bg-white/20'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(track.titleKey, track.titleDefault)}</span>
                </button>
              )
            })}
            {userId && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTrack === 'tough_words'}
                onClick={() => handleSelectTrack('tough_words')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeTrack === 'tough_words'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'bg-white/10 text-indigo-100 hover:bg-white/20'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('koe.tough_words_tab', 'My Tough Words')}</span>
                {toughWords.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-3xs bg-rose-500 text-white">
                    {toughWords.length}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </motion.section>

      {/* AI Audio Consent Status & Revocation / Explicit Prompt */}
      {userId && koeConsented && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('koe.consent_active', 'AI audio check enabled (audio is never stored or logged).')}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleConsent(false)}
            disabled={consentSaving}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            {t('koe.revoke_consent', 'Revoke AI Audio Consent')}
          </button>
        </div>
      )}

      {showConsentModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-indigo-500/30 bg-card p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <h2 className="text-sm font-black text-foreground">
                  {t('koe.consent_title', 'Allow AI Pronunciation Check?')}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(
                    'koe.consent_body',
                    'When you tap the mic, Koe Lab sends your short (<=10s) audio clip with language=ja to Groq Whisper to estimate mora accuracy. Kando never stores or logs your audio, and you can revoke consent anytime.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConsentModal(false)
                  startBrowserSpeechRecognition()
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-border bg-muted hover:bg-muted/80 text-foreground cursor-pointer"
              >
                {t('koe.browser_only', 'Use Browser-Only Mode')}
              </button>
              <button
                type="button"
                onClick={() => void handleToggleConsent(true, true)}
                disabled={consentSaving}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {t('koe.allow_ai_audio', 'Allow AI Audio Check')}
              </button>
            </div>
          </div>
        </div>
      )}

      {missingJaVoice && (
        <div role="status" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {t(
              'koe.no_ja_voice',
              'No Japanese voice is installed in your browser/device settings. Install a Japanese TTS voice or use AI voice check.'
            )}
          </span>
        </div>
      )}

      {aiFallbackNotice && (
        <div role="status" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{aiFallbackNotice}</span>
        </div>
      )}

      {activeTrack === 'tough_words' && toughTrackItems.length === 0 && (
        <div className="rounded-3xl border border-dashed border-border p-8 text-center space-y-2 bg-surface">
          <Bookmark className="w-8 h-8 mx-auto text-muted-foreground/60" aria-hidden="true" />
          <p className="text-sm font-bold text-foreground">
            {t('koe.tough_words_empty_title', 'No tough words saved yet')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('koe.tough_words_empty_hint', 'Any word you score under 75% in Koe Lab is automatically saved here for focused practice.')}
          </p>
        </div>
      )}

      {/* Track Specific Toolbar: Daily 10 Queue Strip */}
      {activeTrack === 'daily_10' && (
        <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-foreground">
                Today&apos;s {selectedLevel} Random 10
              </h2>
              <span className="text-xs text-muted-foreground">
                Drawn from {levelWordPool.length.toLocaleString()} {selectedLevel} words
              </span>
            </div>

            <div className="flex items-center gap-2">
              {pendingDaily.has(dailyBucketKey) ? (
                <span role="status">Saving XP…</span>
              ) : !dailyBucket.xpAwarded && dailyBucket.completedIds.length >= 10 && (
                <button type="button" onClick={() => markItemCompleted(dailyBucket.completedIds[0])}>Retry save</button>
              )}
              {dailyBucket.xpAwarded && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  +{dailyBucket.gain} XP Earned
                </span>
              )}
              <button
                type="button"
                onClick={handleShuffleDaily}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Shuffle 10 New</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {dailyWords.map((wordItem, idx) => {
              const isSelected = idx === safeIndex
              const isDone = completedDailySet.has(wordItem.id)
              return (
                <button
                  key={wordItem.id}
                  type="button"
                  onClick={() => {
                    playClick()
                    setCurrentIndex(idx)
                    setResult(null)
                  }}
                  title={`${wordItem.jp} — ${wordItem.en}`}
                  className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 px-1 text-center border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20'
                      : isDone
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-border bg-background hover:bg-muted/60 text-foreground'
                  }`}
                >
                  <span className="text-3xs font-bold opacity-70">#{idx + 1}</span>
                  <span className="font-japanese text-xs font-bold truncate max-w-full px-0.5">
                    {wordItem.jp}
                  </span>
                  {isDone && (
                    <span
                      aria-label="Completed"
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs"
                    >
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Track Specific Toolbar: 1,000+ Word Explorer Filter & Picker */}
      {activeTrack === 'word_bank' && (
        <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={explorerQuery}
                onChange={(e) => {
                  setExplorerQuery(e.target.value)
                  setCurrentIndex(0)
                  setExplorerLimit(24)
                }}
                placeholder={`Filter ${levelWordPool.length.toLocaleString()} ${selectedLevel} words by kanji, kana, romaji, or meaning...`}
                aria-label="Filter vocabulary bank"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {POS_FILTERS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => {
                    setExplorerPos(pos.id)
                    setCurrentIndex(0)
                    setExplorerLimit(24)
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    explorerPos === pos.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleRandomBankWord}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Random</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {explorerVisibleItems.length.toLocaleString()} of{' '}
              {filteredExplorerWords.length.toLocaleString()} matching {selectedLevel} words
            </span>
          </div>

          {filteredExplorerWords.length === 0 ? (
            <div className="text-center py-4 text-xs text-muted-foreground">
              No words matched &ldquo;{explorerQuery}&rdquo;. Try clearing the search filter.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {explorerVisibleItems.map((item, idx) => {
                  const active = idx === safeIndex
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playClick()
                        setCurrentIndex(idx)
                        setResult(null)
                      }}
                      className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                          : 'border-border/70 bg-background hover:bg-muted/50'
                      }`}
                    >
                      <div className="font-japanese text-sm font-bold text-foreground truncate">
                        {item.jp}
                      </div>
                      <div className="text-2xs text-muted-foreground truncate">
                        {item.reading !== item.jp ? `${item.reading} · ` : ''}
                        {item.en}
                      </div>
                    </button>
                  )
                })}
              </div>

              {explorerLimit < filteredExplorerWords.length && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setExplorerLimit((prev) => prev + 36)}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold border border-border bg-muted/40 hover:bg-muted text-foreground cursor-pointer"
                  >
                    Load 36 More Words ({filteredExplorerWords.length - explorerLimit} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Main Active Practice Card */}
      {current && (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeTrack}-${selectedLevel}-${current.id}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="rounded-3xl border shadow-sm p-6 sm:p-8 space-y-5 bg-surface border-border"
          >
            {/* Card Header Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-bold text-muted-foreground tracking-wider uppercase">
                  ITEM {safeIndex + 1} / {activeItems.length}
                </span>
                <span className="px-2 py-0.5 rounded-full font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                  JLPT {current.level || selectedLevel}
                </span>
                {current.pos && (
                  <span className="px-2 py-0.5 rounded-full font-semibold bg-muted text-muted-foreground capitalize">
                    {current.pos}
                  </span>
                )}
                {current.pitchTag && (
                  <span className="px-2 py-0.5 rounded-full font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                    {current.pitchTag}
                  </span>
                )}
              </div>

              {activeTrack === 'daily_10' ? (
                <button
                  type="button"
                  onClick={() => markItemCompleted(current.id)}
                  disabled={isCurrentDailyCompleted}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isCurrentDailyCompleted
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-default'
                      : 'bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isCurrentDailyCompleted ? 'Practiced Today' : 'Mark Practiced'}</span>
                </button>
              ) : (
                <div className="flex gap-1" aria-hidden="true">
                  {activeItems.slice(0, 12).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === safeIndex ? 'w-5 bg-primary' : 'w-1.5 bg-muted'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Minimal Pair Contrast Banner */}
            {current.contrast && (
              <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 rounded-xl p-2.5 text-center text-xs font-bold text-amber-800 dark:text-amber-200">
                {current.contrast}
              </div>
            )}

            {/* Target Word / Phrase */}
            <div className="text-center space-y-2 py-2">
              <div className="font-japanese text-4xl sm:text-5xl font-black tracking-wide leading-snug text-foreground">
                {current.jp}
              </div>
              {current.reading && current.reading !== current.jp && (
                <p className="font-japanese text-lg font-bold text-primary/90">
                  {current.reading}
                </p>
              )}
              {current.romaji && (
                <p className="text-sm font-semibold text-muted-foreground tracking-wide">
                  {current.romaji}
                </p>
              )}
              <p className="text-base sm:text-lg font-bold text-foreground/85 pt-0.5">
                {current.en}
              </p>
            </div>

            {/* Pitch Contour OR Mora Rhythm Strip */}
            {pitchData ? (
              <div className="max-w-sm mx-auto">
                <PitchContourVisualizer
                  word={current.word || current.jp}
                  reading={current.reading}
                  showParticle
                />
              </div>
            ) : (
              moraeList.length > 0 && (
                <div className="max-w-md mx-auto rounded-2xl border border-border/70 bg-muted/30 px-4 py-3 text-center space-y-2">
                  <div className="flex items-center justify-between text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Mora Timing Rhythm</span>
                    <span>{moraeList.length} {moraeList.length === 1 ? 'mora' : 'morae'}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {moraeList.map((mora, idx) => (
                      <span
                        key={`${mora}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-card border border-border font-japanese text-sm font-bold text-foreground shadow-xs"
                      >
                        {mora}
                      </span>
                    ))}
                  </div>
                </div>
              )
            )}

            {/* Example Sentence Context when available */}
            {current.exampleJp && (
              <div className="rounded-2xl border border-border/60 bg-muted/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-0.5 text-center sm:text-left">
                  <div className="font-japanese text-sm font-bold text-foreground">
                    {current.exampleJp}
                  </div>
                  {current.exampleEn && (
                    <div className="text-xs text-muted-foreground">{current.exampleEn}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speak(current.exampleJp, playbackRate)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-card border border-border hover:bg-muted text-foreground transition-colors shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Listen Example</span>
                </button>
              </div>
            )}

            {/* Native Audio Speed Controls */}
            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap pt-1">
              {[
                { rate: 1.0, label: t('speech.listen_normal', 'Listen Normal') + ' (1.0x)', accent: true },
                { rate: 0.85, label: 'Clear Pace (0.85x)', accent: false },
                { rate: 0.65, label: t('koe.slow_mo', 'Slow-Mo') + ' (0.65x)', accent: false },
              ].map((opt) => (
                <button
                  key={opt.rate}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(opt.rate)
                    speak(current.jp, opt.rate)
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all active:scale-95 cursor-pointer border ${
                    opt.accent
                      ? 'bg-orange-50 hover:bg-orange-100 text-orange-700 dark:bg-orange-500/10 dark:hover:bg-orange-500/20 dark:text-orange-300 border-orange-200/60 dark:border-orange-500/25'
                      : playbackRate === opt.rate
                        ? 'bg-primary/10 text-primary border-primary/30'
                        : 'bg-muted/60 hover:bg-muted text-foreground border-border/60'
                  }`}
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {/* Animated Microphone Stage */}
            <div className="flex flex-col items-center justify-center pt-2">
              {micDevices.length > 1 && (
                <div className="mb-3 flex items-center justify-center gap-2 text-xs">
                  <label htmlFor="koe-mic-select" className="text-muted-foreground font-semibold">
                    {t('koe.mic_label', 'Microphone')}:
                  </label>
                  <select
                    id="koe-mic-select"
                    value={selectedMicId}
                    onChange={(e) => setSelectedMicId(e.target.value)}
                    className="rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground max-w-[220px] truncate"
                  >
                    {micDevices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="relative flex items-center justify-center">
                {isListening && (
                  <>
                    <motion.span
                      animate={{ scale: [1, 1.45, 1], opacity: [0.45, 0, 0.45] }}
                      transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut' }}
                      className="absolute w-20 h-20 rounded-full bg-rose-500/40 pointer-events-none"
                    />
                    <motion.span
                      animate={{ scale: [1, 1.75, 1], opacity: [0.3, 0, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1.4, delay: 0.35, ease: 'easeOut' }}
                      className="absolute w-20 h-20 rounded-full bg-orange-400/30 pointer-events-none"
                    />
                  </>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={isListening ? stopListening : startListening}
                  disabled={aiChecking || (!canRecordAudio && !supported)}
                  aria-label={isListening ? 'Stop recording pronunciation' : 'Start speaking pronunciation'}
                  className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-all ${
                    isListening
                      ? 'bg-rose-500 shadow-rose-500/40 ring-4 ring-rose-400/30 text-white'
                      : 'bg-gradient-to-tr from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-500/25'
                  } disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed`}
                >
                  {isListening ? (
                    <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.85 }}>
                      <MicOff className="w-8 h-8 text-white" />
                    </motion.div>
                  ) : (
                    <Mic className="w-8 h-8 text-white" />
                  )}
                </motion.button>
              </div>

              <p className="text-xs font-bold mt-3 text-muted-foreground text-center">
                {aiChecking
                  ? t('koe.analyzing', 'Analyzing your pronunciation...')
                  : !canRecordAudio && !supported
                    ? t('koe.browser_unsupported', 'Live speech scoring works in modern browsers — use Slow-Mo Listen + Mark Practiced anytime')
                    : isListening
                      ? t('speech.listening', 'Listening... speak clearly in Japanese')
                      : t('speech.tap_to_speak', 'Tap to speak & check pronunciation')}
              </p>
              {micErrorMsg && (
                <div role="alert" className="mt-2 flex flex-col items-center gap-2 text-center">
                  <p className="text-xs font-semibold text-rose-500">{micErrorMsg}</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMicErrorMsg(null)
                        startListening()
                      }}
                      className="px-3 py-1 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-500/20 cursor-pointer"
                    >
                      {t('koe.retry_mic', 'Retry Mic')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTypedFallback(true)}
                      className="px-3 py-1 rounded-xl border border-border bg-surface text-foreground text-xs font-bold hover:bg-muted cursor-pointer"
                    >
                      {t('koe.use_text_fallback', 'Type instead')}
                    </button>
                  </div>
                </div>
              )}
              {!micErrorMsg && (
                <button
                  type="button"
                  onClick={() => setShowTypedFallback((v) => !v)}
                  className="mt-2 text-2xs font-semibold text-muted-foreground hover:text-foreground underline cursor-pointer"
                >
                  {showTypedFallback
                    ? t('koe.hide_text_fallback', 'Hide text-only check')
                    : t('koe.use_text_fallback', 'No microphone? Type instead')}
                </button>
              )}
              {showTypedFallback && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!typedInput.trim()) return
                    runClientFallbackAnalysis(
                      typedInput.trim(),
                      t('koe.typed_fallback_notice', 'Text-only check — using offline mora analyzer.')
                    )
                  }}
                  className="mt-3 w-full max-w-sm flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={typedInput}
                    onChange={(e) => setTypedInput(e.target.value)}
                    placeholder={t('koe.type_placeholder', 'Type kana or word to check morae...')}
                    aria-label={t('koe.type_placeholder', 'Type kana or word to check morae')}
                    className="flex-1 min-w-0 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <button
                    type="submit"
                    disabled={!typedInput.trim()}
                    className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-45 cursor-pointer"
                  >
                    {t('koe.check_text', 'Check')}
                  </button>
                </form>
              )}
              {activeTrack === 'tough_words' && current?.wordKey && (
                <button
                  type="button"
                  onClick={() => void handleRemoveToughWord(current.wordKey)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('koe.remove_tough_word', 'Remove from My Tough Words')}</span>
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Recognition Result Card */}
      <AnimatePresence>
        {result && current && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-3xl border shadow-sm p-5 bg-surface border-border space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Award
                  className={`w-5 h-5 ${result.similarity >= 80 ? 'text-emerald-500' : 'text-amber-500'}`}
                  aria-hidden="true"
                />
                <h3 className="font-bold text-foreground">
                  {t('speech.pronunciation_score', 'Pronunciation Result')}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>{result.estimateLabel || 'AI estimate'}</span>
                </span>
              </div>
              <span className={`text-2xl font-black ${getScoreColor(result.similarity)}`}>
                {result.similarity}%
              </span>
            </div>

            {Array.isArray(result.moraResults) && result.moraResults.length > 0 && (
              <div className="flex flex-wrap gap-1.5 justify-center py-1">
                {result.moraResults.map((m, idx) => {
                  const tone =
                    m.status === 'matched'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                      : m.status === 'shortened'
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                        : m.status === 'confused'
                          ? 'bg-orange-500/15 border-orange-500/40 text-orange-800 dark:text-orange-200'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                  return (
                    <button
                      key={`${m.mora}-${idx}`}
                      type="button"
                      onClick={() => speak(m.mora, 0.65)}
                      title={m.heard ? `${m.status} (heard: ${m.heard})` : m.status}
                      className={`px-2.5 py-1.5 rounded-xl border text-center cursor-pointer transition-transform active:scale-95 ${tone}`}
                    >
                      <div className="font-japanese text-sm font-black">{m.mora}</div>
                      <div className="text-3xs font-bold uppercase tracking-tight">{m.status}</div>
                    </button>
                  )
                })}
              </div>
            )}

            <div className="space-y-1.5 text-sm bg-muted/40 rounded-2xl p-3.5 border border-border/40">
              <div className="flex gap-2">
                <span className="w-20 flex-shrink-0 text-xs font-bold text-muted-foreground uppercase">
                  {t('speech.you_said', 'You said')}:
                </span>
                <span className="font-bold text-foreground">{result.spoken || '(silence)'}</span>
              </div>
              <div className="flex gap-2">
                <span className="w-20 flex-shrink-0 text-xs font-bold text-muted-foreground uppercase">
                  {t('speech.target', 'Target')}:
                </span>
                <span className="font-bold text-orange-600 dark:text-orange-400">
                  {current.reading || current.jp}
                </span>
              </div>
            </div>

            <div className="rounded-full h-2.5 bg-muted overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${result.similarity}%` }}
                className={`h-full rounded-full transition-all ${
                  result.similarity >= 85
                    ? 'bg-emerald-500'
                    : result.similarity >= 65
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
              />
            </div>

            <KoeTips
              tips={result.tips}
              reviewed={result.source === 'ai' ? result.tipsReviewed === true : koeTipsReviewed}
            />

            <p className="text-center text-xs font-bold text-foreground/80 pt-1">
              {result.similarity >= 85
                ? t('koe.feedback_high', 'Strong rhythm estimate! Listen once at 0.65x if you want to double-check vowel length.')
                : result.similarity >= 65
                  ? t('koe.feedback_mid', 'Close attempt! Listen at 0.65x slow-mo once more and match each mora beat.')
                  : t('koe.feedback_low', 'Keep practicing! Tap any highlighted mora above and listen at 0.65x speed.')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Previous / Next Navigation */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handlePrev}
          className="flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm shadow-sm transition-all border bg-surface border-border text-foreground hover:bg-muted active:scale-95 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t('common.previous', 'Previous')}</span>
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm shadow-sm transition-all border bg-surface border-border text-foreground hover:bg-muted active:scale-95 cursor-pointer"
        >
          <span>{t('common.next', 'Next')}</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
