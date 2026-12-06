import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import type {
  ExtractionState,
  Limits,
  Manifest,
  ManifestImage,
} from '../api/api.types';
import { ExtractService } from '../api/extract.service';
import { DEFAULT_LIMITS } from '../util/file-validation';
import { ExtractStore } from './extract.store';

function pdfFile(name = 'report.pdf'): File {
  return new File(['%PDF-1.7\n'], name, { type: 'application/pdf' });
}

function makeImage(id: string, overrides: Partial<ManifestImage> = {}): ManifestImage {
  return {
    id,
    name: `page_1_img_${id}.png`,
    format: 'png',
    pages: [1],
    width: 100,
    height: 50,
    bytes: 1000,
    thumbnail: null,
    ...overrides,
  };
}

function makeManifest(images: ManifestImage[], overrides: Partial<Manifest> = {}): Manifest {
  return {
    source: { filename: 'report.pdf', bytes: 1024, pages: 2 },
    images,
    totals: {
      images: images.length,
      bytes: images.reduce((total, image) => total + image.bytes, 0),
    },
    warnings: [],
    truncated: false,
    ...overrides,
  };
}

describe('ExtractStore', () => {
  let store: ExtractStore;
  let limitsSubject: Subject<Limits>;
  let manifestSubject: Subject<Manifest>;
  let zipSubject: Subject<Blob>;
  let imageSubject: Subject<Blob>;
  let progressSink: ((percent: number) => void) | undefined;
  let savedNames: string[];

  const service = {
    getLimits: vi.fn(() => limitsSubject.asObservable()),
    getManifest: vi.fn((_file: File, onProgress?: (percent: number) => void) => {
      progressSink = onProgress;
      return manifestSubject.asObservable();
    }),
    downloadZip: vi.fn(() => zipSubject.asObservable()),
    downloadImage: vi.fn(() => imageSubject.asObservable()),
  };

  beforeEach(() => {
    limitsSubject = new Subject<Limits>();
    manifestSubject = new Subject<Manifest>();
    zipSubject = new Subject<Blob>();
    imageSubject = new Subject<Blob>();
    progressSink = undefined;
    savedNames = [];

    vi.clearAllMocks();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:mock'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      savedNames.push(this.download);
    });

    TestBed.configureTestingModule({
      providers: [{ provide: ExtractService, useValue: service }],
    });
    store = TestBed.inject(ExtractStore);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function selectedState(): Extract<ExtractionState, { kind: 'selected' }> {
    const current = store.state();
    if (current.kind !== 'selected') {
      throw new Error(`expected selected, got ${current.kind}`);
    }
    return current;
  }

  function successState(): Extract<ExtractionState, { kind: 'success' }> {
    const current = store.state();
    if (current.kind !== 'success') {
      throw new Error(`expected success, got ${current.kind}`);
    }
    return current;
  }

  function errorState(): Extract<ExtractionState, { kind: 'error' }> {
    const current = store.state();
    if (current.kind !== 'error') {
      throw new Error(`expected error, got ${current.kind}`);
    }
    return current;
  }

  async function selectPdf(name?: string): Promise<File> {
    const file = pdfFile(name);
    await store.selectFile(file);
    return file;
  }

  async function reachSuccess(images = [makeImage('x1'), makeImage('x2'), makeImage('x3')]): Promise<{
    file: File;
    manifest: Manifest;
  }> {
    const file = await selectPdf();
    store.extract();
    const manifest = makeManifest(images);
    manifestSubject.next(manifest);
    return { file, manifest };
  }

  it('starts idle with the fallback limits', () => {
    expect(store.state()).toEqual({ kind: 'idle' });
    expect(store.limits()).toEqual(DEFAULT_LIMITS);
    expect(store.selectedCount()).toBe(0);
    expect(store.isBusy()).toBe(false);
  });

  it('tracks the drag state', () => {
    store.setDragging(true);
    expect(store.isDragging()).toBe(true);
    store.setDragging(false);
    expect(store.isDragging()).toBe(false);
  });

  describe('limits', () => {
    it('exposes the fallback upload label', () => {
      expect(store.maxUploadLabel()).toBe('4 MB');
    });

    it('derives the upload label from loaded limits', () => {
      const limits: Limits = { max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 };
      store.loadLimits();

      limitsSubject.next(limits);

      expect(store.maxUploadLabel()).toBe('50 MB');
    });

    it('stores limits from the server', () => {
      const limits: Limits = { max_upload_bytes: 1000, max_pages: 10, max_images: 5 };
      store.loadLimits();

      limitsSubject.next(limits);

      expect(store.limits()).toEqual(limits);
    });

    it('keeps the fallback silently when loading fails', () => {
      store.loadLimits();

      limitsSubject.error(new Error('offline'));

      expect(store.limits()).toEqual(DEFAULT_LIMITS);
      expect(store.state()).toEqual({ kind: 'idle' });
    });
  });

  describe('file validation', () => {
    it('selects a valid PDF', async () => {
      const file = await selectPdf();

      expect(selectedState().file).toBe(file);
    });

    it('rejects a non-PDF type', async () => {
      await store.selectFile(new File(['%PDF-1.7'], 'notes.txt', { type: 'text/plain' }));

      const state = store.state();
      expect(state.kind).toBe('invalid');
      if (state.kind === 'invalid') {
        expect(state.reason).toBe('type');
      }
    });

    it('rejects an empty file', async () => {
      await store.selectFile(new File([], 'empty.pdf', { type: 'application/pdf' }));

      const state = store.state();
      expect(state.kind).toBe('invalid');
      if (state.kind === 'invalid') {
        expect(state.reason).toBe('empty');
      }
    });

    it('rejects an oversized file and carries formatted sizes', async () => {
      const file = pdfFile();
      Object.defineProperty(file, 'size', { value: DEFAULT_LIMITS.max_upload_bytes + 1 });

      await store.selectFile(file);

      const state = store.state();
      expect(state.kind).toBe('invalid');
      if (state.kind === 'invalid') {
        expect(state.reason).toBe('size');
        expect(state.size).toBe('4 MB');
        expect(state.limit).toBe('4 MB');
      }
    });

    it('rejects a file without PDF magic bytes', async () => {
      await store.selectFile(new File(['nope'], 'fake.pdf', { type: 'application/pdf' }));

      const state = store.state();
      expect(state.kind).toBe('invalid');
      if (state.kind === 'invalid') {
        expect(state.reason).toBe('magic');
      }
    });

    it('moves from invalid back to selected with a valid file', async () => {
      await store.selectFile(new File(['x'], 'notes.txt', { type: 'text/plain' }));
      const file = await selectPdf();

      expect(selectedState().file).toBe(file);
    });

    it('ignores a stale validation result when a newer file arrives', async () => {
      const first = pdfFile('first.pdf');
      const second = pdfFile('second.pdf');

      await Promise.all([store.selectFile(first), store.selectFile(second)]);

      expect(selectedState().file).toBe(second);
    });
  });

  describe('extraction', () => {
    it('walks uploading → processing → success', async () => {
      const file = await selectPdf();

      store.extract();

      expect(store.state()).toEqual({ kind: 'uploading', file, percent: 0 });
      expect(service.getManifest).toHaveBeenCalledWith(file, expect.any(Function));
      expect(store.isBusy()).toBe(true);

      progressSink?.(42);
      expect(store.state()).toEqual({ kind: 'uploading', file, percent: 42 });

      progressSink?.(100);
      expect(store.state()).toEqual({ kind: 'processing', file });

      const manifest = makeManifest([makeImage('x1'), makeImage('x2')]);
      manifestSubject.next(manifest);

      expect(store.state()).toEqual({ kind: 'success', file, manifest });
      expect(store.isBusy()).toBe(false);
      expect(store.selectedCount()).toBe(0);
    });

    it('ignores repeated progress updates', async () => {
      const file = await selectPdf();
      store.extract();

      progressSink?.(25);
      progressSink?.(25);
      progressSink?.(25);

      expect(store.state()).toEqual({ kind: 'uploading', file, percent: 25 });
    });

    it('goes to empty when the manifest has no images', async () => {
      const file = await selectPdf();
      store.extract();
      const manifest = makeManifest([]);

      manifestSubject.next(manifest);

      expect(store.state()).toEqual({ kind: 'empty', file, manifest });
      expect(store.isBusy()).toBe(false);
    });

    it('maps an API failure to the error state', async () => {
      const file = await selectPdf();
      store.extract();

      manifestSubject.error({
        code: 'PDF_CORRUPT',
        message: 'Damaged',
        retryable: false,
      });

      expect(store.state()).toEqual({
        kind: 'error',
        file,
        code: 'PDF_CORRUPT',
        message: 'Damaged',
        retryable: false,
      });
      expect(store.canRetry()).toBe(false);
    });

    it('treats an unknown thrown value as internal', async () => {
      await selectPdf();
      store.extract();

      manifestSubject.error(new Error('boom'));

      expect(errorState().code).toBe('INTERNAL');
      expect(errorState().retryable).toBe(true);
    });

    it('retries a retryable error with the same file', async () => {
      const file = await selectPdf();
      store.extract();
      manifestSubject.error({ code: 'INTERNAL', message: 'Boom', retryable: true });

      expect(store.canRetry()).toBe(true);
      manifestSubject = new Subject<Manifest>();
      store.retry();

      expect(store.state()).toEqual({ kind: 'uploading', file, percent: 0 });
      expect(service.getManifest).toHaveBeenCalledTimes(2);
    });

    it('ignores retry on a non-retryable error', async () => {
      await selectPdf();
      store.extract();
      manifestSubject.error({ code: 'TOO_MANY_PAGES', message: 'Too big', retryable: false });

      store.retry();

      expect(store.state().kind).toBe('error');
      expect(service.getManifest).toHaveBeenCalledTimes(1);
    });

    it('keeps truncated manifests in the success state', async () => {
      await selectPdf();
      store.extract();

      manifestSubject.next(makeManifest([makeImage('x1')], { truncated: true }));

      expect(successState().manifest.truncated).toBe(true);
    });
  });

  describe('cancel and reset', () => {
    it('cancels an upload back to selected and ignores late responses', async () => {
      const file = await selectPdf();
      store.extract();

      store.cancel();

      expect(store.state()).toEqual({ kind: 'selected', file });
      expect(manifestSubject.observed).toBe(false);

      manifestSubject.next(makeManifest([makeImage('x1')]));
      expect(store.state()).toEqual({ kind: 'selected', file });
    });

    it('cancels processing back to selected', async () => {
      const file = await selectPdf();
      store.extract();
      progressSink?.(100);

      store.cancel();

      expect(store.state()).toEqual({ kind: 'selected', file });
      expect(manifestSubject.observed).toBe(false);
    });

    it('ignores a late response after a new file is chosen', async () => {
      await selectPdf('first.pdf');
      store.extract();
      const second = await selectPdf('second.pdf');

      manifestSubject.next(makeManifest([makeImage('x1')]));

      expect(store.state()).toEqual({ kind: 'selected', file: second });
      expect(store.selectedCount()).toBe(0);
    });

    it('resets to idle', async () => {
      await reachSuccess();
      store.toggle('x1');

      store.reset();

      expect(store.state()).toEqual({ kind: 'idle' });
      expect(store.selectedCount()).toBe(0);
      expect(store.downloadError()).toBeNull();
    });

    it('resets an upload and unsubscribes', async () => {
      await selectPdf();
      store.extract();

      store.reset();

      expect(store.state()).toEqual({ kind: 'idle' });
      expect(manifestSubject.observed).toBe(false);
    });
  });

  describe('selection', () => {
    it('toggles known ids only', async () => {
      await reachSuccess();

      store.toggle('x1');
      expect([...store.selected()]).toEqual(['x1']);
      expect(store.someSelected()).toBe(true);
      expect(store.allSelected()).toBe(false);

      store.toggle('x1');
      expect(store.selectedCount()).toBe(0);

      store.toggle('missing');
      expect(store.selectedCount()).toBe(0);
    });

    it('selects all and clears', async () => {
      await reachSuccess();

      store.selectAll(true);

      expect(store.selectedCount()).toBe(3);
      expect(store.allSelected()).toBe(true);
      expect(store.someSelected()).toBe(false);

      store.selectAll(false);

      expect(store.selectedCount()).toBe(0);
      expect(store.allSelected()).toBe(false);
    });

    it('ignores selection changes outside success', async () => {
      await selectPdf();

      store.toggle('x1');
      store.selectAll(true);

      expect(store.selectedCount()).toBe(0);
    });

    it('keeps only selected images', async () => {
      await reachSuccess();
      store.toggle('x2');

      expect(store.selectedImages().map((image) => image.id)).toEqual(['x2']);
    });
  });

  describe('downloads', () => {
    it('downloads every image as a zip and clears the busy flag', async () => {
      const { file } = await reachSuccess();

      store.downloadAll();

      expect(store.downloadingAll()).toBe(true);
      expect(store.anyDownloadBusy()).toBe(true);
      expect(service.downloadZip).toHaveBeenCalledWith(file);

      zipSubject.next(new Blob(['zip']));
      zipSubject.complete();

      expect(store.downloadingAll()).toBe(false);
      expect(savedNames).toEqual(['report_images.zip']);
      expect(store.state().kind).toBe('success');
    });

    it('ignores a second download-all while busy', async () => {
      await reachSuccess();

      store.downloadAll();
      store.downloadAll();

      expect(service.downloadZip).toHaveBeenCalledTimes(1);
    });

    it('reports a download-all failure without leaving success', async () => {
      await reachSuccess();

      store.downloadAll();
      zipSubject.error({ code: 'NETWORK', message: 'Offline', retryable: true });

      expect(store.downloadError()).toBe('Offline');
      expect(store.downloadingAll()).toBe(false);
      expect(store.state().kind).toBe('success');
    });

    it('downloads the selected ids', async () => {
      const { file } = await reachSuccess();
      store.toggle('x1');
      store.toggle('x3');

      store.downloadSelected();

      expect(store.downloadingSelected()).toBe(true);
      expect(service.downloadZip).toHaveBeenCalledWith(file, ['x1', 'x3']);

      zipSubject.next(new Blob(['zip']));
      zipSubject.complete();

      expect(store.downloadingSelected()).toBe(false);
      expect(savedNames).toEqual(['report_images.zip']);
    });

    it('does not download an empty selection', async () => {
      await reachSuccess();

      store.downloadSelected();

      expect(service.downloadZip).not.toHaveBeenCalled();
      expect(store.downloadingSelected()).toBe(false);
    });

    it('downloads a single image under its entry name', async () => {
      const { file } = await reachSuccess();

      store.downloadOne('x1');

      expect(store.downloadingIds().has('x1')).toBe(true);
      expect(service.downloadImage).toHaveBeenCalledWith(file, 'x1');

      imageSubject.next(new Blob(['png']));
      imageSubject.complete();

      expect(store.downloadingIds().size).toBe(0);
      expect(savedNames).toEqual(['page_1_img_x1.png']);
      expect(store.state().kind).toBe('success');
    });

    it('ignores a second request for the same image', async () => {
      await reachSuccess();

      store.downloadOne('x1');
      store.downloadOne('x1');

      expect(service.downloadImage).toHaveBeenCalledTimes(1);
    });

    it('ignores unknown image ids', async () => {
      await reachSuccess();

      store.downloadOne('missing');

      expect(service.downloadImage).not.toHaveBeenCalled();
    });

    it('reports a single-image failure and clears its busy flag', async () => {
      await reachSuccess();

      store.downloadOne('x1');
      imageSubject.error({ code: 'IMAGE_NOT_FOUND', message: 'Missing', retryable: false });

      expect(store.downloadError()).toBe('Missing');
      expect(store.downloadingIds().size).toBe(0);
      expect(store.state().kind).toBe('success');
    });
  });
});
