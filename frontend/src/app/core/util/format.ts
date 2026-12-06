import type { ManifestSource } from '../api/api.types';

const KB = 1024;
const MB = 1024 * 1024;

function oneDecimal(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '');
}

/** Human-readable size. `50 MB` for the limit, `4.2 MB` for extracted bytes. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes >= MB) {
    return `${oneDecimal(bytes / MB)} MB`;
  }
  if (bytes >= KB) {
    return `${oneDecimal(bytes / KB)} KB`;
  }
  return `${Math.round(bytes)} B`;
}

export function formatDimensions(width: number, height: number): string {
  return `${width}×${height}`;
}

/** First page badge: `p. 3`. */
export function pageLabel(pages: readonly number[]): string {
  const first = pages.at(0);
  return typeof first === 'number' ? `p. ${first}` : 'p. —';
}

/** Extra-page badge: `+2`, or `null` for a single page. */
export function extraPagesLabel(pages: readonly number[]): string | null {
  return pages.length > 1 ? `+${pages.length - 1}` : null;
}

/** ZIP name the server uses: `<stem>_images.zip`. */
export function zipNameFor(file: File): string {
  const name = file.name.trim();
  const dot = name.lastIndexOf('.');
  const stem = (dot > 0 ? name.slice(0, dot) : name) || 'document';
  return `${stem}_images.zip`;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** File name plus size, used by progress and results headers. */
export function sourceLabel(source: Pick<ManifestSource, 'filename' | 'bytes'>): string {
  return `${source.filename} · ${formatBytes(source.bytes)}`;
}
