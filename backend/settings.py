"""Environment-driven configuration for the PDFExtract API."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import Tuple

DEFAULT_MAX_UPLOAD_MB = 50
DEFAULT_MAX_PAGES = 500
DEFAULT_MAX_IMAGES = 300
DEFAULT_MAX_UNITS = 20000
DEFAULT_ALLOWED_ORIGINS = "http://localhost:4200"


def _int_env(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        return default
    return value if value > 0 else default


def _origins_env(raw: str) -> Tuple[str, ...]:
    origins = [item.strip() for item in raw.split(",") if item.strip()]
    return tuple(origins) or (DEFAULT_ALLOWED_ORIGINS,)


@dataclass(frozen=True)
class Settings:
    """Immutable snapshot of the server limits."""

    max_upload_mb: int = DEFAULT_MAX_UPLOAD_MB
    max_pages: int = DEFAULT_MAX_PAGES
    max_images: int = DEFAULT_MAX_IMAGES
    max_units: int = DEFAULT_MAX_UNITS
    allowed_origins: Tuple[str, ...] = field(default_factory=lambda: (DEFAULT_ALLOWED_ORIGINS,))

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            max_upload_mb=_int_env("MAX_UPLOAD_MB", DEFAULT_MAX_UPLOAD_MB),
            max_pages=_int_env("MAX_PAGES", DEFAULT_MAX_PAGES),
            max_images=_int_env("MAX_IMAGES", DEFAULT_MAX_IMAGES),
            max_units=_int_env("MAX_UNITS", DEFAULT_MAX_UNITS),
            allowed_origins=_origins_env(os.environ.get("ALLOWED_ORIGINS", DEFAULT_ALLOWED_ORIGINS)),
        )


settings = Settings.from_env()
