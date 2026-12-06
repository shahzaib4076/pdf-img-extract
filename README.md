# PDFExtract

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=flat&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Angular](https://img.shields.io/badge/Angular-DD0031?style=flat&logo=angular)](https://angular.dev/)

PDFExtract lists every embedded image in a PDF, shows a small preview and its metadata, and lets you download all images or only the ones you pick. Files are processed in memory and not stored.

## Features

- Image manifest with thumbnails, format, dimensions, size, and page numbers.
- Download all images as `<name>_images.zip`, a selected subset, or one image at a time.
- Deduplicated images: the same image used on several pages appears once with every page listed.
- Light and dark themes, responsive layout, keyboard and screen-reader support.
- Upload and page limits enforced by the server and mirrored by the client.

## Stack

- Backend: Python, FastAPI, PyMuPDF.
- Frontend: Angular 21 (standalone, signals, zoneless), Tailwind CSS v4.
- Deployment: Docker Compose (Nginx + FastAPI).

## Run with Docker

Prerequisite: Docker Engine with Compose v2.

```bash
git clone https://github.com/shahzaib4076/pdf-img-extract.git
cd pdf-img-extract
docker compose up --build
```

Open [http://localhost:4200](http://localhost:4200). Nginx serves the Angular build and proxies `/api/` to the backend on the same origin.

| Service | URL |
|---|---|
| Frontend | http://localhost:4200 |
| API docs | http://localhost:8000/docs |

Stop with `docker compose down`.

## Run locally

Prerequisites: Python 3.11 and Node.js 22 or newer.

Backend:

```powershell
py -3 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt -r backend\requirements-dev.txt
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Frontend, in a second terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open [http://localhost:4200](http://localhost:4200). The dev server proxies `/api` to `http://localhost:8000`.

## Tests

```powershell
# Backend
backend\.venv\Scripts\python.exe -m pytest -q

# Frontend
Set-Location frontend
npm run lint
npx ng test --watch=false
npm run build
npm run contrast
npm run e2e
```

The end-to-end suite mocks `/api/**` for the UI flows, runs axe in both themes at 375 px and 1440 px, and includes a real-backend smoke test that starts uvicorn on port 8001 when `backend\.venv` is present. Playwright Chromium must be installed once with `npx playwright install chromium`.

## API

The frontend talks only to same-origin `/api/*`. The full contract lives in [docs/api/contract.md](docs/api/contract.md).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check (`GET /` is kept for Docker) |
| GET | `/api/limits` | Upload and processing limits |
| POST | `/api/extract-images/manifest` | JSON manifest with thumbnails |
| POST | `/api/extract-images` | ZIP of all images or the selected `ids` |
| POST | `/api/extract-images/image` | One image by id |

Limits are configured with `MAX_UPLOAD_MB` (default 50), `MAX_PAGES` (default 500), `MAX_IMAGES` (default 300), and `ALLOWED_ORIGINS`.

## Project layout

- `backend/` FastAPI app, PyMuPDF extraction, manifest/thumbnail logic, tests.
- `frontend/` Angular app, Tailwind v4 tokens, Playwright tests.
- `docs/api/` API contract and OpenAPI schema.

## License

Distributed under the GNU Affero General Public License v3.0 (AGPL-3.0). See [LICENSE](LICENSE).

Created by [Muhammad Shahzaib Ali](https://github.com/shahzaib4076).
