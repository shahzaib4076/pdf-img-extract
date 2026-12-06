import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AppIcon } from '../icon/icon';

@Component({
  selector: 'app-checkbox',
  imports: [AppIcon],
  templateUrl: './checkbox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class AppCheckbox implements AfterViewChecked {
  readonly checked = input(false);
  readonly indeterminate = input(false);
  readonly disabled = input(false);
  readonly label = input('');
  readonly ariaLabel = input('');
  readonly checkedChange = output<boolean>();

  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  ngAfterViewChecked(): void {
    const element = this.box()?.nativeElement;
    if (element && element.indeterminate !== this.indeterminate()) {
      element.indeterminate = this.indeterminate();
    }
  }

  protected onChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.checkedChange.emit(target.checked);
  }
}
