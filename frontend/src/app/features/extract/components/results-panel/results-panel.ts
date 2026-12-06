import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { Manifest } from '../../../../core/api/api.types';
import { formatBytes } from '../../../../core/util/format';
import { AppButton } from '../../../../shared/ui/button/button';
import { AppCheckbox } from '../../../../shared/ui/checkbox/checkbox';
import { ImageCard } from '../image-card/image-card';

@Component({
  selector: 'app-results-panel',
  imports: [AppButton, AppCheckbox, ImageCard],
  templateUrl: './results-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class ResultsPanel {
  readonly manifest = input.required<Manifest>();
  readonly selected = input<ReadonlySet<string>>(new Set());
  readonly downloadingAll = input(false);
  readonly downloadingSelected = input(false);
  readonly downloadingIds = input<ReadonlySet<string>>(new Set());
  readonly downloadError = input<string | null>(null);
  /** Server cap used for the truncation notice. */
  readonly maxImages = input(300);

  readonly toggleImage = output<string>();
  readonly selectAllChange = output<boolean>();
  readonly downloadAll = output<void>();
  readonly downloadSelected = output<void>();
  readonly downloadImage = output<string>();
  readonly resetRequested = output<void>();

  protected readonly heading = computed(() => {
    const count = this.manifest().images.length;
    return count === 1 ? '1 image' : `${count} images`;
  });

  protected readonly summary = computed(
    () => `${this.heading()} · ${formatBytes(this.manifest().totals.bytes)} extracted`,
  );

  protected readonly selectedCount = computed(() => this.selected().size);

  protected readonly allSelected = computed(() => {
    const images = this.manifest().images;
    if (images.length === 0) {
      return false;
    }
    const selection = this.selected();
    return images.every((image) => selection.has(image.id));
  });

  protected readonly someSelected = computed(
    () => this.selectedCount() > 0 && !this.allSelected(),
  );

  protected readonly selectedLabel = computed(
    () => `Download selected (${this.selectedCount()})`,
  );

  protected readonly selectedDisabled = computed(
    () =>
      this.selectedCount() === 0 ||
      this.downloadingAll() ||
      this.downloadingSelected(),
  );

  protected readonly warnings = computed(() => {
    const manifest = this.manifest();
    const list: string[] = [];
    const missing = manifest.images.filter((image) => image.thumbnail === null).length;
    if (missing > 0) {
      list.push(
        missing === 1
          ? 'Preview unavailable for 1 image.'
          : `Preview unavailable for ${missing} images.`,
      );
    }
    if (manifest.truncated) {
      list.push(`Showing the first ${this.maxImages()} images.`);
    }
    return list;
  });

  private readonly headingRef = viewChild.required<ElementRef<HTMLElement>>('headingEl');

  constructor() {
    afterNextRender(() => this.headingRef().nativeElement.focus());
  }
}
