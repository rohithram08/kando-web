import { section } from './dashboard';
// src/api/reading.ts
// ─────────────────────────────────────────────────────────────────────────────
// Frontend API Client for Graded Reading Progress
// ─────────────────────────────────────────────────────────────────────────────

import { get, post } from './client';
import type { UserReadingProgress, SaveReadingProgressPayload, SaveReadingProgressResponse } from '../types/reading';

export async function getReadingProgress(): Promise<UserReadingProgress[]> {
  const response = await section('reading', () => get<{ progress: UserReadingProgress[] }>('/reading/progress'));
  return response.progress;
}

export async function getStoryProgress(storyId: string): Promise<UserReadingProgress | null> {
  const response = await get<{ progress: UserReadingProgress }>(`/reading/progress/${storyId}`);
  return response.progress;
}

export async function saveReadingProgress(
  payload: SaveReadingProgressPayload
): Promise<SaveReadingProgressResponse> {
  return post<SaveReadingProgressResponse>('/reading/progress', payload);
}
