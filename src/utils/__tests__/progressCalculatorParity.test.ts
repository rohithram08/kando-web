import { describe, it, expect } from 'vitest';
import {
  XP_REWARDS as FE_XP,
  JLPT_LEVELS as FE_JLPT,
  getBadges as feGetBadges,
} from '../progressCalculator.js';
import backendContract from '../../api/contracts/progress-contract.json';

describe('Progress Calculator Parity (Frontend <-> API Contract)', () => {
  it('ensures JLPT level definitions have identical thresholds and keys', () => {
    expect(FE_JLPT.length).toBe(backendContract.jlptLevels.length);
    for (let i = 0; i < FE_JLPT.length; i++) {
      expect(FE_JLPT[i].level).toBe(backendContract.jlptLevels[i].level);
      expect(FE_JLPT[i].minXP).toBe(backendContract.jlptLevels[i].minXP);
      expect(FE_JLPT[i].maxXP).toBe(backendContract.jlptLevels[i].maxXP);
    }
  });

  it('ensures XP reward constants match the backend API contract exactly', () => {
    for (const [key, val] of Object.entries(backendContract.xpRewards)) {
      expect(FE_XP[key as keyof typeof FE_XP]).toBeDefined();
      expect(FE_XP[key as keyof typeof FE_XP]).toBe(val);
    }
  });

  it('ensures badge IDs and names match the backend API contract exactly', () => {
    const dummyStats = {
      lessonsCompleted: 100,
      kanjiLearned: 500,
      vocabLearned: 500,
      streak: 365,
      totalXP: 50000,
      cardsReviewed: 500,
      cardsMastered: 50,
    };

    const feBadges = feGetBadges(dummyStats).all;
    expect(feBadges.length).toBe(backendContract.badges.length);

    for (let i = 0; i < backendContract.badges.length; i++) {
      const expectedBadge = backendContract.badges[i];
      const feBadge = feBadges.find((b) => b.id === expectedBadge.id);

      expect(feBadge).toBeDefined();
      expect(feBadge?.name).toBe(expectedBadge.name);
    }
  });
});
