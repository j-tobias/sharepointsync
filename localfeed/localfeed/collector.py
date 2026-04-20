from __future__ import annotations

import logging
import mimetypes
import os
from datetime import datetime, timezone
from typing import TYPE_CHECKING

import httpx
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from localfeed.engines.bluesky import BlueskyEngine
from localfeed.engines.email_imap import EmailIMAPEngine
from localfeed.engines.instagram import InstagramEngine
from localfeed.engines.rss import RSSEngine
from localfeed.engines.rsshub import RSSHubEngine
from localfeed.models import FeedItem, PipelineResult, Source, make_item_id
from localfeed.pipelines import get_pipeline_processor

if TYPE_CHECKING:
    from localfeed.store import Store

logger = logging.getLogger(__name__)

_ENGINE_MAP = {
    "rss": RSSEngine,
    "bluesky": BlueskyEngine,
    "email": EmailIMAPEngine,
    "instagram": InstagramEngine,
    "rsshub": RSSHubEngine,
}


class Collector:
    def __init__(self, store: "Store", media_dir: str) -> None:
        self._store = store
        self._media_dir = media_dir
        self._scheduler = AsyncIOScheduler()

    async def start(self) -> None:
        sources = await self._store.get_sources(enabled_only=True)
        for source in sources:
            await self.schedule_source(source)
        self._scheduler.start()
        logger.info("Collector started with %d sources", len(sources))

    async def stop(self) -> None:
        self._scheduler.shutdown(wait=True)

    async def schedule_source(self, source: Source) -> None:
        if not source.enabled:
            return
        self._scheduler.add_job(
            self.collect_source,
            trigger="interval",
            minutes=source.interval_minutes,
            id=f"source_{source.id}",
            args=[source.id],
            replace_existing=True,
            next_run_time=datetime.now(timezone.utc),
            max_instances=1,
        )
        logger.info("Scheduled source '%s' every %d min", source.name, source.interval_minutes)

    async def unschedule_source(self, source_id: str) -> None:
        job_id = f"source_{source_id}"
        if self._scheduler.get_job(job_id):
            self._scheduler.remove_job(job_id)

    async def collect_source(self, source_id: str) -> int:
        source = await self._store.get_source(source_id)
        if not source:
            logger.warning("collect_source: source %s not found", source_id)
            return 0

        engine_cls = _ENGINE_MAP.get(source.type)
        if not engine_cls:
            logger.error("Unknown source type: %s", source.type)
            return 0

        if source.type == "instagram":
            import json as _json
            from copy import copy as _copy
            creds = await self._store.get_instagram_credentials()
            if not creds:
                logger.warning("No Instagram credentials configured — skipping '%s'", source.name)
                return 0
            src = _copy(source)
            src.config = {**source.config, "_credentials_pool": _json.dumps(creds)}
            source = src

        engine = engine_cls(source)
        try:
            raw_items = await engine.collect()
        except Exception as exc:
            logger.error("Engine error for '%s': %s", source.name, exc)
            return 0

        pipelines = await self._store.get_pipelines_for_source(source_id)

        new_count = 0
        collected_at = datetime.now(timezone.utc).isoformat()

        for raw in raw_items:
            dedup_key = raw.url or raw.content[:100]
            item_id = make_item_id(source.id, dedup_key)

            if await self._store.item_exists(item_id):
                continue

            # Apply all enabled pipelines and merge results
            merged = PipelineResult()
            pipeline_outputs: dict = {}
            for pipeline in pipelines:
                try:
                    processor = get_pipeline_processor(pipeline.type, pipeline.config)
                    result = await processor.process(raw)
                except Exception as exc:
                    logger.error("Pipeline '%s' error: %s", pipeline.name, exc)
                    continue
                pipeline_outputs[pipeline.id] = {
                    "name": pipeline.name,
                    **result.raw_output,
                }
                if result.summary:
                    merged.summary = result.summary
                if result.category and result.category != "other":
                    merged.category = result.category
                merged.tags.extend(result.tags)

            merged.tags = list(dict.fromkeys(merged.tags))[:10]  # dedup, preserve order

            feed_item = FeedItem(
                id=item_id,
                source_id=raw.source_id,
                source_type=raw.source_type,
                title=raw.title,
                content=raw.content,
                url=raw.url,
                author=raw.author,
                published_at=raw.published_at.isoformat() if raw.published_at else None,
                collected_at=collected_at,
                tags=merged.tags,
                summary=merged.summary or None,
                category=merged.category,
                image_url=raw.image_url,
                image_path=None,
                raw=raw.raw,
                pipeline_outputs=pipeline_outputs,
            )

            await self._store.save_items([feed_item])
            new_count += 1

            if raw.image_url:
                image_path = await self._download_image(raw.image_url, item_id)
                if image_path:
                    await self._store.update_item_image(item_id, image_path)

        await self._store.touch_source(source_id)
        logger.info("Collected %d new items from '%s'", new_count, source.name)
        return new_count

    async def _download_image(self, url: str, item_id: str) -> str | None:
        try:
            async with httpx.AsyncClient(follow_redirects=True, timeout=15) as client:
                async with client.stream("GET", url) as resp:
                    resp.raise_for_status()
                    ct = resp.headers.get("content-type", "")
                    if not ct.startswith("image/"):
                        return None
                    ext = mimetypes.guess_extension(ct.split(";")[0].strip()) or ".jpg"
                    filename = f"{item_id}{ext}"
                    filepath = os.path.join(self._media_dir, filename)
                    total = 0
                    with open(filepath, "wb") as f:
                        async for chunk in resp.aiter_bytes(8192):
                            total += len(chunk)
                            if total > 10 * 1024 * 1024:
                                break
                            f.write(chunk)
            return f"media/images/{filename}"
        except Exception as exc:
            logger.debug("Image download failed for %s: %s", url, exc)
            return None
