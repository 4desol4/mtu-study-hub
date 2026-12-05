# MTU Study Hub

Study Hub combines past questions, learning resources, student discussions and browser-based accounts
for MTU students. The FastAPI + SQLAlchemy backend serves the website and API together. Discussion,
resource and question data is stored by the backend; accounts and saved items are currently kept in the
browser on each device, not in a server-side account system.

## Run it on Windows

Open PowerShell in the project root (the folder containing this README), then run:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
notepad backend\.env
```

In `backend\.env`, set a private random value for `ADMIN_KEY` if you want to use admin endpoints. Set
`FRONTEND_DIR=.` so the server can serve the website from the project root. Save the file, then start:

```powershell
.\.venv\Scripts\python.exe -m uvicorn --app-dir backend --env-file backend\.env --reload app.main:app
```

Open http://localhost:8000. No activation step is required. If PowerShell says `py` is not recognized,
install Python 3 and reopen PowerShell before continuing.

If you already have `backend\.env`, do not overwrite it. Keep it private; it may contain your admin key
and is excluded from Git. A `.env` left in the repository root by the old layout is not loaded by this
command; copy any settings you still need into `backend\.env` without committing them.

On macOS/Linux, from the project root:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
if [ ! -f backend/.env ]; then cp backend/.env.example backend/.env; fi
# Set FRONTEND_DIR=. in backend/.env for this command run from the project root.
.venv/bin/python -m uvicorn --app-dir backend --env-file backend/.env --reload app.main:app
```

- Interactive docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health
- Run tests on Windows: `.\.venv\Scripts\python.exe -m pytest -q backend\tests`
- Run tests on macOS/Linux: `.venv/bin/python -m pytest -q backend/tests`
- The database tables are created on first start. Sample content is seeded when `SHOW_SAMPLES=true`.

Stop the local server with `Ctrl+C`. By default, SQLite and uploaded files are stored under `backend/`.
Back them up if you need to keep local data.

## Deploy on Render

The simplest deployment is one Render web service serving the frontend and API together. This keeps
`api.js` on the same origin, so you do not need a separate frontend host or custom `API_URL`.

### 1. Push the project to GitHub

Commit and push the project to a GitHub repository. Do not commit `.env`, credentials, or real student uploads.

### 2. Create persistent data storage

Create a Render PostgreSQL database and a persistent disk for the web service. Use the database's **internal**
connection URL when the database and service are in the same Render region. This app uses psycopg 3, so set
the URL scheme to `postgresql+psycopg://` (replace the scheme in Render's URL if it is `postgresql://`).

Mount the disk at `/var/data`. Set `UPLOAD_DIR` to `/var/data/uploads`; the app creates that directory on startup.
The disk keeps uploaded PDFs between deploys. A Render service without persistent storage can lose local files
when it restarts, so do not use its temporary filesystem for uploads or a SQLite production database.

### 3. Create and configure the web service

In Render, choose **New > Web Service**, connect the GitHub repository, and set **Root Directory** to
`backend`. Configure:

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn --host 0.0.0.0 --port $PORT app.main:app` |

Add these environment variables in the service's **Environment** settings:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Render internal PostgreSQL URL, using the `postgresql+psycopg://` scheme |
| `ADMIN_KEY` | A long private random value; generate one locally with `py -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `CORS_ORIGINS` | Your deployed site origin, e.g. `https://your-service.onrender.com` (no trailing slash) |
| `FRONTEND_DIR` | `..` |
| `UPLOAD_DIR` | `/var/data/uploads` |
| `SHOW_SAMPLES` | `false` for a production site, or `true` to include example content |
| `MAX_UPLOAD_MB` | `10` |
| `RATE_LIMIT_WRITES_PER_MIN` | `10` |

Do not put the generated admin key in Git or share it publicly. Keep the web service and database in the same
region, then deploy. The configured start command binds to Render's port and exposes the app to the internet.

### 4. Check the deployment

Open `https://your-service.onrender.com/api/health`; it should return `{"status":"ok"}`. Then visit the service
root to check the site and `/docs` to check the API documentation. Upload a test PDF and verify that it remains
available after a new deploy.

This app's rate limiter is held in process memory, so start with one web-service instance. If you later scale to
multiple instances, move rate limiting to a shared service and ensure uploaded files use shared persistent storage.

For another hosting provider, use the same commands and environment variables. Make sure its filesystem is
persistent for `UPLOAD_DIR`, or replace local upload storage with a persistent object-storage service.

## API

| Method & path | What it does |
|---|---|
| `GET /api/catalog` | levels, semesters, colleges > departments > programs (for the dropdowns) |
| `GET /api/past-questions` | approved papers. Filters: `level, college, department, program, q, limit, offset` |
| `POST /api/past-questions` | student upload (multipart form + `file`, PDF only). Saved as **pending** |
| `GET /api/past-questions/{id}/file` | the PDF (approved papers only) |
| `GET /api/discussion/categories` | categories with post counts |
| `GET /api/posts` | filters: `cat, q, sort=new\|helpful\|replies, limit, offset`. Includes replies |
| `POST /api/posts` | `{cat, title, body, author?, eventDate?}` |
| `GET /api/posts/{id}` | one post |
| `POST /api/posts/{id}/replies` | `{body, author?}` |
| `PUT / DELETE /api/posts/{id}/helpful` | mark / unmark helpful. Needs `X-Client-Id` header |
| `GET /api/resources/courses?college=` | online courses (`college` also returns the "All" ones) |
| `GET /api/resources/textbooks`, `/topics`, `/sites?topic=` | the other lists on courses.html and learn.html |

Admin (header `X-Admin-Key: <ADMIN_KEY>`): `GET /api/admin/past-questions?status=pending|approved|all`,
`POST /api/admin/past-questions` (add a paper by link), `POST /api/admin/past-questions/{id}/approve`,
`DELETE /api/admin/past-questions/{id}`, `DELETE /api/admin/posts/{id}`, `DELETE /api/admin/replies/{id}`.

List endpoints return `{items, total, limit, offset}`. Errors are `{"detail": ...}` with a proper status code
(422 bad input, 404, 413 file too big, 415 not a PDF, 429 rate limited).

## How the frontend is connected

The pages talk to this API through `api.js` (one small file every page loads first):

| Page | Script | Uses |
|---|---|---|
| discussion.html | discussion.js | `/api/discussion/categories`, `/api/posts`, replies, helpful |
| past-questions.html | past-questions.js | `/api/catalog`, `/api/past-questions` (list and upload) |
| courses.html, learn.html | resources.js | `/api/resources/*` |

- Served from this project (`FRONTEND_DIR=.`, then open http://localhost:8000): nothing else to configure.
- Pages opened on another localhost port (VS Code Live Server on :5500): `api.js` assumes the API is on port 8000 of the
  same machine. That origin is already in the default `CORS_ORIGINS`.
- Site hosted elsewhere (GitHub Pages, Netlify): set `API_URL` at the top of `api.js` to the API address and add the site's
  address to `CORS_ORIGINS`.
- Double-clicking the `.html` files does not work (browsers block it), and the page says so.

The lists that used to be in `data.js` and `resources.js` now live in `backend/app/seed_data/*.json`. Edit those to change colleges,
departments, programs, courses or sites, then restart the server.
Keep using `textContent` (never `innerHTML`) for everything the API returns: the API stores text exactly as typed.

## Security notes

- **Uploads:** PDF only, checked by file content (`%PDF-`), not file name. Size-capped (`MAX_UPLOAD_MB`), stored
  under a random name, served with `nosniff` and a sandboxing CSP. Student uploads stay hidden until an admin approves them.
- **Links:** admin-added `url` values must be `http(s)://`. The frontend does `a.href = url`, so a `javascript:` link would otherwise run code.
- **Admin:** one shared key, compared in constant time; if `ADMIN_KEY` is empty, admin routes return 503 (no default key).
- **Abuse:** per-IP write rate limit (in memory, so per process: use a proxy/Redis limit if you run several workers).
  Behind a reverse proxy run `uvicorn --proxy-headers --forwarded-allow-ips=<proxy ip>` so the real client IP is seen.
  Also set a body-size limit at the proxy (e.g. nginx `client_max_body_size 12m`).
- **CORS:** only the origins in `CORS_ORIGINS` may call the API from a browser.
- **Static site:** `FRONTEND_DIR` only serves top-level pages, styles, scripts and images, never sub-folders or dotfiles,
  so `backend/.env`, the database and uploads cannot be downloaded even though `backend/` sits inside the site folder.

## Known limits (good next steps)

- Accounts and saved items are currently stored in browser `localStorage`; they do not sync across devices and are not
  server-side authentication. Do not rely on them for protecting data or API access. See `ACCOUNTS-FOR-BACKEND.md`
  for the server-side account work still needed.
- Discussion author names are free text and anyone can post as anyone. "Helpful" is deduplicated by a random browser id,
  which is fine against casual double-clicking but not against a determined person.
- Posts can only be removed by an admin. SQLite is fine for a student project; switch `DATABASE_URL` to Postgres for real traffic.
