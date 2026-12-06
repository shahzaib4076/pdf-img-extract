/**
 * One-time "What's new" release gate.
 * A second authorized localStorage use, after the theme choice in theme.ts.
 */

export const RELEASE_ID = '2026-12-v2';

export const RELEASE_STORAGE_KEY = 'pdfextract-seen-release';

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * True when this release has been seen, or when it cannot be told.
 * Fails closed so a blocked or throwing storage never nags the visitor.
 */
export function hasSeenRelease(): boolean {
  const storage = safeStorage();
  if (!storage) {
    return true;
  }
  try {
    return storage.getItem(RELEASE_STORAGE_KEY) === RELEASE_ID;
  } catch {
    return true;
  }
}

/** Records this release as seen. Failures are ignored. */
export function markReleaseSeen(): void {
  const storage = safeStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(RELEASE_STORAGE_KEY, RELEASE_ID);
  } catch {
    // Storage can be blocked; the dialog simply reappears on the next visit.
  }
}
