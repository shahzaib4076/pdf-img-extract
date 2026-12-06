# PDFExtract API Contract

Base URL: same origin, path prefix `/api`. In local dev `ng serve` proxies `/api` to `http://localhost:8000`; in Docker nginx proxies `/api/` to `backend:8000`. No build-time API URL.

All endpoints are stateless. Nothing is retained after the response; an upload may spool to a temporary file while the request is read.

## Limits

`GET /api/limits` → `application/json`

```json
{"max_upload_bytes":52428800,"max_pages":500,"max_images":300}
```

- `MAX_UPLOAD_MB` (default 50) → `max_upload_bytes = MB * 1024 * 1024`.
- `MAX_PAGES` (default 500), `MAX_IMAGES` (default 300).
- `ALLOWED_ORIGINS` (comma-separated, default `http://localhost:4200`).
- The frontend reads this endpoint on startup and falls back to 4 MiB / 300 pages / 30 images if it fails.

## Health

| Method | Path | Response |
|---|---|---|
| GET | `/` | `{"status":"ok"}` (kept for the Docker healthcheck) |
| GET | `/api/health` | `{"status":"ok"}` |

## POST /api/extract-images/manifest

`multipart/form-data`, field `file` (PDF). Response `200 application/json`:

```json
{
  "source": { "filename": "report.pdf", "bytes": 1843200, "pages": 12 },
  "images": [
    {
      "id": "x57",
      "name": "page_3_img_1.png",
      "format": "png",
      "pages": [3, 7],
      "width": 1600,
      "height": 900,
      "bytes": 412330,
      "thumbnail": "data:image/jpeg;base64,…"
    }
  ],
  "totals": { "images": 1, "bytes": 412330 },
  "warnings": ["Preview unavailable for 2 images."],
  "truncated": false
}
```

Rules:
- `id` is `x<xref>` and stable; an image reused on several pages appears once with all `pages` sorted ascending.
- `name` is the ZIP/entry name: `page_<first page>_img_<n>.<format>`, sanitized, de-collided with `_2`, `_3`.
- `thumbnail` is a JPEG data URL, longest edge ≤400 px, target ≤40 KB; `null` when the image cannot be decoded (JBIG2/JPX and friends), with a warning.
- Zero images is success: `images: []`, `totals.images = 0`.
- Beyond `MAX_IMAGES`: include the first `MAX_IMAGES`, set `truncated: true`, add `"Showing the first 300 images."`.
- Formats use PyMuPDF's extension (`png`, `jpeg`, `jpx`, `tiff`, …).

## POST /api/extract-images

`multipart/form-data`: `file` plus zero or more repeated `ids` fields.

- No `ids`: ZIP of every extracted image (legacy behavior).
- With `ids`: ZIP of exactly those `x` ids (unknown ids ignored). Empty result produces a valid empty ZIP.
- `Content-Type: application/zip`.
- `Content-Disposition: attachment; filename="<pdf-name>_images.zip"` with a safe ASCII fallback and RFC 5987 `filename*` for non-ASCII names. The frontend saves the same name.

## POST /api/extract-images/image

`multipart/form-data`: `file` + `id` (`x<xref>`).

- `200` with the original image bytes.
- `Content-Type` from the image format (`image/png`, `image/jpeg`, `image/jpx`, `image/tiff`, …).
- `Content-Disposition: attachment; filename="<entry name>"`.
- Unknown or missing id → `404 IMAGE_NOT_FOUND`.

## Errors

Every failure returns `application/json`:

```json
{"error":{"code":"FILE_TOO_LARGE","message":"This file is larger than 50 MB.","retryable":false}}
```

| HTTP | code | When | retryable |
|---|---|---|---|
| 400 | `NOT_A_PDF` | Missing/odd filename and magic bytes are not `%PDF-` | false |
| 400 | `EMPTY_FILE` | Zero-byte upload | false |
| 413 | `FILE_TOO_LARGE` | Chunked read exceeds `max_upload_bytes` | false |
| 422 | `PDF_ENCRYPTED` | Document needs a password | false |
| 422 | `PDF_CORRUPT` | PyMuPDF cannot open/parse | false |
| 422 | `TOO_MANY_PAGES` | Page count > `MAX_PAGES` | false |
| 404 | `IMAGE_NOT_FOUND` | `/image` id missing or absent from the document | false |
| 500 | `INTERNAL` | Unexpected failure (logged server-side, never echoed) | true |

`message` is safe, human-readable, and may be shown verbatim. Raw exception text never leaves the server.

## Upload validation order

1. Missing/empty body → `EMPTY_FILE`.
2. Running byte counter > limit → `FILE_TOO_LARGE` (413 immediately).
3. First five bytes ≠ `%PDF-` → `NOT_A_PDF`.
4. Open with PyMuPDF; encrypted → `PDF_ENCRYPTED`; parse failure → `PDF_CORRUPT`.
5. Page count > `MAX_PAGES` → `TOO_MANY_PAGES`.

## CORS and environment

- `ALLOWED_ORIGINS` comma list; default `http://localhost:4200`. No wildcard.
- `ALLOWED_METHODS=GET,POST,OPTIONS`, headers `content-type`.
- No credentials.

## OpenAPI

`docs/api/openapi.json` is exported from the running app (`app.openapi()`) and is the input for `npm run api:types`.

## Trade-off

Because the server keeps no state, ZIP and single-image downloads re-send the PDF. The frontend therefore retains the selected `File` in memory until reset and shows a per-action busy state. This is intentional and documented in the UI.