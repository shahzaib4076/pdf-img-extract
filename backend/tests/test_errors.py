from __future__ import annotations

import pytest

from conftest import post_file
from fixtures import (
    corrupt_pdf,
    encrypted_pdf,
    padded_pdf,
    pdf_with_images,
    pdf_with_pages,
)


def assert_envelope(response, status: int, code: str, retryable: bool = False):
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/json")
    body = response.json()
    assert set(body.keys()) == {"error"}
    assert set(body["error"].keys()) == {"code", "message", "retryable"}
    assert body["error"]["code"] == code
    assert body["error"]["retryable"] is retryable
    assert isinstance(body["error"]["message"], str) and body["error"]["message"]
    assert "detail" not in body


def test_empty_upload_is_rejected(client):
    response = post_file(client, "/api/extract-images/manifest", b"")
    assert_envelope(response, 400, "EMPTY_FILE")


def test_missing_file_field_is_rejected(client):
    response = client.post("/api/extract-images/manifest")
    assert_envelope(response, 400, "EMPTY_FILE")


def test_missing_file_part_returns_structured_400(client):
    response = client.post("/api/extract-images/manifest")
    assert_envelope(response, 400, "EMPTY_FILE")


@pytest.mark.parametrize(
    "path",
    ["/api/extract-images/manifest", "/api/extract-images", "/api/extract-images/image"],
)
def test_empty_filename_with_pdf_bytes_returns_not_a_pdf(path, client):
    response = post_file(client, path, pdf_with_images(1), filename="")
    assert response.status_code == 400
    assert response.json() == {
        "error": {
            "code": "NOT_A_PDF",
            "message": "Choose a PDF file.",
            "retryable": False,
        }
    }


def test_string_form_field_named_file_returns_not_a_pdf(client):
    response = client.post("/api/extract-images/manifest", data={"file": "not a file"})
    assert response.status_code == 400
    assert response.json() == {
        "error": {
            "code": "NOT_A_PDF",
            "message": "Choose a PDF file.",
            "retryable": False,
        }
    }


def test_non_pdf_is_rejected(client):
    response = post_file(client, "/api/extract-images/manifest", b"plain text, not a pdf")
    assert_envelope(response, 400, "NOT_A_PDF")


def test_corrupt_pdf_is_rejected(client):
    response = post_file(client, "/api/extract-images/manifest", corrupt_pdf())
    assert_envelope(response, 422, "PDF_CORRUPT")


def test_encrypted_pdf_is_rejected(client):
    response = post_file(client, "/api/extract-images/manifest", encrypted_pdf())
    assert_envelope(response, 422, "PDF_ENCRYPTED")


def test_page_limit_is_enforced(client, override_settings):
    override_settings(max_pages=1)
    response = post_file(client, "/api/extract-images/manifest", pdf_with_pages(2))
    assert_envelope(response, 422, "TOO_MANY_PAGES")


def test_oversize_upload_is_rejected(client, override_settings):
    override_settings(max_upload_mb=1)
    payload = padded_pdf(pdf_with_images(1), 1200 * 1024)
    response = post_file(client, "/api/extract-images/manifest", payload)
    assert_envelope(response, 413, "FILE_TOO_LARGE")
    assert "1 MB" in response.json()["error"]["message"]


def test_unexpected_failure_returns_internal_without_leaking(client, monkeypatch):
    import pdf_service

    def explode(*args, **kwargs):
        raise RuntimeError("secret internals should never leak")

    monkeypatch.setattr(pdf_service, "build_manifest", explode)
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(1))
    assert_envelope(response, 500, "INTERNAL", retryable=True)
    assert "secret" not in response.text


@pytest.mark.parametrize("path", ["/api/extract-images", "/api/extract-images/image"])
def test_download_endpoints_validate_uploads(path, client):
    response = post_file(client, path, b"")
    assert_envelope(response, 400, "EMPTY_FILE")
