from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any

import aiosqlite

from localfeed.models import FeedItem, Source

_SCHEMA = """
CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    interval_minutes INTEGER DEFAULT 60,
    last_collected_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feed_items (
    id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    source_type TEXT NOT NULL,
    title TEXT,
    content TEXT NOT NULL,
    url TEXT,
    author TEXT,
    published_at TEXT,
    collected_at TEXT NOT NULL,
    tags TEXT,
    summary TEXT,
    category TEXT,
    image_url TEXT,
    image_path TEXT,
    raw TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    FOREIGN KEY (source_id) REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feed_source    ON feed_items(source_id);
CREATE INDEX IF NOT EXISTS idx_feed_collected ON feed_items(collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_feed_category  ON feed_items(category);
"""


def _row_to_source(row: aiosqlite.Row) -> Source:
    d = dict(row)
    d["config"] = json.loads(d["config"])
    d["enabled"] = bool(d["enabled"])
    return Source.model_validate(d)


def _row_to_feed_item(row: aiosqlite.Row) -> FeedItem:
    d = dict(row)
    d["tags"] = json.loads(d["tags"]) if d["tags"] else []
    d["raw"] = json.loads(d["raw"]) if d["raw"] else {}
    d["is_read"] = bool(d["is_read"])
    return FeedItem.model_validate(d)


class Store:
    def __init__(self, db_path: str, media_dir: str) -> None:
        self._db_path = db_path
        self._media_dir = media_dir
        self._db: aiosqlite.Connection | None = None

    async def init(self) -> None:
        os.makedirs(os.path.dirname(self._db_path), exist_ok=True)
        os.makedirs(self._media_dir, exist_ok=True)
        self._db = await aiosqlite.connect(self._db_path)
        self._db.row_factory = aiosqlite.Row
        await self._db.executescript(_SCHEMA)
        await self._db.commit()

    async def close(self) -> None:
        if self._db:
            await self._db.close()

    # ── Sources ──────────────────────────────────────────────────────────────

    async def get_sources(self, enabled_only: bool = False) -> list[Source]:
        q = "SELECT * FROM sources"
        if enabled_only:
            q += " WHERE enabled = 1"
        q += " ORDER BY created_at"
        async with self._db.execute(q) as cur:
            rows = await cur.fetchall()
        return [_row_to_source(r) for r in rows]

    async def get_source(self, source_id: str) -> Source | None:
        async with self._db.execute("SELECT * FROM sources WHERE id = ?", (source_id,)) as cur:
            row = await cur.fetchone()
        return _row_to_source(row) if row else None

    async def create_source(self, source: Source) -> Source:
        await self._db.execute(
            "INSERT INTO sources (id, name, type, config, enabled, interval_minutes, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                source.id,
                source.name,
                source.type,
                json.dumps(source.config),
                int(source.enabled),
                source.interval_minutes,
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        await self._db.commit()
        return await self.get_source(source.id)

    async def update_source(self, source_id: str, updates: dict[str, Any]) -> Source | None:
        fields = []
        values = []
        if "name" in updates:
            fields.append("name = ?")
            values.append(updates["name"])
        if "config" in updates:
            fields.append("config = ?")
            values.append(json.dumps(updates["config"]))
        if "enabled" in updates:
            fields.append("enabled = ?")
            values.append(int(updates["enabled"]))
        if "interval_minutes" in updates:
            fields.append("interval_minutes = ?")
            values.append(updates["interval_minutes"])
        if not fields:
            return await self.get_source(source_id)
        values.append(source_id)
        await self._db.execute(f"UPDATE sources SET {', '.join(fields)} WHERE id = ?", values)
        await self._db.commit()
        return await self.get_source(source_id)

    async def delete_source(self, source_id: str) -> None:
        await self._db.execute("DELETE FROM sources WHERE id = ?", (source_id,))
        await self._db.commit()

    async def touch_source(self, source_id: str) -> None:
        await self._db.execute(
            "UPDATE sources SET last_collected_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), source_id),
        )
        await self._db.commit()

    # ── Feed items ────────────────────────────────────────────────────────────

    async def get_feed(
        self,
        *,
        source_id: str | None = None,
        category: str | None = None,
        tag: str | None = None,
        search: str | None = None,
        sort: str = "collected_at",
        order: str = "desc",
        page: int = 1,
        limit: int = 20,
    ) -> tuple[list[FeedItem], int]:
        allowed_sorts = {"collected_at", "published_at", "title", "category"}
        sort = sort if sort in allowed_sorts else "collected_at"
        order = "DESC" if order.lower() == "desc" else "ASC"

        where_clauses: list[str] = []
        params: list[Any] = []

        if source_id:
            where_clauses.append("f.source_id = ?")
            params.append(source_id)
        if category:
            where_clauses.append("f.category = ?")
            params.append(category)
        if tag:
            where_clauses.append(
                "EXISTS (SELECT 1 FROM json_each(f.tags) t WHERE t.value = ?)"
            )
            params.append(tag)
        if search:
            where_clauses.append(
                "(f.title LIKE ? OR f.content LIKE ? OR f.summary LIKE ?)"
            )
            like = f"%{search}%"
            params.extend([like, like, like])

        where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""
        base = f"FROM feed_items f {where_sql}"

        async with self._db.execute(f"SELECT COUNT(*) {base}", params) as cur:
            total = (await cur.fetchone())[0]

        offset = (page - 1) * limit
        async with self._db.execute(
            f"SELECT f.* {base} ORDER BY f.{sort} {order} LIMIT ? OFFSET ?",
            params + [limit, offset],
        ) as cur:
            rows = await cur.fetchall()

        return [_row_to_feed_item(r) for r in rows], total

    async def get_item(self, item_id: str) -> FeedItem | None:
        async with self._db.execute("SELECT * FROM feed_items WHERE id = ?", (item_id,)) as cur:
            row = await cur.fetchone()
        return _row_to_feed_item(row) if row else None

    async def item_exists(self, item_id: str) -> bool:
        async with self._db.execute(
            "SELECT 1 FROM feed_items WHERE id = ?", (item_id,)
        ) as cur:
            return await cur.fetchone() is not None

    async def save_items(self, items: list[FeedItem]) -> int:
        inserted = 0
        for item in items:
            cur = await self._db.execute(
                "INSERT OR IGNORE INTO feed_items "
                "(id, source_id, source_type, title, content, url, author, "
                "published_at, collected_at, tags, summary, category, "
                "image_url, image_path, raw, is_read) "
                "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (
                    item.id,
                    item.source_id,
                    item.source_type,
                    item.title,
                    item.content,
                    item.url,
                    item.author,
                    item.published_at,
                    item.collected_at,
                    json.dumps(item.tags),
                    item.summary,
                    item.category,
                    item.image_url,
                    item.image_path,
                    json.dumps(item.raw),
                    int(item.is_read),
                ),
            )
            inserted += cur.rowcount
        await self._db.commit()
        return inserted

    async def mark_read(self, item_id: str, is_read: bool) -> None:
        await self._db.execute(
            "UPDATE feed_items SET is_read = ? WHERE id = ?", (int(is_read), item_id)
        )
        await self._db.commit()

    async def update_item_image(self, item_id: str, image_path: str) -> None:
        await self._db.execute(
            "UPDATE feed_items SET image_path = ? WHERE id = ?", (image_path, item_id)
        )
        await self._db.commit()

    # ── Config ────────────────────────────────────────────────────────────────

    async def get_config(self) -> dict[str, str]:
        async with self._db.execute("SELECT key, value FROM app_config") as cur:
            rows = await cur.fetchall()
        return {r["key"]: r["value"] for r in rows}

    async def get_config_value(self, key: str, default: str = "") -> str:
        async with self._db.execute(
            "SELECT value FROM app_config WHERE key = ?", (key,)
        ) as cur:
            row = await cur.fetchone()
        return row["value"] if row else default

    async def set_config(self, key: str, value: str) -> None:
        await self._db.execute(
            "INSERT INTO app_config (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
        await self._db.commit()
