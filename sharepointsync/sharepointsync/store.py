from __future__ import annotations

import logging
import os
import uuid
from datetime import datetime, timezone

import aiosqlite

from sharepointsync.models import SyncFile, SyncRelation

logger = logging.getLogger(__name__)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS app_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_relations (
    id                    TEXT PRIMARY KEY,
    name                  TEXT NOT NULL,
    sharepoint_site_id    TEXT NOT NULL,
    owui_kb_id            TEXT NOT NULL,
    owui_kb_name          TEXT NOT NULL,
    enabled               INTEGER NOT NULL DEFAULT 1,
    sync_interval_minutes INTEGER NOT NULL DEFAULT 60,
    last_synced_at        TEXT,
    created_at            TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sync_files (
    id                       TEXT PRIMARY KEY,
    relation_id              TEXT NOT NULL,
    sharepoint_file_id       TEXT NOT NULL,
    sharepoint_etag          TEXT NOT NULL,
    filename                 TEXT NOT NULL,
    web_url                  TEXT NOT NULL,
    owui_file_id             TEXT,
    sharepoint_last_modified TEXT NOT NULL,
    last_synced_at           TEXT,
    excluded                 INTEGER NOT NULL DEFAULT 0,
    created_at               TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (relation_id) REFERENCES sync_relations(id) ON DELETE CASCADE,
    UNIQUE (relation_id, sharepoint_file_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_files_relation ON sync_files(relation_id);
"""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_relation(row: aiosqlite.Row) -> SyncRelation:
    d = dict(row)
    d["enabled"] = bool(d["enabled"])
    return SyncRelation(**d)


def _row_to_file(row: aiosqlite.Row) -> SyncFile:
    d = dict(row)
    d["excluded"] = bool(d["excluded"])
    return SyncFile(**d)


class Store:
    def __init__(self, db_path: str) -> None:
        self._db_path = db_path
        self._db: aiosqlite.Connection | None = None

    async def init(self) -> None:
        os.makedirs(os.path.dirname(self._db_path), exist_ok=True)
        self._db = await aiosqlite.connect(self._db_path)
        self._db.row_factory = aiosqlite.Row
        await self._db.executescript(_SCHEMA)
        await self._db.commit()
        await self.bootstrap_defaults()

    async def close(self) -> None:
        if self._db:
            await self._db.close()

    async def bootstrap_defaults(self) -> None:
        import bcrypt
        existing = await self.get_config_value("app_password_hash")
        if not existing:
            await self.set_config("app_username", "admin")
            hashed = bcrypt.hashpw(b"admin", bcrypt.gensalt()).decode()
            await self.set_config("app_password_hash", hashed)
            await self._db.commit()

    # ── Config ────────────────────────────────────────────────────────────────

    async def get_config_value(self, key: str, default: str = "") -> str:
        async with self._db.execute(
            "SELECT value FROM app_config WHERE key = ?", (key,)
        ) as cur:
            row = await cur.fetchone()
        return row["value"] if row else default

    async def set_config(self, key: str, value: str) -> None:
        await self._db.execute(
            "INSERT INTO app_config (key, value) VALUES (?, ?)"
            " ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
        await self._db.commit()

    async def get_full_config(self) -> dict[str, str]:
        async with self._db.execute("SELECT key, value FROM app_config") as cur:
            rows = await cur.fetchall()
        return {row["key"]: row["value"] for row in rows}

    # ── Relations ─────────────────────────────────────────────────────────────

    async def get_relations(self, enabled_only: bool = False) -> list[SyncRelation]:
        q = "SELECT * FROM sync_relations"
        if enabled_only:
            q += " WHERE enabled = 1"
        q += " ORDER BY created_at DESC"
        async with self._db.execute(q) as cur:
            rows = await cur.fetchall()
        return [_row_to_relation(r) for r in rows]

    async def get_relation(self, relation_id: str) -> SyncRelation | None:
        async with self._db.execute(
            "SELECT * FROM sync_relations WHERE id = ?", (relation_id,)
        ) as cur:
            row = await cur.fetchone()
        return _row_to_relation(row) if row else None

    async def create_relation(self, relation: SyncRelation) -> SyncRelation:
        await self._db.execute(
            """INSERT INTO sync_relations
               (id, name, sharepoint_site_id, owui_kb_id, owui_kb_name,
                enabled, sync_interval_minutes, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                relation.id,
                relation.name,
                relation.sharepoint_site_id,
                relation.owui_kb_id,
                relation.owui_kb_name,
                int(relation.enabled),
                relation.sync_interval_minutes,
                _now(),
            ),
        )
        await self._db.commit()
        return await self.get_relation(relation.id)

    async def update_relation(self, relation_id: str, updates: dict) -> SyncRelation | None:
        if not updates:
            return await self.get_relation(relation_id)
        sets = ", ".join(f"{k} = ?" for k in updates)
        vals = list(updates.values()) + [relation_id]
        await self._db.execute(
            f"UPDATE sync_relations SET {sets} WHERE id = ?", vals
        )
        await self._db.commit()
        return await self.get_relation(relation_id)

    async def delete_relation(self, relation_id: str) -> None:
        await self._db.execute(
            "DELETE FROM sync_relations WHERE id = ?", (relation_id,)
        )
        await self._db.commit()

    async def touch_relation(self, relation_id: str) -> None:
        await self._db.execute(
            "UPDATE sync_relations SET last_synced_at = ? WHERE id = ?",
            (_now(), relation_id),
        )
        await self._db.commit()

    # ── Files ─────────────────────────────────────────────────────────────────

    async def get_files_for_relation(self, relation_id: str) -> list[SyncFile]:
        async with self._db.execute(
            "SELECT * FROM sync_files WHERE relation_id = ? ORDER BY filename",
            (relation_id,),
        ) as cur:
            rows = await cur.fetchall()
        return [_row_to_file(r) for r in rows]

    async def get_file(self, file_id: str) -> SyncFile | None:
        async with self._db.execute(
            "SELECT * FROM sync_files WHERE id = ?", (file_id,)
        ) as cur:
            row = await cur.fetchone()
        return _row_to_file(row) if row else None

    async def upsert_file(self, file: SyncFile) -> None:
        await self._db.execute(
            """INSERT INTO sync_files
               (id, relation_id, sharepoint_file_id, sharepoint_etag, filename,
                web_url, owui_file_id, sharepoint_last_modified, last_synced_at,
                excluded, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(relation_id, sharepoint_file_id) DO UPDATE SET
                   sharepoint_etag          = excluded.sharepoint_etag,
                   filename                 = excluded.filename,
                   web_url                  = excluded.web_url,
                   owui_file_id             = excluded.owui_file_id,
                   sharepoint_last_modified = excluded.sharepoint_last_modified,
                   last_synced_at           = excluded.last_synced_at,
                   excluded                 = excluded.excluded""",
            (
                file.id,
                file.relation_id,
                file.sharepoint_file_id,
                file.sharepoint_etag,
                file.filename,
                file.web_url,
                file.owui_file_id,
                file.sharepoint_last_modified,
                file.last_synced_at,
                int(file.excluded),
                file.created_at or _now(),
            ),
        )
        await self._db.commit()

    async def set_file_excluded(
        self, file_id: str, excluded: bool, clear_owui_id: bool = False
    ) -> None:
        if clear_owui_id:
            await self._db.execute(
                "UPDATE sync_files SET excluded = ?, owui_file_id = NULL WHERE id = ?",
                (int(excluded), file_id),
            )
        else:
            await self._db.execute(
                "UPDATE sync_files SET excluded = ? WHERE id = ?",
                (int(excluded), file_id),
            )
        await self._db.commit()
