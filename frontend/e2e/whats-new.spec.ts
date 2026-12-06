import { expect, test, type Page } from '@playwright/test';
import { mockApi, RELEASE_ID, SEEN_RELEASE_KEY, waitForLimits } from './fixtures';

const panelOf = (page: Page) => page.locator('app-whats-new dialog');
const dropzone = (page: Page) => page.getByRole('button', { name: /Drag a PDF here/ });

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test('a first visit opens the note with its heading and focus inside', async ({ page }) => {
  await waitForLimits(page, { unseenRelease: true });

  const panel = panelOf(page);
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: 'A ground-up rebuild of PDFExtract' }),
  ).toBeVisible();
  await expect(panel).toBeFocused();
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
});

test('Escape dismisses it, records the release, and it stays closed on reload', async ({
  page,
}) => {
  await waitForLimits(page, { unseenRelease: true });

  const panel = panelOf(page);
  await expect(panel).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), SEEN_RELEASE_KEY)).toBe(
    RELEASE_ID,
  );
  await expect(dropzone(page)).toBeFocused();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(300);
  await expect(panel).toBeHidden();
});

test('the footer button reopens the note and Start extracting closes it', async ({ page }) => {
  await waitForLimits(page);

  const panel = panelOf(page);
  await expect(panel).toBeHidden();

  const opener = page.getByRole('button', { name: "What's new" });
  await opener.scrollIntoViewIfNeeded();
  await opener.click();
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);

  await panel.getByRole('button', { name: 'Start extracting' }).click();
  await expect(panel).toBeHidden();
  await expect(dropzone(page)).toBeFocused();

  await opener.scrollIntoViewIfNeeded();
  await opener.click();
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();
  await expect(dropzone(page)).toBeFocused();
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('the note fits the viewport without horizontal scrolling', async ({ page }) => {
    await waitForLimits(page, { unseenRelease: true });

    const panel = panelOf(page);
    await expect(panel).toBeVisible();

    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    if (!box) {
      return;
    }
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(box.y + box.height).toBeLessThanOrEqual(800);

    const { scrollWidth, clientWidth, dialogScrollTop } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      dialogScrollTop: document.querySelector('app-whats-new dialog')?.scrollTop ?? -1,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    expect(dialogScrollTop).toBe(0);
  });
});
