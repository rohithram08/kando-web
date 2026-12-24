import { useMemo, useEffect, useState } from 'react';
import type { GradedStory } from '../../types/reading';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
const VALID_LEVELS = new Set<JlptLevel>(['N5', 'N4', 'N3', 'N2', 'N1']);

const levelCache = new Map<JlptLevel, Promise<GradedStory[]>>();

export function getReadingAssetUrl(level: JlptLevel): string {
  return `/data/reading/v1/${level.toLowerCase()}_stories.json`;
}

async function fetchLevelFromStatic(level: JlptLevel): Promise<GradedStory[]> {
  if (import.meta.env.VITEST) {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    const file = path.resolve(process.cwd(), 'public', 'data', 'reading', 'v1', `${level.toLowerCase()}_stories.json`);
    const raw = await fs.readFile(file, 'utf8');
    return JSON.parse(raw) as GradedStory[];
  }

  const res = await fetch(getReadingAssetUrl(level));
  if (!res.ok) {
    throw new Error(`Failed to load ${level} reading stories (${res.status})`);
  }
  return (await res.json()) as GradedStory[];
}

export function loadStoriesForLevel(level: string): Promise<GradedStory[]> {
  const upper = String(level || '').toUpperCase() as JlptLevel;
  if (!VALID_LEVELS.has(upper)) return Promise.resolve([]);

  const cached = levelCache.get(upper);
  if (cached) return cached;

  const promise = fetchLevelFromStatic(upper).then(async stories => {
    const { safeExample, exampleWord } = await import('../../levelGuard')
    return stories.map(story => ({
      ...story,
      // Original passages and their questions are displayed only after explicit
      // selection. Dictionary examples remain filtered even in the library.
      vocabulary: story.vocabulary?.filter(v => exampleWord(v.surface, upper)),
      learningElements: story.learningElements?.filter(el =>
        safeExample(el.text, upper) === el.text && safeExample(el.exampleSentence?.japanese, upper) === el.exampleSentence?.japanese),
    }))
  }).catch((err) => {
    levelCache.delete(upper);
    throw err;
  });
  levelCache.set(upper, promise);
  return promise;
}

export async function loadStoriesForLevels(levels: string[]): Promise<GradedStory[]> {
  const unique = Array.from(
    new Set(levels.map((l) => String(l || '').toUpperCase() as JlptLevel).filter((l) => VALID_LEVELS.has(l))),
  );
  if (unique.length === 0) return [];
  const chunks = await Promise.all(unique.map((lvl) => loadStoriesForLevel(lvl)));
  return chunks.flat();
}

export function inferLevelFromStoryId(storyId: string): JlptLevel | null {
  const m = /^story_(n[1-5])_/i.exec(String(storyId || '').trim());
  return m ? (m[1].toUpperCase() as JlptLevel) : null;
}

export async function getStoryByIdAsync(storyId: string): Promise<GradedStory | null> {
  if (!storyId) return null;
  const inferred = inferLevelFromStoryId(storyId);
  if (inferred) {
    const list = await loadStoriesForLevel(inferred);
    const hit = list.find((s) => s.id === storyId);
    if (hit) return hit;
  }
  const all = await loadStoriesForLevels(['N5', 'N4', 'N3', 'N2', 'N1']);
  return all.find((s) => s.id === storyId) || null;
}

const syncCache = new Map<JlptLevel, GradedStory[]>();

function readLevelsSyncForVitest(levels: JlptLevel[]): GradedStory[] {
  if (!import.meta.env.VITEST) return [];
  // Dynamic require only in Vitest Node/jsdom environment; tree-shaken from Vite prod builds
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('node:path') as typeof import('node:path');
  const out: GradedStory[] = [];
  for (const lvl of levels) {
    let hit = syncCache.get(lvl);
    if (!hit) {
      const file = path.resolve(process.cwd(), 'public', 'data', 'reading', 'v1', `${lvl.toLowerCase()}_stories.json`);
      hit = JSON.parse(fs.readFileSync(file, 'utf8')) as GradedStory[];
      syncCache.set(lvl, hit);
    }
    out.push(...hit);
  }
  return out;
}

export function useReadingStories(levels: string[]) {
  const key = Array.from(
    new Set(levels.map((l) => String(l || '').toUpperCase() as JlptLevel).filter((l) => VALID_LEVELS.has(l))),
  ).join(',');
  // Equal level lists can arrive as different arrays on every render.
  const normalized = useMemo(() => key ? key.split(',') as JlptLevel[] : [], [key]);
  const [stories, setStories] = useState<GradedStory[]>(() =>
    import.meta.env.VITEST ? readLevelsSyncForVitest(normalized) : [],
  );
  const [loading, setLoading] = useState<boolean>(
    import.meta.env.VITEST ? false : normalized.length > 0,
  );
  const [error, setError] = useState<boolean>(false);
  const [attempt, setAttempt] = useState<number>(0);

  const retry = () => setAttempt((a) => a + 1);

  useEffect(() => {
    let active = true;
    if (normalized.length === 0) {
      setStories([]);
      setLoading(false);
      setError(false);
      return;
    }
    if (import.meta.env.VITEST) {
      setStories(readLevelsSyncForVitest(normalized));
      setLoading(false);
      setError(false);
      return;
    }
    setLoading(true);
    setError(false);
    loadStoriesForLevels(normalized)
      .then((data) => {
        if (active) setStories(data);
      })
      .catch(() => {
        if (active) {
          setStories([]);
          setError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, normalized]);

  return { stories, loading, error, retry };
}
