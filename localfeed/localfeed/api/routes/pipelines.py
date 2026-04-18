from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Request

from localfeed.models import Pipeline, PipelineCreate, PipelineUpdate, Source
from localfeed.pipelines import PIPELINE_TYPES

router = APIRouter(tags=["pipelines"])


@router.get("/pipelines")
async def list_pipelines(request: Request) -> list[Pipeline]:
    return await request.app.state.store.get_pipelines()


@router.get("/pipelines/types")
async def list_pipeline_types() -> list[str]:
    return PIPELINE_TYPES


@router.post("/pipelines", status_code=201)
async def create_pipeline(body: PipelineCreate, request: Request) -> Pipeline:
    if body.type not in PIPELINE_TYPES:
        raise HTTPException(status_code=422, detail=f"Unknown pipeline type: {body.type!r}")
    pipeline = Pipeline(
        id=str(uuid.uuid4()),
        name=body.name,
        type=body.type,
        config=body.config,
        enabled=body.enabled,
    )
    return await request.app.state.store.create_pipeline(pipeline)


@router.get("/pipelines/{pipeline_id}")
async def get_pipeline(pipeline_id: str, request: Request) -> Pipeline:
    pipeline = await request.app.state.store.get_pipeline(pipeline_id)
    if not pipeline:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    return pipeline


@router.put("/pipelines/{pipeline_id}")
async def update_pipeline(
    pipeline_id: str, body: PipelineUpdate, request: Request
) -> Pipeline:
    if not await request.app.state.store.get_pipeline(pipeline_id):
        raise HTTPException(status_code=404, detail="Pipeline not found")
    updates = body.model_dump(exclude_none=True)
    return await request.app.state.store.update_pipeline(pipeline_id, updates)


@router.delete("/pipelines/{pipeline_id}", status_code=204)
async def delete_pipeline(pipeline_id: str, request: Request) -> None:
    if not await request.app.state.store.get_pipeline(pipeline_id):
        raise HTTPException(status_code=404, detail="Pipeline not found")
    await request.app.state.store.delete_pipeline(pipeline_id)


@router.get("/pipelines/{pipeline_id}/sources")
async def get_pipeline_sources(pipeline_id: str, request: Request) -> list[Source]:
    if not await request.app.state.store.get_pipeline(pipeline_id):
        raise HTTPException(status_code=404, detail="Pipeline not found")
    return await request.app.state.store.get_sources_for_pipeline(pipeline_id)


@router.post("/pipelines/{pipeline_id}/sources/{source_id}", status_code=204)
async def assign_source(pipeline_id: str, source_id: str, request: Request) -> None:
    store = request.app.state.store
    if not await store.get_pipeline(pipeline_id):
        raise HTTPException(status_code=404, detail="Pipeline not found")
    if not await store.get_source(source_id):
        raise HTTPException(status_code=404, detail="Source not found")
    await store.assign_source_to_pipeline(source_id, pipeline_id)


@router.delete("/pipelines/{pipeline_id}/sources/{source_id}", status_code=204)
async def unassign_source(pipeline_id: str, source_id: str, request: Request) -> None:
    await request.app.state.store.unassign_source_from_pipeline(source_id, pipeline_id)


@router.get("/pipelines/assignments/all")
async def get_all_assignments(request: Request) -> list[dict]:
    return await request.app.state.store.get_all_assignments()
