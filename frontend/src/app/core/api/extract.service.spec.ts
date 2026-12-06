import { HttpEventType } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import type { Limits, Manifest } from './api.types';
import { ExtractService } from './extract.service';

const limits: Limits = { max_upload_bytes: 52_428_800, max_pages: 500, max_images: 300 };

const manifest: Manifest = {
  source: { filename: 'report.pdf', bytes: 1024, pages: 2 },
  images: [
    {
      id: 'x7',
      name: 'page_1_img_1.png',
      format: 'png',
      pages: [1],
      width: 100,
      height: 50,
      bytes: 900,
      thumbnail: null,
    },
  ],
  totals: { images: 1, bytes: 900 },
  warnings: [],
  truncated: false,
};

function pdfFile(): File {
  return new File(['%PDF-1.7'], 'report.pdf', { type: 'application/pdf' });
}

describe('ExtractService', () => {
  let service: ExtractService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExtractService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('getLimits', () => {
    it('reads /api/limits', async () => {
      const result = firstValueFrom(service.getLimits());
      const request = http.expectOne('/api/limits');
      expect(request.request.method).toBe('GET');
      request.flush(limits);

      await expect(result).resolves.toEqual(limits);
    });

    it('maps a server error to ApiFailure', async () => {
      const result = firstValueFrom(service.getLimits());
      http
        .expectOne('/api/limits')
        .flush({ error: { code: 'INTERNAL', message: 'Boom', retryable: true } }, {
          status: 500,
          statusText: 'Server Error',
        });

      await expect(result).rejects.toEqual({
        code: 'INTERNAL',
        message: 'Boom',
        retryable: true,
      });
    });

    it('maps an unreachable server to a network failure', async () => {
      const result = firstValueFrom(service.getLimits());
      http.expectOne('/api/limits').error(new ProgressEvent('error'));

      await expect(result).rejects.toMatchObject({ code: 'NETWORK', retryable: true });
    });
  });

  describe('getManifest', () => {
    it('posts the file with progress reporting enabled', async () => {
      const result = firstValueFrom(service.getManifest(pdfFile()));
      const request = http.expectOne('/api/extract-images/manifest');

      expect(request.request.method).toBe('POST');
      expect(request.request.reportProgress).toBe(true);
      const body = request.request.body as FormData;
      expect(body.get('file')).toBeInstanceOf(File);

      request.flush(manifest);
      await expect(result).resolves.toEqual(manifest);
    });

    it('emits upload percentages and guards a missing total', async () => {
      const percents: number[] = [];
      const result = firstValueFrom(service.getManifest(pdfFile(), (percent) => percents.push(percent)));
      const request = http.expectOne('/api/extract-images/manifest');

      request.event({ type: HttpEventType.UploadProgress, loaded: 10, total: 40 });
      request.event({ type: HttpEventType.UploadProgress, loaded: 40, total: 40 });
      request.event({ type: HttpEventType.UploadProgress, loaded: 5 });
      request.flush(manifest);

      await expect(result).resolves.toEqual(manifest);
      expect(percents).toEqual([25, 100]);
    });

    it('fails a null response body with internal', async () => {
      const result = firstValueFrom(service.getManifest(pdfFile()));
      http.expectOne('/api/extract-images/manifest').flush(null);

      await expect(result).rejects.toMatchObject({ code: 'INTERNAL' });
    });

    it('maps a structured error body', async () => {
      const result = firstValueFrom(service.getManifest(pdfFile()));
      http
        .expectOne('/api/extract-images/manifest')
        .flush({ error: { code: 'PDF_CORRUPT', message: 'Damaged', retryable: false } }, {
          status: 422,
          statusText: 'Unprocessable Content',
        });

      await expect(result).rejects.toEqual({
        code: 'PDF_CORRUPT',
        message: 'Damaged',
        retryable: false,
      });
    });
  });

  describe('downloadZip', () => {
    it('posts every image when no ids are given', async () => {
      const result = firstValueFrom(service.downloadZip(pdfFile()));
      const request = http.expectOne('/api/extract-images');

      expect(request.request.method).toBe('POST');
      expect(request.request.responseType).toBe('blob');
      const body = request.request.body as FormData;
      expect(body.getAll('ids')).toEqual([]);

      const zip = new Blob(['zip'], { type: 'application/zip' });
      request.flush(zip);
      await expect(result).resolves.toBeInstanceOf(Blob);
    });

    it('repeats the ids field for a selected subset', async () => {
      const result = firstValueFrom(service.downloadZip(pdfFile(), ['x1', 'x2']));
      const request = http.expectOne('/api/extract-images');
      const body = request.request.body as FormData;

      expect(body.getAll('ids')).toEqual(['x1', 'x2']);
      request.flush(new Blob(['zip']));
      await expect(result).resolves.toBeInstanceOf(Blob);
    });

    it('maps a Blob error for an unknown id', async () => {
      const result = firstValueFrom(service.downloadZip(pdfFile(), ['nope']));
      http
        .expectOne('/api/extract-images')
        .flush(
          new Blob([JSON.stringify({ error: { code: 'IMAGE_NOT_FOUND', message: 'Missing', retryable: false } })]),
          { status: 404, statusText: 'Not Found' },
        );

      await expect(result).rejects.toMatchObject({ code: 'IMAGE_NOT_FOUND' });
    });
  });

  describe('downloadImage', () => {
    it('posts the file and a single id', async () => {
      const result = firstValueFrom(service.downloadImage(pdfFile(), 'x7'));
      const request = http.expectOne('/api/extract-images/image');
      const body = request.request.body as FormData;

      expect(body.get('file')).toBeInstanceOf(File);
      expect(body.get('id')).toBe('x7');

      request.flush(new Blob(['png'], { type: 'image/png' }));
      await expect(result).resolves.toBeInstanceOf(Blob);
    });
  });
});
