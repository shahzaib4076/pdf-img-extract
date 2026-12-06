import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import {
  applyTheme,
  getStoredChoice,
  initTheme,
  persistChoice,
  resolveTheme,
  type ResolvedTheme,
} from '../../../core/util/theme';
import { AppIcon } from '../../ui/icon/icon';

@Component({
  selector: 'app-theme-toggle',
  imports: [AppIcon],
  templateUrl: './theme-toggle.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class ThemeToggle {
  private readonly destroyRef = inject(DestroyRef);
  private readonly theme = signal<ResolvedTheme>(resolveTheme(getStoredChoice()));
  private readonly announcement = signal('');

  protected readonly isDark = computed(() => this.theme() === 'dark');
  protected readonly label = computed(() =>
    this.isDark() ? 'Switch to light theme' : 'Switch to dark theme',
  );
  protected readonly liveAnnouncement = this.announcement.asReadonly();

  constructor() {
    const unsubscribe = initTheme((next) => {
      this.theme.set(next);
      this.announce(next);
    });

    this.destroyRef.onDestroy(unsubscribe);
  }

  protected toggle(): void {
    const next: ResolvedTheme = this.isDark() ? 'light' : 'dark';
    persistChoice(next);
    applyTheme(next);
    this.theme.set(next);
    this.announce(next);
  }

  private announce(theme: ResolvedTheme): void {
    this.announcement.set(theme === 'dark' ? 'Dark theme on' : 'Light theme on');
  }
}
