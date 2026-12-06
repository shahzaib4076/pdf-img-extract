import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  viewChild,
} from '@angular/core';
import { AppSpinner } from '../spinner/spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md';

@Component({
  selector: 'app-button',
  imports: [AppSpinner],
  templateUrl: './button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex',
    '[class.w-full]': 'fullWidth()',
  },
})
export class AppButton {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly fullWidth = input(false);

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

  focus(): void {
    this.button().nativeElement.focus();
  }

  protected readonly classes = computed(() =>
    [
      'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] font-medium',
      'transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)]',
      'disabled:cursor-not-allowed',
      this.size() === 'sm' ? 'px-4 text-secondary' : 'px-6 text-body',
      this.variantClass(),
      this.fullWidth() ? 'w-full' : '',
    ].join(' '),
  );

  private variantClass(): string {
    switch (this.variant()) {
      case 'secondary':
        return 'border border-line-strong bg-surface text-ink hover:border-ink hover:bg-subtle disabled:border-line disabled:bg-subtle disabled:text-ink-tertiary';
      case 'ghost':
        return 'bg-transparent text-ink hover:bg-subtle disabled:text-ink-tertiary';
      default:
        return 'bg-primary text-primary-ink hover:bg-primary-hover disabled:bg-sunken disabled:text-ink-tertiary';
    }
  }
}
