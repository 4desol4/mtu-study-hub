from .conftest import CLIENT, ADMIN, make_client


def new_post(client, **kw):
    body = {"cat": "general", "title": "Hello", "body": "World", **kw}
    return client.post("/api/posts", json=body)


def test_seed_posts_match_frontend(client):
    r = client.get("/api/posts")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 5
    first = data["items"][0]
    assert first["title"] == "How do you revise for a test in one week?"  # newest first
    assert first["sample"] is True and first["helpful"] == 3
    assert first["replies"][0]["body"].startswith("Try writing out")
    assert isinstance(first["time"], int) and first["time"] > 1_700_000_000_000  # ms epoch like Date.now()


def test_create_post_defaults_and_trimming(client):
    r = new_post(client, title="  Spaced  ", body="  text  ")
    assert r.status_code == 201
    p = r.json()
    assert p["title"] == "Spaced" and p["body"] == "text"
    assert p["author"] == "Anonymous" and p["helpful"] == 0 and p["replies"] == [] and p["sample"] is False


def test_validation_limits(client):
    assert new_post(client, title="   ").status_code == 422
    assert new_post(client, body="").status_code == 422
    assert new_post(client, title="x" * 121).status_code == 422
    assert new_post(client, body="x" * 1001).status_code == 422
    assert new_post(client, author="x" * 31).status_code == 422
    assert new_post(client, cat="nope").status_code == 422
    assert new_post(client, cat="events", eventDate="12/12/2026").status_code == 422
    assert new_post(client, title="x" * 120, body="y" * 1000, author="z" * 30).status_code == 201


def test_event_date_only_kept_for_events(client):
    assert new_post(client, cat="events", eventDate="2026-12-12").json()["eventDate"] == "2026-12-12"
    assert new_post(client, cat="general", eventDate="2026-12-12").json()["eventDate"] == ""
    assert new_post(client, cat="events", eventDate="").json()["eventDate"] == ""


def test_script_tags_are_stored_as_plain_text(client):
    p = new_post(client, title="<script>alert(1)</script>", body="<img src=x onerror=alert(1)>").json()
    assert p["title"] == "<script>alert(1)</script>"  # API returns data; the frontend must use textContent


def test_filter_category_search_sort(client):
    assert client.get("/api/posts?cat=events").json()["total"] == 1
    assert client.get("/api/posts?cat=all").json()["total"] == 5
    assert client.get("/api/posts?cat=bogus").status_code == 422
    r = client.get("/api/posts?q=hackathon").json()
    assert r["total"] == 1 and r["items"][0]["cat"] == "events"
    assert client.get("/api/posts?q=CS50").json()["total"] == 1  # case-insensitive
    assert client.get("/api/posts?q=100%25").json()["total"] == 0  # '%' is literal, not a wildcard
    helpful = [p["helpful"] for p in client.get("/api/posts?sort=helpful").json()["items"]]
    assert helpful == sorted(helpful, reverse=True)
    top = client.get("/api/posts?sort=replies").json()["items"][0]
    assert top["replyCount"] == 1
    assert client.get("/api/posts?sort=bogus").status_code == 422


def test_pagination(client):
    r = client.get("/api/posts?limit=2&offset=0").json()
    assert len(r["items"]) == 2 and r["total"] == 5
    r2 = client.get("/api/posts?limit=2&offset=4").json()
    assert len(r2["items"]) == 1
    assert client.get("/api/posts?limit=1000").status_code == 422


def test_categories_with_counts(client):
    r = client.get("/api/discussion/categories").json()
    assert r["total"] == 5
    assert [c["id"] for c in r["categories"]] == ["online-courses", "exams", "past-questions", "general", "events"]
    assert all(c["count"] == 1 for c in r["categories"])
    new_post(client, cat="exams")
    assert {c["id"]: c["count"] for c in client.get("/api/discussion/categories").json()["categories"]}["exams"] == 2


def test_replies(client):
    pid = new_post(client).json()["id"]
    r = client.post(f"/api/posts/{pid}/replies", json={"body": "  nice  ", "author": "Ada"})
    assert r.status_code == 201 and r.json()["body"] == "nice" and r.json()["author"] == "Ada"
    client.post(f"/api/posts/{pid}/replies", json={"body": "second"})
    p = client.get(f"/api/posts/{pid}").json()
    assert p["replyCount"] == 2 and [x["body"] for x in p["replies"]] == ["nice", "second"]
    assert p["replies"][1]["author"] == "Anonymous"
    assert client.post(f"/api/posts/{pid}/replies", json={"body": "x" * 601}).status_code == 422
    assert client.post(f"/api/posts/{pid}/replies", json={"body": "  "}).status_code == 422
    assert client.post("/api/posts/9999/replies", json={"body": "hi"}).status_code == 404


def test_helpful_is_one_per_client_and_reversible(client):
    pid = new_post(client).json()["id"]
    url = f"/api/posts/{pid}/helpful"
    assert client.put(url).status_code == 400  # needs X-Client-Id
    assert client.put(url, headers={"X-Client-Id": "short"}).status_code == 400

    assert client.put(url, headers=CLIENT).json() == {"helpful": 1, "likedByMe": True}
    assert client.put(url, headers=CLIENT).json() == {"helpful": 1, "likedByMe": True}  # no double count
    other = {"X-Client-Id": "client-bbbbbbbb"}
    assert client.put(url, headers=other).json()["helpful"] == 2

    assert client.get(f"/api/posts/{pid}", headers=CLIENT).json()["likedByMe"] is True
    assert client.get(f"/api/posts/{pid}").json()["likedByMe"] is False
    listed = [p for p in client.get("/api/posts", headers=CLIENT).json()["items"] if p["id"] == pid][0]
    assert listed["likedByMe"] is True

    assert client.delete(url, headers=CLIENT).json() == {"helpful": 1, "likedByMe": False}
    assert client.delete(url, headers=CLIENT).json() == {"helpful": 1, "likedByMe": False}  # no going negative
    assert client.put("/api/posts/9999/helpful", headers=CLIENT).status_code == 404


def test_helpful_cannot_drop_seed_count_without_own_vote(client):
    seed = client.get("/api/posts?sort=helpful").json()["items"][0]  # helpful = 5
    r = client.delete(f"/api/posts/{seed['id']}/helpful", headers=CLIENT)
    assert r.json()["helpful"] == seed["helpful"]


def test_unknown_fields_rejected(client):
    assert new_post(client, admin=True).status_code == 422


def test_rate_limit(tmp_path):
    with make_client(tmp_path) as c:
        c.app.state.settings.rate_limit_writes_per_min = 3
        codes = [new_post(c).status_code for _ in range(5)]
        assert codes == [201, 201, 201, 429, 429]
        assert c.get("/api/posts").status_code == 200  # reads are never limited


def test_admin_moderation(client):
    pid = new_post(client).json()["id"]
    rid = client.post(f"/api/posts/{pid}/replies", json={"body": "spam"}).json()["id"]

    assert client.delete(f"/api/admin/replies/{rid}").status_code == 401           # no key
    assert client.delete(f"/api/admin/replies/{rid}", headers={"X-Admin-Key": "wrong"}).status_code == 401
    assert client.delete(f"/api/admin/replies/{rid}", headers=ADMIN).status_code == 204
    assert client.get(f"/api/posts/{pid}").json()["replyCount"] == 0
    assert client.delete(f"/api/admin/posts/{pid}", headers=ADMIN).status_code == 204
    assert client.get(f"/api/posts/{pid}").status_code == 404
    assert client.delete(f"/api/admin/posts/{pid}", headers=ADMIN).status_code == 404


def test_admin_disabled_when_no_key_configured(tmp_path):
    with make_client(tmp_path) as c:
        c.app.state.settings.admin_key = ""
        assert c.delete("/api/admin/posts/1", headers={"X-Admin-Key": ""}).status_code == 503
        assert c.delete("/api/admin/posts/1", headers=ADMIN).status_code == 503


def test_samples_hidden_when_disabled(clean_client):
    assert clean_client.get("/api/posts").json()["total"] == 0
    assert clean_client.get("/api/discussion/categories").json()["total"] == 0
