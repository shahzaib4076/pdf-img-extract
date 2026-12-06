import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  output,
  viewChild,
} from '@angular/core';
import { AppButton } from '../../../../shared/ui/button/button';
import { AppIcon } from '../../../../shared/ui/icon/icon';

@Component({
  selector: 'app-empty-result',
  imports: [AppButton, AppIcon],
  templateUrl: './empty-result.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class EmptyResult {
  readonly chooseAnother = output<void>();
  readonly resetRequested = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus());
  }
}
