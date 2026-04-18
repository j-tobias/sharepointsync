from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


def make_item_id(source_id: str, dedup_key: str) -> str:
    return hashlib.sha256(f"{source_id}:{dedup_key}".encode()).hexdigest()[:32]


# ── Raw intermediate (engines → collector) ───────────────────────────────────

@dataclass
class RawItem:
    source_id: str
    source_type: str
    content: str
    title: str | None = None
    url: str | None = None
    author: str | None = None
    published_at: datetime | None = None
    image_url: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)


# ── LLM enrichment result ─────────────────────────────────────────────────────

@dataclass
class ProcessorResult:
    summary: str
    category: str
    tags: list[str]


# ── Persisted models (Pydantic, from_attributes for aiosqlite.Row) ────────────

class Source(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    type: str  # rss | bluesky | email
    config: dict[str, Any]
    enabled: bool = True
    interval_minutes: int = 60
    last_collected_at: str | None = None
    created_at: str | None = None


class FeedItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    source_id: str
    source_type: str
    title: str | None = None
    content: str
    url: str | None = None
    author: str | None = None
    published_at: str | None = None
    collected_at: str
    tags: list[str] = []
    summary: str | None = None
    category: str | None = None
    image_url: str | None = None
    image_path: str | None = None
    is_read: bool = False
    raw: dict[str, Any] = {}


# ── API request/response shapes ───────────────────────────────────────────────

class SourceCreate(BaseModel):
    name: str
    type: str
    config: dict[str, Any]
    enabled: bool = True
    interval_minutes: int = 60


class SourceUpdate(BaseModel):
    name: str | None = None
    config: dict[str, Any] | None = None
    enabled: bool | None = None
    interval_minutes: int | None = None


class FeedResponse(BaseModel):
    items: list[FeedItem]
    total: int
    page: int
    limit: int


class MarkReadRequest(BaseModel):
    is_read: bool
