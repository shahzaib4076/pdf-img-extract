"""PDFExtract API: stateless PDF image manifest and downloads."""
from __future__ import annotations

import logging
from typing import List, Optional

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

import errors
import pdf_service
import settings as app_settings

logger = logging.getLogger("pdfextract")

app = FastAPI(
    title="PDFExtract API",
    description="In-memory PDF image extraction. Uploads are processed per request and not stored.",
    version="2.0.0",
)


@app.middleware("http")
async def reject_oversized_uploads(request: Request, call_next):
    """Reject an absurd Content-Length before the body is read."""
    if request.method == "POST":
        declared = request.headers.get("content-length")
        if declared:
            try:
                length = int(declared)
            except ValueError:
                length = None
            limit = app_settings.settings.max_upload_bytes + pdf_service.MULTIPART_OVERHEAD
            if length is not None and length > limit:
                failure = errors.file_too_large(app_settings.settings.max_upload_mb)
                return JSONResponse(status_code=failure.status_code, content=failure.envelope())
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=list(app_settings.settings.allowed_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["content-type"],
)

app.add_exception_handler(errors.ApiError, errors.api_error_handler)
app.add_exception_handler(RequestValidationError, errors.upload_validation_handler)
app.add_exception_handler(Exception, errors.unhandled_error_handler)


def _load_document(upload: Optional[UploadFile]):
    config = app_settings.settings
    data = pdf_service.read_upload(upload, config.max_upload_bytes)
    return pdf_service.open_pdf(data, config), data


@app.get("/")
def read_root() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/health")
def read_health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/limits")
def read_limits() -> dict[str, int]:
    config = app_settings.settings
    return {
        "max_upload_bytes": config.max_upload_bytes,
        "max_pages": config.max_pages,
        "max_images": config.max_images,
    }


@app.post("/api/extract-images/manifest")
def build_manifest(file: Optional[UploadFile] = File(default=None)):
    document, data = _load_document(file)
    try:
        return pdf_service.build_manifest(document, file, len(data), app_settings.settings)
    finally:
        document.close()


@app.post("/api/extract-images")
def download_images(
    file: Optional[UploadFile] = File(default=None),
    ids: List[str] = Form(default=[]),
):
    document, _ = _load_document(file)
    try:
        records, _ = pdf_service.extract_images(document, app_settings.settings)
        selected = pdf_service.select_images(records, ids)
        payload = pdf_service.build_zip(selected)
    finally:
        document.close()

    headers = {
        "Content-Disposition": pdf_service.content_disposition(
            pdf_service.archive_name(file.filename if file else None),
            fallback="images.zip",
        )
    }
    return Response(content=payload, media_type="application/zip", headers=headers)


@app.post("/api/extract-images/image")
def download_image(
    file: Optional[UploadFile] = File(default=None),
    id: Optional[str] = Form(default=None),
):
    document, _ = _load_document(file)
    try:
        records, _ = pdf_service.extract_images(document, app_settings.settings)
        record = pdf_service.find_image(records, id)
    finally:
        document.close()

    headers = {
        "Content-Type": pdf_service.content_type_for(record.format),
        "Content-Disposition": pdf_service.content_disposition(record.name, fallback="image"),
    }
    return Response(content=record.data, headers=headers)
