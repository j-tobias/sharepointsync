from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from functools import partial

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem

logger = logging.getLogger(__name__)


class InstagramEngine(SourceEngine):
    def validate_config(self) -> None:
        if not self.source.config.get("username"):
            raise ValueError("Instagram source requires 'username'")

    async def collect(self) -> list[RawItem]:
        username = str(self.source.config["username"]).lstrip("@")
        max_posts = int(self.source.config.get("max_posts", 10))
        cookies_file = self.source.config.get("cookies_file") or None

        try:
            import yt_dlp  # noqa: F401
        except ImportError:
            logger.error("yt-dlp is not installed; cannot collect Instagram source")
            return []

        ydl_opts: dict = {
            "quiet": True,
            "no_warnings": True,
            "skip_download": True,
            "playlistend": max_posts,
            "extract_flat": False,
        }
        if cookies_file:
            ydl_opts["cookiefile"] = cookies_file

        url = f"https://www.instagram.com/{username}/"
        loop = asyncio.get_event_loop()
        try:
            info = await loop.run_in_executor(
                None, partial(self._extract, ydl_opts, url)
            )
        except Exception as exc:
            logger.error("Instagram fetch failed for @%s: %s", username, exc)
            return []

        entries = info.get("entries") or ([info] if info.get("id") else [])
        items: list[RawItem] = []
        for entry in entries:
            if not entry:
                continue
            caption = entry.get("description") or entry.get("title") or ""
            post_url = entry.get("webpage_url") or entry.get("url") or ""
            thumbnails = entry.get("thumbnails") or []
            thumbnail = entry.get("thumbnail") or (thumbnails[-1].get("url") if thumbnails else None)
            published_at: datetime | None = None
            if ud := entry.get("upload_date"):  # YYYYMMDD
                try:
                    published_at = datetime(
                        int(ud[:4]), int(ud[4:6]), int(ud[6:]), tzinfo=timezone.utc
                    )
                except ValueError:
                    pass
            items.append(RawItem(
                source_id=self.source.id,
                source_type="instagram",
                content=caption,
                title=None,
                url=post_url,
                author=entry.get("uploader") or entry.get("uploader_id") or username,
                published_at=published_at,
                image_url=thumbnail,
                raw={
                    "id": entry.get("id"),
                    "like_count": entry.get("like_count"),
                    "comment_count": entry.get("comment_count"),
                },
            ))
        return items

    @staticmethod
    def _extract(opts: dict, url: str) -> dict:
        import yt_dlp
        with yt_dlp.YoutubeDL(opts) as ydl:
            return ydl.extract_info(url, download=False) or {}
