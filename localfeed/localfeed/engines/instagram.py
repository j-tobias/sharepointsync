from __future__ import annotations

import asyncio
import logging
import os

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem
from localfeed.settings import Settings

logger = logging.getLogger(__name__)


def _session_path(source_id: str) -> str:
    data_dir = os.path.dirname(Settings().db_path)
    sessions_dir = os.path.join(data_dir, "instagram_sessions")
    os.makedirs(sessions_dir, exist_ok=True)
    return os.path.join(sessions_dir, f"{source_id}.json")


class InstagramEngine(SourceEngine):
    def validate_config(self) -> None:
        if not self.source.config.get("username"):
            raise ValueError("Instagram source requires 'username'")
        if not self.source.config.get("password"):
            raise ValueError("Instagram source requires 'password'")

    async def collect(self) -> list[RawItem]:
        loop = asyncio.get_event_loop()
        try:
            return await loop.run_in_executor(None, self._collect_sync)
        except Exception as exc:
            logger.error("Instagram collect failed for %s: %s",
                         self.source.config.get("username"), exc)
            return []

    def _collect_sync(self) -> list[RawItem]:
        from instagrapi import Client

        username = str(self.source.config["username"])
        password = str(self.source.config["password"])
        target = str(self.source.config.get("target_username") or username)
        max_posts = int(self.source.config.get("max_posts", 10))
        session_file = _session_path(self.source.id)

        cl = Client()
        if os.path.exists(session_file):
            try:
                cl.load_settings(session_file)
                cl.login(username, password)
            except Exception:
                logger.warning("Instagram session invalid for %s, re-logging in", username)
                cl = Client()
                cl.login(username, password)
        else:
            cl.login(username, password)
        cl.dump_settings(session_file)

        user_id = cl.user_id_from_username(target)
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
