import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = ['/', '/login', '/register', '/credits', '/get-started', '/guest', '/privacy', '/reset-password'] as const;

test.describe('Checkpoint R4 Accessibility (Axe WCAG 2.0/2.1 AA)', () => {
  for (const routePath of PUBLIC_ROUTES) {
    test(`no critical or serious WCAG AA violations on ${routePath}`, async ({ page }) => {
      await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: {} }));
      await page.goto(routePath);
      await expect(page.locator('#loading-screen')).toHaveCount(0);
      const heading = page.locator('main h1, main h2, #root h1, #root h2').first();
      await expect(heading).toBeVisible();
      // Visibility includes transparent elements. Measure contrast after the page fades in.
      await expect.poll(() => heading.evaluate(node => {
        for (let el: Element | null = node; el; el = el.parentElement) {
          if (Number(getComputedStyle(el).opacity) < 1) return false;
        }
        return true;
      })).toBe(true);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );

      expect(
        severe.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.slice(0, 3).map((n) => n.html),
        }))
      ).toEqual([]);
    });
  }
});
