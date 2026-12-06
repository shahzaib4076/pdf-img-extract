from __future__ import annotations

from conftest import post_file, post_form
from fixtures import pdf_with_images


def _manifest(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(2))
    assert response.status_code == 200
    return response.json()


def test_image_download_returns_original_bytes(client):
    payload = pdf_with_images(2)
    manifest = _manifest(client)
    first = manifest["images"][0]

    response = post_form(client, "/api/extract-images/image", payload, form=[("id", first["id"])])
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert first["name"] in response.headers["content-disposition"]
    assert response.content.startswith(b"\x89PNG\r\n\x1a\n")
    assert len(response.content) == first["bytes"]


def test_image_download_unknown_id_is_not_found(client):
    response = post_form(client, "/api/extract-images/image", pdf_with_images(1), form=[("id", "x999999")])
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "IMAGE_NOT_FOUND"


def test_image_download_missing_id_is_not_found(client):
    response = post_file(client, "/api/extract-images/image", pdf_with_images(1))
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "IMAGE_NOT_FOUND"
