from pathlib import Path
import re
import uuid


SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str) -> str:
    """Return a clean display filename without directory components."""
    base = Path(filename or "untitled").name
    cleaned = SAFE_NAME_RE.sub("_", base).strip("._")
    return cleaned or "untitled"


def derive_title_from_filename(filename: str) -> str:
    """Create a human-readable title from an uploaded filename."""
    stem = Path(filename or "Untitled Material").stem
    readable = re.sub(r"[_\-]+", " ", stem).strip()
    return readable or "Untitled Material"


def build_stored_filename(extension: str) -> str:
    """Generate a non-guessable UUID filename for safe disk storage."""
    clean_ext = extension.lower() if extension.startswith(".") else f".{extension.lower()}"
    return f"{uuid.uuid4().hex}{clean_ext}"


def resolve_safe_path(base_dir: Path, stored_filename: str) -> Path:
    """Resolve a stored filename strictly within base_dir to prevent path traversal."""
    candidate = (base_dir / Path(stored_filename).name).resolve()
    base_resolved = base_dir.resolve()
    if base_resolved not in candidate.parents and candidate != base_resolved:
        raise ValueError("Invalid storage path.")
    return candidate


def validate_pdf_magic_bytes(header: bytes) -> bool:
    """Verify that the uploaded bytes start with a valid PDF header signature."""
    return header.lstrip(b"\xef\xbb\xbf\r\n\t ").startswith(b"%PDF-")


def validate_media_magic_bytes(header: bytes, extension: str) -> bool:
    """Verify basic container signatures for supported audio and video uploads."""
    ext = extension.lower()
    if len(header) < 4:
        return False

    if ext == ".wav":
        return header.startswith(b"RIFF") and b"WAVE" in header[:16]
    if ext == ".ogg":
        return header.startswith(b"OggS")
    if ext == ".webm":
        return header.startswith(b"\x1a\x45\xdf\xa3")
    if ext in {".mp4", ".m4a", ".mov"}:
        return b"ftyp" in header[:32] or header.startswith(b"\x00\x00\x00")
    if ext == ".mp3":
        if header.startswith(b"ID3"):
            return True
        # MPEG audio frame sync (11 set bits)
        return header[0] == 0xFF and (header[1] & 0xE0) == 0xE0
    return False
