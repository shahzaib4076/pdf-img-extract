import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Subscription, finalize } from 'rxjs';
import type {
  ExtractionState,
  Limits,
  ManifestImage,
} from '../api/api.types';
import { ExtractService } from '../api/extract.service';
import { internalFailure, isApiFailure } from '../api/errors';
import { DEFAULT_LIMITS, validateFile } from '../util/file-validation';
import { clampPercent, formatBytes, zipNameFor } from '../util/format';
import { saveBlob } from '../util/download';

function failureMessage(error: unknown): string {
  return isApiFailure(error) ? error.message : internalFailure().message;
}

/**
 * The single source of truth for the workbench: file selection, extraction,
 * selection maths, and downloads. Components read signals and call actions.
 */
@Injectable({ providedIn: 'root' })
export class ExtractStore {
  private readonly service = inject(ExtractService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly stateSignal = signal<ExtractionState>({ kind: 'idle' });
  readonly state = this.stateSignal.asReadonly();

  readonly isDragging = signal(false);

  readonly limits = signal<Limits>({ ...DEFAULT_LIMITS });
  readonly maxUploadLabel = computed(() => formatBytes(this.limits().max_upload_bytes));

  private readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  /** Currently checked image ids. */
  readonly selected = computed<ReadonlySet<string>>(() => this.selectedIds());
  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly selectedImages = computed<readonly ManifestImage[]>(() => {
    const current = this.stateSignal();
    if (current.kind !== 'success') {
      return [];
    }
    const selection = this.selectedIds();
    return current.manifest.images.filter((image) => selection.has(image.id));
  });

  readonly downloadingAll = signal(false);
  readonly downloadingSelected = signal(false);
  readonly downloadingIds = signal<ReadonlySet<string>>(new Set());
  readonly downloadError = signal<string | null>(null);

  readonly isBusy = computed(() => {
    const kind = this.stateSignal().kind;
    return kind === 'uploading' || kind === 'processing';
  });
  readonly canRetry = computed(() => {
    const current = this.stateSignal();
    return current.kind === 'error' && current.retryable;
  });
  readonly allSelected = computed(() => {
    const current = this.stateSignal();
    if (current.kind !== 'success' || current.manifest.images.length === 0) {
      return false;
    }
    const selection = this.selectedIds();
    return current.manifest.images.every((image) => selection.has(image.id));
  });
  readonly someSelected = computed(() => this.selectedCount() > 0 && !this.allSelected());
  readonly anyDownloadBusy = computed(
    () =>
      this.downloadingAll() ||
      this.downloadingSelected() ||
      this.downloadingIds().size > 0,
  );

  private inFlight: Subscription | null = null;
  private generation = 0;

  /** Reads `/api/limits`. Failure is silent: the contract fallback stays. */
  loadLimits(): void {
    this.service
      .getLimits()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (limits) => this.limits.set(limits),
        error: () => {
          // Intentionally silent; the UI keeps showing the fallback limits.
        },
      });
  }

  setDragging(value: boolean): void {
    this.isDragging.set(value);
  }

  async selectFile(file: File): Promise<void> {
    this.stopExtraction();
    this.selectedIds.set(new Set());
    this.downloadError.set(null);

    const generation = this.generation;
    const result = await validateFile(file, this.limits());
    if (generation !== this.generation) {
      return;
    }

    if (result.valid) {
      this.stateSignal.set({ kind: 'selected', file });
      return;
    }

    this.stateSignal.set({
      kind: 'invalid',
      file,
      reason: result.reason,
      size: result.size,
      limit: result.limit,
    });
  }

  extract(): void {
    const current = this.stateSignal();
    if (current.kind !== 'selected') {
      return;
    }
    this.startExtraction(current.file);
  }

  retry(): void {
    const current = this.stateSignal();
    if (current.kind !== 'error' || !current.retryable) {
      return;
    }
    this.startExtraction(current.file);
  }

  cancel(): void {
    const current = this.stateSignal();
    if (current.kind !== 'uploading' && current.kind !== 'processing') {
      return;
    }
    this.stopExtraction();
    this.selectedIds.set(new Set());
    this.stateSignal.set({ kind: 'selected', file: current.file });
  }

  reset(): void {
    this.stopExtraction();
    this.selectedIds.set(new Set());
    this.downloadError.set(null);
    this.stateSignal.set({ kind: 'idle' });
  }

  toggle(id: string): void {
    const current = this.stateSignal();
    if (current.kind !== 'success') {
      return;
    }
    if (!current.manifest.images.some((image) => image.id === id)) {
      return;
    }

    const next = new Set(this.selectedIds());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.selectedIds.set(next);
  }

  selectAll(selected: boolean): void {
    const current = this.stateSignal();
    if (current.kind !== 'success') {
      return;
    }
    this.selectedIds.set(
      selected ? new Set(current.manifest.images.map((image) => image.id)) : new Set(),
    );
  }

  downloadAll(): void {
    const current = this.stateSignal();
    if (current.kind !== 'success' || this.downloadingAll()) {
      return;
    }

    this.downloadError.set(null);
    this.downloadingAll.set(true);
    this.service
      .downloadZip(current.file)
      .pipe(finalize(() => this.downloadingAll.set(false)))
      .subscribe({
        next: (blob) => saveBlob(blob, zipNameFor(current.file)),
        error: (error: unknown) => this.downloadError.set(failureMessage(error)),
      });
  }

  downloadSelected(): void {
    const current = this.stateSignal();
    const ids = Array.from(this.selectedIds());
    if (current.kind !== 'success' || ids.length === 0 || this.downloadingSelected()) {
      return;
    }

    this.downloadError.set(null);
    this.downloadingSelected.set(true);
    this.service
      .downloadZip(current.file, ids)
      .pipe(finalize(() => this.downloadingSelected.set(false)))
      .subscribe({
        next: (blob) => saveBlob(blob, zipNameFor(current.file)),
        error: (error: unknown) => this.downloadError.set(failureMessage(error)),
      });
  }

  downloadOne(id: string): void {
    const current = this.stateSignal();
    if (current.kind !== 'success') {
      return;
    }
    const image = current.manifest.images.find((entry) => entry.id === id);
    if (!image || this.downloadingIds().has(id)) {
      return;
    }

    this.downloadError.set(null);
    this.setDownloading(id, true);
    this.service
      .downloadImage(current.file, id)
      .pipe(finalize(() => this.setDownloading(id, false)))
      .subscribe({
        next: (blob) => saveBlob(blob, image.name),
        error: (error: unknown) => this.downloadError.set(failureMessage(error)),
      });
  }

  private startExtraction(file: File): void {
    this.stopExtraction();
    const generation = this.generation;

    this.selectedIds.set(new Set());
    this.downloadError.set(null);
    this.stateSignal.set({ kind: 'uploading', file, percent: 0 });

    const subscription = this.service
      .getManifest(file, (percent) => this.handleProgress(file, generation, percent))
      .subscribe({
        next: (manifest) => {
          if (generation !== this.generation) {
            return;
          }
          this.inFlight = null;
          this.selectedIds.set(new Set());
          this.stateSignal.set(
            manifest.images.length === 0
              ? { kind: 'empty', file, manifest }
              : { kind: 'success', file, manifest },
          );
        },
        error: (error: unknown) => {
          if (generation !== this.generation) {
            return;
          }
          this.inFlight = null;
          const failure = isApiFailure(error) ? error : internalFailure();
          this.stateSignal.set({ kind: 'error', file, ...failure });
        },
      });

    this.inFlight = subscription;
  }

  private handleProgress(file: File, generation: number, percent: number): void {
    if (generation !== this.generation) {
      return;
    }
    const current = this.stateSignal();
    if (current.kind !== 'uploading' && current.kind !== 'processing') {
      return;
    }
    if (current.kind === 'processing') {
      return;
    }

    const clamped = clampPercent(percent);
    if (clamped >= 100) {
      this.stateSignal.set({ kind: 'processing', file });
      return;
    }
    if (clamped === current.percent) {
      return;
    }
    this.stateSignal.set({ kind: 'uploading', file, percent: clamped });
  }

  private stopExtraction(): void {
    this.inFlight?.unsubscribe();
    this.inFlight = null;
    this.generation += 1;
  }

  private setDownloading(id: string, busy: boolean): void {
    const next = new Set(this.downloadingIds());
    if (busy) {
      next.add(id);
    } else {
      next.delete(id);
    }
    this.downloadingIds.set(next);
  }
}
