import type { HttpErrorResponse } from '@angular/common/http';
import { catchError, defer, from, map, type Observable, of, switchMap, throwError } from 'rxjs';
import type {
  ApiErrorCode,
  ApiFailure,
  ApiFailureCode,
} from './api.types';

const KNOWN_CODES: readonly ApiErrorCode[] = [
  'NOT_A_PDF',
  'EMPTY_FILE',
  'FILE_TOO_LARGE',
  'PDF_ENCRYPTED',
  'PDF_CORRUPT',
  'TOO_MANY_PAGES',
  'IMAGE_NOT_FOUND',
  'INTERNAL',
];

const DEFAULT_MESSAGES: Record<ApiFailureCode, string> = {
  NOT_A_PDF: "That file isn't a PDF. Choose a .pdf file.",
  EMPTY_FILE: 'That file is empty. Choose another PDF.',
  FILE_TOO_LARGE: 'This file is too large. Choose a smaller PDF.',
  PDF_ENCRYPTED: 'This PDF is password-protected. Remove the password and try again.',
  PDF_CORRUPT: "We couldn't read this PDF. It may be damaged.",
  TOO_MANY_PAGES: 'This PDF has too many pages. Choose a smaller file.',
  IMAGE_NOT_FOUND: 'That image is not in this PDF.',
  INTERNAL: 'Something went wrong on the server. Try again.',
  NETWORK: "Can't reach the server. Check your connection and try again.",
};

const DEFAULT_RETRYABLE: Record<ApiFailureCode, boolean> = {
  NOT_A_PDF: false,
  EMPTY_FILE: false,
  FILE_TOO_LARGE: false,
  PDF_ENCRYPTED: false,
  PDF_CORRUPT: false,
  TOO_MANY_PAGES: false,
  IMAGE_NOT_FOUND: false,
  INTERNAL: true,
  NETWORK: true,
};

export function failureFor(code: ApiFailureCode): ApiFailure {
  return {
    code,
    message: DEFAULT_MESSAGES[code],
    retryable: DEFAULT_RETRYABLE[code],
  };
}

export function internalFailure(): ApiFailure {
  return failureFor('INTERNAL');
}

export function networkFailure(): ApiFailure {
  return failureFor('NETWORK');
}

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === 'string' && (KNOWN_CODES as readonly string[]).includes(value);
}

export function isApiFailure(value: unknown): value is ApiFailure {
  const record = asRecord(value);
  return (
    record !== null &&
    typeof record['code'] === 'string' &&
    typeof record['message'] === 'string' &&
    typeof record['retryable'] === 'boolean'
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

async function readErrorBody(body: unknown): Promise<unknown> {
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return JSON.parse(await body.text()) as unknown;
  }
  if (typeof body === 'string') {
    return JSON.parse(body) as unknown;
  }
  return body;
}

/**
 * Parses a server error envelope. Unknown codes and unparseable bodies become
 * `fallback` (`INTERNAL` unless a transport status says otherwise).
 */
export function failureFromBody(
  body: unknown,
  fallbackFailure: ApiFailure = internalFailure(),
): ApiFailure {
  const envelope = asRecord(body);
  const error = envelope === null ? null : asRecord(envelope['error']);
  if (error === null || !isApiErrorCode(error['code'])) {
    return fallbackFailure;
  }

  const fallback = failureFor(error['code']);
  const rawMessage = error['message'];
  const rawRetryable = error['retryable'];

  return {
    code: fallback.code,
    message:
      typeof rawMessage === 'string' && rawMessage.trim().length > 0
        ? rawMessage
        : fallback.message,
    retryable: typeof rawRetryable === 'boolean' ? rawRetryable : fallback.retryable,
  };
}

/**
 * Maps any `HttpErrorResponse` to exactly one `ApiFailure`, parsing Blob and
 * string bodies. Never emits raw response text.
 *
 * A bare 413 (the host platform rejects the body before our app runs) is
 * reported as `FILE_TOO_LARGE` even when the body is not our envelope. A known
 * envelope always wins over the status.
 */
export function mapHttpError(error: HttpErrorResponse): Observable<ApiFailure> {
  if (error.status === 0) {
    return of(networkFailure());
  }

  const fallback = error.status === 413 ? failureFor('FILE_TOO_LARGE') : internalFailure();

  return defer(() => from(readErrorBody(error.error))).pipe(
    map((body) => failureFromBody(body, fallback)),
    catchError(() => of(fallback)),
  );
}

/** Same mapping, but rethrows the failure so callers can surface it. */
export function rethrowApiFailure(error: HttpErrorResponse): Observable<never> {
  return mapHttpError(error).pipe(switchMap((failure) => throwError(() => failure)));
}
