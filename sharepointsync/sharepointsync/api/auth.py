from __future__ import annotations

import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_tokens: dict[str, str] = {}

bearer_scheme = HTTPBearer(auto_error=True)


def create_token(username: str) -> str:
    token = str(uuid.uuid4())
    _tokens[token] = username
    return token


def revoke_token(token: str) -> None:
    _tokens.pop(token, None)


def require_auth(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> str:
    token = credentials.credentials
    username = _tokens.get(token)
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return username
