from fastapi import APIRouter, Request

router = APIRouter(tags=["config"])


@router.get("/config")
async def get_config(request: Request) -> dict[str, str]:
    return await request.app.state.store.get_config()


@router.put("/config")
async def update_config(body: dict[str, str], request: Request) -> dict[str, str]:
    store = request.app.state.store
    for key, value in body.items():
        await store.set_config(key, value)
    return await store.get_config()
