from __future__ import annotations

import asyncio
import email
import imaplib
import logging
from datetime import datetime, timezone
from email.header import decode_header
from email.utils import parsedate_to_datetime

from bs4 import BeautifulSoup

from localfeed.engines.base import SourceEngine
from localfeed.models import RawItem, Source

logger = logging.getLogger(__name__)


def _decode_header_value(value: str | bytes | None) -> str:
    if value is None:
        return ""
    parts = decode_header(value)
    decoded = []
    for part, charset in parts:
        if isinstance(part, bytes):
            decoded.append(part.decode(charset or "utf-8", errors="replace"))
        else:
            decoded.append(part)
    return " ".join(decoded)


def _extract_content(msg: email.message.Message) -> tuple[str, str | None]:
    """Returns (plain_text_content, first_image_url_or_none)."""
    html_body = ""
    text_body = ""
    image_url: str | None = None

    for part in msg.walk():
        ct = part.get_content_type()
        if ct == "text/html" and not html_body:
            payload = part.get_payload(decode=True)
            if payload:
                charset = part.get_content_charset() or "utf-8"
                html_body = payload.decode(charset, errors="replace")
        elif ct == "text/plain" and not text_body:
            payload = part.get_payload(decode=True)
            if payload:
                charset = part.get_content_charset() or "utf-8"
                text_body = payload.decode(charset, errors="replace")

    if html_body:
        soup = BeautifulSoup(html_body, "lxml")
        img = soup.find("img")
        if img and img.get("src") and img["src"].startswith("http"):
            image_url = img["src"]
        content = soup.get_text(separator=" ", strip=True)
    else:
        content = text_body

    return content, image_url


def _fetch_emails(cfg: dict) -> list[dict]:
    host: str = cfg["host"]
    port: int = int(cfg.get("port", 993))
    username: str = cfg["username"]
    password: str = cfg["password"]
    folder: str = cfg.get("folder", "INBOX")
    max_items: int = int(cfg.get("max_items", 20))
    use_ssl: bool = bool(cfg.get("ssl", True))

    results: list[dict] = []

    if use_ssl:
        conn = imaplib.IMAP4_SSL(host, port)
    else:
        conn = imaplib.IMAP4(host, port)

    try:
        conn.login(username, password)
        conn.select(folder)
        status, data = conn.search(None, "UNSEEN")
        if status != "OK":
            return results

        uid_list = data[0].split()
        # Take last max_items
        uid_list = uid_list[-max_items:]

        for uid in uid_list:
            try:
                status, msg_data = conn.fetch(uid, "(RFC822)")
                if status != "OK":
                    continue
                raw = msg_data[0][1]
                msg = email.message_from_bytes(raw)

                subject = _decode_header_value(msg.get("Subject"))
                from_addr = _decode_header_value(msg.get("From"))
                date_str = msg.get("Date")
                pub: datetime | None = None
                if date_str:
                    try:
                        pub = parsedate_to_datetime(date_str)
                    except Exception:
                        pub = datetime.now(timezone.utc)

                content, image_url = _extract_content(msg)
                results.append(
                    {
                        "title": subject,
                        "author": from_addr,
                        "published_at": pub,
                        "content": content,
                        "image_url": image_url,
                        "uid": uid.decode(),
                    }
                )
                # Mark as seen
                conn.store(uid, "+FLAGS", "\\Seen")
            except Exception as exc:
                logger.warning("Skipping email uid %s: %s", uid, exc)
                continue
    finally:
        try:
            conn.logout()
        except Exception:
            pass

    return results


class EmailIMAPEngine(SourceEngine):
    def __init__(self, source: Source) -> None:
        super().__init__(source)

    def validate_config(self) -> None:
        cfg = self.source.config
        for field in ("host", "username", "password"):
            if not cfg.get(field):
                raise ValueError(f"Email source requires '{field}'")

    async def collect(self) -> list[RawItem]:
        try:
            raw_emails = await asyncio.to_thread(_fetch_emails, self.source.config)
        except Exception as exc:
            logger.error("Email collect failed: %s", exc)
            return []

        items: list[RawItem] = []
        for e in raw_emails:
            items.append(
                RawItem(
                    source_id=self.source.id,
                    source_type="email",
                    title=e["title"],
                    content=e["content"] or "(no content)",
                    url=None,
                    author=e["author"],
                    published_at=e["published_at"] or datetime.now(timezone.utc),
                    image_url=e["image_url"],
                    raw={"uid": e["uid"], "subject": e["title"], "from": e["author"]},
                )
            )
        return items
