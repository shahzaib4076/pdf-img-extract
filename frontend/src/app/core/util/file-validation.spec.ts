import type { Limits } from '../api/api.types';
import { DEFAULT_LIMITS, isPdfFile, validateFile } from './file-validation';

function pdfFile(name = 'report.pdf', head = '%PDF-1.7'): File {
  return new File([head], name, { type: 'application/pdf' });
}

function sized(file: File, size: number): File {
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

const limits: Limits = { max_upload_bytes: 1_000, max_pages: 10, max_images: 5 };

describe('isPdfFile', () => {
  it('accepts the PDF MIME type or a .pdf extension', () => {
    expect(isPdfFile(new File(['x'], 'a.bin', { type: 'application/pdf' }))).toBe(true);
    expect(isPdfFile(new File(['x'], 'a.PDF', { type: '' }))).toBe(true);
    expect(isPdfFile(new File(['x'], 'a.txt', { type: 'text/plain' }))).toBe(false);
  });
});

describe('validateFile', () => {
  it('accepts a small file with PDF magic bytes', async () => {
    await expect(validateFile(pdfFile(), limits)).resolves.toEqual({ valid: true });
  });

  it('rejects a wrong type first', async () => {
    const file = new File(['%PDF-1.7'], 'notes.txt', { type: 'text/plain' });
    await expect(validateFile(file, limits)).resolves.toEqual({
      valid: false,
      reason: 'type',
    });
  });

  it('rejects a zero-byte file before reading the magic bytes', async () => {
    const file = new File([], 'empty.pdf', { type: 'application/pdf' });
    await expect(validateFile(file, limits)).resolves.toEqual({
      valid: false,
      reason: 'empty',
    });
  });

  it('rejects a file above the limit and reports both sizes', async () => {
    const file = sized(pdfFile(), 5_000);
    await expect(validateFile(file, limits)).resolves.toEqual({
      valid: false,
      reason: 'size',
      size: '4.9 KB',
      limit: '1000 B',
    });
  });

  it('rejects a file whose first five bytes are not %PDF-', async () => {
    const file = pdfFile('broken.pdf', 'GIF89a...');
    await expect(validateFile(file, limits)).resolves.toEqual({
      valid: false,
      reason: 'magic',
    });
  });

  it('rejects a file shorter than the magic string', async () => {
    const file = pdfFile('short.pdf', '%PD');
    await expect(validateFile(file, limits)).resolves.toEqual({
      valid: false,
      reason: 'magic',
    });
  });

  it('falls back to the contract defaults', async () => {
    expect(DEFAULT_LIMITS).toEqual({
      max_upload_bytes: 4_194_304,
      max_pages: 300,
      max_images: 30,
    });
    const file = sized(pdfFile(), DEFAULT_LIMITS.max_upload_bytes + 1);
    await expect(validateFile(file)).resolves.toMatchObject({ reason: 'size' });
  });
});
