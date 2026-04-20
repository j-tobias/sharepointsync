from __future__ import annotations

import json
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger(__name__)

import aiosqlite

from localfeed.models import FeedItem, Pipeline, Source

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

CREATE TABLE IF NOT EXISTS pipelines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    enabled INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS source_pipeline_assignments (
    source_id TEXT NOT NULL,
    pipeline_id TEXT NOT NULL,
    PRIMARY KEY (source_id, pipeline_id),
    FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE,
    FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_spa_pipeline ON source_pipeline_assignments(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_spa_source   ON source_pipeline_assignments(source_id);
"""


def _row_to_pipeline(row: aiosqlite.Row) -> Pipeline:
    d = dict(row)
    d["config"] = json.loads(d["config"])
    d["enabled"] = bool(d["enabled"])
    return Pipeline.model_validate(d)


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
    d["pipeline_outputs"] = json.loads(d["pipeline_outputs"]) if d.get("pipeline_outputs") else {}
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
        try:
            await self._db.execute(
                "ALTER TABLE feed_items ADD COLUMN pipeline_outputs TEXT DEFAULT '{}'"
            )
            await self._db.commit()
        except Exception:
            pass  # column already exists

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
                "image_url, image_path, raw, is_read, pipeline_outputs) "
                "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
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
                    json.dumps(item.pipeline_outputs),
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

    async def get_instagram_credentials(self) -> list[dict[str, str]]:
        raw = await self.get_config_value("instagram_credentials", "[]")
        try:
            return json.loads(raw)
        except Exception:
            return []

    async def set_instagram_credentials(self, creds: list[dict[str, str]]) -> None:
        await self.set_config("instagram_credentials", json.dumps(creds))

    # ── Pipelines ─────────────────────────────────────────────────────────────

    async def get_pipelines(self, enabled_only: bool = False) -> list[Pipeline]:
        q = "SELECT * FROM pipelines"
        if enabled_only:
            q += " WHERE enabled = 1"
        q += " ORDER BY created_at"
        async with self._db.execute(q) as cur:
            rows = await cur.fetchall()
        return [_row_to_pipeline(r) for r in rows]

    async def get_pipeline(self, pipeline_id: str) -> Pipeline | None:
        async with self._db.execute(
            "SELECT * FROM pipelines WHERE id = ?", (pipeline_id,)
        ) as cur:
            row = await cur.fetchone()
        return _row_to_pipeline(row) if row else None

    async def create_pipeline(self, pipeline: Pipeline) -> Pipeline:
        await self._db.execute(
            "INSERT INTO pipelines (id, name, type, config, enabled, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (
                pipeline.id,
                pipeline.name,
                pipeline.type,
                json.dumps(pipeline.config),
                int(pipeline.enabled),
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        await self._db.commit()
        return await self.get_pipeline(pipeline.id)

    async def update_pipeline(self, pipeline_id: str, updates: dict[str, Any]) -> Pipeline | None:
        fields, values = [], []
        if "name" in updates:
            fields.append("name = ?"); values.append(updates["name"])
        if "config" in updates:
            fields.append("config = ?"); values.append(json.dumps(updates["config"]))
        if "enabled" in updates:
            fields.append("enabled = ?"); values.append(int(updates["enabled"]))
        if not fields:
            return await self.get_pipeline(pipeline_id)
        values.append(pipeline_id)
        await self._db.execute(
            f"UPDATE pipelines SET {', '.join(fields)} WHERE id = ?", values
        )
        await self._db.commit()
        return await self.get_pipeline(pipeline_id)

    async def delete_pipeline(self, pipeline_id: str) -> None:
        await self._db.execute("DELETE FROM pipelines WHERE id = ?", (pipeline_id,))
        await self._db.commit()

    # ── Pipeline ↔ Source assignments ─────────────────────────────────────────

    async def assign_source_to_pipeline(self, source_id: str, pipeline_id: str) -> None:
        await self._db.execute(
            "INSERT OR IGNORE INTO source_pipeline_assignments (source_id, pipeline_id) "
            "VALUES (?, ?)",
            (source_id, pipeline_id),
        )
        await self._db.commit()

    async def unassign_source_from_pipeline(self, source_id: str, pipeline_id: str) -> None:
        await self._db.execute(
            "DELETE FROM source_pipeline_assignments WHERE source_id = ? AND pipeline_id = ?",
            (source_id, pipeline_id),
        )
        await self._db.commit()

    async def get_pipelines_for_source(self, source_id: str) -> list[Pipeline]:
        async with self._db.execute(
            "SELECT p.* FROM pipelines p "
            "JOIN source_pipeline_assignments a ON p.id = a.pipeline_id "
            "WHERE a.source_id = ? AND p.enabled = 1 "
            "ORDER BY p.created_at",
            (source_id,),
        ) as cur:
            rows = await cur.fetchall()
        return [_row_to_pipeline(r) for r in rows]

    async def get_sources_for_pipeline(self, pipeline_id: str) -> list[Source]:
        async with self._db.execute(
            "SELECT s.* FROM sources s "
            "JOIN source_pipeline_assignments a ON s.id = a.source_id "
            "WHERE a.pipeline_id = ? "
            "ORDER BY s.created_at",
            (pipeline_id,),
        ) as cur:
            rows = await cur.fetchall()
        return [_row_to_source(r) for r in rows]

    async def get_all_assignments(self) -> list[dict[str, str]]:
        async with self._db.execute(
            "SELECT source_id, pipeline_id FROM source_pipeline_assignments"
        ) as cur:
            rows = await cur.fetchall()
        return [{"source_id": r["source_id"], "pipeline_id": r["pipeline_id"]} for r in rows]

    # ── Migration ─────────────────────────────────────────────────────────────

    async def migrate_pipelines(self) -> None:
        """On first run: create a default LLM pipeline and assign all sources to it."""
        async with self._db.execute("SELECT COUNT(*) FROM pipelines") as cur:
            if (await cur.fetchone())[0] > 0:
                return

        cfg = await self.get_config()
        default_config = {
            "base_url": cfg.get("litellm_base_url", "http://localhost:4100/v1"),
            "api_key": cfg.get("litellm_api_key", ""),
            "model": cfg.get("litellm_model", ""),
            "output_fields": "summary,category,tags",
        }
        pipeline_id = str(uuid.uuid4())
        await self._db.execute(
            "INSERT INTO pipelines (id, name, type, config, enabled, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (pipeline_id, "Default Enrichment", "llm",
             json.dumps(default_config), 1,
             datetime.now(timezone.utc).isoformat()),
        )
        async with self._db.execute("SELECT id FROM sources") as cur:
            source_ids = [r["id"] for r in await cur.fetchall()]
        for sid in source_ids:
            await self._db.execute(
                "INSERT OR IGNORE INTO source_pipeline_assignments (source_id, pipeline_id) "
                "VALUES (?, ?)", (sid, pipeline_id),
            )
        await self._db.commit()
        logger.info(
            "Migrated: created default pipeline, assigned %d sources", len(source_ids)
        )
