from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from sharepointsync.models import SyncFile, SyncResult

logger = logging.getLogger(__name__)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def sync_relation(relation_id: str, store, n8n_client, owui_client) -> SyncResult:
    result = SyncResult()

    relation = await store.get_relation(relation_id)
    if not relation:
        result.errors.append(f"Relation {relation_id} not found")
        return result
    if not relation.enabled:
        logger.info("Relation %s is disabled, skipping sync", relation_id)
        return result

    # 1. Fetch current SP files
    try:
        sp_files = await n8n_client.get_items(relation.sharepoint_site_id)
    except Exception as e:
        result.errors.append(f"Failed to fetch SharePoint items: {e}")
        return result

    sp_by_id = {f.id: f for f in sp_files}

    # 2. Load tracked files from DB
    db_files = await store.get_files_for_relation(relation_id)
    db_by_sp_id = {f.sharepoint_file_id: f for f in db_files}

    # 3. Process SP files (new + changed)
    for sp_file in sp_files:
        db_file = db_by_sp_id.get(sp_file.id)

        if db_file and db_file.excluded:
            result.skipped += 1
            continue

        etag_changed = db_file and db_file.sharepoint_etag != sp_file.etag
        is_new = db_file is None

        if not is_new and not etag_changed:
            result.skipped += 1
            continue

        # Download binary
        try:
            content = await n8n_client.get_file(relation.sharepoint_site_id, sp_file.id)
        except Exception as e:
            result.errors.append(f"Download failed for {sp_file.filename}: {e}")
            continue

        # If updating, remove old OWUI file first
        if etag_changed and db_file.owui_file_id:
            try:
                await owui_client.remove_file(relation.owui_kb_id, db_file.owui_file_id)
            except Exception as e:
                logger.warning("Remove old file warning for %s: %s", sp_file.filename, e)

        # Upload to OWUI
        try:
            owui_file_id = await owui_client.upload_file(
                relation.owui_kb_id, sp_file.filename, content
            )
        except Exception as e:
            result.errors.append(f"Upload failed for {sp_file.filename}: {e}")
            continue

        # Upsert DB record
        await store.upsert_file(
            SyncFile(
                id=db_file.id if db_file else str(uuid.uuid4()),
                relation_id=relation_id,
                sharepoint_file_id=sp_file.id,
                sharepoint_etag=sp_file.etag,
                filename=sp_file.filename,
                web_url=sp_file.web_url,
                owui_file_id=owui_file_id,
                sharepoint_last_modified=sp_file.last_modified,
                last_synced_at=_now(),
                excluded=False,
            )
        )

        if is_new:
            result.uploaded += 1
        else:
            result.updated += 1

    # 4. Handle deletions (in DB but not in SP response)
    for sp_file_id, db_file in db_by_sp_id.items():
        if sp_file_id not in sp_by_id and not db_file.excluded:
            if db_file.owui_file_id:
                try:
                    await owui_client.remove_file(relation.owui_kb_id, db_file.owui_file_id)
                except Exception as e:
                    logger.warning("Remove deleted file warning for %s: %s", db_file.filename, e)
            await store.set_file_excluded(db_file.id, excluded=True, clear_owui_id=True)
            result.removed += 1

    # 5. Update last_synced_at
    await store.touch_relation(relation_id)

    logger.info(
        "Sync relation %s: uploaded=%d updated=%d removed=%d skipped=%d errors=%d",
        relation_id, result.uploaded, result.updated, result.removed, result.skipped, len(result.errors),
    )
    return result
