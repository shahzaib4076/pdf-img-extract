/**
 * Component-facing API shapes. `schema.d.ts` is generated from the OpenAPI
 * document; these interfaces stay hand-written and stable for the UI.
 */

export interface Limits {
  max_upload_bytes: number;
  max_pages: number;
  max_images: number;
}

export interface ManifestSource {
  filename: string;
  bytes: number;
  pages: number;
}

export interface ManifestImage {
  id: string;
  name: string;
  format: string;
  pages: number[];
  width: number;
  height: number;
  bytes: number;
  thumbnail: string | null;
}

/** Kept while earlier UI work may still import the scaffold name. */
export type ImageEntry = ManifestImage;

export interface ManifestTotals {
  images: number;
  bytes: number;
}

export interface Manifest {
  source: ManifestSource;
  images: ManifestImage[];
  totals: ManifestTotals;
  warnings: string[];
  truncated: boolean;
}

/** Error codes the server can return. */
export type ApiErrorCode =
  | 'NOT_A_PDF'
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'PDF_ENCRYPTED'
  | 'PDF_CORRUPT'
  | 'TOO_MANY_PAGES'
  | 'IMAGE_NOT_FOUND'
  | 'INTERNAL';

/** Codes surfaced to the UI; `NETWORK` covers `status === 0`. */
export type ApiFailureCode = ApiErrorCode | 'NETWORK';

/** Envelope returned by every failing endpoint. */
export interface ApiErrorBody {
  error: {
    code: string;
    message?: string;
    retryable?: boolean;
  };
}

export interface ApiFailure {
  code: ApiFailureCode;
  message: string;
  retryable: boolean;
}

export type ValidationReason = 'type' | 'size' | 'empty' | 'magic';

/** Every state the workbench can be in. See PLAN §5. */
export type ExtractionState =
  | { kind: 'idle' }
  | { kind: 'selected'; file: File }
  | {
      kind: 'invalid';
      file: File;
      reason: ValidationReason;
      /** Formatted file size, present when the file is too large. */
      size?: string;
      /** Formatted limit, present when the file is too large. */
      limit?: string;
    }
  | { kind: 'uploading'; file: File; percent: number }
  | { kind: 'processing'; file: File }
  | { kind: 'success'; file: File; manifest: Manifest }
  | { kind: 'empty'; file: File; manifest: Manifest }
  | ({ kind: 'error'; file: File } & ApiFailure);
