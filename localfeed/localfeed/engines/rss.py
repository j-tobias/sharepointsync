from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone

import feedparser
import httpx
from bs4 import BeautifulSoup

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem, Source

logger = logging.getLogger(__name__)


def _clean_html(html: str) -> str:
    return BeautifulSoup(html, "lxml").get_text(separator=" ", strip=True)


def _find_image(entry: feedparser.FeedParserDict) -> str | None:
    for attr in ("media_content", "media_thumbnail"):
        media = getattr(entry, attr, None)
        if media and isinstance(media, list) and media[0].get("url"):
            return media[0]["url"]
    for content in getattr(entry, "content", []):
        soup = BeautifulSoup(content.get("value", ""), "lxml")
        img = soup.find("img")
        if img and img.get("src"):
            return img["src"]
    summary = getattr(entry, "summary", "")
    if summary:
        soup = BeautifulSoup(summary, "lxml")
        img = soup.find("img")
        if img and img.get("src"):
            return img["src"]
    return None


def _parse_feed(text: str, url: str) -> feedparser.FeedParserDict:
    return feedparser.parse(text, response_headers={"content-location": url})


class RSSEngine(SourceEngine):
    def __init__(self, source: Source) -> None:
        super().__init__(source)

    def validate_config(self) -> None:
        url = self.source.config.get("url", "")
        if not url or not url.startswith("http"):
            raise ValueError("RSS source requires a valid 'url' starting with http")

    async def collect(self) -> list[RawItem]:
        url: str = self.source.config["url"]
        try:
            async with httpx.AsyncClient(follow_redirects=True, timeout=10) as client:
                resp = await client.get(url)
                resp.raise_for_status()
                text = resp.text
        except Exception as exc:
            logger.error("RSS fetch failed for %s: %s", url, exc)
            return []

        feed = await asyncio.to_thread(_parse_feed, text, url)
        items: list[RawItem] = []
        for entry in feed.entries:
            raw_content = ""
            if hasattr(entry, "content") and entry.content:
                raw_content = entry.content[0].get("value", "")
            elif hasattr(entry, "summary"):
                raw_content = entry.summary or ""

            content = _clean_html(raw_content) if raw_content else ""
            if not content:
                content = getattr(entry, "title", "") or ""

            pub = None
            if hasattr(entry, "published_parsed") and entry.published_parsed:
                pub = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
            else:
                pub = datetime.now(timezone.utc)

            items.append(
                RawItem(
                    source_id=self.source.id,
                    source_type="rss",
                    title=getattr(entry, "title", None),
                    content=content,
                    url=getattr(entry, "link", None),
                    author=getattr(entry, "author", None),
                    published_at=pub,
                    image_url=_find_image(entry),
                    raw=dict(entry),
                )
            )
        return items
