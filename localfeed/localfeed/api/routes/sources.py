from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Request

from localfeed.engines.bluesky import BlueskyEngine
from localfeed.engines.email_imap import EmailIMAPEngine
from localfeed.engines.instagram import InstagramEngine
from localfeed.engines.rss import RSSEngine
from localfeed.engines.rsshub import RSSHubEngine
from localfeed.models import Pipeline, Source, SourceCreate, SourceUpdate

router = APIRouter(tags=["sources"])

_ENGINE_MAP = {
    "rss": RSSEngine,
    "bluesky": BlueskyEngine,
    "email": EmailIMAPEngine,
    "instagram": InstagramEngine,
    "rsshub": RSSHubEngine,
}


def _validate_source(source: Source) -> None:
    engine_cls = _ENGINE_MAP.get(source.type)
    if not engine_cls:
        raise HTTPException(status_code=422, detail=f"Unknown source type: {source.type}")
    try:
        engine_cls(source).validate_config()
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/sources")
async def list_sources(request: Request) -> list[Source]:
    return await request.app.state.store.get_sources()


@router.post("/sources", status_code=201)
async def create_source(body: SourceCreate, request: Request) -> Source:
    source = Source(
        id=str(uuid.uuid4()),
        name=body.name,
        type=body.type,
        config=body.config,
        enabled=body.enabled,
        interval_minutes=body.interval_minutes,
    )
    _validate_source(source)
    created = await request.app.state.store.create_source(source)
    if created.enabled:
        await request.app.state.collector.schedule_source(created)
    return created


@router.put("/sources/{source_id}")
async def update_source(source_id: str, body: SourceUpdate, request: Request) -> Source:
    store = request.app.state.store
    existing = await store.get_source(source_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Source not found")

    updates = body.model_dump(exclude_none=True)
    updated = await store.update_source(source_id, updates)

    # Re-validate if config changed
    if "config" in updates or "type" in updates:
        _validate_source(updated)

    # Re-schedule if interval or enabled changed
    if "interval_minutes" in updates or "enabled" in updates:
        collector = request.app.state.collector
        if updated.enabled:
            await collector.schedule_source(updated)
        else:
            await collector.unschedule_source(source_id)

    return updated


@router.delete("/sources/{source_id}", status_code=204)
async def delete_source(source_id: str, request: Request) -> None:
    store = request.app.state.store
    existing = await store.get_source(source_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Source not found")
    await request.app.state.collector.unschedule_source(source_id)
    await store.delete_source(source_id)


@router.get("/sources/{source_id}/pipelines")
async def get_source_pipelines(source_id: str, request: Request) -> list[Pipeline]:
    if not await request.app.state.store.get_source(source_id):
        raise HTTPException(status_code=404, detail="Source not found")
    return await request.app.state.store.get_pipelines_for_source(source_id)


@router.post("/sources/{source_id}/collect")
async def trigger_collect(source_id: str, request: Request) -> dict[str, int]:
    existing = await request.app.state.store.get_source(source_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Source not found")
    new_items = await request.app.state.collector.collect_source(source_id)
    return {"new_items": new_items}
