import { section } from './dashboard';
import { get, post, put } from './client';

export interface DailyGoalTargets {
  lesson: number;
  review: number;
  kanji: number;
  chat: number;
}

export interface DailyGoalProgress {
  lesson: number;
  review: number;
  kanji: number;
  chat: number;
}

export interface DailyGoalsResponse {
  dayKey: string;
  timezone: string;
  targets: DailyGoalTargets;
  progress: DailyGoalProgress;
  completedIds: Array<keyof DailyGoalTargets>;
  allDone: boolean;
  dismissed: boolean;
  dismissedAt: string | null;
}

export function getTodayGoals(): Promise<DailyGoalsResponse> {
  return section('goals', () => get<DailyGoalsResponse>('/goals/today'));
}

export function updateGoalTargets(targets: Partial<DailyGoalTargets>): Promise<DailyGoalsResponse> {
  return put<DailyGoalsResponse>('/goals/today/targets', targets);
}

export function dismissTodayGoals(): Promise<DailyGoalsResponse> {
  return post<DailyGoalsResponse>('/goals/today/dismiss');
}
