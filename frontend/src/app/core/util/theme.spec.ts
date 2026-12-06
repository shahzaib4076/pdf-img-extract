import {
  THEME_STORAGE_KEY,
  applyTheme,
  getStoredChoice,
  isThemeChoice,
  persistChoice,
  resolveTheme,
} from './theme';

describe('theme util', () => {
  beforeEach(() => {
    persistChoice('system');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.removeProperty('color-scheme');
  });

  it('resolves the system choice against the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('resolves explicit choices without consulting the OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('accepts only the known theme choices', () => {
    expect(isThemeChoice('system')).toBe(true);
    expect(isThemeChoice('light')).toBe(true);
    expect(isThemeChoice('dark')).toBe(true);
    expect(isThemeChoice('sepia')).toBe(false);
    expect(isThemeChoice(null)).toBe(false);
  });

  it('persists and restores an explicit choice', () => {
    persistChoice('dark');

    expect(getStoredChoice()).toBe('dark');
    expect(THEME_STORAGE_KEY).toBe('pdfextract-theme');
  });

  it('falls back to system when nothing is stored', () => {
    persistChoice('dark');
    persistChoice('system');

    expect(getStoredChoice()).toBe('system');
  });

  it('applies the theme to the document and updates the SVG favicon', () => {
    const root = document.documentElement;
    root.style.setProperty('--surface', 'rgb(21, 26, 40)');
    root.style.setProperty('--line-strong', 'rgb(43, 52, 80)');
    root.style.setProperty('--page', 'rgb(14, 17, 27)');
    root.style.setProperty('--ink', 'rgb(229, 235, 250)');
    root.style.setProperty('--accent', 'rgb(169, 190, 255)');
    root.style.setProperty('--primary-ink', 'rgb(14, 17, 27)');

    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = 'pdf-extract-icon.svg';
    document.head.appendChild(link);

    try {
      applyTheme('dark');

      expect(root.dataset['theme']).toBe('dark');
      expect(root.style.getPropertyValue('color-scheme')).toBe('dark');
      expect(link.getAttribute('href')).toContain('data:image/svg+xml,');
      expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('rgb(169, 190, 255)');
    } finally {
      link.remove();
      ['--surface', '--line-strong', '--page', '--ink', '--accent', '--primary-ink'].forEach(
        (prop) => root.style.removeProperty(prop),
      );
    }
  });
});
