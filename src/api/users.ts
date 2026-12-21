import { section } from './dashboard';
// ─── Users API ───────────────────────────────────────────────────────────────

import { get, post, put, del } from './client';
import type { LevelStatus } from '../types/models';
import type {
  UserProfileResponse,
  UpdateProfileRequest,
} from '../types/api';

/**
 * Get the authenticated user's profile.
 */
export function getProfile(): Promise<UserProfileResponse> {
  return get<UserProfileResponse>('/users/profile');
}

/**
 * Update the authenticated user's profile.
 */
export function updateProfile(data: UpdateProfileRequest): Promise<UserProfileResponse> {
  return put<UserProfileResponse>('/users/profile', data);
}

/**
 * Public profile response for any user / peer
 */
export interface PublicUserProfile {
  id: string;
  username: string;
  currentLevel?: string;
  avatarUrl?: string | null;
  avatarId?: string | null;
  avatarConfig?: unknown;
  followersCount?: number;
  followingCount?: number;
  xpPoints?: number;
  streakDays?: number;
  createdAt?: string;
  lessonsCount?: number;
  kanjiCount?: number;
  vocabCount?: number;
  isFollowing?: boolean;
  isSelf?: boolean;
  verifiedStudyHours?: {
    totalHours: number;
    listeningHours: number;
    readingHours: number;
    todayMinutes: number;
    weekMinutes: number;
    totalSessions: number;
    scenariosListened: number;
    recentSessions: Array<{
      id: string;
      activityType: string;
      level: string;
      itemId: string;
      durationSeconds: number;
      completed: boolean;
      score: number | null;
      createdAt: string;
    }>;
  };
}

/**
 * Get public profile of a user by ID.
 */
export function getUserProfile(userId: string): Promise<PublicUserProfile> {
  return get<PublicUserProfile>(`/users/${encodeURIComponent(userId)}`);
}

/**
 * Delete the authenticated user's account and all associated data.
 * This is irreversible.
 */
export function deleteAccount(): Promise<{ message: string }> {
  return del<{ message: string }>('/users/account');
}

/**
 * Study level, unlocked levels and coverage of the current level.
 */
export function getLevelStatus(): Promise<LevelStatus> {
  return get<LevelStatus>('/users/level-status');
}

export type StudyAlertType = 'study' | 'streak' | 'cheer' | 'league';

export interface SendAlertResponse {
  success: boolean;
  message: string;
  alert: {
    type: StudyAlertType;
    label: string;
    text: string;
    icon: string;
    senderName: string;
    recipientId: string;
    sentAt: string;
  };
}

/**
 * Send a predefined, confidential study alert to a fellow learner.
 * Free-text messaging is strictly disallowed.
 */
export function sendUserAlert(userId: string, alertType: StudyAlertType): Promise<SendAlertResponse> {
  return post<SendAlertResponse>(`/users/${encodeURIComponent(userId)}/alert`, { alertType });
}

export interface InboxAlert {
  id: string;
  type: StudyAlertType;
  icon: string;
  text: string;
  createdAt: string;
  read: boolean;
  sender: { id: string; name: string };
}

/** Study alerts other learners sent me (paginated). */
export function getAlertInbox(options?: { limit?: number; before?: string }): Promise<{
  alerts: InboxAlert[];
  unread: number;
  nextCursor?: string | null;
}> {
  const params = new URLSearchParams();
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.before) params.set('before', options.before);
  const qs = params.toString();
  const fetchInbox = () => get<{ alerts: InboxAlert[]; unread: number; nextCursor?: string | null }>(
    `/users/alerts/inbox${qs ? `?${qs}` : ''}`,
  );
  return qs ? fetchInbox() : section('inbox', fetchInbox);
}

/** Mark alerts read (all when ids is omitted). */
export function markAlertsRead(ids?: string[]): Promise<{ success: boolean }> {
  return post<{ success: boolean }>('/users/alerts/read', ids ? { ids } : {});
}

export type PlacementLevel = 'N4' | 'N3' | 'N2' | 'N1';

export interface PlacementStatusResponse {
  enabled: boolean;
  questionsPerAttempt: number;
  passScore: number;
  minPoolPerLevel: number;
  cooldownMinutes: number;
  dailyCap: number;
  minDurationSeconds: number;
  attemptsToday: number;
  remainingToday: number;
  poolCounts: Record<string, number>;
  currentLevel: string;
  studyLevel: string;
}

export interface PlacementClientQuestion {
  id: string;
  category: 'kanji' | 'vocabulary' | 'grammar' | 'reading';
  question: string;
  questionRomaji: string;
  options: string[];
}

export interface PlacementAttemptStartResponse {
  attemptId: string;
  targetLevel: PlacementLevel;
  totalQuestions: number;
  passScore: number;
  minDurationSeconds: number;
  issuedAt: string;
  questions: PlacementClientQuestion[];
}

export interface PlacementSubmissionResponse {
  attemptId: string;
  targetLevel: PlacementLevel;
  score: number;
  totalQuestions: number;
  passScore: number;
  passed: boolean;
  currentLevel: string;
  studyLevel: string;
  unlockedLevels: string[];
}

export interface PromoteLevelResponse {
  promoted: true;
  previousLevel: string;
  studyLevel: string;
  currentLevel: string;
  unlockedLevels: string[];
  coverage: {
    percent: number;
    threshold: number;
    categories: Record<'vocabulary' | 'kanji' | 'grammar' | 'reading', { done: number; total: number; percent: number }>;
  } | null;
}

export function promoteLevel(): Promise<PromoteLevelResponse> {
  return post<PromoteLevelResponse>('/users/promote-level', {});
}

export function getPlacementStatus(): Promise<PlacementStatusResponse> {
  return get<PlacementStatusResponse>('/users/placement/status');
}

export function startPlacementAttempt(level: PlacementLevel): Promise<PlacementAttemptStartResponse> {
  return get<PlacementAttemptStartResponse>(`/users/placement/${encodeURIComponent(level)}`);
}

export function submitPlacementAttempt(
  attemptId: string,
  answers: number[],
): Promise<PlacementSubmissionResponse> {
  return post<PlacementSubmissionResponse>('/users/qualify-placement', { attemptId, answers });
}
