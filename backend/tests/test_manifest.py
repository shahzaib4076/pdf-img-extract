from __future__ import annotations

import base64
import re

import fitz
from conftest import post_file
from fixtures import pdf_with_images, pdf_with_large_image, pdf_with_reused_image, pdf_without_images

NAME_RE = re.compile(r"^page_\d+_img_\d+\.[a-z0-9]+$")


def test_manifest_lists_images_with_metadata(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(3))
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")
    body = response.json()

    assert body["source"]["filename"] == "report.pdf"
    assert body["source"]["pages"] == 1
    assert body["source"]["bytes"] > 0
    assert body["truncated"] is False
    assert body["warnings"] == []
    assert len(body["images"]) == 3

    seen_ids = set()
    for image in body["images"]:
        assert NAME_RE.match(image["name"])
        assert image["format"] == "png"
        assert image["pages"] == [1]
        assert image["width"] > 0
        assert image["height"] > 0
        assert image["bytes"] > 0
        assert image["thumbnail"].startswith("data:image/jpeg;base64,")
        assert image["id"].startswith("x")
        seen_ids.add(image["id"])

    assert len(seen_ids) == 3
    assert body["totals"]["images"] == 3
    assert body["totals"]["bytes"] == sum(image["bytes"] for image in body["images"])


def test_thumbnail_is_a_small_jpeg_with_bounded_edge(client):
    body = post_file(client, "/api/extract-images/manifest", pdf_with_large_image()).json()
    assert len(body["images"]) == 1
    thumbnail = body["images"][0]["thumbnail"]
    assert thumbnail.startswith("data:image/jpeg;base64,")
    raw = base64.b64decode(thumbnail.split(",", 1)[1])
    assert raw.startswith(b"\xff\xd8")
    assert len(raw) <= 40 * 1024
    pixmap = fitz.Pixmap(raw)
    assert max(pixmap.width, pixmap.height) <= 400
    pixmap = None


def test_manifest_dedupes_reused_image_across_pages(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_with_reused_image())
    assert response.status_code == 200
    body = response.json()
    assert body["totals"]["images"] == 2
    reused = [image for image in body["images"] if image["pages"] == [1, 2]]
    assert len(reused) == 1
    assert reused[0]["format"] == "png"
    assert any(image["pages"] == [2] for image in body["images"])


def test_manifest_without_images_is_success(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_without_images())
    assert response.status_code == 200
    body = response.json()
    assert body["images"] == []
    assert body["totals"] == {"images": 0, "bytes": 0}
    assert body["truncated"] is False


def test_manifest_truncates_beyond_max_images(client, override_settings):
    override_settings(max_images=2)
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(3))
    assert response.status_code == 200
    body = response.json()
    assert len(body["images"]) == 2
    assert body["truncated"] is True
    assert body["totals"]["images"] == 2
    assert "Showing the first 2 images." in body["warnings"]


def test_manifest_accepts_odd_filename(client):
    response = post_file(client, "/api/extract-images/manifest", pdf_with_images(1), filename="scan.bin")
    assert response.status_code == 200
    assert response.json()["source"]["filename"] == "scan.bin"
