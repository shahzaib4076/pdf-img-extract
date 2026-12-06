import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import type { ExtractionState } from '../../core/api/api.types';
import { ExtractStore } from '../../core/state/extract.store';
import { AppIcon } from '../../shared/ui/icon/icon';
import { ActionBar } from './components/action-bar/action-bar';
import { Dropzone } from './components/dropzone/dropzone';
import { EmptyResult } from './components/empty-result/empty-result';
import { ErrorPanel } from './components/error-panel/error-panel';
import { FileCard } from './components/file-card/file-card';
import { ProgressPanel } from './components/progress-panel/progress-panel';
import { ResultsPanel } from './components/results-panel/results-panel';
import { SpecimenSheet } from './components/specimen-sheet/specimen-sheet';
import { WhatsNew } from './components/whats-new/whats-new';

interface PanelMessage {
  title: string;
  message: string;
}

@Component({
  selector: 'app-extract-page',
  imports: [
    ActionBar,
    AppIcon,
    Dropzone,
    EmptyResult,
    ErrorPanel,
    FileCard,
    ProgressPanel,
    ResultsPanel,
    SpecimenSheet,
    WhatsNew,
  ],
  templateUrl: './extract.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
})
export class ExtractPage {
  readonly store = inject(ExtractStore);
  readonly state = this.store.state;

  readonly busy = computed(() => {
    const kind = this.state().kind;
    return kind === 'uploading' || kind === 'processing';
  });

  readonly busyKind = computed<'uploading' | 'processing'>(() =>
    this.state().kind === 'processing' ? 'processing' : 'uploading',
  );

  readonly file = computed<File | null>(() => {
    const current = this.state();
    return 'file' in current ? current.file : null;
  });

  readonly percent = computed(() => {
    const current = this.state();
    return current.kind === 'uploading' ? current.percent : 0;
  });

  readonly isSelected = computed(() => this.state().kind === 'selected');

  readonly dropzoneHelp = computed(
    () => `PDF only · Up to ${this.store.maxUploadLabel()}`,
  );

  readonly showFileCard = computed(() => {
    const kind = this.state().kind;
    return kind === 'selected' || kind === 'invalid';
  });

  readonly manifest = computed(() => {
    const current = this.state();
    return current.kind === 'success' ? current.manifest : null;
  });

  readonly error = computed(() => {
    const current = this.state();
    return current.kind === 'error' ? current : null;
  });

  readonly invalidInfo = computed<PanelMessage | null>(() => {
    const current = this.state();
    if (current.kind !== 'invalid') {
      return null;
    }
    switch (current.reason) {
      case 'type':
        return { title: 'Not a PDF', message: "That file isn't a PDF. Choose a .pdf file." };
      case 'empty':
        return { title: 'Empty file', message: 'That file is empty. Choose another PDF.' };
      case 'size':
        return {
          title: 'File too large',
          message: `This file is ${current.size ?? 'too large'}. The limit is ${current.limit ?? this.store.maxUploadLabel()}.`,
        };
      default:
        return {
          title: 'Not a valid PDF',
          message: "That file doesn't look like a valid PDF. Choose another file.",
        };
    }
  });

  readonly errorTitle = computed(() => {
    const current = this.state();
    if (current.kind !== 'error') {
      return 'Extraction failed';
    }
    switch (current.code) {
      case 'NETWORK':
        return 'Server unreachable';
      case 'INTERNAL':
        return 'Something went wrong';
      default:
        return 'Could not read this PDF';
    }
  });

  readonly announcement = computed(() => {
    const current = this.state();
    if (current.kind === 'success') {
      const count = current.manifest.images.length;
      return count === 1 ? '1 image extracted.' : `${count} images extracted.`;
    }
    if (current.kind === 'empty') {
      return 'No embedded images found.';
    }
    return '';
  });

  readonly primaryLabel = computed(() => {
    const current = this.state();
    switch (current.kind) {
      case 'selected':
        return 'Extract images';
      case 'uploading':
      case 'processing':
        return 'Extracting…';
      case 'error':
        return current.retryable ? 'Retry' : 'Choose another PDF';
      case 'success':
        return 'Download all (.zip)';
      case 'empty':
      case 'invalid':
        return 'Choose another PDF';
      default:
        return 'Extract images';
    }
  });

  readonly primaryDisabled = computed(() => {
    const current = this.state();
    if (current.kind === 'success') {
      return this.store.anyDownloadBusy();
    }
    return current.kind === 'idle';
  });

  readonly showReset = computed(() => this.state().kind === 'success');

  private readonly dropzone = viewChild(Dropzone);
  private readonly whatsNew = viewChild(WhatsNew);
  private readonly fileCard = viewChild(FileCard);
  private readonly progressPanel = viewChild(ProgressPanel);

  private lastKind: ExtractionState['kind'] | null = null;
  private started = false;

  constructor() {
    this.store.loadLimits();

    afterRenderEffect(() => {
      const kind = this.state().kind;
      if (!this.started) {
        this.started = true;
        this.lastKind = kind;
        return;
      }
      if (kind === this.lastKind) {
        return;
      }
      this.lastKind = kind;

      switch (kind) {
        case 'idle':
          this.dropzone()?.focusButton();
          break;
        case 'selected':
          this.fileCard()?.focusExtract();
          break;
        case 'uploading':
          this.progressPanel()?.focusProgress();
          break;
        default:
          break;
      }
    });
  }

  onFile(file: File): void {
    void this.store.selectFile(file);
  }

  chooseAnother(): void {
    this.dropzone()?.openPicker();
  }

  /** Reopens the one-time release note from the footer. */
  openWhatsNew(): void {
    this.whatsNew()?.open();
  }

  onWhatsNewDismissed(): void {
    this.dropzone()?.focusButton();
  }

  onPrimary(): void {
    const current = this.state();
    switch (current.kind) {
      case 'selected':
        this.store.extract();
        break;
      case 'error':
        if (current.retryable) {
          this.store.retry();
        } else {
          this.chooseAnother();
        }
        break;
      case 'success':
        this.store.downloadAll();
        break;
      case 'empty':
      case 'invalid':
        this.chooseAnother();
        break;
      default:
        break;
    }
  }
}
