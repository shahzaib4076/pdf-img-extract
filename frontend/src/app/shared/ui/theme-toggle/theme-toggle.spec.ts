import { TestBed } from '@angular/core/testing';
import { getStoredChoice, persistChoice } from '../../../core/util/theme';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  beforeEach(async () => {
    persistChoice('system');
    document.documentElement.removeAttribute('data-theme');
    await TestBed.configureTestingModule({ imports: [ThemeToggle] }).compileComponents();
  });

  it('names the action and reflects the light state', async () => {
    const fixture = TestBed.createComponent(ThemeToggle);
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    expect(button.getAttribute('aria-label')).toBe('Switch to dark theme');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('persists the choice and announces the new theme', async () => {
    persistChoice('light');
    const fixture = TestBed.createComponent(ThemeToggle);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector('button') as HTMLButtonElement;

    button.click();
    fixture.detectChanges();

    expect(getStoredChoice()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Switch to light theme');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Dark theme on');
  });
});
