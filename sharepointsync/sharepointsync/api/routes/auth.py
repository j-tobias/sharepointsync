from __future__ import annotations

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from sharepointsync.api.auth import create_token, require_auth, revoke_token
from sharepointsync.models import LoginRequest, LoginResponse

router = APIRouter(tags=["auth"])

_bearer = HTTPBearer(auto_error=True)


@router.post("/auth/login", response_model=LoginResponse)
async def login(body: LoginRequest, request: Request) -> LoginResponse:
    store = request.app.state.store
    username = await store.get_config_value("app_username", "admin")
    password_hash = await store.get_config_value("app_password_hash", "")

    if body.username != username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if not password_hash or not bcrypt.checkpw(body.password.encode(), password_hash.encode()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    token = create_token(body.username)
    return LoginResponse(token=token)


@router.post("/auth/logout")
async def logout(
    _: str = Depends(require_auth),
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> dict:
    revoke_token(credentials.credentials)
    return {"ok": True}
