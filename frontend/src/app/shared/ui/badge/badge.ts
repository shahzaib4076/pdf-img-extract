import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'default' | 'accent' | 'success' | 'warning' | 'error';

@Component({
  selector: 'app-badge',
  templateUrl: './badge.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class AppBadge {
  readonly tone = input<BadgeTone>('default');

  protected readonly classes = computed(
    () =>
      `inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-3 py-1 text-caption font-semibold ${this.toneClass()}`,
  );

  private toneClass(): string {
    switch (this.tone()) {
      case 'accent':
        return 'bg-accent text-page';
      case 'success':
        return 'bg-success-bg text-success';
      case 'warning':
        return 'bg-warning-bg text-warning';
      case 'error':
        return 'bg-error-bg text-error';
      default:
        return 'bg-badge-bg text-badge-ink';
    }
  }
}
