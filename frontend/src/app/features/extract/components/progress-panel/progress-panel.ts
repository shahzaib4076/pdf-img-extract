import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AppButton } from '../../../../shared/ui/button/button';
import { formatBytes } from '../../../../core/util/format';

@Component({
  selector: 'app-progress-panel',
  imports: [AppButton],
  templateUrl: './progress-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class ProgressPanel {
  readonly kind = input.required<'uploading' | 'processing'>();
  readonly file = input.required<File>();
  readonly percent = input(0);

  readonly cancelRequested = output<void>();

  private readonly progress = viewChild<ElementRef<HTMLElement>>('progress');
  protected readonly size = computed(() => formatBytes(this.file().size));

  focusProgress(): void {
    this.progress()?.nativeElement.focus();
  }
}
