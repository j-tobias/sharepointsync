from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, Request

from localfeed.models import FeedItem, FeedResponse, MarkReadRequest

router = APIRouter(tags=["feed"])


@router.get("/feed", response_model=FeedResponse)
async def get_feed(
    request: Request,
    source_id: str | None = Query(None),
    category: str | None = Query(None),
    tag: str | None = Query(None),
    search: str | None = Query(None),
    sort: str = Query("collected_at"),
    order: str = Query("desc"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
) -> FeedResponse:
    items, total = await request.app.state.store.get_feed(
        source_id=source_id,
        category=category,
        tag=tag,
        search=search,
        sort=sort,
        order=order,
        page=page,
        limit=limit,
    )
    return FeedResponse(items=items, total=total, page=page, limit=limit)


@router.get("/feed/{item_id}", response_model=FeedItem)
async def get_item(item_id: str, request: Request) -> FeedItem:
    item = await request.app.state.store.get_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.patch("/feed/{item_id}", response_model=FeedItem)
async def patch_item(item_id: str, body: MarkReadRequest, request: Request) -> FeedItem:
    item = await request.app.state.store.get_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    await request.app.state.store.mark_read(item_id, body.is_read)
    return await request.app.state.store.get_item(item_id)
