import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ExtractStore } from '../../../../core/state/extract.store';
import { AppIcon } from '../../../../shared/ui/icon/icon';

@Component({
  selector: 'app-dropzone',
  imports: [AppIcon],
  templateUrl: './dropzone.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class Dropzone {
  readonly help = input('PDF only');
  readonly fileSelected = output<File>();

  private readonly store = inject(ExtractStore);
  protected readonly dragging = this.store.isDragging;
  private dragDepth = 0;

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  focusButton(): void {
    this.trigger().nativeElement.focus();
  }

  openPicker(): void {
    this.picker().nativeElement.click();
  }

  protected open(): void {
    this.openPicker();
  }

  protected onDragEnter(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth += 1;
    this.store.setDragging(true);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.store.setDragging(false);
    }
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth = 0;
    this.store.setDragging(false);
    const file = event.dataTransfer?.files.item(0);
    if (file) {
      this.fileSelected.emit(file);
    }
  }

  protected onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0);
    if (file) {
      this.fileSelected.emit(file);
    }
    input.value = '';
  }
}
