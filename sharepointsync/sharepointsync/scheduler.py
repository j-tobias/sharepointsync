from __future__ import annotations

import logging
from datetime import datetime, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler

logger = logging.getLogger(__name__)


class SyncScheduler:
    def __init__(self, store) -> None:
        self._store = store
        self._scheduler = AsyncIOScheduler()

    async def start(self) -> None:
        relations = await self._store.get_relations(enabled_only=True)
        for relation in relations:
            self._add_job(relation)
        self._scheduler.start()
        logger.info("Scheduler started with %d relation(s)", len(relations))

    async def stop(self) -> None:
        self._scheduler.shutdown(wait=False)

    def reschedule(self, relation) -> None:
        if relation.enabled:
            self._add_job(relation)
        else:
            self.unschedule(relation.id)

    def unschedule(self, relation_id: str) -> None:
        job_id = f"relation_{relation_id}"
        if self._scheduler.get_job(job_id):
            self._scheduler.remove_job(job_id)

    def _add_job(self, relation) -> None:
        self._scheduler.add_job(
            self._run_sync,
            trigger="interval",
            minutes=relation.sync_interval_minutes,
            id=f"relation_{relation.id}",
            args=[relation.id],
            replace_existing=True,
            next_run_time=datetime.now(timezone.utc),
            max_instances=1,
        )

    async def _run_sync(self, relation_id: str) -> None:
        from sharepointsync.n8n_client import N8nClient
        from sharepointsync.owui_client import OWUIClient
        from sharepointsync.sync_engine import sync_relation

        try:
            cfg = await self._store.get_full_config()
            n8n = N8nClient(
                cfg.get("n8n_base_url", ""),
                cfg.get("n8n_username", ""),
                cfg.get("n8n_password", ""),
            )
            owui = OWUIClient(cfg.get("owui_base_url", ""), cfg.get("owui_api_key", ""))
            result = await sync_relation(relation_id, self._store, n8n, owui)
            if result.errors:
                logger.warning("Scheduled sync %s had errors: %s", relation_id, result.errors)
        except Exception as e:
            logger.error("Scheduled sync failed for relation %s: %s", relation_id, e)
