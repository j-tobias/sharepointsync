from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import unquote, urlparse

import httpx


@dataclass
class SPFileItem:
    id: str
    etag: str
    filename: str
    web_url: str
    last_modified: str


def _extract_filename(web_url: str) -> str:
    path = urlparse(web_url).path
    return unquote(path.split("/")[-1])


def _strip_etag_quotes(etag: str) -> str:
    return etag.strip('"')


class N8nClient:
    def __init__(self, base_url: str, username: str, password: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._auth = (username, password)

    async def get_items(self, site_id: str) -> list[SPFileItem]:
        async with httpx.AsyncClient(auth=self._auth, timeout=30) as client:
            resp = await client.post(
                self._base_url,
                json={"Command": "get-items", "SiteID": site_id},
            )
            resp.raise_for_status()
        items = resp.json()
        result = []
        for item in items:
            etag_raw = item.get("eTag") or item.get("@odata.etag", "")
            result.append(
                SPFileItem(
                    id=str(item["id"]),
                    etag=_strip_etag_quotes(etag_raw),
                    filename=_extract_filename(item["webUrl"]),
                    web_url=item["webUrl"],
                    last_modified=item.get("lastModifiedDateTime", ""),
                )
            )
        return result

    async def get_file(self, site_id: str, file_id: str) -> bytes:
        async with httpx.AsyncClient(auth=self._auth, timeout=120) as client:
            resp = await client.post(
                self._base_url,
                json={"Command": "get-file", "SiteID": site_id, "FileID": file_id},
            )
            resp.raise_for_status()
        return resp.content
