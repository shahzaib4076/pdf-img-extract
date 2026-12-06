from __future__ import annotations

import io
import zipfile

from conftest import post_file, post_form
from fixtures import pdf_with_images


def _manifest(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(3))
    assert response.status_code == 200
    return response.json()


def test_zip_contains_every_image_in_manifest_order(client):
    payload = pdf_with_images(3)
    manifest = _manifest(client)
    response = post_file(client, "/api/extract-images", payload)

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/zip")
    assert 'filename="report_images.zip"' in response.headers["content-disposition"]

    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        names = archive.namelist()
    assert names == [image["name"] for image in manifest["images"]]


def test_zip_with_ids_only_includes_selected_images(client):
    payload = pdf_with_images(3)
    manifest = _manifest(client)
    chosen = [manifest["images"][0]["id"], manifest["images"][2]["id"]]
    response = post_form(client, "/api/extract-images", payload, form=[("ids", value) for value in chosen])
    assert response.status_code == 200

    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        names = archive.namelist()
    assert names == [manifest["images"][0]["name"], manifest["images"][2]["name"]]


def test_zip_ignores_unknown_ids(client):
    payload = pdf_with_images(2)
    response = post_form(client, "/api/extract-images", payload, form=[("ids", "x999999"), ("ids", "nope")])
    assert response.status_code == 200
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert archive.namelist() == []


def test_zip_uses_rfc5987_filename_for_non_ascii_names(client):
    response = post_file(client, "/api/extract-images", pdf_with_images(1), filename="r\u00e9sum\u00e9.pdf")
    assert response.status_code == 200
    disposition = response.headers["content-disposition"]
    assert 'filename="resume_images.zip"' in disposition
    assert "filename*=UTF-8''r%C3%A9sum%C3%A9_images.zip" in disposition


def test_zip_with_duplicate_ids_does_not_duplicate_entries(client):
    payload = pdf_with_images(2)
    manifest = _manifest(client)
    image_id = manifest["images"][1]["id"]
    response = post_form(client, "/api/extract-images", payload, form=[("ids", image_id), ("ids", image_id)])
    assert response.status_code == 200
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert archive.namelist() == [manifest["images"][1]["name"]]
