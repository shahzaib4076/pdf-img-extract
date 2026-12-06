"""Programmatic PDF fixtures - no binaries are committed."""
from __future__ import annotations

import fitz


def png_bytes(width: int = 80, height: int = 60, color: tuple[int, int, int] = (30, 120, 200)) -> bytes:
    samples = bytes(color) * (width * height)
    pixmap = fitz.Pixmap(fitz.csRGB, width, height, samples, False)
    return pixmap.tobytes("png")


def _save(document: "fitz.Document", **kwargs) -> bytes:
    try:
        return document.tobytes(**kwargs)
    finally:
        document.close()


def pdf_with_images(count: int = 3) -> bytes:
    document = fitz.open()
    page = document.new_page(width=400, height=300)
    for index in range(count):
        image = png_bytes(60 + index * 10, 50 + index * 5, (20 + index * 60, 90, 180))
        page.insert_image(fitz.Rect(20 + index * 70, 20, 80 + index * 70, 100), stream=image)
    return _save(document)


def pdf_with_reused_image() -> bytes:
    document = fitz.open()
    first = document.new_page(width=400, height=300)
    shared = png_bytes(90, 70, (10, 140, 90))
    xref = first.insert_image(fitz.Rect(20, 20, 140, 140), stream=shared)
    second = document.new_page(width=400, height=300)
    second.insert_image(fitz.Rect(20, 20, 140, 140), stream=shared, xref=xref)
    second.insert_image(fitz.Rect(160, 20, 260, 120), stream=png_bytes(50, 50, (220, 60, 30)))
    return _save(document)


def pdf_with_large_image() -> bytes:
    document = fitz.open()
    page = document.new_page(width=900, height=700)
    page.insert_image(fitz.Rect(20, 20, 880, 680), stream=png_bytes(1200, 900, (90, 40, 200)))
    return _save(document)


def pdf_without_images() -> bytes:
    document = fitz.open()
    page = document.new_page()
    page.insert_text((72, 72), "A text-only page with no images.")
    return _save(document)


def pdf_with_pages(count: int) -> bytes:
    document = fitz.open()
    for _ in range(count):
        document.new_page()
    return _save(document)


def encrypted_pdf() -> bytes:
    document = fitz.open()
    document.new_page()
    return _save(
        document,
        encryption=fitz.PDF_ENCRYPT_AES_256,
        owner_pw="owner-secret",
        user_pw="user-secret",
    )


def corrupt_pdf() -> bytes:
    return b"%PDF-1.7\n" + b"this is not a valid pdf body " * 40


def padded_pdf(payload: bytes, target_bytes: int) -> bytes:
    filling = max(0, target_bytes - len(payload))
    return payload + b"\n%" + b"0" * filling
