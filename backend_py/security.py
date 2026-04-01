from __future__ import annotations

import secrets

from fastapi import Header, HTTPException

from .config import get_bootstrap_admin_api_key
from .db import get_connection, utc_now_iso

ADMIN_KEY_SETTING = 'admin_api_key'


def _read_admin_key_from_db() -> str:
    with get_connection() as connection:
        row = connection.execute(
            'SELECT value FROM app_settings WHERE key = ?',
            (ADMIN_KEY_SETTING,),
        ).fetchone()
    return str(row['value']).strip() if row and row['value'] else ''


def get_admin_api_key() -> str:
    return _read_admin_key_from_db() or get_bootstrap_admin_api_key()


def is_valid_admin_key(value: str) -> bool:
    admin_api_key = get_admin_api_key()
    candidate = value.strip()
    return bool(candidate and admin_api_key and secrets.compare_digest(candidate, admin_api_key))


def has_admin_key() -> bool:
    return bool(get_admin_api_key())


def seed_admin_key_if_missing() -> None:
    bootstrap_key = get_bootstrap_admin_api_key()
    if not bootstrap_key:
        return

    # 如果环境变量中有密钥，总是更新数据库中的密钥
    with get_connection() as connection:
        connection.execute(
            '''
            INSERT INTO app_settings(key, value, updated_at)
            VALUES(?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              updated_at = excluded.updated_at
            ''',
            (ADMIN_KEY_SETTING, bootstrap_key, utc_now_iso()),
        )


def update_admin_api_key(value: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError('Admin key cannot be empty.')

    updated_at = utc_now_iso()
    with get_connection() as connection:
        connection.execute(
            '''
            INSERT INTO app_settings(key, value, updated_at)
            VALUES(?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              updated_at = excluded.updated_at
            ''',
            (ADMIN_KEY_SETTING, normalized, updated_at),
        )
    return updated_at


def require_admin_key(x_admin_key: str = Header(default='')) -> None:
    if not has_admin_key():
        raise HTTPException(status_code=503, detail='ADMIN_API_KEY is not configured.')

    if not is_valid_admin_key(x_admin_key):
        raise HTTPException(status_code=401, detail='Invalid admin key.')
