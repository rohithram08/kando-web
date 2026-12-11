/// <reference types="vite/client" />
/// <reference types="node" />

declare module 'canvas-confetti' {
  namespace confetti {
    export interface Options {
      particleCount?: number;
      angle?: number;
      spread?: number;
      startVelocity?: number;
      decay?: number;
      gravity?: number;
      drift?: number;
      flat?: boolean;
      ticks?: number;
      origin?: { x?: number; y?: number };
      colors?: string[];
      shapes?: string[];
      zIndex?: number;
      disableForReducedMotion?: boolean;
      scalar?: number;
    }
  }
  function confetti(options?: confetti.Options): Promise<null> | null;
  export default confetti;
}

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_PWA_ENABLED?: string;
  readonly VITE_DEV_API_TARGET?: string;
  readonly VITE_DEV_PORT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
