import {
  HttpClient,
  HttpEventType,
  HttpResponse,
  type HttpErrorResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  type Observable,
  catchError,
  filter,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import type { Limits, Manifest } from './api.types';
import { internalFailure, rethrowApiFailure } from './errors';
import { clampPercent } from '../util/format';

/** Typed client for the five PDFExtract endpoints in the API contract. */
@Injectable({ providedIn: 'root' })
export class ExtractService {
  private readonly http = inject(HttpClient);

  getLimits(): Observable<Limits> {
    return this.http
      .get<Limits>('/api/limits')
      .pipe(catchError((error: HttpErrorResponse) => rethrowApiFailure(error)));
  }

  getManifest(
    file: File,
    onProgress?: (percent: number) => void,
  ): Observable<Manifest> {
    const body = new FormData();
    body.append('file', file, file.name);

    return this.http
      .post<Manifest>('/api/extract-images/manifest', body, {
        observe: 'events',
        reportProgress: true,
        responseType: 'json',
      })
      .pipe(
        tap((event) => {
          if (event.type !== HttpEventType.UploadProgress) {
            return;
          }
          if (!event.total) {
            return;
          }
          onProgress?.(clampPercent((event.loaded / event.total) * 100));
        }),
        filter((event): event is HttpResponse<Manifest> => event.type === HttpEventType.Response),
        switchMap((response) =>
          response.body ? of(response.body) : throwError(() => internalFailure()),
        ),
        catchError((error: HttpErrorResponse) => rethrowApiFailure(error)),
      );
  }

  downloadZip(file: File, ids?: readonly string[]): Observable<Blob> {
    const body = new FormData();
    body.append('file', file, file.name);
    for (const id of ids ?? []) {
      body.append('ids', id);
    }

    return this.http
      .post('/api/extract-images', body, { responseType: 'blob' })
      .pipe(catchError((error: HttpErrorResponse) => rethrowApiFailure(error)));
  }

  downloadImage(file: File, id: string): Observable<Blob> {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('id', id);

    return this.http
      .post('/api/extract-images/image', body, { responseType: 'blob' })
      .pipe(catchError((error: HttpErrorResponse) => rethrowApiFailure(error)));
  }
}
