from __future__ import annotations

import bcrypt
from fastapi import APIRouter, Depends, Request

from sharepointsync.api.auth import require_auth
from sharepointsync.models import ConfigResponse, ConfigUpdate

router = APIRouter(tags=["config"])


@router.get("/config", response_model=ConfigResponse)
async def get_config(_: str = Depends(require_auth), request: Request = None) -> ConfigResponse:
    store = request.app.state.store
    cfg = await store.get_full_config()
    return ConfigResponse(
        owui_base_url=cfg.get("owui_base_url", ""),
        owui_api_key=cfg.get("owui_api_key", ""),
        n8n_base_url=cfg.get("n8n_base_url", ""),
        n8n_username=cfg.get("n8n_username", ""),
        n8n_password=cfg.get("n8n_password", ""),
        app_username=cfg.get("app_username", "admin"),
    )


@router.put("/config", response_model=ConfigResponse)
async def update_config(
    body: ConfigUpdate,
    _: str = Depends(require_auth),
    request: Request = None,
) -> ConfigResponse:
    store = request.app.state.store
    if body.owui_base_url is not None:
        await store.set_config("owui_base_url", body.owui_base_url)
    if body.owui_api_key is not None:
        await store.set_config("owui_api_key", body.owui_api_key)
    if body.n8n_base_url is not None:
        await store.set_config("n8n_base_url", body.n8n_base_url)
    if body.n8n_username is not None:
        await store.set_config("n8n_username", body.n8n_username)
    if body.n8n_password is not None:
        await store.set_config("n8n_password", body.n8n_password)
    if body.app_username is not None:
        await store.set_config("app_username", body.app_username)
    if body.new_password is not None:
        hashed = bcrypt.hashpw(body.new_password.encode(), bcrypt.gensalt()).decode()
        await store.set_config("app_password_hash", hashed)

    cfg = await store.get_full_config()
    return ConfigResponse(
        owui_base_url=cfg.get("owui_base_url", ""),
        owui_api_key=cfg.get("owui_api_key", ""),
        n8n_base_url=cfg.get("n8n_base_url", ""),
        n8n_username=cfg.get("n8n_username", ""),
        n8n_password=cfg.get("n8n_password", ""),
        app_username=cfg.get("app_username", "admin"),
    )
