from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request

from sharepointsync.api.auth import require_auth
from sharepointsync.models import RelationCreate, RelationUpdate, SyncRelation, SyncResult

router = APIRouter(tags=["relations"])


@router.get("/relations", response_model=list[SyncRelation])
async def list_relations(
    _: str = Depends(require_auth), request: Request = None
) -> list[SyncRelation]:
    return await request.app.state.store.get_relations()


@router.post("/relations", response_model=SyncRelation, status_code=201)
async def create_relation(
    body: RelationCreate,
    _: str = Depends(require_auth),
    request: Request = None,
) -> SyncRelation:
    store = request.app.state.store
    scheduler = request.app.state.scheduler
    relation = SyncRelation(id=str(uuid.uuid4()), **body.model_dump())
    created = await store.create_relation(relation)
    scheduler.reschedule(created)
    return created


@router.get("/relations/{relation_id}", response_model=SyncRelation)
async def get_relation(
    relation_id: str,
    _: str = Depends(require_auth),
    request: Request = None,
) -> SyncRelation:
    relation = await request.app.state.store.get_relation(relation_id)
    if not relation:
        raise HTTPException(status_code=404, detail="Relation not found")
    return relation


@router.put("/relations/{relation_id}", response_model=SyncRelation)
async def update_relation(
    relation_id: str,
    body: RelationUpdate,
    _: str = Depends(require_auth),
    request: Request = None,
) -> SyncRelation:
    store = request.app.state.store
    scheduler = request.app.state.scheduler
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if "enabled" in body.model_dump():
        updates["enabled"] = int(body.enabled) if body.enabled is not None else updates.get("enabled")
    relation = await store.update_relation(relation_id, updates)
    if not relation:
        raise HTTPException(status_code=404, detail="Relation not found")
    scheduler.reschedule(relation)
    return relation


@router.delete("/relations/{relation_id}", status_code=204)
async def delete_relation(
    relation_id: str,
    _: str = Depends(require_auth),
    request: Request = None,
) -> None:
    store = request.app.state.store
    scheduler = request.app.state.scheduler
    relation = await store.get_relation(relation_id)
    if not relation:
        raise HTTPException(status_code=404, detail="Relation not found")
    scheduler.unschedule(relation_id)
    await store.delete_relation(relation_id)


@router.post("/relations/{relation_id}/sync", response_model=SyncResult)
async def trigger_sync(
    relation_id: str,
    _: str = Depends(require_auth),
    request: Request = None,
) -> SyncResult:
    from sharepointsync.sync_engine import sync_relation
    from sharepointsync.n8n_client import N8nClient
    from sharepointsync.owui_client import OWUIClient

    store = request.app.state.store
    relation = await store.get_relation(relation_id)
    if not relation:
        raise HTTPException(status_code=404, detail="Relation not found")

    cfg = await store.get_full_config()
    n8n = N8nClient(cfg.get("n8n_base_url", ""), cfg.get("n8n_username", ""), cfg.get("n8n_password", ""))
    owui = OWUIClient(cfg.get("owui_base_url", ""), cfg.get("owui_api_key", ""))

    return await sync_relation(relation_id, store, n8n, owui)
