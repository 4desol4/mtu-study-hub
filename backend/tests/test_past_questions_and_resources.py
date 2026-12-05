import io

from .conftest import ADMIN, PQ_FORM, pdf_bytes


def upload(client, data=None, content=None, name="paper.pdf", ctype="application/pdf"):
    return client.post("/api/past-questions", data=data or PQ_FORM,
                       files={"file": (name, io.BytesIO(content if content is not None else pdf_bytes()), ctype)})


def test_catalog_matches_frontend(client):
    c = client.get("/api/catalog").json()
    assert c["levels"] == ["100", "200", "300", "400", "500"]
    assert [x["code"] for x in c["colleges"]] == ["CBAS", "CHMS", "CAHS"]
    cbas = c["colleges"][0]
    assert cbas["departments"]["Cyber Security"] == ["B.Sc. Cyber Security"]


def test_sample_past_questions_sorted_and_shaped(client):
    r = client.get("/api/past-questions").json()
    assert r["total"] == 4
    assert [p["code"] for p in r["items"]] == ["ACC 101", "CSC 201", "CSC 202", "NSC 301"]  # level, then code
    p = r["items"][1]
    assert p == {"id": p["id"], "level": "200", "college": "CBAS", "department": "Computer Science",
                 "program": "B.Sc. Computer Science", "code": "CSC 201", "title": "Data Structures",
                 "session": "2023/2024", "semester": "First", "url": "", "sample": True, "status": None}


def test_filters_and_search(client):
    g = lambda qs: client.get("/api/past-questions?" + qs).json()["total"]  # noqa: E731
    assert g("level=200") == 2
    assert g("college=CHMS") == 1
    assert g("college=CBAS&department=Computer%20Science&program=B.Sc.%20Computer%20Science") == 2
    assert g("level=100&college=CBAS") == 0
    assert g("q=csc 201") == 1
    assert g("q=architecture") == 1
    assert g("q=%25") == 0


def test_upload_is_pending_until_approved(client):
    r = upload(client)
    assert r.status_code == 201, r.text
    pq = r.json()
    assert pq["status"] == "pending" and pq["code"] == "CSC 203" and pq["sample"] is False  # code normalised

    assert client.get("/api/past-questions?q=operating").json()["total"] == 0       # hidden
    assert client.get(f"/api/past-questions/{pq['id']}/file").status_code == 404    # file hidden too

    assert client.post(f"/api/admin/past-questions/{pq['id']}/approve").status_code == 401
    pending = client.get("/api/admin/past-questions?status=pending", headers=ADMIN).json()
    assert pending["total"] == 1
    assert client.post(f"/api/admin/past-questions/{pq['id']}/approve", headers=ADMIN).status_code == 200

    listed = client.get("/api/past-questions?q=operating").json()["items"][0]
    assert listed["url"].endswith(f"/api/past-questions/{pq['id']}/file")
    f = client.get(listed["url"])
    assert f.status_code == 200
    assert f.headers["content-type"] == "application/pdf"
    assert f.headers["x-content-type-options"] == "nosniff"
    assert "inline" in f.headers["content-disposition"] and "CSC203-2023-2024.pdf" in f.headers["content-disposition"]
    assert f.content.startswith(b"%PDF-")


def test_upload_rejects_non_pdf_even_if_named_pdf(client):
    r = upload(client, content=b"<html><script>alert(1)</script></html>", name="evil.pdf")
    assert r.status_code == 415
    assert client.get("/api/admin/past-questions?status=all", headers=ADMIN).json()["total"] == 4  # only samples
    assert list((client.app.state.settings.upload_dir).glob("*")) == []  # nothing left on disk


def test_upload_size_limit_and_cleanup(client):
    r = upload(client, content=pdf_bytes(2 * 1024 * 1024))  # limit is 1 MB in tests
    assert r.status_code == 413
    assert list(client.app.state.settings.upload_dir.glob("*")) == []


def test_upload_validation(client):
    bad = lambda **kw: upload(client, data={**PQ_FORM, **kw})  # noqa: E731
    assert bad(level="900").status_code == 422
    assert bad(semester="Third").status_code == 422
    assert bad(session="2023/2025").status_code == 422
    assert bad(session="2023-2024").status_code == 422
    assert bad(code="../../etc").status_code == 422
    assert bad(title=" ").status_code == 422
    assert bad(department="Basket Weaving").status_code == 422                     # not in catalog
    assert bad(program="B.Sc. Accounting").status_code == 422                       # wrong dept
    assert bad(college="XXXX").status_code == 422
    assert client.post("/api/past-questions", data=PQ_FORM).status_code == 422      # no file


def test_upload_filename_never_used_on_disk(client):
    r = upload(client, name="../../../etc/passwd.pdf")
    assert r.status_code == 201
    names = [p.name for p in client.app.state.settings.upload_dir.glob("*")]
    assert len(names) == 1 and names[0].endswith(".pdf") and "passwd" not in names[0]


def test_admin_create_url_must_be_http(client):
    body = {**PQ_FORM, "url": "https://example.com/csc203.pdf"}
    r = client.post("/api/admin/past-questions", json=body, headers=ADMIN)
    assert r.status_code == 201 and r.json()["url"] == "https://example.com/csc203.pdf"
    assert client.get("/api/past-questions?q=operating").json()["items"][0]["url"] == "https://example.com/csc203.pdf"

    for evil in ("javascript:alert(1)", "data:text/html,<script>1</script>", "//evil.com", "papers/x.pdf"):
        assert client.post("/api/admin/past-questions", json={**PQ_FORM, "url": evil},
                           headers=ADMIN).status_code == 422, evil
    assert client.post("/api/admin/past-questions", json=body).status_code == 401
    assert client.post("/api/admin/past-questions", json={**PQ_FORM, "url": ""}, headers=ADMIN).status_code == 201


def test_admin_delete_removes_file(client):
    pid = upload(client).json()["id"]
    assert len(list(client.app.state.settings.upload_dir.glob("*.pdf"))) == 1
    assert client.delete(f"/api/admin/past-questions/{pid}", headers=ADMIN).status_code == 204
    assert list(client.app.state.settings.upload_dir.glob("*.pdf")) == []
    assert client.delete(f"/api/admin/past-questions/{pid}", headers=ADMIN).status_code == 404


def test_samples_hidden_when_disabled(clean_client):
    assert clean_client.get("/api/past-questions").json()["total"] == 0


def test_resources_match_frontend(client):
    assert client.get("/api/resources/courses").json()["total"] == 15
    assert client.get("/api/resources/textbooks").json()["total"] == 6
    assert client.get("/api/resources/topics").json()["total"] == 6
    assert client.get("/api/resources/sites").json()["total"] == 18


def test_resource_filters(client):
    chms = client.get("/api/resources/courses?college=CHMS").json()["items"]
    assert {c["college"] for c in chms} == {"CHMS", "All"} and len(chms) == 6   # 4 CHMS + 2 'All'
    assert client.get("/api/resources/courses?college=ZZZ").status_code == 422
    study = client.get("/api/resources/sites?topic=study").json()["items"]
    assert len(study) == 4 and all(s["topic"] == "study" for s in study)
    assert client.get("/api/resources/sites?topic=nope").status_code == 422


def test_health_cors_and_headers(client):
    r = client.get("/api/health", headers={"Origin": "http://localhost:5500"})
    assert r.json() == {"status": "ok"}
    assert r.headers["access-control-allow-origin"] == "http://localhost:5500"
    assert r.headers["x-content-type-options"] == "nosniff"
    evil = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in evil.headers


def test_frontend_mount_never_exposes_backend_files(tmp_path):
    """FRONTEND_DIR=.. contains the backend folder itself: its secrets must not be downloadable."""
    from fastapi.testclient import TestClient
    from app.config import Settings
    from app.main import create_app

    site = tmp_path / "site"
    (site / "backend" / "app").mkdir(parents=True)
    (site / "index.html").write_text("<h1>home</h1>")
    (site / "style.css").write_text("body{}")
    (site / "study-illustration.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    (site / "notes.txt").write_text("not a site file")
    (site / ".env").write_text("ADMIN_KEY=secret")
    (site / "backend" / ".env").write_text("ADMIN_KEY=secret")
    (site / "backend" / "studyhub.db").write_text("db")
    (site / "backend" / "app" / "main.py").write_text("code")

    s = Settings(database_url=f"sqlite:///{tmp_path / 't.db'}", upload_dir=tmp_path / "up",
                 frontend_dir=str(site), admin_key="k", rate_limit_writes_per_min=0)
    with TestClient(create_app(s)) as c:
        assert c.get("/").status_code == 200 and "home" in c.get("/").text
        assert c.get("/index.html").status_code == 200
        assert c.get("/style.css").status_code == 200
        image = c.get("/study-illustration.svg")
        assert image.status_code == 200 and image.headers["content-type"] == "image/svg+xml"
        for bad in ("/backend/.env", "/backend/studyhub.db", "/backend/app/main.py", "/.env",
                    "/notes.txt", "/backend/", "/backend", "/%2e%2e/etc/passwd", "/backend%2f.env",
                    "/..%2fbackend/.env"):
            assert c.get(bad).status_code in (404, 307), bad
            assert "secret" not in c.get(bad).text, bad
        assert c.get("/api/health").status_code == 200   # the API still wins over the site
