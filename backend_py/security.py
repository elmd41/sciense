from __future__ import annotations

import secrets

from fastapi import Header, HTTPException

from .config import ADMIN_API_KEY, HAS_ADMIN_KEY


def require_admin_key(x_admin_key: str = Header(default='')) -> None:
    if not HAS_ADMIN_KEY:
        raise HTTPException(status_code=503, detail='ADMIN_API_KEY is not configured.')

    if not x_admin_key or not secrets.compare_digest(x_admin_key, ADMIN_API_KEY):
        raise HTTPException(status_code=401, detail='Invalid admin key.')
