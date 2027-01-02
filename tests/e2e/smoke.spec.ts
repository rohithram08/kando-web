import {courseFixture} from './course'
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_USER = {
  id: 'u-e2e-1',
  email: 'e2e@example.com',
  username: 'E2ELearner',
  nativeLanguage: 'English',
  currentLevel: 'N5',
  studyLevel: 'N5',
  avatarUrl: null,
  avatarId: 'avatar-1',
  avatarConfig: null,
  xpPoints: 120,
  streakDays: 3,
  timezone: 'UTC',
  timezoneUserSet: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

async function mockAuthenticatedApi(page: Page) {
  await page.context().addCookies([
    {
      name: 'kando_session',
      value: '1',
      url: 'http://127.0.0.1:4173',
    },
  ]);

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if(path.startsWith('/api/mnemonics/')) return courseFixture(route);

    // Default to the compatibility path for older deployments.
    if (path === '/api/auth/bootstrap') return route.fulfill({ status: 404, json: {} });
    if (path === '/api/auth/me') {
      return route.fulfill({ json: MOCK_USER });
    }
    if (path === '/api/goals/today') {
      return route.fulfill({
        json: {
          dayKey: '2026-12-11',
          timezone: 'UTC',
          dismissed: false,
          goals: [],
        },
      });
    }
    if (path === '/api/progress') {
      return route.fulfill({
        json: {
          totalXP: 120,
          streakDays: 3,
          userLevel: 2,
          jlptLevel: 'N5',
          lessonsCompleted: 1,
          kanjiLearned: 5,
          vocabLearned: 12,
          cardsReviewed: 8,
          cardsMastered: 2,
          srsReviewsDue: 0,
        },
      });
    }
    if (path === '/api/users/alerts/inbox') {
      return route.fulfill({ json: { alerts: [], unreadCount: 0, nextCursor: null } });
    }
    if (path === '/api/users/level-status') {
      return route.fulfill({
        json: {
          studyLevel: 'N5',
          unlocked: ['N5'],
          nextLevel: 'N4',
          readyToLevelUp: false,
          coverage: {
            percent: 28,
            threshold: 70,
            categories: {
              vocabulary: { done: 70, total: 240, percent: 29 },
              kanji: { done: 30, total: 124, percent: 24 },
              grammar: { done: 11, total: 40, percent: 28 },
              reading: { done: 1, total: 5, percent: 20 },
            },
          },
        },
      });
    }
    if (path === '/api/users/placement/status') {
      return route.fulfill({
        json: {
          enabled: true,
          questionsPerAttempt: 8,
          passScore: 7,
          minPoolPerLevel: 24,
          cooldownMinutes: 15,
          dailyCap: 3,
          minDurationSeconds: 30,
          attemptsToday: 0,
          remainingToday: 3,
          poolCounts: { N4: 0, N3: 0, N2: 0, N1: 0 },
          currentLevel: 'N5',
          studyLevel: 'N5',
        },
      });
    }
    if (path === '/api/learning/insights') {
      return route.fulfill({ json: { insights: null, evidence: [] } });
    }
    if (path === '/api/ai/koe-lab/consent') {
      return route.fulfill({ json: { consented: false, consentedAt: null, tipsReviewed: false } });
    }
    if (path === '/api/ai/koe-lab/tough-words') {
      return route.fulfill({ json: { words: [], threshold: 75 } });
    }
    if (path === '/api/vocab-units/progress') {
      return route.fulfill({ json: { progress: [], studyLevel: 'N5' } });
    }
    if (path === '/api/progress/kanji') {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON() || {};
        return route.fulfill({
          json: {
            progress: {
              userId: MOCK_USER.id,
              kanjiId: body.kanjiId || 'n5k001',
              recognitionLevel: body.recognitionLevel ?? 5,
              mastered: Boolean(body.mastered),
              reviewCount: 1,
              lastReviewedAt: '2026-12-11T10:00:00Z',
              createdAt: '2026-12-11T10:00:00Z',
            },
            xpResult: { totalXP: 130, xpGained: 10, newLevel: 2, streakDays: 3 },
          },
        });
      }
      return route.fulfill({ json: { kanji: [] } });
    }

    return route.fulfill({ json: {} });
  });
}

test.describe('Checkpoint R4 Smoke E2E', () => {
  test('cold anonymous load on / makes zero GET /api/auth/me calls', async ({ page }) => {
    let authMeCalls = 0;
    await page.route('**/api/**', async (route) => {
      if (/\/api\/auth\/(me|bootstrap)$/.test(route.request().url())) {
        authMeCalls += 1;
      }
      await route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED', message: 'Not signed in' } } });
    });

    await page.goto('/');
    await expect(page.locator('.loader-title')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(authMeCalls).toBe(0);
  });

  test('the signed-in dashboard uses one bootstrap and one optional batch', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.route('**/api/auth/bootstrap', route => route.fulfill({ json: {
      user: MOCK_USER,
      progress: { totalXP: 120, dailyXP: 42, streakDays: 3, jlptLevel: 'N5', userLevel: 2, srsReviewsDue: 0 },
    } }));
    const calls: string[] = [];
    page.on('request', req => {
      const path = new URL(req.url()).pathname;
      if (/^\/api\/(auth\/bootstrap|auth\/me|progress|progress\/dashboard|league\/me|goals\/today|users\/alerts\/inbox|reading\/progress)$/.test(path)) calls.push(path);
    });
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/progress/dashboard', async route => {
      await pending;
      await route.fulfill({ json: {
        league: { optedOut: true, board: null }, inbox: { alerts: [], unread: 0 },
        reading: { progress: [] }, goals: { progress: {}, targets: {}, dayKey: '2026-12-11' },
      } });
    });
    try {
      await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('dashboard-level-progress')).toBeVisible();
      await expect(page.getByText(/^42\/\d+ Wave XP$/)).toBeVisible();
      expect(calls.sort()).toEqual(['/api/auth/bootstrap', '/api/progress/dashboard']);
      await expect(page.locator('link[rel="modulepreload"][href*="/assets/Dashboard-"]')).toHaveCount(1);
    } finally {
      release();
    }
  });

  test('a fresh dashboard waits for one summary and displays the server daily XP', async ({ page }) => {
    await mockAuthenticatedApi(page);
    let calls = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/progress', async route => {
      calls++;
      await pending;
      await route.fulfill({ json: {
        totalXP: 260, dailyXP: 260, isActiveToday: false, streakDays: 3, userLevel: 3, jlptLevel: 'N5',
        lessonsCompleted: 1, kanjiLearned: 5, vocabLearned: 12, cardsReviewed: 8, cardsMastered: 2, srsReviewsDue: 0,
      } });
    });
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    try {
      await expect(page.getByRole('status').filter({ hasText: /loading/i })).toBeVisible();
      await expect(page.getByTestId('dashboard-level-progress')).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.getByText(/^260\/\d+ Wave XP$/)).toBeVisible();
    expect(calls).toBe(1);
  });

  test('a direct listening load renders the dojo with the offline curriculum', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/listening', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'JLPT Listening Dojo' })).toBeVisible();
  });

  test('authenticated session cookie redirects / to /dashboard immediately', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/');
    await page.waitForURL('**/dashboard');
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('all visible buttons and role="button" controls on / expose non-empty accessible names', async ({ page }) => {
    await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: {} }));
    await page.goto('/');
    await expect(page.locator('.loader-title')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const unnamed = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('button, [role="button"]'));
      return nodes
        .filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
        })
        .map((el) => {
          const text = (el.textContent || '').trim();
          const aria = (el.getAttribute('aria-label') || '').trim();
          const title = (el.getAttribute('title') || '').trim();
          const alt = (el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
          return { html: el.outerHTML.slice(0, 120), name: text || aria || title || alt };
        })
        .filter((item) => !item.name);
    });

    expect(unnamed).toEqual([]);
  });

  test('Command Palette opens with Ctrl+K and closes on outside backdrop click', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard Ctrl+K shortcut is desktop-oriented');
    await mockAuthenticatedApi(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard$/);

    await expect(page.locator('#loading-screen')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Search or jump to', exact: true })).toBeVisible();
    await page.keyboard.press('Control+k');
    const searchInput = page.getByPlaceholder(/Search sections/i);
    await expect(searchInput).toBeVisible();

    // Click outside dialog container on backdrop corner
    await page.getByTestId('command-palette-backdrop').click({ position: { x: 10, y: 10 } });
    await expect(searchInput).toBeHidden();
  });

  test('login form displays MM:SS lockout countdown banner when API returns 429 ACCOUNT_LOCKED', async ({ page }) => {
    await page.route('**/api/auth/csrf', route => route.fulfill({ json: { csrfToken: 'test-csrf' } }));
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 429,
        json: {
          error: { code: 'ACCOUNT_LOCKED', message: 'Too many failed attempts. Try again in 75 seconds.' },
          retryAfterSeconds: 75,
        },
      });
    });

    await page.goto('/login');
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await page.getByPlaceholder('your@email.com').fill('e2e@example.com');
    await page.getByPlaceholder('••••••••').fill('SuperSecretPass123!');
    await page.getByRole('button', { name: /Sign In/i }).click();

    const banner = page.getByTestId('login-lockout-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/1:1[45]/);
  });

  test('Settings -> Change Password & Log Out work and Koe Lab consent modal opens in viewport', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/settings');

    await expect(page.getByRole('button', { name: /^Log Out$/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Log Out Everywhere/i })).toBeVisible();

    await page.getByRole('button', { name: /Change Password/i }).click();
    await page.waitForURL('**/reset-password');
    await expect(page.getByPlaceholder('you@example.com')).toHaveValue('e2e@example.com');

    await page.goto('/koe-lab');
    const micBtn = page.getByRole('button', { name: /Start speaking pronunciation/i });
    await micBtn.scrollIntoViewIfNeeded();
    await micBtn.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    const vp = page.viewportSize();
    expect(box).not.toBeNull();
    expect(vp).not.toBeNull();
    if (box && vp) {
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 2);
    }
  });

  test('Vocabulary opens unified Interactive Mnemonics and recalls within unlocked scope', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/vocabulary');

    await expect(page.getByRole('tab', { name: /Themed Units/i })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: /Interactive Mnemonics/i }).click();
    await expect(page.getByRole('tab', { name: /Explore & Recall/i })).toBeVisible();

    await page.getByRole('tab', { name: /Picture → Word/i }).click();
    await expect(page.getByText(/Which Japanese word matches this visual mnemonic\?/i)).toBeVisible();
    await page.getByRole('button', { name: /^1\./ }).click();
    await expect(page.getByText(/Correct!|Review this one:/i)).toBeVisible();
    await page.getByRole('button', { name: /Next Word/i }).click();
    await expect(page.getByRole('button', { name: /^1\./ })).toBeEnabled();
  });

  test('Vocabulary Units enforces level locks, loads 24 N5 units, opens Flip Cards, and passes Axe WCAG AA', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/vocab-units');

    await expect(page.getByText('People & Pronouns')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/24 themed units • 1570 words/i)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'N4' })).toHaveAttribute('aria-disabled', 'true');

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(severe).toEqual([]);

    await page.getByText('People & Pronouns').click();
    await expect(page.getByText(/Card 1 of/i)).toBeVisible();
  });

  test('Grammar Road to Japan opens Victory Mission Drill and passes Axe WCAG AA', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.goto('/grammar');

    await expect(page.getByText(/Road to Japan/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Start 3-Min Victory Mission/i })).toBeVisible();

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(severe).toEqual([]);

    await page.getByRole('button', { name: /Start 3-Min Victory Mission/i }).click();
    await expect(page.getByText(/Step 1 \/ 5/i)).toBeVisible();
  });

  test('Kanji Learning Module supports all 6 tabs, interactive mnemonics, flashcards, stroke lab, and quizzes with Axe WCAG AA', async ({ page }, testInfo) => {
    await mockAuthenticatedApi(page);
    await page.goto('/kanji');

    await expect(page.getByText('Kanji Study')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Learned (Known)')).toBeVisible();
    await page.getByText('120 core kanji · 4 optional review characters').click();
    await expect(page.locator('details[open] button span[lang="ja"]')).toHaveText(['音','光','牛','犬']);
    await expect(page.getByText('Visual Mnemonics')).toBeVisible();

    // Open interactive Mnemonics studio directly from top tab bar (no hidden details wrapper)
    await page.getByRole('button', { name: 'Mnemonics', exact: true }).click();
    await expect(page.getByText(/N5 Interactive Kanji Mnemonics/i)).toBeVisible();

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(severe).toEqual([]);

    await expect(page.getByLabel(/Search N5 mnemonics/i)).toBeVisible();
    await expect(page.getByText(/Parts & Memory \(120\)/)).toBeVisible();
    await page.getByRole('button',{name:/Visual Shape Stories/}).click();
    await expect(page.getByText('くち', { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('kanji-mnemonics.png'), animations: 'disabled' });
    await page.getByRole('button', { name: 'Test Myself' }).click();
    await expect(page.getByText('くち', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Reveal Answer' }).click();
    await page.getByRole('button', { name: 'Fire & flowers' }).click();
    await expect(page.getByText('はな', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('やま', { exact: true })).toBeVisible();

    // Check Parts & Memory and Combine Parts Game modes
    await page.getByRole('button', { name: /Parts & Memory/i }).click();
    await expect(page.getByLabel(/Search N5 mnemonics/i)).toBeVisible();
    await page.getByRole('button', { name: /Combine Parts Game/i }).click();
    await expect(page.getByText(/Which N5 Kanji matches these parts/i)).toBeVisible();

    // Switch to Flashcards, check Mnemonic Clue toggle, and flip first card
    await page.getByRole('button', { name: 'Flashcards', exact: true }).click();
    await expect(page.getByText(/Card 1 of/i)).toBeVisible();
    await page.getByRole('button', { name: /Mnemonic Clue/i }).click();
    await expect(page.getByText(/Visual Parts Clue/i)).toBeVisible();
    await page.getByRole('button', { name: /Flip flashcard/i }).click();
    await expect(page.getByRole('button', { name: /Mark as Known/i })).toBeVisible();

    // Switch to Stroke Practice
    await page.getByRole('button', { name: 'Stroke Practice', exact: true }).click();
    await expect(page.getByText(/Stroke Order Demonstration/i)).toBeVisible();
    await expect(page.getByText(/Interactive Writing Practice/i)).toBeVisible();

    // Switch to Quizzes and launch Hiragana-to-Kanji Match
    await page.getByRole('button', { name: 'Quizzes', exact: true }).click();
    await expect(page.getByRole('button', { name: /Start Hiragana-to-Kanji Match/i })).toBeVisible();
    await page.getByRole('button', { name: /Start Hiragana-to-Kanji Match/i }).click();
    await expect(page.getByText(/Hiragana-to-Kanji Matching/i)).toBeVisible();

    // Switch to Progress
    await page.getByRole('button', { name: 'Progress', exact: true }).click();
    await expect(page.getByText(/JLPT Kanji Progress Overview/i)).toBeVisible();
  });

  test('Dashboard shows Study Level & Promotion card and opens N4 Placement Test modal', async ({ page }) => {
    await mockAuthenticatedApi(page);
    await page.route('**/api/users/placement/N4', async (route) => {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'PLACEMENT_POOL_INSUFFICIENT', message: 'Placement question pool for N4 is not ready yet.' } },
      });
    });

    await page.goto('/dashboard');
    await expect(page.getByText(/Study Level & Promotion/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Take N4 Placement Test/i })).toBeVisible();

    const cardA11y = await new AxeBuilder({ page })
      .include('section[aria-label="N5 progress"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(cardA11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    await page.getByRole('button', { name: /Take N4 Placement Test/i }).click();
    await expect(page.locator('[aria-labelledby=placement-modal-title]')).toBeVisible();
    await expect(page.getByText(/being prepared and is not ready yet/i)).toBeVisible();

    const modalA11y = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(modalA11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  });
});

test('public practice gives feedback and opens a working guest reader preview', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Hiragana',exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Listen to え e',exact:true}).click();
  await expect(page.getByRole('button',{name:'Listen to エ e',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Try a word',exact:true}).click();
  const lesson = page.getByRole('region', { name: 'Japanese vocabulary preview' });
  await lesson.getByRole('button', { name: 'Tea' }).click();
  await expect(lesson.getByRole('status')).toContainText('Try another answer');
  await lesson.getByRole('button', { name: 'Water' }).click();
  await lesson.getByRole('button', { name: 'Next word' }).click();
  await expect(lesson.getByText('ねこ')).toBeVisible();
  await page.getByRole('link', { name: 'Preview a story' }).click();
  await expect(page).toHaveURL(/#preview-reading$/);
  await expect(page.locator('#preview-reading')).toBeInViewport();
  await expect(page.locator('#preview-reading').getByText('電車', { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('dictionary saves a single canonical card and displays a real review after a failed load', async ({ page }) => {
  await mockAuthenticatedApi(page);
  const card = { id: 'card1', cardRefId: 'n5v005', cardType: 'vocabulary' };
  let saves = 0;
  let lookups = 0;
  let attempts = 0;
  await page.route('**/api/dictionary/search**', route => {
    lookups++;
    return route.fulfill({ json: { success: true, data: { results: [{
      id: 'curriculum:n5v005', word: '食べる', reading: 'たべる', meaning: 'to eat', source: 'curriculum', level: 'N5',
    }] } } });
  });
  await page.route('**/api/srs/cards', route => {
    if (route.request().method() === 'POST') {
      saves++;
      expect(route.request().postDataJSON()).toEqual({ cardRefId: 'n5v005', cardType: 'vocabulary' });
      return route.fulfill({ json: { card } });
    }
    return route.fulfill({ json: { cards: [] } });
  });
  await page.route('**/api/srs/due', route => {
    if (++attempts === 1) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: { cards: [{ ...card, cardRefId: 'curriculum:n5v005' }] } });
  });
  await page.goto('/dictionary?q=食べる');
  await page.getByRole('button', { name: 'Add to SRS', exact: true }).click();
  await expect(page.getByRole('button', { name: 'In Deck', exact: true })).toBeDisabled();
  expect(saves).toBe(1);
  expect(lookups).toBe(1);
  // Wait for the lazy review route to request its deck before testing error rendering.
  const firstLoad = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/srs/due' && response.request().method() === 'GET'
  );
  await page.goto('/review');
  expect((await firstLoad).status()).toBe(503);
  await expect(page.getByRole('alert').filter({ hasText: 'load your review deck' })).toBeVisible();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByRole('button', { name: /tap to reveal/i }).click();
  await expect(page.getByText('to eat', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Good', exact: true })).toBeVisible();
});

test('first lesson leads to kana and account choices before protected practice', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Hiragana',exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Listen to え e',exact:true}).click();
  await expect(page.getByRole('button',{name:'Listen to エ e',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Try a word',exact:true}).click();
  const lesson = page.getByRole('region', { name: 'Japanese vocabulary preview' });
  await expect(lesson.getByText('mizu', { exact: true })).toBeVisible();
  for (const word of ['Water', 'Cat', 'School']) {
    const answer = lesson.getByRole('button', { name: word, exact: true });
    await answer.click();
    await expect(answer).toBeDisabled();
    if (word !== 'School') await lesson.getByRole('button', { name: 'Next word' }).click();
  }
  await lesson.getByRole('link', {name:'Start learning kana'}).click();
  await expect(page.getByRole('heading',{name:'Hiragana'})).toBeVisible();
  await page.getByRole('button',{name:'Listen to イ i'}).click();
  await expect(page.getByRole('button',{name:'Listen to い i'})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Listen to イ i'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Replay the “i” sound'}).click();
  await expect(page.getByRole('heading',{name:'Katakana'})).toBeVisible();
  await expect(page.getByText('Next word')).toHaveCount(0);
  for (const path of ['kana','kanji','listening','reading']) {
    await expect(page.locator('nav[aria-label="Learning path"] a[href="/login?start='+path+'"]')).toHaveCount(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link',{name:'Create a free account'}).click();
  await expect(page).toHaveURL(/register[?]start=kana/);
  await page.getByRole('link',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/login[?]start=kana/);
  await page.goto('/pictures');
  await expect(page.getByRole('heading',{name:'Sign in to study picture words'})).toBeVisible();
  await expect(page.getByText('Practice without saving')).toHaveCount(0);
});

async function deviceLogin(page:Page, create=true){
  await page.getByText('Use a private device profile').click();
  await page.getByLabel('Passphrase',{exact:true}).fill('local-test-only');
  await page.getByRole('button',{name:create?'Create learner account':'Open profile'}).click();
  await expect(page.getByRole('heading',{name:'Word practice'})).toBeVisible();
}

test('signed-in device practice recovers a failed word download',async({page})=>{
  await page.route('**/api/**', route=>route.fulfill({status:401,json:{}}));
  await page.goto('/guest?level=N5');
  await page.route('**/data/vocab/v1/n5_units.json', route => route.fulfill({ status: 503 }), { times: 1 });
  await deviceLogin(page);
  await page.getByRole('button', { name: 'Retry word practice' }).click();
  const practice = page.locator('section').filter({ has: page.locator('#word-practice') });
  await expect(practice.getByText('watashi', { exact: true })).toBeVisible();
  await practice.getByRole('button', { name: 'I / me', exact: true }).click();
  await expect(practice.getByRole('status')).toContainText('Correct!');
  await practice.getByRole('button', { name: 'Next word' }).click();
  await expect(practice.getByText('anata', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('first five vowels teach before testing and never quiz an unseen character', async ({ page }) => {
  await mockAuthenticatedApi(page);
  await page.goto('/kana');
  await page.getByRole('button', { name: 'Start with the 5 vowels' }).click();
  const sounds: Record<string, string> = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o' };
  for (const [kana, sound] of Object.entries(sounds)) {
    await expect(page.getByRole('button', { name: `Listen to ${kana} ${sound}` })).toBeVisible();
  }
  await page.getByRole('button', { name: /Start Practice Session/ }).click();
  const seen = new Set<string>();
  for (let n=1;n<=5;n++) {
    await expect(page.getByText(`Question ${n} of 5`, {exact:true})).toBeVisible();
    const char = await page.locator('span.text-7xl').filter({ hasText: /^[あいうえお]$/ }).innerText();
    expect(seen.has(char)).toBe(false);
    seen.add(char);
    await page.getByRole('button', { name:new RegExp('^'+sounds[char]+'$','i') }).click();
    await expect(page.getByText(/Correct! 正解/)).toBeVisible();
    await page.getByRole('button', {name:n===5?'Results':'Next', exact:true}).click();
  }
  await expect(page.getByText(/You scored 5 out of 5/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('failed kana XP can be retried after refresh without losing local mastery', async ({ page }) => {
  await mockAuthenticatedApi(page);
  const ids:string[] = [];
  await page.route('**/api/progress/xp', route => {
    ids.push(route.request().postDataJSON().cardId);
    if (ids.length===1) return route.fulfill({status:503,json:{error:{message:'Temporary outage'}}});
    return route.fulfill({json:{totalXP:124,xpGained:4,newLevel:2,streakDays:3,badgesAwarded:[]}});
  });
  await page.goto('/kana');
  await page.getByRole('button',{name:'Practice あ'}).click();
  await page.getByRole('button',{name:'Mark Mastered'}).click();
  await page.getByRole('button',{name:'Close modal'}).click();
  const retry=page.getByRole('button',{name:'Retry XP sync'});
  await expect(retry).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button',{name:'Practice い'})).toBeVisible();
  const saved = page.waitForResponse(response => response.url().endsWith('/api/progress/xp') && response.ok());
  await retry.click();
  await saved;
  await expect(page.getByRole('status').filter({hasText:/Syncing XP|XP pending/})).toHaveCount(0);
  expect(ids).toEqual(['h_a','h_a']);
  await page.reload();
  await expect(page.getByRole('button',{name:'Practice い'})).toBeVisible();
  await expect(retry).toHaveCount(0);
  expect(ids).toEqual(['h_a','h_a']);
});

test('checking a tracing twice keeps mastery and awards a single kana request', async ({page, isMobile}) => {
  await mockAuthenticatedApi(page);
  if (isMobile) await page.setViewportSize({width:360,height:740});
  const ids:string[]=[];
  await page.route('**/api/progress/xp', route => {
    ids.push(route.request().postDataJSON().cardId);
    return route.fulfill({json:{totalXP:124,xpGained:4,newLevel:2,streakDays:3,badgesAwarded:[]}});
  });
  await page.goto('/kana');
  await page.getByRole('button',{name:/^(Stroke )?Tracing$/}).click();
  const canvas=page.getByLabel('Trace kana');
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toBeInViewport();
  const box=await canvas.boundingBox();
  if (!box) throw new Error('Tracing area is missing');
  for (const points of [[[.2,.3],[.72,.24]],[[.47,.14],[.41,.53],[.54,.84]],[[.66,.34],[.53,.67],[.23,.82],[.2,.61],[.53,.44],[.79,.51],[.82,.68],[.66,.86]]]) {
    for (const [i,[x,y]] of points.entries()) {
      await page.mouse.move(box.x+x*box.width,box.y+y*box.height,{steps:i?4:1});
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
  }
  const check=page.getByRole('button',{name:'Check Strokes'});
  await check.click();
  await expect(page.getByText(/Great rhythm/)).toBeVisible();
  await expect.poll(()=>ids).toEqual(['h_a']);
  await check.click();
  await page.getByRole('button',{name:/^(Character )?Explorer$/}).click();
  await expect(page.getByRole('button',{name:'Practice い'})).toBeVisible();
  expect(ids).toEqual(['h_a']);
});

test('kana study switches the active character and preserves separate script progress', async ({ page }) => {
  await mockAuthenticatedApi(page);
  await page.goto('/kana');
  await expect(page.getByRole('button', { name: 'Practice あ' })).toBeVisible();
  await page.getByRole('searchbox', { name: /search kana/i }).fill('shi');
  await page.getByRole('button', { name: /^ア\s*Katakana/i }).click();
  await expect(page.getByRole('searchbox', { name: /search kana/i })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Practice ア' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'katakana mastery' })).toHaveAttribute('aria-valuenow', '0');
});

test('projects a private study card, restores menu focus and skips optional reporting', async ({ page, isMobile }) => {
  await mockAuthenticatedApi(page);
  const unexpected: string[] = [];
  page.on('request', request => {
    const { hostname, pathname } = new URL(request.url());
    if (pathname === '/api/performance/dashboard' || /googlesyndication|doubleclick|googleapis/.test(hostname)) {
      unexpected.push(hostname + pathname);
    }
  });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /Practice board/ }).click();
  const board = page.getByRole('dialog', { name: 'Practice board' });
  await expect(board.getByText('Show answer')).toBeEnabled({ timeout: 10000 });
  await expect(board).not.toContainText(MOCK_USER.username);
  await expect(board).not.toContainText(MOCK_USER.email);
  await board.getByText('Show answer').click();
  await expect(board.getByText('Hide answer')).toBeVisible();
  await board.getByText('Next').click();
  await expect(board.getByText('Show answer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);
  if (isMobile) {
    const menu = page.getByRole('button', { name: 'Toggle menu' });
    await menu.focus();
    await menu.press('Enter');
    const drawer = page.getByRole('dialog', { name: 'Study navigation' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
    await expect(menu).toBeFocused();
  }
  expect(unexpected).toEqual([]);
});

test('reader keeps keyboard focus on the correct zigzag story page', async ({ page }) => {
  await mockAuthenticatedApi(page);
  await page.goto('/reading');
  const stops = page.locator('.reading-stop');
  await stops.first().press('ArrowDown');
  await expect(stops.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(stops.last()).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(stops.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/story_n5_13/);
  await page.getByText('All Stories', { exact:true }).click();
  await expect(stops.first()).toBeFocused();
  await page.keyboard.press('PageUp');
  await expect(stops.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/story_n5_12/);
});

test('reader story page controls and sentence navigation', async ({ page, isMobile }) => {
  await mockAuthenticatedApi(page);
  await page.goto('/reading?view=stories');
  const stops = page.locator('.reading-stop');
  await page.getByRole('button', { name: 'Next story page' }).click();
  await expect(stops.first()).toBeFocused();
  await expect(stops.first()).toBeInViewport();
  await page.getByRole('button', { name: 'Previous story page' }).click();
  await expect(stops.last()).toBeFocused();
  await stops.first().click();
  const card = page.locator('[aria-keyshortcuts="ArrowLeft ArrowRight"]');
  await expect(card).toContainText('Sentence 1 of');
  await card.press('ArrowRight');
  await expect(card).toContainText('Sentence 2 of');
  await card.press('ArrowLeft');
  await expect(card).toContainText('Sentence 1 of');
  if (isMobile) {
    await card.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const box = (await card.boundingBox())!;
    await swipeReader(page, box.x + box.width - 12, box.y + box.height / 2, -160);
    await expect(card).toContainText('Sentence 2 of');
  }
  await page.getByText('All Stories', { exact: true }).click();
  await expect(stops.first()).toBeFocused();
});

async function swipeReader(page: import('@playwright/test').Page, x: number, y: number, dx: number) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 5; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 5, y }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

test('reader touch swipes turn a page without opening the touched story', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touchscreen gesture');
  await mockAuthenticatedApi(page);
  await page.goto('/reading');
  const first = page.locator('.reading-stop').first();
  await first.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = (await first.boundingBox())!;
  await swipeReader(page, box.x + box.width * 0.75, box.y + box.height / 2, -160);
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport();
  await first.tap();
  await expect(page).toHaveURL(/story_n5_13/);
  await page.getByText('All Stories', { exact:true }).tap();
  await expect(first).toBeFocused();
});

test('reader opens one story path for each study level and blocks higher deep links', async ({ page }) => {
  await mockAuthenticatedApi(page);
  let level = 'N5';
  await page.route('**/api/auth/me',route => route.fulfill({json:{...MOCK_USER,studyLevel:level}}));
  const loads:string[]=[];
  page.on('request',r=>{if(r.url().includes('/data/reading/'))loads.push(r.url())});
  await page.goto('/reading/story_n1_01');
  await expect(page.getByText('Not unlocked yet')).toBeVisible();
  await expect(page.locator('.reading-stop')).toHaveCount(0);
  expect(loads.filter(x=>x.includes('n1_stories'))).toHaveLength(0);
  for(const n of [5,4,3,2,1]){
    level='N'+n;
    await page.goto('/reading');
    await expect(page.getByRole('heading',{name:'Graded Japanese Reader · '+level})).toBeVisible();
    await expect(page.locator('.reading-stop')).toHaveCount(12);
    await expect(page.locator('.reading-stop').filter({hasText:level})).toHaveCount(12);
    await expect(page.getByText('Open original stories')).toHaveCount(0);
    await expect(page.getByRole('navigation',{name:'Story level filter'}).getByRole('button')).toHaveCount(n===5?0:6-n);
  }
  await page.getByRole('button',{name:'N5',exact:true}).click();
  await expect(page.locator('.reading-stop').filter({hasText:'N5'})).toHaveCount(12);
  await page.locator('.reading-stop').first().click();
  await expect(page).toHaveURL(/story_n5_01/);
});

test('private device practice requires sign-in and preserves progress across locks', async ({page})=>{
  const calls:string[]=[]
  await page.route('**/api/**',route=>{
    const req=route.request()
    if(req.method()!=='GET') calls.push(new URL(req.url()).pathname)
    return route.fulfill({status:401,json:{}})
  })
  await page.goto('/guest')
  await expect(page.getByRole('button',{name:'Show reply'})).toHaveCount(0)
  await deviceLogin(page)
  await page.getByRole('button',{name:'Show reply'}).click()
  await expect(page.getByText('Hello. How are you?')).toBeVisible()
  await page.getByRole('button',{name:'Next conversation'}).click()
  await expect(page.getByText('いくつですか。')).toBeVisible()
  await page.getByRole('button',{name:'Next word'}).click()
  await expect(page.getByText(/Saved here/)).toBeAttached()
  await page.reload()
  await expect(page.getByText(/Word 2 of/)).toHaveCount(0)
  await deviceLogin(page,false)
  await expect(page.getByText(/Word 2 of/)).toBeVisible()
  await expect(page.getByText('いくつですか。')).toBeVisible()
  await page.getByRole('button',{name:'Open practice cards'}).click()
  const board=page.getByRole('dialog')
  const word=board.locator('[lang="ja"]').first()
  await expect(word).toBeVisible()
  const swipe=async(dy:number)=>{
    const box=(await word.boundingBox())!
    const x=box.x+box.width/2+45,y=box.y+box.height/2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x-90,y+dy,{steps:5})
    await page.mouse.up()
  }
  await swipe(120)
  await expect(board.getByText('Show answer')).toBeVisible()
  await swipe(0)
  await expect(board.getByText('Hide answer')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(board).toHaveCount(0)
  expect(calls).toEqual([])
})

test('dashboard analytics keep keyboard focus and practice returns to its trigger', async ({page})=>{
  await mockAuthenticatedApi(page)
  await page.goto('/dashboard')
  const tabs=page.getByRole('tablist',{name:'Analytics views'})
  const activity=tabs.getByRole('tab',{name:'14-Day Activity'})
  const skills=tabs.getByRole('tab',{name:'Skills & JLPT'})
  await activity.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(skills).toBeFocused()
  await expect(skills).toHaveAttribute('aria-selected','true')
  await page.keyboard.press('Home')
  await expect(activity).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('tabpanel',{name:'14-Day Activity'})).toBeFocused()
  const practice=page.getByRole('button',{name:/Practice board · N5/})
  await practice.click()
  await expect(page.getByRole('dialog',{name:'Practice board'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(practice).toBeFocused()
})

test('dashboard stays inside phone and laptop viewports with accessible navigation', async ({page})=>{
  await mockAuthenticatedApi(page)
  for(const [width,height] of [[320,568],[390,844],[1366,768]]){
    await page.setViewportSize({width,height})
    await page.goto('/dashboard')
    await expect(page.locator('.kd-home')).toBeVisible()
    await page.evaluate(()=>document.fonts.ready)
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),{message:'dashboard horizontal overflow at '+width}).toBeLessThanOrEqual(1)
    await expect(page.getByRole('link',{name:'Hannah & Jay'})).toHaveCount(width<768?1:0)
  }
})

test('sign-in and sign-up aliases show a background and hand off to the authenticated dashboard',async({page})=>{
  for (const [alias,endpoint] of [['/sign-up','register'],['/signin','login']]){
    await mockAuthenticatedApi(page)
    await page.context().clearCookies()
    let submitted=false
    await page.route('**/api/auth/'+endpoint,route=>{
      submitted=true
      return route.fulfill({json:{message:'Success',userId:MOCK_USER.id}})
    })
    await page.goto(alias)
    const form=page.locator('.k-panel form')
    await expect(form).toBeVisible()
    await expect(page.locator('.k-account')).toHaveCSS('background-image',/japanese-learning-aesthetic/)
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1)
    if(endpoint==='register'){
      await page.locator('#nickname').fill('Test learner')
      await page.locator('#confirmation').selectOption('adult')
    }
    await form.locator('input[type=email]').fill(MOCK_USER.email)
    await form.locator('input[type=password]').fill('Practice-only-48!')
    await form.locator('button.k-primary').click()
    await expect(page.locator('.kd-home')).toBeVisible()
    expect(submitted).toBe(true)
    const bell=page.locator('.kando-notification-trigger')
    await bell.click()
    await expect(bell).toHaveAttribute('aria-expanded','true')
    await page.keyboard.press('Escape')
    await expect(bell).toHaveAttribute('aria-expanded','false')
  }
})

test('mobile view keeps key routes free of horizontal overflow and clipped toolbars', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile layout check runs under chromium-mobile project');
  await mockAuthenticatedApi(page);
  for (const path of ['/dashboard', '/reading', '/reading/story_n5_01', '/grammar', '/kana', '/listening', '/koe-lab', '/profile']) {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible({ timeout: 10000 });
    await expect.poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(1);
    const navClip = await page.evaluate(() => {
      const vw = window.innerWidth;
      const nav = document.querySelector('nav');
      if (!nav) return 0;
      return Array.from(nav.querySelectorAll('button, a')).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.right > vw + 1 || r.left < -1);
      }).length;
    });
    expect(navClip, `clipped navbar controls on ${path}`).toBe(0);
  }
})
