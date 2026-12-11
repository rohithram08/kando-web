import { describe, it, expect } from 'vitest';
import { MOCK_PUBLIC_HEALTH } from '../../src/mocks/progressFixtures';
import { SESSION_HINT_COOKIE } from '../../src/auth';
import { CommandPalette, PublicPageShell } from '../../src/shell';
import { ThemeToggle, SEO } from '../../src/ui';

describe('kando-web Modular Separation', () => {
  it('exposes standalone mock fixtures without importing backend files', () => {
    expect(MOCK_PUBLIC_HEALTH.status).toBe('ok');
    expect(MOCK_PUBLIC_HEALTH.db).toBe('up');
    expect(SESSION_HINT_COOKIE).toBe('kando_session');
  });

  it('resolves modular shell and ui barrels cleanly', () => {
    expect(typeof CommandPalette).toBe('function');
    expect(typeof PublicPageShell).toBe('function');
    expect(typeof ThemeToggle).toBe('function');
    expect(typeof SEO).toBe('function');
  });
});
