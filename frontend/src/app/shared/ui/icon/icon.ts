import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type IconName =
  | 'pdf'
  | 'image'
  | 'lock'
  | 'download'
  | 'check'
  | 'close'
  | 'minus'
  | 'sun'
  | 'moon'
  | 'github'
  | 'external'
  | 'arrow-right'
  | 'warning'
  | 'spinner-frame'
  | 'frame';

export type IconSize = 16 | 20 | 24;

@Component({
  selector: 'app-icon',
  templateUrl: './icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
})
export class AppIcon {
  readonly name = input.required<IconName>();
  readonly size = input<IconSize>(20);
  readonly label = input('');

  protected readonly filled = computed(() => this.name() === 'github');
  protected readonly sizeClass = computed(() => {
    switch (this.size()) {
      case 16:
        return 'size-4';
      case 24:
        return 'size-6';
      default:
        return 'size-5';
    }
  });
}
