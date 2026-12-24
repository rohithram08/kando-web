import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useReadingStories, getReadingAssetUrl, inferLevelFromStoryId, loadStoriesForLevel } from '../loader';

describe('Reading static level loader (B2)', () => {
  it('preserves the story list across equivalent level arrays and updates when the selection changes', () => {
    const { result, rerender } = renderHook((levels: string[]) => useReadingStories(levels), {
      initialProps: ['N5'],
    });
    const initial = result.current.stories;
    expect(initial).toHaveLength(50);
    rerender(['n5', 'N5']);
    expect(result.current.stories).toBe(initial);
    rerender(['N5', 'N4']);
    expect(result.current.stories).toHaveLength(100);
    rerender([]);
    expect(result.current.stories).toEqual([]);
  });

  it('builds versioned static URLs and infers levels from story IDs', () => {
    expect(getReadingAssetUrl('N5')).toBe('/data/reading/v1/n5_stories.json');
    expect(getReadingAssetUrl('N1')).toBe('/data/reading/v1/n1_stories.json');
    expect(inferLevelFromStoryId('story_n3_012')).toBe('N3');
  });

  it('loads only the requested level on demand and caches it', async () => {
    const n5 = await loadStoriesForLevel('N5');
    expect(n5).toHaveLength(50);
    expect(n5.every((s) => s.level === 'N5')).toBe(true);

    const n5Again = await loadStoriesForLevel('N5');
    expect(n5Again).toBe(n5);
  });
});
