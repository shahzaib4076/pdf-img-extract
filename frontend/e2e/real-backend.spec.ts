import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { seedReleaseSeen } from './fixtures';

const backendDir = path.resolve(process.cwd(), '..', 'backend');
const python = path.join(backendDir, '.venv', 'Scripts', 'python.exe');
const baseUrl = 'http://127.0.0.1:8001';
const tempDir = path.resolve(process.cwd(), 'e2e', '.tmp');
const pdfPath = path.join(tempDir, 'real.pdf');

let backend: ChildProcess | null = null;
let owned = false;

async function healthy(): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForHealth(): Promise<boolean> {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await healthy()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

function generatePdf(): void {
  mkdirSync(tempDir, { recursive: true });
  const script = [
    'import fitz',
    'pix = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 16, 16), False)',
    'pix.clear_with(160)',
    'png = pix.tobytes("png")',
    'doc = fitz.open()',
    'for _ in range(2):',
    '    page = doc.new_page(width=200, height=150)',
    '    page.insert_image(fitz.Rect(10, 10, 190, 140), stream=png)',
    `doc.save(r"${pdfPath}")`,
    'doc.close()',
  ].join('\n');
  const result = spawnSync(python, ['-c', script], { cwd: backendDir, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`PDF fixture generation failed: ${result.stderr}`);
  }
}

test.describe('real backend', () => {
  test.skip(!existsSync(python), 'backend virtualenv is not available');

  test.beforeAll(async () => {
    if (await healthy()) {
      owned = false;
      return;
    }
    backend = spawn(python, ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8001'], {
      cwd: backendDir,
      stdio: 'ignore',
      windowsHide: true,
    });
    owned = true;
    const ready = await waitForHealth();
    if (!ready) {
      throw new Error('uvicorn did not become healthy on port 8001');
    }
    generatePdf();
  });

  test.afterAll(() => {
    if (owned && backend?.pid) {
      spawnSync('taskkill', ['/PID', String(backend.pid), '/T', '/F'], { stdio: 'ignore' });
      backend = null;
      owned = false;
    }
  });

  test('extracts a generated PDF through the real API', async ({ page }) => {
    test.setTimeout(90_000);
    if (!existsSync(pdfPath)) {
      generatePdf();
    }

    await page.route('**/api/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const response = await route.fetch({
        url: `${baseUrl}${url.pathname}`,
        method: request.method(),
        headers: request.headers(),
        postData: request.postDataBuffer() ?? undefined,
      });
      await route.fulfill({ response });
    });

    await seedReleaseSeen(page);
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'real.pdf',
      mimeType: 'application/pdf',
      buffer: readFileSync(pdfPath),
    });

    await page.getByRole('button', { name: 'Extract images' }).click();
    const heading = page.locator('#results-heading');
    await expect(heading).toBeVisible({ timeout: 30_000 });
    await expect(heading).toHaveText(/\d+ images?/);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText('real.pdf')).toBeVisible();
  });
});
