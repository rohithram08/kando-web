// ─── AI API ──────────────────────────────────────────────────────────────────
// All AI requests are proxied through the backend.
// Provider API keys (Groq, OpenAI) NEVER leave the server.

import { del, get, post, put } from './client';
import type {
  AIChatStartRequest,
  AIChatStartResponse,
  AIChatRequest,
  AIChatResponse as AIChatResponseType,
  AICheckWritingRequest,
  AICheckWritingResponse,
  AIGenerateMnemonicRequest,
  AIGenerateMnemonicResponse,
  AIGenerateQuizRequest,
  AIGenerateQuizResponse,
} from '../types/api';
import type { MoraAnalysisResult } from '../utils/moraDiff';

/**
 * Start a new AI chat session.
 */
export function startChat(data: AIChatStartRequest): Promise<AIChatStartResponse> {
  return post<AIChatStartResponse>('/ai/chat/start', data);
}

/**
 * Continue an AI chat conversation.
 */
export function chat(data: AIChatRequest): Promise<AIChatResponseType> {
  return post<AIChatResponseType>('/ai/chat', data);
}

/**
 * Check Japanese writing for grammar, vocabulary, and naturalness.
 */
export function checkWriting(data: AICheckWritingRequest): Promise<AICheckWritingResponse> {
  return post<AICheckWritingResponse>('/ai/check-writing', data);
}

/**
 * Generate a mnemonic story for a kanji character.
 */
export function generateMnemonic(data: AIGenerateMnemonicRequest): Promise<AIGenerateMnemonicResponse> {
  return post<AIGenerateMnemonicResponse>('/ai/generate-mnemonic', data);
}

/**
 * AI-generate quiz questions for given content.
 */
export function generateQuiz(data: AIGenerateQuizRequest): Promise<AIGenerateQuizResponse> {
  return post<AIGenerateQuizResponse>('/ai/generate-quiz', data);
}

// ─── Koe Lab (声ラボ) ────────────────────────────────────────────────────────

export interface KoeConsentState {
  consented: boolean;
  consentedAt: string | null;
  /** Server flag KOE_TIPS_REVIEWED. Absent/false means curated tips are unreviewed (beta). */
  tipsReviewed?: boolean;
}

export interface KoeToughWord {
  id: string;
  wordKey: string;
  japanese: string;
  reading: string;
  romaji: string;
  meaning: string;
  lastScore: number;
  attempts: number;
  mastered: boolean;
  updatedAt: string;
}

export interface PronunciationCheckResponse extends MoraAnalysisResult {
  transcript: string;
  advisoryDurationSec: number | null;
  addedToToughWords: boolean;
  tipsReviewed?: boolean;
}

export function getKoeConsent(): Promise<KoeConsentState> {
  return get<KoeConsentState>('/ai/koe-lab/consent');
}

export function setKoeConsent(consented: boolean): Promise<KoeConsentState> {
  return put<KoeConsentState>('/ai/koe-lab/consent', { consented });
}

export function getKoeToughWords(): Promise<{ words: KoeToughWord[]; threshold: number }> {
  return get<{ words: KoeToughWord[]; threshold: number }>('/ai/koe-lab/tough-words');
}

export function removeKoeToughWord(wordKey: string): Promise<{ removed: boolean }> {
  return del<{ removed: boolean }>(`/ai/koe-lab/tough-words/${encodeURIComponent(wordKey)}`);
}

export function checkPronunciation(params: {
  audioBlob: Blob;
  mimeType: string;
  durationSeconds?: number;
  targetJapanese: string;
  targetReading: string;
  targetRomaji?: string;
  meaning?: string;
  nativeLanguage?: string;
}): Promise<PronunciationCheckResponse> {
  const form = new FormData();
  const ext = params.mimeType.includes('mp4') || params.mimeType.includes('m4a') ? 'm4a' : 'webm';
  form.append('audio', params.audioBlob, `koe-clip.${ext}`);
  form.append('targetJapanese', params.targetJapanese);
  form.append('targetReading', params.targetReading);
  if (params.targetRomaji) form.append('targetRomaji', params.targetRomaji);
  if (params.meaning) form.append('meaning', params.meaning);
  if (params.nativeLanguage) form.append('nativeLanguage', params.nativeLanguage);
  if (typeof params.durationSeconds === 'number') {
    form.append('durationSeconds', String(params.durationSeconds));
  }
  return post<PronunciationCheckResponse>('/ai/pronunciation-check', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}
