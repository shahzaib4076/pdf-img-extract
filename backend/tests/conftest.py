from __future__ import annotations

import dataclasses
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main as backend_main  # noqa: E402
import settings as app_settings  # noqa: E402


@pytest.fixture()
def client() -> TestClient:
    return TestClient(backend_main.app, raise_server_exceptions=False)


@pytest.fixture()
def override_settings(monkeypatch):
    def _apply(**overrides):
        replaced = dataclasses.replace(app_settings.settings, **overrides)
        monkeypatch.setattr(app_settings, "settings", replaced)
        return replaced

    return _apply


def post_file(client: TestClient, path: str, payload: bytes, filename: str = "report.pdf", **extra):
    files = {"file": (filename, payload, "application/pdf")}
    return client.post(path, files=files, data=extra or None)


def post_form(client: TestClient, path: str, payload: bytes, form=None, filename: str = "report.pdf"):
    files = {"file": (filename, payload, "application/pdf")}
    data: dict[str, list[str]] = {}
    for key, value in form or []:
        data.setdefault(key, []).append(value)
    return client.post(path, files=files, data=data)
