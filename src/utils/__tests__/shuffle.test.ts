import { describe, it, expect } from 'vitest';
import { shuffleArray } from '../shuffle';

describe('shuffleArray (Fisher-Yates)', () => {
  it('preserves all elements without mutating the input array', () => {
    const original = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
    const copy = [...original];

    const shuffled = shuffleArray(original);

    expect(original).toEqual(copy);
    expect(shuffled).not.toBe(original);
    expect(shuffled).toHaveLength(original.length);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(copy);
  });

  it('handles empty and single-element arrays cleanly', () => {
    expect(shuffleArray([])).toEqual([]);
    expect(shuffleArray(['only'])).toEqual(['only']);
  });

  it('produces uniform permutations rather than comparator bias across 6,000 trials', () => {
    const counts = new Map<string, number>();
    const input = ['a', 'b', 'c'] as const;
    const trials = 6000;

    for (let i = 0; i < trials; i++) {
      const key = shuffleArray(input).join('');
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    // 3! = 6 permutations; expected ~1000 each with no permutation heavily skewed.
    expect(counts.size).toBe(6);
    const expected = trials / 6;
    for (const freq of counts.values()) {
      expect(freq).toBeGreaterThan(expected * 0.8);
      expect(freq).toBeLessThan(expected * 1.2);
    }
  });
});
