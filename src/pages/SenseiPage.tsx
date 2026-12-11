import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Volume2,
  VolumeX,
  Send,
  Square,
  Mic,
  MicOff,
  RotateCcw,
  Camera,
  Wrench,
  Smile,
  Compass,
  MessageCircle,
  HelpCircle,
  History,
  Trash2,
  User as UserIcon
} from 'lucide-react';

import SenseiCharacter from '../components/sensei/SenseiCharacter';
import SenseiActionStrip from '../components/sensei/SenseiActionStrip';
import { SlimeAccessory } from '../components/sensei/KandoSlime3D';
import SenseiMarkdown from '../components/sensei/SenseiMarkdown';
import KandoSlime, { SlimeMood } from '../components/mascot/KandoSlime';
import { audioService, localeToTtsLang } from '../services/audioService';
import { useSenseiStore } from '../store/senseiStore';
import { useAuthStore } from '../store/authStore';
import { useProgressStore } from '../store/progressStore';
import { SenseiAnimationState } from '../components/sensei/controllers/SenseiAnimationController';
import { SenseiEmotion } from '../components/sensei/controllers/SenseiExpressionController';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { useSettingsStore } from '../store/settingsStore';
import { useI18n } from '../i18n';
import SEO from '../components/common/SEO';

const QUICK_PROMPTS = [
  "What did we talk about last session?",
  "What are my current weak spots?",
  "Teach me the difference between は and が",
  "What is my study recommendation today?",
  "Can we practice polite Japanese greetings?"
];

export default function SenseiPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const {
    messages,
    historyArchive,
    learnerMemory,
    startFreshSession,
    isTyping,
    speechEnabled,
    toggleSpeech,
    speechState,
    stopSpeech,
    sendMessage,
    executeAction,
    animationState,
    setAnimationState,
    emotion,
    greet,
    triggerCelebration,
    fetchHistory,
    clearHistory,
    targetDirection,
    qaMode,
    toggleQaMode,
    cameraMode,
    setCameraMode,
    toggleCameraMode,
    dioramaRotation,
    rotateLeft,
    rotateRight,
    resetRotation
  } = useSenseiStore();

  const [input, setInput] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [slimeAccessory, setSlimeAccessory] = useState<SlimeAccessory>('auto');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleInteractHana = () => {
    greet();
  };

  const handlePokeSlime = () => {
    triggerCelebration('Slime Poke');
  };

  const explanationLang = useSettingsStore(s => s.explanationLanguage || 'en');
  const speechLang = localeToTtsLang(explanationLang);
  const { isListening, transcript, isSupported: isSttSupported, startListening, stopListening } = useSpeechToText(speechLang);

  // Sync Speech-to-Text transcript into input field
  useEffect(() => {
    if (transcript) {
      setInput(transcript);
    }
  }, [transcript]);

  // Auto-enable QA mode if ?dev=true or ?qa=true is present
  useEffect(() => {
    (window as any).__senseiStore = useSenseiStore;
    if (searchParams.get('dev') === 'true' || searchParams.get('qa') === 'true') {
      useSenseiStore.getState().setQaMode(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (messages.length === 0) {
      fetchHistory();
    }
  }, [messages.length, fetchHistory]);

  // Auto-adapt greeting when language changes in Navbar / Settings
  const prevLangRef = useRef(explanationLang);
  useEffect(() => {
    if (prevLangRef.current && prevLangRef.current !== explanationLang) {
      // User switched language! Trigger a warm greeting in the new language
      greet();
    }
    prevLangRef.current = explanationLang;
  }, [explanationLang, greet]);

  const handleSend = async (text: string) => {
    if (!text.trim() || isTyping) return;
    if (isListening) stopListening();

    const res = await sendMessage(text);
    if (res?.action && res.action.type === 'navigate' && !res.action.payload?.path?.includes('sensei')) {
      executeAction(res.action, navigate);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const msg = input.trim();
    setInput('');
    handleSend(msg);
  };

  const toggleMic = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening(speechLang, (finalText) => {
        if (finalText.trim()) {
          setInput(finalText);
        }
      });
    }
  };

  const handleReplayAudio = (content: string) => {
    if (!content) return;
    useSenseiStore.getState().stopSpeech();
    useSenseiStore.getState().setSpeechState('speaking');
    audioService.speak(content, {
      onStart: () => useSenseiStore.getState().setSpeechState('speaking'),
      onEnd: () => useSenseiStore.getState().setSpeechState('idle'),
      onError: () => useSenseiStore.getState().setSpeechState('idle')
    });
  };

  const user = useAuthStore(s => s.user || s.profile);
  const userName = user?.username || 'Student';
  const userLevel = useProgressStore(s => s.userLevel || 6);

  // Auto-detect gender purely from login/registration preference:
  // 'female' -> Mrs. Slime (Pink), 'male'/other -> Mr. Slime (Blue)
  const savedGender = typeof window !== 'undefined' ? localStorage.getItem('kando_user_gender') : null;
  const userGender = (user as any)?.gender || (user as any)?.sex || savedGender || 'male';
  const slimePersona: 'mr' | 'mrs' = userGender.toLowerCase() === 'female' ? 'mrs' : 'mr';

  // Dynamic Slime expressions:
  // - User typing in chat bubble -> 'studying' (Hachimaki headband & Kanji book)
  // - Hana-sensei speaking -> 'listening' (Attentive face, eyes looking left towards Sensei, music notes)
  // - Hana-sensei thinking/answering -> 'curious' (Looking attentively)
  // - Celebration -> 'celebrating' (Star eyes & confetti)
  // - Idle -> 'waving'
  const isUserTyping = input.trim().length > 0;
  const activeSlimeMood: SlimeMood = isUserTyping
    ? 'studying'
    : speechState === 'speaking'
    ? 'listening'
    : isTyping
    ? 'curious'
    : emotion === 'celebrating' || animationState === 'celebrating'
    ? 'celebrating'
    : 'waving';

  // Get the latest assistant message to display in the live in-stage bubble
  const latestAssistantMessage = [...messages].reverse().find(m => m.role === 'assistant');
  const latestUserMessage = [...messages].reverse().find(m => m.role === 'user');

  return (
    <div className="h-[calc(100dvh-10.25rem)] min-h-[420px] md:h-[calc(100vh-5.5rem)] md:min-h-[580px] flex flex-col relative rounded-3xl overflow-hidden border border-border/70 shadow-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <SEO
        title="Hana-sensei 3D Studio - 花先生"
        description="Interactive 3D Japanese teacher Hana-sensei. Voice-enabled conversational practice, grammar explanations, custom study plans, and live corrections."
        path="/sensei"
      />
      {/* ─── FULL 3D CHARACTER STAGE CANVAS & 2-WAY CLASSROOM ─── */}
      <main className="flex-1 w-full h-full relative overflow-hidden" aria-label="3D Hana-sensei Stage">
        {/* Full-bleed 3D Character Canvas (Hana-sensei on the LEFT, 3D Kando Slime on the RIGHT, Dialogue INSIDE 3D) */}
        <div className="absolute inset-0 z-0">
          <SenseiCharacter
            state={animationState}
            mode={cameraMode}
            targetDirection="right"
            stageSide="left"
            slimePersona={slimePersona}
            slimeMood={activeSlimeMood}
            showSlime={true}
            slimeAccessory={slimeAccessory}
            onInteractHana={handleInteractHana}
            onPokeSlime={handlePokeSlime}
            isSpeaking={speechState === 'speaking'}
            latestAssistantMessage={latestAssistantMessage}
            latestUserMessage={latestUserMessage}
            isTyping={isTyping}
            onReplayAudio={handleReplayAudio}
            onStopAudio={stopSpeech}
            userName={userName}
            userLevel={userLevel}
            input={input}
            onInputChange={setInput}
            onSubmit={handleSubmit}
            onSend={handleSend}
            isListening={isListening}
            isSttSupported={isSttSupported}
            onToggleMic={toggleMic}
            quickPrompts={QUICK_PROMPTS}
          />
        </div>

        {/* ─── SINGLE UNIFIED 3D ACTION STUDIO & SESSION CONTROLLER (ZERO OVERLAP) ─── */}
        <SenseiActionStrip
          currentAction={animationState}
          onSelectAction={(act) => setAnimationState(act)}
          cameraMode={cameraMode}
          onSelectCamera={(m) => setCameraMode(m)}
          slimeAccessory={slimeAccessory}
          onSelectAccessory={setSlimeAccessory}
          dioramaRotation={dioramaRotation}
          onRotateLeft={rotateLeft}
          onRotateRight={rotateRight}
          onResetRotation={resetRotation}
          onFreshSession={() => startFreshSession({ speak: true })}
          onShowHistory={() => setShowHistory(true)}
          speechState={speechState === 'speaking' || speechState === 'listening' ? speechState : 'idle'}
          speechEnabled={speechEnabled}
          onToggleSpeech={toggleSpeech}
          onStopSpeech={stopSpeech}
        />
      </main>

      {/* ─── OPTIONAL SLIDE-OUT DIALOGUE HISTORY DRAWER ─── */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, x: 340 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 340 }}
            transition={{ duration: 0.25 }}
            className="absolute top-0 right-0 bottom-0 w-[88vw] max-w-sm sm:w-96 bg-card/95 backdrop-blur-2xl border-l border-border/80 z-30 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-sm text-foreground">Dialogue Archive</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {historyArchive.length} messages
                </span>
              </div>
              <button
                onClick={() => setShowHistory(false)}
                className="p-1.5 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {historyArchive.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-muted/50 flex items-center justify-center text-xl">
                    📜
                  </div>
                  <p className="font-medium text-xs text-foreground">No past history yet</p>
                  <p className="text-[11px] leading-relaxed">
                    Conversations you have with Hana-sensei are automatically remembered here.
                  </p>
                </div>
              ) : (
                historyArchive.map((m, i) => (
                  <div
                    key={m.id || i}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] text-muted-foreground mb-1">
                      {m.role === 'user' ? 'You' : 'Hana-sensei'}
                    </span>
                    <div
                      className={`p-3 rounded-2xl text-xs max-w-[90%] leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-tr-xs'
                          : 'bg-muted/80 text-foreground border border-border/40 rounded-tl-xs'
                      }`}
                    >
                      {m.role === 'user' ? m.content : <SenseiMarkdown content={m.content} />}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {historyArchive.length > 0 && (
              <div className="p-3 border-t border-border bg-muted/20 flex items-center justify-between">
                <span className="text-[10.5px] text-muted-foreground">Persistent Memory Active</span>
                <button
                  onClick={() => {
                    if (window.confirm("Are you sure you want to completely clear your historical conversation logs?")) {
                      clearHistory();
                    }
                  }}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-3 h-3" /> Clear Archive
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
