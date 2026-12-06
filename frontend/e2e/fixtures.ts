import type { Page } from '@playwright/test';

export const LIMITS = {
  max_upload_bytes: 52_428_800,
  max_pages: 500,
  max_images: 300,
};

/** Hosted caps, as served by the deployed backend. */
export const HOSTED_LIMITS = {
  max_upload_bytes: 4_194_304,
  max_pages: 300,
  max_images: 30,
};

/** Release gate copied from `src/app/core/util/release.ts`. */
export const RELEASE_ID = '2026-12-v2';
export const SEEN_RELEASE_KEY = 'pdfextract-seen-release';

export const PDF_BUFFER = Buffer.from('%PDF-1.4\n% test fixture\n', 'utf8');
export const NOT_A_PDF_BUFFER = Buffer.from('plain text, not a pdf', 'utf8');
export const ZIP_BUFFER = Buffer.from('PK\u0005\u0006' + '\0'.repeat(18), 'binary');
export const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lYQ5WQAAAABJRU5ErkJggg==',
  'base64',
);
export const THUMBNAIL = `data:image/png;base64,${PNG_BUFFER.toString('base64')}`;

export const MANIFEST = {
  source: { filename: 'report.pdf', bytes: PDF_BUFFER.length, pages: 12 },
  images: [
    {
      id: 'x57',
      name: 'page_3_img_1.png',
      format: 'png',
      pages: [3],
      width: 1600,
      height: 900,
      bytes: 412330,
      thumbnail: THUMBNAIL,
    },
    {
      id: 'x58',
      name: 'page_7_img_1.jpeg',
      format: 'jpeg',
      pages: [7, 9],
      width: 1024,
      height: 768,
      bytes: 201000,
      thumbnail: null,
    },
  ],
  totals: { images: 2, bytes: 613330 },
  warnings: ['Preview unavailable for 1 image.'],
  truncated: false,
};

export const EMPTY_MANIFEST = {
  source: { filename: 'report.pdf', bytes: PDF_BUFFER.length, pages: 2 },
  images: [],
  totals: { images: 0, bytes: 0 },
  warnings: [],
  truncated: false,
};

export interface ManifestFailure {
  status: number;
  body: unknown;
}

export interface MockOptions {
  limits?: typeof LIMITS;
  manifest?: typeof MANIFEST;
  manifestFailure?: ManifestFailure;
  manifestDelayMs?: number;
  abortManifest?: boolean;
}

export function errorBody(code: string, message: string, retryable = false) {
  return { error: { code, message, retryable } };
}

export async function mockApi(page: Page, options: MockOptions = {}): Promise<void> {
  await page.route('**/api/limits', (route) =>
    route.fulfill({ status: 200, json: options.limits ?? LIMITS }),
  );

  await page.route('**/api/extract-images/manifest', async (route) => {
    if (options.abortManifest) {
      await route.abort('connectionrefused');
      return;
    }
    if (options.manifestFailure) {
      await route.fulfill({
        status: options.manifestFailure.status,
        contentType: 'application/json',
        body: JSON.stringify(options.manifestFailure.body),
      });
      return;
    }
    if (options.manifestDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.manifestDelayMs));
    }
    await route.fulfill({ status: 200, json: options.manifest ?? MANIFEST });
  });

  await page.route('**/api/extract-images/image', (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'content-type': 'image/png',
        'content-disposition': 'attachment; filename="page_3_img_1.png"',
      },
      body: PNG_BUFFER,
    }),
  );

  await page.route('**/api/extract-images', (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'content-type': 'application/zip',
        'content-disposition': 'attachment; filename="report_images.zip"',
      },
      body: ZIP_BUFFER,
    }),
  );
}

export async function selectPdf(page: Page, name = 'report.pdf'): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: 'application/pdf',
    buffer: PDF_BUFFER,
  });
}

/** Marks the current release as seen so the What's new dialog stays closed. */
export async function seedReleaseSeen(page: Page): Promise<void> {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [SEEN_RELEASE_KEY, RELEASE_ID] as const,
  );
}

export interface WaitOptions {
  /** Leave the seen-release flag unset so the dialog opens on first visit. */
  unseenRelease?: boolean;
}

export async function waitForLimits(page: Page, options: WaitOptions = {}): Promise<void> {
  if (!options.unseenRelease) {
    await seedReleaseSeen(page);
  }
  const response = page.waitForResponse('**/api/limits');
  await page.goto('/');
  await response;
  // Let the store subscribe to the limits response before selecting a file.
  await page.waitForTimeout(100);
}
