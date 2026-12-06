import { expect, test } from '@playwright/test';
import {
  EMPTY_MANIFEST,
  errorBody,
  HOSTED_LIMITS,
  LIMITS,
  mockApi,
  NOT_A_PDF_BUFFER,
  PDF_BUFFER,
  selectPdf,
  waitForLimits,
} from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test('happy path: extract, download all, selected subset, and one image', async ({ page }) => {
  await waitForLimits(page);
  await selectPdf(page);

  await page.getByRole('button', { name: 'Extract images' }).click();
  await expect(page.getByRole('heading', { name: '2 images', level: 2 })).toBeVisible();
  await expect(page.locator('#results-heading')).toBeFocused();
  await expect(page.getByText('2 images · 599 KB extracted')).toBeVisible();
  await expect(page.getByText('Preview unavailable for 1 image.')).toBeVisible();

  const [downloadAll] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download all (.zip)' }).click(),
  ]);
  expect(downloadAll.suggestedFilename()).toBe('report_images.zip');

  await page.getByRole('checkbox', { name: 'Select page_7_img_1.jpeg' }).check();
  await expect(page.getByRole('button', { name: 'Download selected (1)' })).toBeEnabled();

  const [downloadSelected] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download selected (1)' }).click(),
  ]);
  expect(downloadSelected.suggestedFilename()).toBe('report_images.zip');

  const [downloadOne] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download page_3_img_1.png' }).click(),
  ]);
  expect(downloadOne.suggestedFilename()).toBe('page_3_img_1.png');
});

test('select all toggles every image and the selected download count', async ({ page }) => {
  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();
  await expect(page.locator('#results-heading')).toBeVisible();

  await page.getByRole('checkbox', { name: 'Select all images' }).check();
  await expect(page.getByRole('button', { name: 'Download selected (2)' })).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: 'Select page_3_img_1.png' })).toBeChecked();
});

test('zero-image PDF shows the empty result and focuses its heading', async ({ page }) => {
  await page.unroute('**/api/extract-images/manifest');
  await mockApi(page, { manifest: EMPTY_MANIFEST });

  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();

  await expect(page.getByRole('heading', { name: 'No embedded images found' })).toBeVisible();
  await expect(page.locator('#empty-heading')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Choose another PDF' })).toBeVisible();
});

test('client rejects an oversized file without contacting the manifest endpoint', async ({ page }) => {
  let manifestCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/extract-images/manifest')) {
      manifestCalls += 1;
    }
  });
  await page.unroute('**/api/limits');
  await mockApi(page, { limits: { ...LIMITS, max_upload_bytes: 10 } });

  await waitForLimits(page);
  await selectPdf(page);

  await expect(page.getByRole('alert')).toContainText('The limit is 10 B.');
  expect(manifestCalls).toBe(0);
});

test('hosted caps drive the copy and reject a file over 4 MB', async ({ page }) => {
  let manifestCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/extract-images/manifest')) {
      manifestCalls += 1;
    }
  });
  await page.unroute('**/api/limits');
  await mockApi(page, { limits: HOSTED_LIMITS });

  await waitForLimits(page);
  await expect(page.locator('app-intro').getByText('Up to 4 MB')).toBeVisible();
  await expect(page.locator('#dropzone-help')).toContainText('Up to 4 MB');
  await expect(page.locator('app-footer')).toContainText('4 MB limit');

  await page.locator('input[type="file"]').setInputFiles({
    name: 'big.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.alloc(5 * 1024 * 1024, 0x20),
  });

  await expect(page.getByRole('alert')).toContainText('The limit is 4 MB.');
  expect(manifestCalls).toBe(0);
  // An invalid file swaps the primary action for "Choose another PDF", so no
  // extract control is rendered at all.
  await expect(page.getByRole('button', { name: 'Extract images' })).toHaveCount(0);
});

test('client rejects a non-PDF without contacting the manifest endpoint', async ({ page }) => {
  let manifestCalls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/extract-images/manifest')) {
      manifestCalls += 1;
    }
  });

  await waitForLimits(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: NOT_A_PDF_BUFFER,
  });

  await expect(page.getByRole('alert')).toContainText("That file isn't a PDF.");
  expect(manifestCalls).toBe(0);
});

for (const failure of [
  {
    name: 'encrypted',
    status: 422,
    code: 'PDF_ENCRYPTED',
    message: 'This PDF is password-protected. Remove the password and try again.',
  },
  {
    name: 'corrupt',
    status: 422,
    code: 'PDF_CORRUPT',
    message: "We couldn't read this PDF. It may be damaged.",
  },
]) {
  test(`server ${failure.name} error is shown inline and focuses the panel`, async ({ page }) => {
    await page.unroute('**/api/extract-images/manifest');
    await mockApi(page, {
      manifestFailure: {
        status: failure.status,
        body: errorBody(failure.code, failure.message),
      },
    });

    await waitForLimits(page);
    await selectPdf(page);
    await page.getByRole('button', { name: 'Extract images' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText(failure.message);
    await expect(alert).toBeFocused();
  });
}

test('network failure shows the reachability message', async ({ page }) => {
  await page.unroute('**/api/extract-images/manifest');
  await mockApi(page, { abortManifest: true });

  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();

  await expect(page.getByRole('alert')).toContainText(
    "Can't reach the server. Check your connection and try again.",
  );
});

test('bare platform 413 without a JSON envelope shows the file-too-large message', async ({
  page,
}) => {
  await page.unroute('**/api/extract-images/manifest');
  await page.route('**/api/extract-images/manifest', (route) =>
    route.fulfill({
      status: 413,
      contentType: 'text/plain',
      body: 'Payload Too Large',
    }),
  );

  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('This file is too large. Choose a smaller PDF.');
  await expect(alert).not.toContainText('Something went wrong on the server');
});

test('cancel during processing returns to the selected file', async ({ page }) => {
  await page.unroute('**/api/extract-images/manifest');
  await mockApi(page, { manifestDelayMs: 10_000 });

  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();
  await expect(page.locator('app-progress-panel')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Extract images' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '2 images' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Extract images' })).toBeFocused();
});

test('reset returns to idle and focuses the dropzone', async ({ page }) => {
  await waitForLimits(page);
  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).click();
  await expect(page.locator('#results-heading')).toBeVisible();

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  const dropzone = page.getByRole('button', { name: /Drag a PDF here/ });
  await expect(dropzone).toBeVisible();
  await expect(dropzone).toBeFocused();
});

test('theme choice persists across reload and is applied before paint', async ({ page }) => {
  await waitForLimits(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('pdfextract-theme'))).toBe('dark');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
});

test('keyboard: skip link, focused dropzone, and space-selecting a result', async ({ page }) => {
  await waitForLimits(page);

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();

  const dropzone = page.getByRole('button', { name: /Drag a PDF here/ });
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await page.keyboard.press('Tab');
    const focused = await dropzone.evaluate((element) => element === document.activeElement);
    if (focused) {
      break;
    }
  }
  await expect(dropzone).toBeFocused();
  const outline = await dropzone.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(outline).not.toBe('none');

  await selectPdf(page);
  await page.getByRole('button', { name: 'Extract images' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#results-heading')).toBeVisible();

  const checkbox = page.getByRole('checkbox', { name: 'Select page_3_img_1.png' });
  await checkbox.focus();
  await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('sticky action bar carries the primary action', async ({ page }) => {
    await waitForLimits(page);

    const bar = page.locator('app-action-bar');
    const primary = bar.getByRole('button', { name: 'Extract images' });
    await expect(primary).toBeVisible();
    await expect(primary).toBeDisabled();

    await selectPdf(page);
    await expect(bar.getByRole('button', { name: 'Extract images' })).toBeEnabled();
    await bar.getByRole('button', { name: 'Extract images' }).click();

    await expect(page.locator('#results-heading')).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Download all (.zip)' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Reset' })).toBeVisible();
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('disables the shell entrance animation', async ({ page }) => {
    await waitForLimits(page);
    const animation = await page
      .locator('app-top-bar')
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(animation).toBe('none');
  });
});

test('desktop hides the sticky action bar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForLimits(page);
  await expect(page.locator('app-action-bar')).toBeHidden();
});

test('application icon renders in top bar and syncs with light and dark themes', async ({
  page,
}) => {
  await waitForLimits(page);

  const staticIconResponse = await page.request.get('/pdf-extract-icon.svg');
  expect(staticIconResponse.status()).toBe(200);
  expect(staticIconResponse.headers()['content-type']).toContain('image/svg+xml');

  const svgFavicon = page.locator('head link[rel="icon"][type="image/svg+xml"]');
  const lightHref = await svgFavicon.getAttribute('href');
  expect(lightHref).toContain('data:image/svg+xml,');

  const brandIcon = page.locator('app-top-bar svg[data-brand-icon]');
  await expect(brandIcon).toBeVisible();
  const rect = await brandIcon.boundingBox();
  expect(rect?.width).toBe(28);
  expect(rect?.height).toBe(28);

  const lightFill = await brandIcon
    .locator('rect')
    .nth(1)
    .evaluate((el) => getComputedStyle(el).fill);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const darkFill = await brandIcon
    .locator('rect')
    .nth(1)
    .evaluate((el) => getComputedStyle(el).fill);
  expect(darkFill).not.toBe(lightFill);

  const darkHref = await svgFavicon.getAttribute('href');
  expect(darkHref).toContain('data:image/svg+xml,');
  expect(darkHref).not.toBe(lightHref);
});

test.describe('long filenames do not cause horizontal overflow', () => {
  const edgeCaseFilenames = [
    `${'a'.repeat(180)}.pdf`,
    'quarterly financial report for consolidated global operations and regional subsidiaries 2026 final approved revision.pdf',
    'archive_2026-12-06_export-batch_v2-final_verified-checksum-9f8e7d6c5b4a3210_long-identifier.pdf',
    '日本語テストドキュメント_résumé_über_naïve_€100_αβγδ_long_filename_test_case.pdf',
    'project.backup.2026.12.06.archive.tar.gz.part1.final.verylongextensionname.pdf',
  ];

  const viewports = [320, 375, 430, 768, 1280];

  for (const width of viewports) {
    test(`no horizontal overflow at ${width}px across long filename edge cases`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });

      for (const filename of edgeCaseFilenames) {
        const longImageName = `${'image_asset_without_spaces_'.repeat(5)}01.png`;
        await page.unroute('**/api/extract-images/manifest');
        await mockApi(page, {
          manifest: {
            source: { filename, size_bytes: 1024, page_count: 1 },
            image_count: 1,
            truncated: false,
            warnings: [],
            images: [
              {
                id: 'img-long',
                name: longImageName,
                page: 1,
                pages: [1],
                width: 800,
                height: 600,
                format: 'PNG',
                size_bytes: 512,
                thumbnail: null,
              },
            ],
          },
        });

        await waitForLimits(page);
        await selectPdf(page, filename);

        const fileCardTitle = page.locator('app-file-card p[title]').first();
        await expect(fileCardTitle).toHaveAttribute('title', filename);

        const selectedOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(selectedOverflow).toBeLessThanOrEqual(0);

        if (width <= 640) {
          const barBtn = page.locator('app-action-bar').getByRole('button', { name: 'Extract images' });
          await expect(barBtn).toBeVisible();
          await barBtn.click();
        } else {
          await page.getByRole('button', { name: 'Extract images' }).click();
        }

        await expect(page.locator('#results-heading')).toBeVisible();
        const resultsOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(resultsOverflow).toBeLessThanOrEqual(0);
      }
    });
  }
});
