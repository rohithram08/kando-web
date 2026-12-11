import { describe, it, expect } from 'vitest';
import { getReadingAssetUrl, inferLevelFromStoryId, loadStoriesForLevel } from '../loader';

describe('Reading static level loader (B2)', () => {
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
