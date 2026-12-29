// Shared TypeScript DTO contracts synchronized between kando-api and kando-web.

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type PlacementTargetLevel = 'N4' | 'N3' | 'N2' | 'N1';
export type StudyAlertType = 'study' | 'streak' | 'cheer' | 'league';

export interface ApiErrorEnvelope {
  error: {
    message: string;
    code: string;
    details?: unknown;
  };
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: 'up' | 'down';
  timestamp: string;
}

export interface DailyGoalCounts {
  lesson: number;
  review: number;
  kanji: number;
  chat: number;
}

export interface GoalsTodayDto {
  dayKey: string;
  timezone: string;
  targets: DailyGoalCounts;
  limits: {
    lesson: { min: number; max: number; default: number };
    review: { min: number; max: number; default: number };
    kanji: { min: number; max: number; default: number };
    chat: { min: number; max: number; default: number };
  };
  progress: DailyGoalCounts;
  completedIds: Array<keyof DailyGoalCounts>;
  allDone: boolean;
  dismissed: boolean;
  dismissedAt: string | null;
}

export interface PlacementStatusDto {
  enabled: boolean;
  questionsPerAttempt: number;
  passScore: number;
  minPoolPerLevel: number;
  cooldownMinutes: number;
  dailyCap: number;
  minDurationSeconds: number;
  attemptsToday: number;
  remainingToday: number;
  poolCounts: Record<PlacementTargetLevel, number>;
  currentLevel: JlptLevel;
  studyLevel: JlptLevel;
}

export interface PlacementSubmitDto {
  attemptId: string;
  answers: number[];
}

export interface PlacementSubmitResultDto {
  attemptId: string;
  targetLevel: PlacementTargetLevel;
  score: number;
  totalQuestions: number;
  passScore: number;
  passed: boolean;
  currentLevel: JlptLevel;
  studyLevel: JlptLevel;
  unlockedLevels: JlptLevel[];
}

export interface KoeConsentDto {
  consented: boolean;
  consentedAt: string | null;
  tipsReviewed: boolean;
}

export interface KoePronunciationCheckDto {
  score: number;
  estimateLabel: 'AI estimate';
  expectedMorae: string[];
  heardMorae: string[];
  moraResults: Array<{
    mora: string;
    heard: string | null;
    status: 'matched' | 'shortened' | 'dropped' | 'confused';
    errorType?: string;
  }>;
  errorTypes: string[];
  tips: Array<{
    errorType: string;
    language: string;
    title: string;
    tip: string;
  }>;
  transcript: string;
  advisoryDurationSec: number | null;
  addedToToughWords: boolean;
  tipsReviewed: boolean;
}

export interface PublicUserProfileDto {
  id: string;
  username: string;
  currentLevel: string | null;
  avatarUrl: string | null;
  avatarId: string | null;
  avatarConfig: unknown;
  followersCount: number;
  followingCount: number;
}

export interface ReadingPracticeSync {
  owner: string;
  level: JlptLevel;
  generation: number;
  stars: Record<string, 1 | 2 | 3>;
}
