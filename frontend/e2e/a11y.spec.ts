import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mockApi, waitForLimits } from './fixtures';

const themes = ['light', 'dark'] as const;
const widths = [375, 1440] as const;

async function seedTheme(page: Page, theme: string): Promise<void> {
  await page.addInitScript((value) => localStorage.setItem('pdfextract-theme', value), theme);
}

async function expectNoBlockingViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

for (const theme of themes) {
  for (const width of widths) {
    test(`axe: ${theme} theme at ${width}px has no serious or critical violations`, async ({
      page,
    }) => {
      await seedTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page);
      await waitForLimits(page);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('app-whats-new dialog')).toBeHidden();

      await expectNoBlockingViolations(page);
    });

    test(`axe: ${theme} theme at ${width}px with the What's new note open has no serious or critical violations`, async ({
      page,
    }) => {
      await seedTheme(page, theme);
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page);
      await waitForLimits(page, { unseenRelease: true });
      await expect(page.locator('app-whats-new dialog')).toBeVisible();

      await expectNoBlockingViolations(page);
    });
  }
}
