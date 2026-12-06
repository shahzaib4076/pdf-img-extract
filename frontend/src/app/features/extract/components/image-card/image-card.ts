import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ManifestImage } from '../../../../core/api/api.types';
import {
  extraPagesLabel,
  formatBytes,
  formatDimensions,
  pageLabel,
} from '../../../../core/util/format';
import { AppBadge } from '../../../../shared/ui/badge/badge';
import { AppCheckbox } from '../../../../shared/ui/checkbox/checkbox';
import { AppIcon } from '../../../../shared/ui/icon/icon';
import { AppSpinner } from '../../../../shared/ui/spinner/spinner';

@Component({
  selector: 'app-image-card',
  imports: [AppBadge, AppCheckbox, AppIcon, AppSpinner],
  templateUrl: './image-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
})
export class ImageCard {
  readonly image = input.required<ManifestImage>();
  readonly selected = input(false);
  readonly downloading = input(false);

  readonly toggled = output<void>();
  readonly download = output<void>();

  protected readonly dimensions = computed(() => {
    const image = this.image();
    return formatDimensions(image.width, image.height);
  });
  protected readonly size = computed(() => formatBytes(this.image().bytes));
  protected readonly page = computed(() => pageLabel(this.image().pages));
  protected readonly extra = computed(() => extraPagesLabel(this.image().pages));
  protected readonly selectLabel = computed(() => `Select ${this.image().name}`);
  protected readonly downloadLabel = computed(() => `Download ${this.image().name}`);
}
