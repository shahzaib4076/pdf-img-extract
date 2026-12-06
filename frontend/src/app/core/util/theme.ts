export type ThemeChoice = 'system' | 'light' | 'dark';

export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'pdfextract-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function isThemeChoice(value: string | null): value is ThemeChoice {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function getStoredChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function persistChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, choice);
    }
  } catch {
    // Storage can be blocked; the choice still applies for this session.
  }
}

export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DARK_QUERY).matches;
}

export function resolveTheme(
  choice: ThemeChoice,
  prefersDark: boolean = systemPrefersDark(),
): ResolvedTheme {
  if (choice === 'system') {
    return prefersDark ? 'dark' : 'light';
  }
  return choice;
}

export function updateThemeColorMetas(theme: ResolvedTheme): void {
  const root = document.documentElement;
  const page = getComputedStyle(root).getPropertyValue('--page').trim();
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');

  metas.forEach((meta) => {
    const isActive = meta.dataset['themeColor'] === theme;
    meta.media = isActive ? 'all' : 'not all';
    if (isActive && page) {
      meta.content = page;
    }
  });
}

function buildFaviconSvg(tokens: {
  surface: string;
  border: string;
  page: string;
  ink: string;
  accent: string;
  primaryInk: string;
}): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
    `<rect x="1" y="1" width="30" height="30" rx="8" fill="${tokens.surface}" stroke="${tokens.border}" stroke-width="1.5"/>` +
    `<path d="M7.5 6.5h8.25l3.75 3.75v12.25a1.5 1.5 0 0 1-1.5 1.5H7.5a1.5 1.5 0 0 1-1.5-1.5V8a1.5 1.5 0 0 1 1.5-1.5Z" fill="${tokens.page}" stroke="${tokens.ink}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M15.75 6.5V10.25h3.75" fill="none" stroke="${tokens.ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M9 12.5h5M9 15.5h3.5" fill="none" stroke="${tokens.ink}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<rect x="13.5" y="14.5" width="12.5" height="11" rx="2.5" fill="${tokens.accent}" stroke="${tokens.surface}" stroke-width="1.5"/>` +
    `<circle cx="17.25" cy="18.25" r="1.25" fill="${tokens.primaryInk}"/>` +
    `<path d="M15.25 23.25l3.25-3.25 2.25 2.25 1.5-1.5 2 2.5" fill="none" stroke="${tokens.primaryInk}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function updateFavicon(): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]');
  if (!link) {
    return;
  }

  const styles = getComputedStyle(document.documentElement);
  const surface = styles.getPropertyValue('--surface').trim();
  const border = styles.getPropertyValue('--line-strong').trim();
  const page = styles.getPropertyValue('--page').trim();
  const ink = styles.getPropertyValue('--ink').trim();
  const accent = styles.getPropertyValue('--accent').trim();
  const primaryInk = styles.getPropertyValue('--primary-ink').trim();

  if (!surface || !border || !page || !ink || !accent || !primaryInk) {
    return;
  }

  link.href = buildFaviconSvg({ surface, border, page, ink, accent, primaryInk });
}

export function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.setProperty('color-scheme', theme);
  updateThemeColorMetas(theme);
  updateFavicon();
}

export function subscribeToSystemTheme(onChange: (theme: ResolvedTheme) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }

  const query = window.matchMedia(DARK_QUERY);
  const listener = (event: MediaQueryListEvent): void => {
    onChange(event.matches ? 'dark' : 'light');
  };

  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/**
 * Applies the stored choice and keeps the system theme in sync while the
 * choice is "system". Returns an unsubscribe function.
 */
export function initTheme(onChange?: (theme: ResolvedTheme) => void): () => void {
  const initial = resolveTheme(getStoredChoice());
  applyTheme(initial);

  return subscribeToSystemTheme((theme) => {
    if (getStoredChoice() !== 'system') {
      return;
    }
    applyTheme(theme);
    onChange?.(theme);
  });
}
