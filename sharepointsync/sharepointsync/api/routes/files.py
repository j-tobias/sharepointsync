from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from sharepointsync.api.auth import require_auth
from sharepointsync.models import ExcludeUpdate, SyncFile

router = APIRouter(tags=["files"])


@router.get("/relations/{relation_id}/files", response_model=list[SyncFile])
async def list_files(
    relation_id: str,
    _: str = Depends(require_auth),
    request: Request = None,
) -> list[SyncFile]:
    store = request.app.state.store
    relation = await store.get_relation(relation_id)
    if not relation:
        raise HTTPException(status_code=404, detail="Relation not found")
    return await store.get_files_for_relation(relation_id)


@router.put("/relations/{relation_id}/files/{file_id}/exclude", response_model=SyncFile)
async def toggle_exclude(
    relation_id: str,
    file_id: str,
    body: ExcludeUpdate,
    _: str = Depends(require_auth),
    request: Request = None,
) -> SyncFile:
    store = request.app.state.store
    file = await store.get_file(file_id)
    if not file or file.relation_id != relation_id:
        raise HTTPException(status_code=404, detail="File not found")
    await store.set_file_excluded(file_id, body.excluded)
    return await store.get_file(file_id)
