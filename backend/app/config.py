"""Settings, read from environment variables (see .env.example)."""
import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str = "") -> list[str]:
    return [x.strip() for x in os.environ.get(name, default).split(",") if x.strip()]


@dataclass
class Settings:
    # SQLite by default. For Postgres use e.g. postgresql+psycopg://user:pass@host/db
    database_url: str = field(default_factory=lambda: os.environ.get(
        "DATABASE_URL", f"sqlite:///{BASE_DIR / 'studyhub.db'}"))

    # Admin API key for moderation endpoints. If empty, admin endpoints are disabled.
    admin_key: str = field(default_factory=lambda: os.environ.get("ADMIN_KEY", ""))

    # Origins allowed to call the API from a browser (the site that hosts the frontend).
    cors_origins: list[str] = field(default_factory=lambda: _list(
        "CORS_ORIGINS", "http://localhost:5500,http://127.0.0.1:5500,http://localhost:8000"))

    # Mirrors HUB.SHOW_SAMPLES in data.js: seed and show the "Sample" posts/papers.
    show_samples: bool = field(default_factory=lambda: _bool("SHOW_SAMPLES", True))

    # Where uploaded past-question files are stored.
    upload_dir: Path = field(default_factory=lambda: Path(os.environ.get(
        "UPLOAD_DIR", str(BASE_DIR / "uploads"))))
    max_upload_mb: int = field(default_factory=lambda: int(os.environ.get("MAX_UPLOAD_MB", "10")))

    # If set, the API also serves the static frontend from this folder at "/".
    frontend_dir: str = field(default_factory=lambda: os.environ.get("FRONTEND_DIR", ""))

    # Rate limiting (per client IP, per minute). 0 disables.
    rate_limit_writes_per_min: int = field(default_factory=lambda: int(os.environ.get(
        "RATE_LIMIT_WRITES_PER_MIN", "10")))

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


def get_settings() -> Settings:
    return Settings()
