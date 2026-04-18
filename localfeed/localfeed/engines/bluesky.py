from __future__ import annotations

import logging
from datetime import datetime, timezone

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem, Source

logger = logging.getLogger(__name__)


def _at_uri_to_url(uri: str, did: str) -> str:
    # at://did:plc:.../app.bsky.feed.post/rkey → https://bsky.app/profile/{did}/post/{rkey}
    parts = uri.split("/")
    rkey = parts[-1] if parts else ""
    return f"https://bsky.app/profile/{did}/post/{rkey}"


class BlueskyEngine(SourceEngine):
    def __init__(self, source: Source) -> None:
        super().__init__(source)

    def validate_config(self) -> None:
        cfg = self.source.config
        if not cfg.get("handle"):
            raise ValueError("Bluesky source requires 'handle'")
        if not cfg.get("password"):
            raise ValueError("Bluesky source requires 'password' (app password)")

    async def collect(self) -> list[RawItem]:
        try:
            from atproto import AsyncClient
            from atproto_client.models.app.bsky.embed import images as bsky_images
        except ImportError:
            logger.error("atproto package not installed")
            return []

        cfg = self.source.config
        feed_type: str = cfg.get("feed_type", "author_feed")
        limit: int = int(cfg.get("limit", 50))

        try:
            client = AsyncClient()
            await client.login(cfg["handle"], cfg["password"])

            if feed_type == "timeline":
                response = await client.get_timeline(limit=limit)
                posts = [fp.post for fp in response.feed]
            else:
                target = cfg.get("target_handle", cfg["handle"])
                response = await client.get_author_feed(actor=target, limit=limit)
                posts = [fp.post for fp in response.feed]
        except Exception as exc:
            logger.error("Bluesky collect failed: %s", exc)
            return []

        items: list[RawItem] = []
        for post in posts:
            try:
                record = post.record
                text: str = getattr(record, "text", "") or ""
                did: str = post.author.did
                url = _at_uri_to_url(post.uri, did)
                author = post.author.display_name or post.author.handle

                pub = None
                indexed = post.indexed_at
                if indexed:
                    if isinstance(indexed, str):
                        pub = datetime.fromisoformat(indexed.replace("Z", "+00:00"))
                    elif isinstance(indexed, datetime):
                        pub = indexed
                if pub is None:
                    pub = datetime.now(timezone.utc)

                image_url: str | None = None
                if post.embed and hasattr(post.embed, "images"):
                    imgs = post.embed.images
                    if imgs:
                        image_url = getattr(imgs[0], "fullsize", None)

                items.append(
                    RawItem(
                        source_id=self.source.id,
                        source_type="bluesky",
                        title=None,
                        content=text,
                        url=url,
                        author=author,
                        published_at=pub,
                        image_url=image_url,
                        raw={"uri": post.uri, "cid": post.cid, "text": text},
                    )
                )
            except Exception as exc:
                logger.warning("Skipping Bluesky post: %s", exc)
                continue

        return items
