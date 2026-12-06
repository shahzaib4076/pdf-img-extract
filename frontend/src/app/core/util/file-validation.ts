import type { Limits, ValidationReason } from '../api/api.types';
import { formatBytes } from './format';

export interface ValidationFailure {
  valid: false;
  reason: ValidationReason;
  /** Formatted file size, present when the file is too large. */
  size?: string;
  /** Formatted limit, present when the file is too large. */
  limit?: string;
}

export type ValidationResult = { valid: true } | ValidationFailure;

/** Hosted-safe defaults; used until `/api/limits` answers. */
export const DEFAULT_LIMITS: Limits = {
  max_upload_bytes: 4_194_304,
  max_pages: 300,
  max_images: 30,
};

const PDF_MIME = 'application/pdf';
const PDF_MAGIC = '%PDF-';

export function isPdfFile(file: File): boolean {
  return file.type === PDF_MIME || file.name.toLowerCase().endsWith('.pdf');
}

async function readHead(file: File): Promise<string> {
  try {
    const buffer = await file.slice(0, PDF_MAGIC.length).arrayBuffer();
    let head = '';
    for (const byte of new Uint8Array(buffer)) {
      head += String.fromCharCode(byte);
    }
    return head;
  } catch {
    return '';
  }
}

/**
 * Client-side mirror of the server checks. Order matters and matches the
 * contract: type, empty, size, magic bytes.
 */
export async function validateFile(
  file: File,
  limits: Limits = DEFAULT_LIMITS,
): Promise<ValidationResult> {
  if (!isPdfFile(file)) {
    return { valid: false, reason: 'type' };
  }
  if (file.size === 0) {
    return { valid: false, reason: 'empty' };
  }
  if (file.size > limits.max_upload_bytes) {
    return {
      valid: false,
      reason: 'size',
      size: formatBytes(file.size),
      limit: formatBytes(limits.max_upload_bytes),
    };
  }
  if ((await readHead(file)) !== PDF_MAGIC) {
    return { valid: false, reason: 'magic' };
  }
  return { valid: true };
}
