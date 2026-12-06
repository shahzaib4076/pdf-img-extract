import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AppBadge } from '../../../../shared/ui/badge/badge';
import { AppButton } from '../../../../shared/ui/button/button';
import { AppIcon } from '../../../../shared/ui/icon/icon';
import { formatBytes } from '../../../../core/util/format';

@Component({
  selector: 'app-file-card',
  imports: [AppBadge, AppButton, AppIcon],
  templateUrl: './file-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class FileCard {
  readonly file = input.required<File>();
  readonly loading = input(false);
  readonly showExtract = input(true);
  readonly showRemove = input(true);

  readonly extract = output<void>();
  readonly remove = output<void>();

  protected readonly size = computed(() => formatBytes(this.file().size));

  private readonly extractButton = viewChild(AppButton);

  focusExtract(): void {
    this.extractButton()?.focus();
  }
}
