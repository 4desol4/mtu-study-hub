import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

ADMIN_KEY = "test-admin-key-123"
CLIENT = {"X-Client-Id": "client-aaaaaaaa"}
ADMIN = {"X-Admin-Key": ADMIN_KEY}


def make_client(tmp_path, **overrides) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        upload_dir=tmp_path / "uploads",
        admin_key=ADMIN_KEY,
        show_samples=True,
        rate_limit_writes_per_min=0,
        max_upload_mb=1,
        **overrides,
    )
    return TestClient(create_app(settings))


@pytest.fixture
def client(tmp_path):
    with make_client(tmp_path) as c:  # `with` runs startup (create tables + seed)
        yield c


@pytest.fixture
def clean_client(tmp_path):
    """No sample data."""
    with make_client(tmp_path, ) as c:
        c.app.state.settings.show_samples = False
        yield c


def pdf_bytes(extra: int = 0) -> bytes:
    return b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n" + b"0" * extra


PQ_FORM = {
    "level": "200", "college": "CBAS", "department": "Computer Science",
    "program": "B.Sc. Computer Science", "code": "csc203", "title": "Operating Systems",
    "session": "2023/2024", "semester": "First",
}
