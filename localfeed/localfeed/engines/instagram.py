from __future__ import annotations

import asyncio
import json
import logging
import os
import random
import time
from typing import Callable

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem
from localfeed.settings import Settings

logger = logging.getLogger(__name__)

_INTER_REQUEST_SLEEP = 60  # seconds between consecutive Instagram requests

_queue: asyncio.Queue[
    tuple[Callable[[], list[RawItem]], "asyncio.Future[list[RawItem]]"]
] = asyncio.Queue()
_worker_task: asyncio.Task[None] | None = None
_rotation_idx: int = 0  # global round-robin counter across all Instagram sources


def _session_path(username: str) -> str:
    data_dir = os.path.dirname(Settings().db_path)
    sessions_dir = os.path.join(data_dir, "instagram_sessions")
    os.makedirs(sessions_dir, exist_ok=True)
    return os.path.join(sessions_dir, f"{username}.json")


async def _worker_loop() -> None:
    while True:
        fn, future = await _queue.get()
        try:
            result = await asyncio.get_event_loop().run_in_executor(None, fn)
            future.set_result(result)
        except Exception as exc:
            future.set_exception(exc)
        finally:
            _queue.task_done()
        await asyncio.sleep(_INTER_REQUEST_SLEEP)


def _ensure_worker() -> None:
    global _worker_task
    loop = asyncio.get_event_loop()
    if _worker_task is None or _worker_task.done():
        _worker_task = loop.create_task(_worker_loop())


class InstagramEngine(SourceEngine):
    def validate_config(self) -> None:
        max_posts = self.source.config.get("max_posts", "10")
        try:
            if int(str(max_posts)) < 1:
                raise ValueError
        except ValueError:
            raise ValueError("Instagram 'max_posts' must be a positive integer")

    def _credentials(self) -> list[tuple[str, str]]:
        pool_raw = self.source.config.get("_credentials_pool", "")
        if pool_raw:
            try:
                return [(c["username"], c["password"]) for c in json.loads(str(pool_raw))]
            except Exception:
                pass
        return []

    async def collect(self) -> list[RawItem]:
        _ensure_worker()
        loop = asyncio.get_event_loop()
        future: asyncio.Future[list[RawItem]] = loop.create_future()
        await _queue.put((self._collect_sync, future))
        try:
            return await future
        except Exception as exc:
            logger.error("Instagram collect failed for source '%s': %s", self.source.name, exc)
            return []

    def _collect_sync(self) -> list[RawItem]:
        global _rotation_idx
        from instagrapi import Client

        creds = self._credentials()
        if not creds:
            raise RuntimeError("No Instagram credentials available")

        username, password = creds[_rotation_idx % len(creds)]
        _rotation_idx += 1

        target = str(self.source.config.get("target_username") or username)
        max_posts = int(self.source.config.get("max_posts", 10))
        session_file = _session_path(username)

        logger.info("Instagram collect '%s' → @%s using account %s",
                    self.source.name, target, username)

        cl = Client()
        cl.delay_range = [2, 5]

        if os.path.exists(session_file):
            try:
                cl.load_settings(session_file)
                cl.login(username, password)
            except Exception:
                logger.warning("Session invalid for %s, re-logging in", username)
                cl = Client()
                cl.delay_range = [2, 5]
                cl.login(username, password)
        else:
            cl.login(username, password)
        cl.dump_settings(session_file)

        time.sleep(random.uniform(2, 5))
        user_id = cl.user_id_from_username(target)
        time.sleep(random.uniform(1, 3))
        medias = cl.user_medias(user_id, max_posts)

        items: list[RawItem] = []
        for m in medias:
            thumb: str | None = None
            if m.thumbnail_url:
                thumb = str(m.thumbnail_url)
            elif m.resources:
                thumb = str(m.resources[0].thumbnail_url)
            items.append(RawItem(
                source_id=self.source.id,
                source_type="instagram",
                content=m.caption_text or "",
                title=None,
                url=f"https://www.instagram.com/p/{m.code}/",
                author=target,
                published_at=m.taken_at,
                image_url=thumb,
                raw={
                    "id": str(m.id),
                    "like_count": m.like_count,
                    "comment_count": m.comment_count,
                },
            ))
        return items
