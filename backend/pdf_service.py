"""PDF validation, image extraction, thumbnails and archive helpers."""
from __future__ import annotations

import base64
import io
import logging
import re
import unicodedata
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable, Optional
from urllib.parse import quote

import fitz  # PyMuPDF
from fastapi import UploadFile

import errors
from settings import Settings

logger = logging.getLogger("pdfextract")

CHUNK_SIZE = 1024 * 1024
THUMBNAIL_MAX_EDGE = 400
THUMBNAIL_MAX_BYTES = 40 * 1024
THUMBNAIL_QUALITIES = (82, 70, 58, 46, 34)
MULTIPART_OVERHEAD = 1024 * 1024

CONTENT_TYPES = {
    "bmp": "image/bmp",
    "gif": "image/gif",
    "jb2": "image/x-jbig2",
    "jbig2": "image/x-jbig2",
    "jp2": "image/jp2",
    "jpeg": "image/jpeg",
    "jpg": "image/jpeg",
    "jpx": "image/jpx",
    "png": "image/png",
    "svg": "image/svg+xml",
    "tif": "image/tiff",
    "tiff": "image/tiff",
    "webp": "image/webp",
}

_EXT_RE = re.compile(r"^[A-Za-z0-9]{1,8}$")
_UNSAFE_NAME_RE = re.compile(r"[\\/:*?\"<>|\x00-\x1f]")
_CONTROL_RE = re.compile(r"[\x00-\x1f\x7f]")


@dataclass
class ExtractedImage:
    xref: int
    first_page: int
    page_index: int
    format: str
    width: int
    height: int
    data: bytes
    pages: list[int] = field(default_factory=list)
    name: str = ""


def read_upload(upload: Optional[UploadFile], max_bytes: int) -> bytes:
    """Read the upload in 1 MiB chunks, enforcing the authoritative byte limit."""
    if upload is None:
        raise errors.empty_file()

    reader = getattr(upload, "file", upload)
    try:
        reader.seek(0)
    except Exception:  # pragma: no cover - non-seekable stream
        pass

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = reader.read(CHUNK_SIZE)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise errors.file_too_large(max_bytes // (1024 * 1024))
        chunks.append(chunk)

    if total == 0:
        raise errors.empty_file()

    return b"".join(chunks)


def open_pdf(data: bytes, config: Settings) -> "fitz.Document":
    """Validate magic bytes, encryption, parseability and page count."""
    if not data.startswith(b"%PDF-"):
        raise errors.not_a_pdf()

    try:
        document = fitz.open(stream=data, filetype="pdf")
    except Exception:
        logger.warning("PyMuPDF could not open the upload", exc_info=True)
        raise errors.pdf_corrupt()

    if document.needs_pass:
        document.close()
        raise errors.pdf_encrypted()

    if document.page_count == 0:
        document.close()
        raise errors.pdf_corrupt()

    if document.page_count > config.max_pages:
        document.close()
        raise errors.too_many_pages(config.max_pages)

    return document


def _safe_extension(raw: Any) -> str:
    ext = str(raw or "").strip().lower()
    return ext if _EXT_RE.match(ext) else "bin"


def _entry_name(raw: str) -> str:
    name = Path(str(raw)).name
    name = _CONTROL_RE.sub("", name)
    name = _UNSAFE_NAME_RE.sub("_", name).strip(" .")
    return name or "image"


def _display_filename(raw: Optional[str]) -> str:
    name = Path(str(raw or "")).name
    name = _CONTROL_RE.sub("", name).strip()
    return name or "document.pdf"


def _collect_images(document: "fitz.Document", max_units: int) -> tuple[list[ExtractedImage], bool]:
    """Extract every embedded image once, keyed by xref, in first-seen order."""
    images: dict[int, ExtractedImage] = {}
    order: list[int] = []
    units = 0
    unit_cap_hit = False

    for page_index in range(document.page_count):
        try:
            page = document.load_page(page_index)
            page_images = page.get_images(full=True)
        except Exception:
            logger.warning("Could not list images on page %s", page_index + 1, exc_info=True)
            continue

        for index, info in enumerate(page_images):
            units += 1
            if units > max_units:
                unit_cap_hit = True
                break

            try:
                xref = int(info[0])
            except (TypeError, ValueError, IndexError):
                continue
            if xref <= 0:
                continue

            existing = images.get(xref)
            if existing is not None:
                if page_index + 1 not in existing.pages:
                    existing.pages.append(page_index + 1)
                continue

            try:
                payload = document.extract_image(xref)
            except Exception:
                logger.warning("Could not extract image xref %s", xref, exc_info=True)
                continue

            data = payload.get("image") or b""
            if not data:
                continue

            ext = _safe_extension(payload.get("ext"))
            record = ExtractedImage(
                xref=xref,
                first_page=page_index + 1,
                page_index=index + 1,
                format=ext,
                width=int(payload.get("width") or 0),
                height=int(payload.get("height") or 0),
                data=bytes(data),
                pages=[page_index + 1],
                name=f"page_{page_index + 1}_img_{index + 1}.{ext}",
            )
            images[xref] = record
            order.append(xref)

        if unit_cap_hit:
            break

    records = [images[xref] for xref in order]
    _de_collide(records)
    return records, unit_cap_hit


def _de_collide(records: Iterable[ExtractedImage]) -> None:
    used: set[str] = set()
    for record in records:
        stem, dot, ext = record.name.rpartition(".")
        if not dot:
            stem, ext = record.name, ""
        candidate = record.name
        counter = 2
        while candidate.lower() in used:
            candidate = f"{stem}_{counter}.{ext}" if dot else f"{stem}_{counter}"
            counter += 1
        record.name = _entry_name(candidate)
        used.add(record.name.lower())


def make_thumbnail(document: "fitz.Document", xref: int) -> Optional[str]:
    """Return a JPEG data URL with the longest edge capped at 400 px."""
    try:
        pixmap = fitz.Pixmap(document, xref)
        if pixmap.alpha:
            pixmap = fitz.Pixmap(pixmap, 0)
        if pixmap.colorspace is None or pixmap.n != 3:
            pixmap = fitz.Pixmap(fitz.csRGB, pixmap)

        longest = max(pixmap.width, pixmap.height)
        if longest > THUMBNAIL_MAX_EDGE:
            scale = THUMBNAIL_MAX_EDGE / float(longest)
            width = max(1, int(round(pixmap.width * scale)))
            height = max(1, int(round(pixmap.height * scale)))
            clip = fitz.IRect(0, 0, pixmap.width, pixmap.height)
            pixmap = fitz.Pixmap(pixmap, width, height, clip)

        data = b""
        for quality in THUMBNAIL_QUALITIES:
            data = pixmap.tobytes("jpeg", jpg_quality=quality)
            if len(data) <= THUMBNAIL_MAX_BYTES:
                break
        if not data:
            return None
        encoded = base64.b64encode(data).decode("ascii")
        return "data:image/jpeg;base64," + encoded
    except Exception:
        logger.warning("Thumbnail decode failed for xref %s", xref, exc_info=True)
        return None


def extract_images(document: "fitz.Document", config: Settings) -> tuple[list[ExtractedImage], bool]:
    return _collect_images(document, config.max_units)


def build_manifest(
    document: "fitz.Document",
    upload: UploadFile,
    byte_count: int,
    config: Settings,
) -> dict[str, Any]:
    records, unit_cap_hit = extract_images(document, config)

    truncated = len(records) > config.max_images or unit_cap_hit
    visible = records[: config.max_images]

    images: list[dict[str, Any]] = []
    preview_failures = 0
    for record in visible:
        thumbnail = make_thumbnail(document, record.xref)
        if thumbnail is None:
            preview_failures += 1
        images.append(
            {
                "id": f"x{record.xref}",
                "name": record.name,
                "format": record.format,
                "pages": sorted(record.pages),
                "width": record.width,
                "height": record.height,
                "bytes": len(record.data),
                "thumbnail": thumbnail,
            }
        )

    warnings: list[str] = []
    if preview_failures:
        suffix = "" if preview_failures == 1 else "s"
        warnings.append(f"Preview unavailable for {preview_failures} image{suffix}.")
    if len(records) > config.max_images:
        warnings.append(f"Showing the first {config.max_images} images.")

    return {
        "source": {
            "filename": _display_filename(upload.filename),
            "bytes": byte_count,
            "pages": document.page_count,
        },
        "images": images,
        "totals": {
            "images": len(images),
            "bytes": sum(image["bytes"] for image in images),
        },
        "warnings": warnings,
        "truncated": truncated,
    }


def select_images(records: list[ExtractedImage], ids: Iterable[str]) -> list[ExtractedImage]:
    requested = {str(item).strip() for item in ids if str(item).strip()}
    if not requested:
        return list(records)
    return [record for record in records if f"x{record.xref}" in requested]


def find_image(records: list[ExtractedImage], image_id: Optional[str]) -> ExtractedImage:
    wanted = str(image_id or "").strip()
    for record in records:
        if f"x{record.xref}" == wanted:
            return record
    raise errors.image_not_found()


def content_type_for(fmt: str) -> str:
    return CONTENT_TYPES.get(fmt.lower(), "application/octet-stream")


def build_zip(records: Iterable[ExtractedImage]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for record in records:
            archive.writestr(record.name, record.data)
    return buffer.getvalue()


def _ascii_fallback(name: str, fallback: str) -> str:
    folded = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    folded = _CONTROL_RE.sub("", folded).replace('"', "").replace("\\", "/").strip()
    return folded or fallback


def content_disposition(filename: str, fallback: str = "download") -> str:
    """RFC 6266 header: quoted ASCII fallback plus RFC 5987 UTF-8 name."""
    safe = _CONTROL_RE.sub("", filename) or fallback
    ascii_name = _ascii_fallback(safe, fallback)
    encoded = quote(safe, safe="")
    return f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{encoded}"


def archive_name(filename: Optional[str]) -> str:
    display = _display_filename(filename)
    stem = Path(display).stem.strip() or "pdf"
    return f"{_entry_name(stem)}_images.zip"
