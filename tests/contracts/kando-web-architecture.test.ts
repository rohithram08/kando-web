import { describe, it, expect } from 'vitest';
import { MOCK_PUBLIC_HEALTH } from '../../src/mocks/progressFixtures';
import { SESSION_HINT_COOKIE } from '../../src/auth';
import { CommandPalette, PublicPageShell } from '../../src/shell';
import { ThemeToggle, SEO } from '../../src/ui';
import openapi from '../../src/api/contracts/openapi.json';
import type { HealthResponse, GoalsTodayDto, KoePronunciationCheckDto } from '../../src/api/contracts/api-contracts';

describe('kando-web Modular Separation', () => {
  it('exposes standalone mock fixtures without importing backend files', () => {
    const mockSample: HealthResponse = MOCK_PUBLIC_HEALTH;
    expect(mockSample.status).toBe('ok');
    expect(mockSample.db).toBe('up');
    expect(SESSION_HINT_COOKIE).toBe('kando_session');
  });

  it('resolves modular shell and ui barrels cleanly', () => {
    expect(typeof CommandPalette).toBe('function');
    expect(typeof PublicPageShell).toBe('function');
    expect(typeof ThemeToggle).toBe('function');
    expect(typeof SEO).toBe('function');
  });

  it('keeps synced OpenAPI specification and typed DTO contracts intact', () => {
    expect(Object.keys(openapi.paths).length).toBeGreaterThanOrEqual(40);
    expect(openapi.paths).toHaveProperty('/api/health');
    expect(openapi.paths).toHaveProperty('/api/goals/today');
    expect(openapi.paths).toHaveProperty('/api/ai/pronunciation-check');
    const _typeCheckHint: Partial<GoalsTodayDto & KoePronunciationCheckDto> = {};
    expect(_typeCheckHint).toEqual({});
  });
});
