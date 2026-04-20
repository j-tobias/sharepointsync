from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from sharepointsync.api.auth import require_auth
from sharepointsync.models import OWUIKnowledgeBase, ProbeRequest, ProbeResponse
from sharepointsync.n8n_client import N8nClient
from sharepointsync.owui_client import OWUIClient

router = APIRouter(tags=["owui"])


def _make_clients(cfg: dict[str, str]) -> tuple[N8nClient, OWUIClient]:
    n8n = N8nClient(
        cfg.get("n8n_base_url", ""),
        cfg.get("n8n_username", ""),
        cfg.get("n8n_password", ""),
    )
    owui = OWUIClient(cfg.get("owui_base_url", ""), cfg.get("owui_api_key", ""))
    return n8n, owui


@router.get("/owui/knowledge-bases", response_model=list[OWUIKnowledgeBase])
async def list_knowledge_bases(
    _: str = Depends(require_auth), request: Request = None
) -> list[OWUIKnowledgeBase]:
    store = request.app.state.store
    cfg = await store.get_full_config()
    owui = OWUIClient(cfg.get("owui_base_url", ""), cfg.get("owui_api_key", ""))
    try:
        return await owui.list_knowledge_bases()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"OWUI error: {e}")


@router.post("/probe", response_model=ProbeResponse)
async def probe(
    body: ProbeRequest,
    _: str = Depends(require_auth),
    request: Request = None,
) -> ProbeResponse:
    store = request.app.state.store
    cfg = await store.get_full_config()
    n8n, owui = _make_clients(cfg)

    sp_ok, sp_err = True, None
    try:
        await n8n.get_items(body.sharepoint_site_id)
    except Exception as e:
        sp_ok, sp_err = False, str(e)

    kb_ok, kb_err = True, None
    try:
        kb = await owui.get_knowledge_base(body.owui_kb_id)
        if kb is None:
            kb_ok, kb_err = False, "Knowledge base not found"
    except Exception as e:
        kb_ok, kb_err = False, str(e)

    return ProbeResponse(
        sharepoint_ok=sp_ok,
        owui_kb_ok=kb_ok,
        sharepoint_error=sp_err,
        owui_kb_error=kb_err,
    )
