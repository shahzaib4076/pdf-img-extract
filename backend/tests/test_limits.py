from __future__ import annotations


def test_limits_reports_defaults(client):
    response = client.get("/api/limits")
    assert response.status_code == 200
    assert response.json() == {
        "max_upload_bytes": 50 * 1024 * 1024,
        "max_pages": 500,
        "max_images": 300,
    }


def test_limits_reflect_environment_override(client, override_settings):
    override_settings(max_upload_mb=7, max_pages=12, max_images=9)
    body = client.get("/api/limits").json()
    assert body == {
        "max_upload_bytes": 7 * 1024 * 1024,
        "max_pages": 12,
        "max_images": 9,
    }
