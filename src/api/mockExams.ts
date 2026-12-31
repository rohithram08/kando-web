import { get, post } from './client';
import type {
  JlptLevel,
  MockExamMode,
  MockExamResultDto,
  MockExamSectionQuestionDto,
  MockSectionKey,
} from './contracts/api-contracts';

export interface MockExamSectionMeta {
  key: MockSectionKey;
  order: number;
  titleEn: string;
  titleJa: string;
  durationSec: number;
}

export interface OfficialPaperOverview {
  paperId: string;
  paperNumber: number;
  title: string;
  questionCount: number;
  totalMinutes: number;
  cooldownRetryAt: string | null;
  latestSummary: {
    attemptId: string;
    scaledTotal: number;
    passed: boolean;
    certificateCode: string | null;
    completedAt: string;
  } | null;
}

export interface MockLevelOverview {
  level: JlptLevel;
  levelUnlocked: boolean;
  sections: MockExamSectionMeta[];
  passThresholds: {
    totalMin: number;
    totalMax: number;
    langReadMin: number;
    langReadMax: number;
    listeningMin: number;
    listeningMax: number;
  };
  officialPapers: OfficialPaperOverview[];
  practicePool: {
    available: boolean;
    paperId: string | null;
    totalQuestions: number;
    remainingEligibleQuestions: number;
    maxExposuresPerQuestion: number;
    latestAttemptId: string | null;
  };
}

export interface MockExamOverviewResponse {
  brandTitle: string;
  officialDisclaimer: string;
  studyLevel: JlptLevel;
  activeAttempt: {
    attemptId: string;
    paperId: string;
    level: JlptLevel;
    mode: MockExamMode;
    currentSectionIndex: number;
    sectionKey: MockSectionKey;
    sectionTitleEn: string;
    sectionDeadlineAt: string | null;
  } | null;
  levels: MockLevelOverview[];
}

export interface ActiveMockSectionResponse {
  attemptId: string;
  paperId: string;
  paperTitle: string;
  level: JlptLevel;
  mode: MockExamMode;
  status: 'in_progress';
  currentSectionIndex: number;
  sectionKey: MockSectionKey;
  sectionTitleEn: string;
  sectionTitleJa: string;
  durationSec: number;
  sectionStartedAt: string;
  sectionDeadlineAt: string | null;
  sectionsOverview: Array<MockExamSectionMeta & { completed: boolean }>;
  questions: MockExamSectionQuestionDto[];
}

export async function fetchMockExamOverview(): Promise<MockExamOverviewResponse> {
  return get<MockExamOverviewResponse>('/mock-exams/overview');
}

export async function startMockExamAttemptApi(payload: {
  level: JlptLevel;
  mode: MockExamMode;
  paperNumber?: number;
}): Promise<ActiveMockSectionResponse> {
  return post<ActiveMockSectionResponse>('/mock-exams/attempts', payload);
}

export async function fetchActiveMockSectionApi(attemptId: string): Promise<ActiveMockSectionResponse> {
  return get<ActiveMockSectionResponse>(`/mock-exams/attempts/${attemptId}/current-section`);
}

export async function submitMockSectionApi(
  attemptId: string,
  sectionKey: MockSectionKey,
  payload: { answers: Record<string, number | null>; elapsedMs: number },
): Promise<{ completed: false; nextSection: ActiveMockSectionResponse } | { completed: true; result: MockExamResultDto }> {
  return post(`/mock-exams/attempts/${attemptId}/sections/${sectionKey}/submit`, payload);
}

export async function abandonMockAttemptApi(attemptId: string): Promise<{ abandoned: true }> {
  return post<{ abandoned: true }>(`/mock-exams/attempts/${attemptId}/abandon`, {});
}

export async function fetchMockExamResultApi(attemptId: string): Promise<MockExamResultDto> {
  return get<MockExamResultDto>(`/mock-exams/attempts/${attemptId}/result`);
}

/**
 * Fetches an authenticated, short-lived HMAC-signed listening track via Axios Blob
 * (normalized against VITE_API_URL so dev/staging/prod all work with HttpOnly cookies).
 */
export async function fetchSignedMockAudioBlobUrl(signedApiPath: string): Promise<string> {
  const normalizedPath = signedApiPath.startsWith('/api/') ? signedApiPath.slice(4) : signedApiPath;
  const blob = await get<Blob>(normalizedPath, { responseType: 'blob' });
  return URL.createObjectURL(blob);
}
