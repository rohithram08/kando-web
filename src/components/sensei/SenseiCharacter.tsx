import React, { useState, Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Html, Billboard } from '@react-three/drei';
import { RotateCcw, Send, Mic, MicOff, Keyboard, Square } from 'lucide-react';
import { ErrorBoundary } from 'react-error-boundary';
import { SenseiGLBCharacter } from './SenseiGLBLoader';
import { SenseiBackground, ClassroomContactShadows } from './SenseiBackground';
import { SakuraParticles } from './SakuraParticles';
import { SenseiAnimationState } from './controllers/SenseiAnimationController';
import HanaSenseiCharacter2D, { HanaAnimationState } from './HanaSenseiCharacter2D';
import SenseiMarkdown from './SenseiMarkdown';
import { KandoSlime3D, SlimeAccessory } from './KandoSlime3D';
import { SlimeMood } from '../mascot/KandoSlime';
import VirtualLanguageKeyboard from './VirtualLanguageKeyboard';
import SenseiMobileDock from './SenseiMobileDock';
import { useSettingsStore } from '../../store/settingsStore';
import { useSenseiStore } from '../../store/senseiStore';

export interface SenseiCharacterProps {
  speechState?: SenseiAnimationState;
  state?: SenseiAnimationState;
  reducedMotion?: boolean;
  mode?: 'compact' | 'full' | 'portrait' | 'teaching';
  targetDirection?: 'left' | 'right' | 'forward' | null;
  stageSide?: 'left' | 'center';
  slimePersona?: 'mr' | 'mrs';
  slimeMood?: SlimeMood;
  showSlime?: boolean;
  slimeAccessory?: SlimeAccessory;
  onInteractHana?: () => void;
  onPokeSlime?: () => void;
  /** true while Hana-sensei's voice is playing (drives Stop/Replay in the phone dock) */
  isSpeaking?: boolean;

  // In-Scene 3D Conversation Dialogue Props:
  latestAssistantMessage?: { id?: string; content: string; role: string } | null;
  latestUserMessage?: { id?: string; content: string; role: string } | null;
  isTyping?: boolean;
  onReplayAudio?: (content: string) => void;
  onStopAudio?: () => void;
  userName?: string;
  userLevel?: number;
  input?: string;
  onInputChange?: (value: string) => void;
  onSubmit?: (e: React.FormEvent) => void;
  onSend?: (text: string) => void;
  isListening?: boolean;
  isSttSupported?: boolean;
  onToggleMic?: () => void;
  quickPrompts?: string[];
}

// ─── WebGL Detection Utility ────────────────────────────────────────────────
function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

// ─── Map 3D Animation State to 2D State ─────────────────────────────────────
function to2DAnimationState(state: SenseiAnimationState): HanaAnimationState {
  switch (state) {
    case 'greeting':
    case 'waving':
      return 'greeting';
    case 'talking':
    case 'listening':
      return 'listening';
    case 'thinking':
    case 'confused':
      return 'thinking';
    case 'happy':
      return 'happy';
    case 'encouraging':
    case 'teaching':
    case 'pointing':
      return 'encouraging';
    case 'celebrating':
      return 'celebrating';
    case 'idle':
    default:
      return 'idle';
  }
}

// ─── Loading Indicator ────────────────────────────────────────────────────────
function Loader() {
  return (
    <Html center>
      <div className="flex flex-col items-center justify-center space-y-2">
        <div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        <div className="text-xs font-semibold text-primary/80 tracking-widest uppercase">Summoning</div>
      </div>
    </Html>
  );
}

// ─── Fallback 2D Avatar (Rule 38 Asset Blocker inside 3D Canvas) ─────────────
function AvatarFallback() {
  return (
    <Html center>
      <div className="flex flex-col items-center justify-center w-[280px] sm:w-[320px] p-6 bg-background/85 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl overflow-hidden relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />
        
        <div className="relative w-44 h-44 mb-3 rounded-full border-4 border-primary/30 overflow-hidden shadow-inner">
          <img 
            src="/images/sensei-avatar-fallback.jpg" 
            alt="Hana-sensei 2D Fallback"
            className="w-full h-full object-cover"
          />
        </div>
        
        <div className="text-center z-10 relative">
          <h3 className="text-lg font-bold text-primary font-japanese tracking-wider mb-1">花先生</h3>
          <p className="text-xs text-muted-foreground/80 mb-2 px-2">
            Hana-sensei 2D Companion Active
          </p>
          <div className="px-3 py-1 bg-primary/10 rounded-full border border-primary/20 inline-block">
            <span className="text-xs text-primary font-medium">Avatar Mode</span>
          </div>
        </div>
      </div>
    </Html>
  );
}

// ─── Pure DOM 2D Fallback (When WebGL is unavailable or Canvas fails) ────────
function Dom2DView({
  state,
  mode,
  onRetry3D,
}: {
  state: SenseiAnimationState;
  mode: 'compact' | 'full' | 'portrait' | 'teaching';
  onRetry3D?: () => void;
}) {
  const isCompact = mode === 'compact';

  return (
    <div className="w-full h-full min-h-[320px] flex flex-col items-center justify-center p-4 bg-gradient-to-b from-primary/10 via-background to-background relative select-none rounded-2xl overflow-hidden">
      <div className="relative z-10 flex flex-col items-center">
        <HanaSenseiCharacter2D
          state={to2DAnimationState(state)}
          size={isCompact ? 'md' : 'lg'}
          showStatusPill={!isCompact}
        />
        <div className="flex items-center gap-2 mt-3">
          <span className="text-xs text-muted-foreground font-medium">
            2D Sensei Mode
          </span>
          {onRetry3D && (
            <button
              onClick={onRetry3D}
              className="text-xs font-semibold text-primary hover:underline ml-1"
            >
              • Switch to 3D
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Unity Cinemachine Virtual Camera Director ─────────────────────────────
function CinemachineCameraController({
  target,
  cameraPos,
  cameraFov,
}: {
  target: [number, number, number];
  cameraPos: [number, number, number];
  cameraFov: number;
}) {
  const { camera } = useThree();
  const currentLookAt = useRef(new THREE.Vector3(...target));
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current && camera instanceof THREE.PerspectiveCamera) {
      camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);
      camera.fov = cameraFov;
      camera.updateProjectionMatrix();
      camera.lookAt(target[0], target[1], target[2]);
      currentLookAt.current.set(target[0], target[1], target[2]);
      initialized.current = true;
    }
  }, [camera, cameraPos, cameraFov, target]);

  useFrame((_, delta) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;

    // Smooth Unity-grade exponential glide damping (5.5x speed)
    const t = Math.min(1, delta * 5.5);
    camera.position.lerp(new THREE.Vector3(...cameraPos), t);

    // Smooth FOV zoom
    camera.fov = THREE.MathUtils.lerp(camera.fov, cameraFov, t);
    camera.updateProjectionMatrix();

    // Smooth target lookAt
    currentLookAt.current.lerp(new THREE.Vector3(...target), t);
    camera.lookAt(currentLookAt.current);
  });

  return null;
}

// ─── Main Sensei Character Export ───────────────────────────────────────────
export default function SenseiCharacter({
  speechState,
  state: propState,
  reducedMotion: _reducedMotion = false,
  mode = 'compact',
  targetDirection = null,
  stageSide = 'center',
  slimePersona = 'mr',
  slimeMood = 'idle',
  showSlime = true,
  slimeAccessory = 'auto',
  onInteractHana,
  onPokeSlime,
  isSpeaking = false,

  // In-Scene 3D Conversation Dialogue Props:
  latestAssistantMessage,
  latestUserMessage,
  isTyping = false,
  onReplayAudio,
  onStopAudio,
  userName = 'Rohith Ram',
  userLevel = 6,
  input = '',
  onInputChange,
  onSubmit,
  onSend,
  isListening = false,
  isSttSupported = false,
  onToggleMic,
  quickPrompts = [],
}: SenseiCharacterProps) {
  
  // Normalize active animation state (backward compatibility with speechState)
  const activeState: SenseiAnimationState = propState || speechState || 'idle';

  // Mode framing flags
  const isPortrait = mode === 'portrait';
  const isFull = mode === 'full';

  // Responsive mobile screen detection
  const [isMobileScreen, setIsMobileScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  // WebGL support state
  const [webGLSupported, setWebGLSupported] = useState<boolean>(() => isWebGLAvailable());
  const [canvasError, setCanvasError] = useState<boolean>(false);
  const [showKeyboard, setShowKeyboard] = useState<boolean>(false);
  const dioramaRotation = useSenseiStore((s) => s.dioramaRotation);
  const setDioramaRotation = useSenseiStore((s) => s.setDioramaRotation);
  const isDraggingRef = React.useRef(false);
  const prevXRef = React.useRef(0);
  const currentExplLang = useSettingsStore((s) => s.explanationLanguage || 'ta');

  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, input, form, select, textarea, [data-interactive]')) {
      return;
    }
    isDraggingRef.current = true;
    prevXRef.current = e.clientX;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - prevXRef.current;
    prevXRef.current = e.clientX;
    setDioramaRotation(dioramaRotation + deltaX * 0.009);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  useEffect(() => {
    if (isPortrait) {
      setDioramaRotation(0);
    }
  }, [isPortrait, setDioramaRotation]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setIsMobileScreen(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Character 3D stage position:
  // Position Hana further to the LEFT (-1.70m),
  // and position 3D Kando Slime further to the RIGHT (+1.70m)!
  // Total distance between characters is 3.40m, creating a generous 1.40m central air gap for dialogue!
  const isLeft = stageSide === 'left' && !isMobileScreen;
  const characterPos: [number, number, number] = isLeft ? [-1.70, 0, 0] : [0, 0, 0];
  const slimePos: [number, number, number] = [1.70, 0, 0];

  // Unity-Grade Camera Framing Presets:
  // - Stage ('full'): captures both Hana on far left and 3D Slime on far right inside the 3D Classroom
  // - Teach ('teaching'): zooms in on Hana-sensei's upper torso, hands, and wand gestures
  // - Portrait ('portrait'): zooms directly in on Hana-sensei's face, expressions, and speech bubble

  let targetPos: [number, number, number] = isLeft ? [0, 0.88, 0] : [0, 0.74, 0];
  let cameraPos: [number, number, number] = isLeft
    ? isMobileScreen ? [0, 0.85, 3.2] : [0, 1.02, 3.60]
    : isMobileScreen
    ? [0, 0.76, 2.7]
    : [0, 0.76, 2.3];
  let cameraFov = isLeft ? 44 : isMobileScreen ? 46 : 41;

  if (isPortrait) {
    // Cinematic Portrait Focus: focused directly on Hana's head, face, and eyes
    targetPos = isLeft ? [-1.70, 1.34, 0] : [0, 1.34, 0];
    cameraPos = isLeft
      ? isMobileScreen ? [-1.70, 1.36, 2.1] : [-1.70, 1.36, 1.72]
      : isMobileScreen ? [0, 1.36, 2.1] : [0, 1.36, 1.72];
    cameraFov = isMobileScreen ? 35 : 30;
  } else if (mode === 'teaching') {
    // Teaching Gesture Focus: focused on Hana's upper body, torso, and magic wand flourish
    targetPos = isLeft ? [-1.65, 1.02, 0] : [0, 1.02, 0];
    cameraPos = isLeft
      ? isMobileScreen ? [-1.65, 1.12, 2.6] : [-1.65, 1.15, 2.30]
      : isMobileScreen ? [0, 1.12, 2.6] : [0, 1.15, 2.30];
    cameraFov = isMobileScreen ? 40 : 36;
  } else if (!isFull) {
    targetPos = [0, 1.05, 0];
    cameraPos = [0, 1.15, 2.8];
    cameraFov = 38;
  }

  // Phones (<640px) get a chat dock BELOW the stage; the in-scene 3D bubbles are desktop-only.
  // Only when the page provides chat handlers (the small floating widget does not).
  const useMobileDock = isMobileScreen && !!onSubmit && mode !== 'compact';
  const withDock = (stage: React.ReactNode) =>
    useMobileDock ? (
      <div className="flex h-full w-full flex-col">
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0">{stage}</div>
        </div>
        <SenseiMobileDock
          latestAssistantMessage={latestAssistantMessage}
          latestUserMessage={latestUserMessage}
          isTyping={isTyping}
          isSpeaking={isSpeaking}
          onReplayAudio={onReplayAudio}
          onStopAudio={onStopAudio}
          userName={userName}
          userLevel={userLevel}
          slimePersona={slimePersona}
          slimeMood={slimeMood}
          input={input}
          onInputChange={onInputChange}
          onSubmit={onSubmit}
          onSend={onSend}
          isListening={isListening}
          isSttSupported={isSttSupported}
          onToggleMic={onToggleMic}
          quickPrompts={quickPrompts}
          keyboardLanguage={currentExplLang}
        />
      </div>
    ) : (
      stage
    );

  // Gracefully render 2D view if WebGL is unavailable or encountered canvas error
  if (!webGLSupported || canvasError) {
    return withDock(
      <Dom2DView
        state={activeState}
        mode={mode}
        onRetry3D={() => {
          setCanvasError(false);
          setWebGLSupported(isWebGLAvailable());
        }}
      />
    );
  }

  return withDock(
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="w-full h-full relative select-none bg-transparent rounded-2xl overflow-hidden cursor-grab active:cursor-grabbing"
    >
      <ErrorBoundary
        fallbackRender={() => (
          <Dom2DView
            state={activeState}
            mode={mode}
            onRetry3D={() => setCanvasError(false)}
          />
        )}
        onError={(err) => {
          console.warn('[SenseiCharacter] Canvas 3D render error, falling back to 2D view:', err);
          setCanvasError(true);
        }}
      >
        <Canvas
          shadows
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
          }}
          camera={{ position: cameraPos, fov: cameraFov }}
          onCreated={({ gl }) => {
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setCanvasError(true);
            });
          }}
        >
          <PerspectiveCamera makeDefault position={cameraPos} fov={cameraFov} />
          
          {/* Balanced Studio Illumination (prevents skin/hair highlight clipping) */}
          <ambientLight intensity={0.95} color="#f8f4ff" />
          <directionalLight
            position={[2.2, 3.8, 3.2]}
            intensity={1.65}
            color="#ffffff"
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0001}
          />
          {/* Rim/Back Light */}
          <directionalLight position={[0, 2.6, -3.8]} intensity={1.55} color="#fed7aa" />
          {/* Cool Fill Light */}
          <directionalLight position={[-3.2, 1.8, 2.0]} intensity={0.9} color="#e0e7ff" />

          {/* ─── COMPLETE 360° JAPANESE CLASSROOM UNIFIED WORLD ─── */}
          {/* The entire Japanese Classroom (Walls, Blackboard, Desk, Floor, Hana, and Slime) rotates together 360° as ONE world! */}
          <group rotation={[0, dioramaRotation, 0]}>
            {/* 1. Complete 3D Japanese Classroom Environment */}
            <SenseiBackground />

            {/* 2. Soft Floating Japanese Sakura Petals in Sunlight */}
            <SakuraParticles count={24} />

            {/* 3. Grounding Contact Shadows pinned under Hana and Slime */}
            <ClassroomContactShadows
              characterPos={characterPos}
              slimePos={slimePos}
              showSlime={isLeft && showSlime}
            />

            {/* 3. Subtle Face & Wand Accent Lights for Hana on Left */}
            <pointLight position={[-1.50, 1.38, 0.95]} intensity={0.95} distance={2.6} color="#fff1f2" />
            <pointLight position={[-1.70, 0.78, 0.75]} intensity={0.85} distance={2.5} color="#ffe082" />
            {/* Dedicated Ambient Keylight for 3D Slime on Right */}
            {isLeft && showSlime && (
              <pointLight
                position={[1.70, 0.7, 0.7]}
                intensity={1.5}
                distance={2.5}
                color={slimePersona === 'mrs' ? '#f472b6' : '#38bdf8'}
              />
            )}

          {/* 3D Hana-Sensei Character (Standing on the LEFT Dais, looking towards Slime) */}
          <ErrorBoundary FallbackComponent={AvatarFallback}>
            <Suspense fallback={<Loader />}>
              <SenseiGLBCharacter
                state={activeState}
                targetDirection={targetDirection || (isLeft ? 'right' : null)}
                position={characterPos}
                onInteract={onInteractHana}
              />
            </Suspense>
          </ErrorBoundary>

          {/* 3D Kando Slime (Sitting on the RIGHT Dais, looking towards Hana) */}
          {isLeft && showSlime && (
            <Suspense fallback={null}>
              <KandoSlime3D
                position={slimePos}
                slimeType={slimePersona}
                mood={slimeMood}
                scale={1.08}
                accessory={slimeAccessory}
                onPoke={onPokeSlime}
              />
            </Suspense>
          )}

          {/* ─── 3D-ANCHORED DIALOGUE BUBBLES IN-SCENE (TRUE 3D BILLBOARDS) ─── */}
          {isLeft && (
            <>
              {/* 1. HANA-SENSEI 3D SPEECH BUBBLE (UPPER-LEFT CENTER, CLEAR OF TOP BAR AND SLIME BUBBLE) */}
              <Billboard
                follow={true}
                position={isMobileScreen ? [0, 1.45, 0] : [-0.76, 1.46, 0]}
              >
                <Html
                  center
                  distanceFactor={isMobileScreen ? 3.0 : 3.45}
                  zIndexRange={[100, 0]}
                  style={{ pointerEvents: 'auto' }}
                >
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="w-[255px] sm:w-[275px] md:w-[290px] max-w-[85vw] p-3 sm:p-3.5 rounded-3xl bg-slate-900/95 backdrop-blur-2xl border border-pink-400/40 shadow-[0_20px_50px_rgba(0,0,0,0.7)] text-slate-100 ring-1 ring-pink-500/25 relative select-text transition-all duration-300"
                  >
                    {/* Comic Thought Bubble Tail & Trailing Circles pointing DOWN-LEFT to Hana's Head */}
                    <div className="absolute -bottom-2.5 left-7 w-3.5 h-3.5 bg-slate-900/95 border-b border-l border-pink-400/40 rotate-45 pointer-events-none" />
                    <div className="hidden sm:block absolute -bottom-5 left-5 w-2 h-2 rounded-full bg-slate-900/95 border border-pink-400/50 pointer-events-none animate-pulse" />
                    <div className="hidden sm:block absolute -bottom-7 left-3 w-1.5 h-1.5 rounded-full bg-pink-400/60 pointer-events-none" />

                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-slate-700/60">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-pink-500/20 border border-pink-400/40 flex items-center justify-center text-xs shrink-0">
                          🌸
                        </span>
                        <span className="text-xs font-bold text-pink-300 flex items-center gap-1.5 font-japanese whitespace-nowrap">
                          <span>花先生</span>
                          <span className="text-3xs font-normal text-slate-400 font-sans">
                            {speechState === 'speaking' ? 'Speaking...' : isTyping ? 'Thinking...' : 'Hana-sensei'}
                          </span>
                        </span>
                      </div>

                      {/* Speech Action Buttons: Stop button when speaking, Replay when idle */}
                      {speechState === 'speaking' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onStopAudio?.();
                          }}
                          className="px-2 py-0.5 bg-rose-500/25 hover:bg-rose-500/35 text-rose-300 rounded-lg transition-colors text-xs flex items-center gap-1 border border-rose-500/40 active:scale-95 animate-pulse shrink-0"
                          title="Stop Speaking"
                        >
                          <Square className="w-2.5 h-2.5 fill-current" />
                          <span className="text-3xs font-semibold">Stop</span>
                        </button>
                      ) : latestAssistantMessage && !isTyping && onReplayAudio ? (
                        <button
                          type="button"
                          onClick={() => onReplayAudio(latestAssistantMessage.content)}
                          className="px-2 py-0.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-pink-300 rounded-lg transition-colors text-xs flex items-center gap-1 border border-slate-700/50 active:scale-95 shrink-0"
                          title="Replay Voice"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span className="text-3xs font-medium">Replay</span>
                        </button>
                      ) : null}
                    </div>

                    {/* Content */}
                    {isTyping ? (
                      <div className="flex items-center gap-2 py-2.5 text-slate-300">
                        <span className="text-xs text-slate-400">Hana-sensei is explaining</span>
                        <span className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    ) : (
                      <div className="max-h-[165px] overflow-y-auto pr-1 text-xs sm:text-[12.5px] leading-relaxed scrollbar-thin text-slate-100">
                        <SenseiMarkdown content={latestAssistantMessage?.content || "Konnichiwa! I am Hana-sensei. Ask me anything about Japanese grammar, vocabulary, or JLPT!"} />
                      </div>
                    )}
                  </div>
                </Html>
              </Billboard>

              {/* 2. SLIME 3D CHAT & TYPING BUBBLE (LOWER-RIGHT ABOVE SLIME, ZERO OVERLAP WITH HANA) */}
              <Billboard
                follow={true}
                position={isMobileScreen ? [0, 0.55, 0] : [0.94, 0.90, 0]}
              >
                <Html
                  center
                  distanceFactor={isMobileScreen ? 3.0 : 3.45}
                  zIndexRange={[100, 0]}
                  style={{ pointerEvents: 'auto' }}
                >
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="w-[255px] sm:w-[270px] md:w-[285px] max-w-[85vw] p-3 rounded-3xl bg-slate-900/95 backdrop-blur-2xl border border-sky-400/40 shadow-[0_20px_50px_rgba(0,0,0,0.7)] text-slate-100 ring-1 ring-sky-500/25 relative select-text transition-all duration-300"
                  >
                    {/* Comic Thought Bubble Tail & Trailing Circles pointing DOWN-RIGHT to Slime */}
                    <div className="absolute -bottom-2.5 right-7 w-3.5 h-3.5 bg-slate-900/95 border-b border-r border-sky-400/40 -rotate-45 pointer-events-none" />
                    <div className="hidden sm:block absolute -bottom-5 right-5 w-2 h-2 rounded-full bg-slate-900/95 border border-sky-400/50 pointer-events-none animate-pulse" />
                    <div className="hidden sm:block absolute -bottom-7 right-3 w-1.5 h-1.5 rounded-full bg-sky-400/60 pointer-events-none" />

                    {/* Bubble Header - Compact single-line layout with clean truncation */}
                    <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-700/60 text-xs">
                      <div className="flex items-center gap-1.5 font-bold min-w-0">
                        <span className={`whitespace-nowrap ${slimePersona === 'mrs' ? 'text-pink-400' : 'text-sky-400'}`}>
                          {slimePersona === 'mrs' ? '🌸 Mrs. Slime' : '🧢 Mr. Slime'}
                        </span>
                        <span className="text-slate-400 font-normal truncate">({userName})</span>
                      </div>
                      <span className="text-3xs text-slate-300 bg-slate-800/90 px-2 py-0.5 rounded-full font-medium border border-slate-700/60 whitespace-nowrap shrink-0">
                        Lv.{userLevel}
                      </span>
                    </div>

                    {/* Recent message quote */}
                    {latestUserMessage && (
                      <div className="mb-1.5 p-1.5 rounded-xl bg-sky-950/40 border border-sky-500/20 text-xs text-slate-200 font-medium">
                        <p className="line-clamp-2 italic text-2xs">“{latestUserMessage.content}”</p>
                      </div>
                    )}

                    {/* Quick Suggestion Chips (Clean wrapping, never horizontally sliced off) */}
                    {!isTyping && quickPrompts.length > 0 && !showKeyboard && (
                      <div className="mb-2 flex flex-wrap items-center gap-1">
                        {quickPrompts.slice(0, 3).map((promptText) => {
                          const shortLabel = promptText
                            .replace('What did we talk about last session?', 'Last session recap')
                            .replace('What are my current weak spots?', 'My weak spots')
                            .replace('Teach me the difference between は and が', 'は vs が')
                            .replace('What is my study recommendation today?', "Today's study plan")
                            .replace('Can we practice polite Japanese greetings?', 'Polite greetings');
                          return (
                            <button
                              key={promptText}
                              type="button"
                              onClick={() => onSend?.(promptText)}
                              title={promptText}
                              className="px-2 py-0.5 bg-slate-800/80 hover:bg-sky-950/80 border border-slate-700 hover:border-sky-500/40 text-3xs font-medium rounded-full text-slate-200 transition-all active:scale-95 whitespace-nowrap"
                            >
                              {shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Embedded Typing Form INSIDE the 3D Slime Bubble */}
                    <form
                      onSubmit={onSubmit}
                      className="w-full p-0.5 rounded-full bg-slate-950/70 border border-slate-700/80 focus-within:border-sky-400/70 focus-within:ring-2 focus-within:ring-sky-500/20 flex items-center gap-0.5 transition-all"
                    >
                      <input
                        type="text"
                        value={input}
                        onChange={(e) => onInputChange?.(e.target.value)}
                        placeholder={
                          isListening
                            ? "Listening to your voice... 🎤"
                            : `Type to Sensei...`
                        }
                        disabled={isTyping}
                        className={`flex-1 bg-transparent px-2.5 py-1 text-xs sm:text-[13px] focus:outline-none text-white placeholder:text-slate-500 disabled:opacity-50 min-w-0 ${
                          isListening ? 'text-pink-400 font-medium' : ''
                        }`}
                      />

                      {/* Virtual Language Keyboard Toggle Button (⌨️) */}
                      <button
                        type="button"
                        onClick={() => setShowKeyboard(!showKeyboard)}
                        className={`p-1.5 rounded-full transition-all active:scale-95 ${
                          showKeyboard
                            ? 'bg-sky-500 text-white shadow-xs'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                        title={showKeyboard ? "Hide on-screen keyboard" : "Open language keyboard (Tamil/Hindi/Japanese/Spanish)"}
                      >
                        <Keyboard className="w-3.5 h-3.5" />
                      </button>

                      {/* Mic button */}
                      {isSttSupported && onToggleMic && (
                        <button
                          type="button"
                          onClick={onToggleMic}
                          className={`p-1.5 rounded-full transition-all active:scale-95 ${
                            isListening
                              ? 'bg-pink-500 text-white shadow-md animate-pulse'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                          title={isListening ? "Stop voice listening" : "Speak to Sensei"}
                        >
                          {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        </button>
                      )}

                      {/* Send button */}
                      <button
                        type="submit"
                        disabled={!input?.trim() || isTyping}
                        className="p-1.5 bg-sky-500 text-white rounded-full hover:bg-sky-400 disabled:opacity-40 transition-all active:scale-95 shadow-sm"
                        title="Send message"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>

                    {/* Integrated On-Screen Virtual Language Keyboard Drawer */}
                    {showKeyboard && (
                      <VirtualLanguageKeyboard
                        initialLanguage={currentExplLang}
                        onInsertChar={(char) => onInputChange?.((input || '') + char)}
                        onBackspace={() => onInputChange?.((input || '').slice(0, -1))}
                        onClear={() => onInputChange?.('')}
                        onClose={() => setShowKeyboard(false)}
                      />
                    )}
                  </div>
                </Html>
              </Billboard>
            </>
          )}
          </group>

          {/* Unity Cinemachine Virtual Camera Director */}
          <CinemachineCameraController
            target={targetPos}
            cameraPos={cameraPos}
            cameraFov={cameraFov}
          />
        </Canvas>
      </ErrorBoundary>
    </div>
  );
}
