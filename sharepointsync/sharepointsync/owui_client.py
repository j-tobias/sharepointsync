from __future__ import annotations

import httpx

from sharepointsync.models import OWUIKnowledgeBase


class OWUIClient:
    def __init__(self, base_url: str, api_key: str) -> None:
        self._base_url = base_url.rstrip("/")
        self._headers = {"Authorization": f"Bearer {api_key}"}

    async def list_knowledge_bases(self) -> list[OWUIKnowledgeBase]:
        async with httpx.AsyncClient(headers=self._headers, timeout=15) as client:
            resp = await client.get(f"{self._base_url}/api/v1/knowledge/")
            resp.raise_for_status()
        return [
            OWUIKnowledgeBase(
                id=kb["id"],
                name=kb["name"],
                description=kb.get("description"),
            )
            for kb in resp.json()
        ]

    async def get_knowledge_base(self, kb_id: str) -> OWUIKnowledgeBase | None:
        async with httpx.AsyncClient(headers=self._headers, timeout=15) as client:
            resp = await client.get(f"{self._base_url}/api/v1/knowledge/{kb_id}")
            if resp.status_code == 404:
                return None
            resp.raise_for_status()
        kb = resp.json()
        return OWUIKnowledgeBase(
            id=kb["id"],
            name=kb["name"],
            description=kb.get("description"),
        )

    async def upload_file(self, kb_id: str, filename: str, content: bytes) -> str:
        async with httpx.AsyncClient(headers=self._headers, timeout=120) as client:
            upload_resp = await client.post(
                f"{self._base_url}/api/v1/files/",
                files={"file": (filename, content, "application/pdf")},
            )
            upload_resp.raise_for_status()
            file_id = upload_resp.json()["id"]

            add_resp = await client.post(
                f"{self._base_url}/api/v1/knowledge/{kb_id}/file/add",
                json={"file_id": file_id},
                headers={**self._headers, "Content-Type": "application/json"},
            )
            add_resp.raise_for_status()
        return file_id

    async def remove_file(self, kb_id: str, file_id: str) -> None:
        async with httpx.AsyncClient(headers=self._headers, timeout=30) as client:
            resp = await client.post(
                f"{self._base_url}/api/v1/knowledge/{kb_id}/file/remove",
                json={"file_id": file_id},
                headers={**self._headers, "Content-Type": "application/json"},
            )
            resp.raise_for_status()
