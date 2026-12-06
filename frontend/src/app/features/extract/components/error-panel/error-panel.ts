import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AppButton } from '../../../../shared/ui/button/button';
import { AppIcon } from '../../../../shared/ui/icon/icon';

@Component({
  selector: 'app-error-panel',
  imports: [AppButton, AppIcon],
  templateUrl: './error-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class ErrorPanel {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly retryable = input(false);

  readonly retry = output<void>();
  readonly chooseAnother = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    afterNextRender(() => this.panel().nativeElement.focus());
  }
}
