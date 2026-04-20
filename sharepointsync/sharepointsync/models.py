from __future__ import annotations

from pydantic import BaseModel, ConfigDict


# ── Persisted models ──────────────────────────────────────────────────────────

class SyncRelation(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    sharepoint_site_id: str
    owui_kb_id: str
    owui_kb_name: str
    enabled: bool = True
    sync_interval_minutes: int = 60
    last_synced_at: str | None = None
    created_at: str | None = None


class SyncFile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    relation_id: str
    sharepoint_file_id: str
    sharepoint_etag: str
    filename: str
    web_url: str
    owui_file_id: str | None = None
    sharepoint_last_modified: str
    last_synced_at: str | None = None
    excluded: bool = False
    created_at: str | None = None


# ── API request/response ──────────────────────────────────────────────────────

class RelationCreate(BaseModel):
    name: str
    sharepoint_site_id: str
    owui_kb_id: str
    owui_kb_name: str
    enabled: bool = True
    sync_interval_minutes: int = 60


class RelationUpdate(BaseModel):
    name: str | None = None
    sharepoint_site_id: str | None = None
    owui_kb_id: str | None = None
    owui_kb_name: str | None = None
    enabled: bool | None = None
    sync_interval_minutes: int | None = None


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    token: str


class ConfigUpdate(BaseModel):
    owui_base_url: str | None = None
    owui_api_key: str | None = None
    n8n_base_url: str | None = None
    n8n_username: str | None = None
    n8n_password: str | None = None
    app_username: str | None = None
    new_password: str | None = None


class ConfigResponse(BaseModel):
    owui_base_url: str
    owui_api_key: str
    n8n_base_url: str
    n8n_username: str
    n8n_password: str
    app_username: str


class ProbeRequest(BaseModel):
    sharepoint_site_id: str
    owui_kb_id: str


class ProbeResponse(BaseModel):
    sharepoint_ok: bool
    owui_kb_ok: bool
    sharepoint_error: str | None = None
    owui_kb_error: str | None = None


class OWUIKnowledgeBase(BaseModel):
    id: str
    name: str
    description: str | None = None


class ExcludeUpdate(BaseModel):
    excluded: bool


class SyncResult(BaseModel):
    uploaded: int = 0
    updated: int = 0
    removed: int = 0
    skipped: int = 0
    errors: list[str] = []
