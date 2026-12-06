import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { ApiFailureCode } from './api.types';
import {
  failureFor,
  isApiErrorCode,
  isApiFailure,
  mapHttpError,
  networkFailure,
  rethrowApiFailure,
} from './errors';

function errorResponse(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, statusText: 'Error', error });
}

function envelope(code: string, message?: string, retryable?: boolean): unknown {
  return { error: { code, message, retryable } };
}

describe('isApiErrorCode', () => {
  it('accepts the documented codes only', () => {
    expect(isApiErrorCode('PDF_CORRUPT')).toBe(true);
    expect(isApiErrorCode('NETWORK')).toBe(false);
    expect(isApiErrorCode(42)).toBe(false);
  });
});

describe('isApiFailure', () => {
  it('requires a code, message, and retryable flag', () => {
    expect(isApiFailure(failureFor('INTERNAL'))).toBe(true);
    expect(isApiFailure({ code: 'INTERNAL' })).toBe(false);
    expect(isApiFailure(null)).toBe(false);
  });
});

describe('mapHttpError', () => {
  const codes: readonly ApiFailureCode[] = [
    'NOT_A_PDF',
    'EMPTY_FILE',
    'FILE_TOO_LARGE',
    'PDF_ENCRYPTED',
    'PDF_CORRUPT',
    'TOO_MANY_PAGES',
    'IMAGE_NOT_FOUND',
    'INTERNAL',
  ];

  for (const code of codes) {
    it(`preserves the server code, message, and retryable flag for ${code}`, async () => {
      const response = errorResponse(
        code === 'INTERNAL' ? 500 : 422,
        envelope(code, `Server says ${code}`, code === 'INTERNAL'),
      );

      await expect(firstValueFrom(mapHttpError(response))).resolves.toEqual({
        code,
        message: `Server says ${code}`,
        retryable: code === 'INTERNAL',
      });
    });
  }

  it('maps status 0 to a retryable network failure', async () => {
    const response = new HttpErrorResponse({ status: 0 });

    await expect(firstValueFrom(mapHttpError(response))).resolves.toEqual(networkFailure());
  });

  it('parses a Blob body', async () => {
    const body = new Blob([JSON.stringify(envelope('PDF_CORRUPT', 'Damaged', false))], {
      type: 'application/json',
    });

    await expect(firstValueFrom(mapHttpError(errorResponse(422, body)))).resolves.toEqual({
      code: 'PDF_CORRUPT',
      message: 'Damaged',
      retryable: false,
    });
  });

  it('maps malformed Blob text to internal', async () => {
    const body = new Blob(['<html>not json</html>'], { type: 'text/html' });

    await expect(firstValueFrom(mapHttpError(errorResponse(500, body)))).resolves.toEqual(
      failureFor('INTERNAL'),
    );
  });

  it('parses a JSON string body', async () => {
    const body = JSON.stringify(envelope('EMPTY_FILE'));

    await expect(firstValueFrom(mapHttpError(errorResponse(400, body)))).resolves.toEqual(
      failureFor('EMPTY_FILE'),
    );
  });

  it('uses the default message when the server omits one', async () => {
    await expect(
      firstValueFrom(mapHttpError(errorResponse(413, envelope('FILE_TOO_LARGE')))),
    ).resolves.toEqual(failureFor('FILE_TOO_LARGE'));
  });

  it('maps an unknown code to internal', async () => {
    const response = errorResponse(500, envelope('SOMETHING_NEW', 'Leak?', true));

    await expect(firstValueFrom(mapHttpError(response))).resolves.toEqual(
      failureFor('INTERNAL'),
    );
  });

  it('maps a bare 413 with a text body to FILE_TOO_LARGE', async () => {
    await expect(
      firstValueFrom(mapHttpError(errorResponse(413, 'Payload Too Large'))),
    ).resolves.toEqual(failureFor('FILE_TOO_LARGE'));
  });

  it('maps a 413 with a foreign platform code to FILE_TOO_LARGE', async () => {
    const body = JSON.stringify({ error: { code: 'FUNCTION_PAYLOAD_TOO_LARGE' } });

    await expect(firstValueFrom(mapHttpError(errorResponse(413, body)))).resolves.toEqual(
      failureFor('FILE_TOO_LARGE'),
    );
  });

  it('lets a known envelope win over the 413 status', async () => {
    const body = JSON.stringify(envelope('TOO_MANY_PAGES', 'Too many', false));

    await expect(firstValueFrom(mapHttpError(errorResponse(413, body)))).resolves.toEqual({
      code: 'TOO_MANY_PAGES',
      message: 'Too many',
      retryable: false,
    });
  });

  it('keeps our 413 envelope over the status fallback', async () => {
    const body = new Blob([JSON.stringify(envelope('FILE_TOO_LARGE', 'Too big for hosting', false))], {
      type: 'application/json',
    });

    await expect(firstValueFrom(mapHttpError(errorResponse(413, body)))).resolves.toEqual({
      code: 'FILE_TOO_LARGE',
      message: 'Too big for hosting',
      retryable: false,
    });
  });

  it('maps a body without an envelope to internal', async () => {
    await expect(firstValueFrom(mapHttpError(errorResponse(500, 'plain text')))).resolves.toEqual(
      failureFor('INTERNAL'),
    );
  });

  it('rethrows the mapped failure', async () => {
    const response = errorResponse(422, envelope('PDF_ENCRYPTED', 'Locked', false));

    await expect(firstValueFrom(rethrowApiFailure(response))).rejects.toEqual({
      code: 'PDF_ENCRYPTED',
      message: 'Locked',
      retryable: false,
    });
  });
});
