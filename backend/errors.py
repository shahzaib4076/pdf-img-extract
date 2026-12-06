"""Structured API errors and their JSON envelope."""
from __future__ import annotations

import logging
from typing import Any

from fastapi import Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("pdfextract")

UPLOAD_PATH_PREFIX = "/api/extract-images"


class ApiError(Exception):
    """An expected failure that maps to a safe, documented response."""

    def __init__(self, status_code: int, code: str, message: str, retryable: bool = False) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.retryable = retryable

    def envelope(self) -> dict[str, Any]:
        return {
            "error": {
                "code": self.code,
                "message": self.message,
                "retryable": self.retryable,
            }
        }


def error_response(status_code: int, code: str, message: str, retryable: bool = False) -> JSONResponse:
    return JSONResponse(status_code=status_code, content=ApiError(status_code, code, message, retryable).envelope())


def file_too_large(max_upload_mb: int) -> ApiError:
    return ApiError(413, "FILE_TOO_LARGE", f"This file is larger than {max_upload_mb} MB.")


def empty_file() -> ApiError:
    return ApiError(400, "EMPTY_FILE", "Choose a PDF to upload.")


def not_a_pdf() -> ApiError:
    return ApiError(400, "NOT_A_PDF", "This file is not a PDF.")


def pdf_encrypted() -> ApiError:
    return ApiError(422, "PDF_ENCRYPTED", "This PDF is password protected. Remove the password and try again.")


def pdf_corrupt() -> ApiError:
    return ApiError(422, "PDF_CORRUPT", "This PDF could not be opened. It may be damaged.")


def too_many_pages(max_pages: int) -> ApiError:
    return ApiError(422, "TOO_MANY_PAGES", f"This PDF has more than {max_pages} pages.")


def image_not_found() -> ApiError:
    return ApiError(404, "IMAGE_NOT_FOUND", "That image is no longer available in this PDF.")


def internal_error() -> ApiError:
    return ApiError(500, "INTERNAL", "Something went wrong on our side. Try again.", retryable=True)


async def api_error_handler(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, ApiError)
    return JSONResponse(status_code=exc.status_code, content=exc.envelope())


async def upload_validation_handler(request: Request, exc: Exception) -> JSONResponse:
    """Map malformed multipart uploads to the documented envelope, not FastAPI's detail list."""
    if request.url.path.startswith(UPLOAD_PATH_PREFIX):
        return error_response(400, "NOT_A_PDF", "Choose a PDF file.")
    assert isinstance(exc, RequestValidationError)
    return await request_validation_exception_handler(request, exc)


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled failure on %s %s", request.method, request.url.path)
    failure = internal_error()
    return JSONResponse(status_code=failure.status_code, content=failure.envelope())
