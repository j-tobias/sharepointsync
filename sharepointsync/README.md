# SharePointSync

Syncs PDF documents from SharePoint pages to [OpenWebUI](https://openwebui.com) knowledge bases.

SharePoint is accessed via an [n8n](https://n8n.io) webhook — no direct Microsoft Graph credentials are needed in this app.

---

## Prerequisites

- Docker + Docker Compose  
  **or** Python 3.13+ with [uv](https://docs.astral.sh/uv/) and Node.js 20+

- A running OpenWebUI instance with an API key
- An n8n instance with the SharePoint webhook configured (see [n8n Webhook](#n8n-webhook) below)

---

## Quick start (Docker)

```bash
git clone <repo-url>
cd sharepointsync
docker compose up --build
```

| Service  | URL                    |
|----------|------------------------|
| Frontend | http://localhost:3000  |
| Backend  | http://localhost:8020  |

Open http://localhost:3000 and log in with **admin / admin**.

Go to **Settings** and fill in your credentials before creating any sync relations.

---

## First-time configuration

### 1. Settings → OpenWebUI

| Field    | Example                        |
|----------|--------------------------------|
| Base URL | `http://owui.internal:3000`    |
| API Key  | `sk-...` (from OWUI → Account) |

### 2. Settings → n8n Webhook

| Field       | Example                                          |
|-------------|--------------------------------------------------|
| Webhook URL | `https://n8n.example.com/webhook/sharepoint`     |
| Username    | Basic-auth username configured in the n8n node  |
| Password    | Basic-auth password configured in the n8n node  |

### 3. Settings → App Authentication

Change the default `admin` / `admin` credentials to something secure.

### 4. Relations → New

1. Enter a name for the relation.
2. Paste the SharePoint **Site ID** (visible in the SharePoint URL or via the n8n workflow).
3. Select the target OpenWebUI knowledge base from the dropdown.
4. Click **Test connection** — both indicators must be green before saving.
5. Set a sync interval (default: 60 minutes) and click **Save**.

The relation starts syncing immediately on the next scheduler tick. You can also click **Sync now** at any time.

---

## n8n Webhook

The backend calls a single n8n POST endpoint with Basic Auth. Two commands are used:

**Discover files**
```json
{ "Command": "get-items", "SiteID": "<sharepoint-site-id>" }
```
Returns an array of document metadata (id, eTag, webUrl, lastModifiedDateTime, …).

**Download a file**
```json
{ "Command": "get-file", "SiteID": "<site-id>", "FileID": "<file-id>" }
```
Returns the raw binary content of the file.

Your n8n workflow must implement both commands behind a single Webhook node with Basic Auth enabled.

---

## Sync behaviour

| Scenario                                | Action                                              |
|-----------------------------------------|-----------------------------------------------------|
| File is new in SharePoint               | Download → upload to OWUI KB → record in DB         |
| File changed in SharePoint (eTag diff)  | Remove old from OWUI KB → re-upload → update DB     |
| File deleted from SharePoint            | Remove from OWUI KB → mark excluded in DB           |
| File manually excluded in the UI        | Always skipped in future syncs (reversible)         |

Sync errors for individual files are logged and reported in the sync result but do not abort the overall sync.

---

## Local development

### Backend

```bash
uv sync
uv run python main.py
# API available at http://localhost:8020
# Auto-creates data/sharepointsync.db on first run
# Default credentials: admin / admin
```

### Frontend

```bash
cd webapp
npm install
npm run dev
# UI available at http://localhost:3000
# Proxies /api/* to http://localhost:8020
```

### Useful commands

```bash
# Run backend
uv run python main.py

# Build frontend for production
cd webapp && npm run build

# Type-check frontend
cd webapp && npx tsc --noEmit
```

---

## Project structure

```
sharepointsync/
├── Dockerfile                  # Backend image
├── docker-compose.yml
├── main.py                     # Entry point
├── sharepointsync/
│   ├── settings.py             # Pydantic settings (port, db_path)
│   ├── models.py               # Pydantic models
│   ├── store.py                # SQLite CRUD (aiosqlite)
│   ├── n8n_client.py           # n8n / SharePoint API client
│   ├── owui_client.py          # OpenWebUI API client
│   ├── sync_engine.py          # Core sync logic
│   ├── scheduler.py            # APScheduler background sync
│   └── api/
│       ├── app.py              # FastAPI factory + lifespan
│       ├── auth.py             # Bearer token auth
│       └── routes/
│           ├── auth.py         # POST /api/auth/login|logout
│           ├── config.py       # GET|PUT /api/config
│           ├── owui.py         # GET /api/owui/knowledge-bases, POST /api/probe
│           ├── relations.py    # CRUD /api/relations + manual sync
│           └── files.py        # Files per relation + exclude toggle
└── webapp/                     # Next.js 15 frontend
    ├── Dockerfile
    └── src/
        ├── app/
        │   ├── login/          # Login page
        │   ├── relations/      # Overview + [id] detail
        │   └── settings/       # Credentials config
        ├── components/
        │   ├── RelationModal.tsx
        │   └── layout/Header.tsx
        ├── hooks/
        └── lib/
            ├── api.ts          # Typed API client
            └── types.ts        # TypeScript interfaces
```

---

## Environment variables

The backend reads the following optional environment variables (or a `.env` file):

| Variable  | Default                      | Description           |
|-----------|------------------------------|-----------------------|
| `DB_PATH` | `./data/sharepointsync.db`   | SQLite database path  |
| `HOST`    | `0.0.0.0`                    | Bind address          |
| `PORT`    | `8020`                       | Bind port             |

All credentials (OWUI, n8n, app password) are stored in the database and managed through the Settings UI.
