from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from ..db import get_connection, utc_now_iso


def _row_to_dict(row: Any) -> Dict[str, Any]:
    detail_payload: Any = None
    raw_detail = row['detail_json']
    if raw_detail:
        try:
            detail_payload = json.loads(raw_detail)
        except json.JSONDecodeError:
            detail_payload = {'raw': raw_detail}

    return {
        'id': row['id'],
        'actionType': row['action_type'],
        'targetType': row['target_type'],
        'targetId': row['target_id'],
        'status': row['status'],
        'detail': detail_payload,
        'createdAt': row['created_at'],
    }


def record_admin_write(
    action_type: str,
    target_type: str,
    *,
    target_id: Optional[int ] = None,
    status: str = 'success',
    detail: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    now = utc_now_iso()
    serialized_detail = json.dumps(detail, ensure_ascii=False) if detail else None

    with get_connection() as connection:
        cursor = connection.execute(
            '''
            INSERT INTO admin_audit_log (
              action_type, target_type, target_id, status, detail_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)
            ''',
            (action_type, target_type, target_id, status, serialized_detail, now),
        )
        row = connection.execute(
            'SELECT * FROM admin_audit_log WHERE id = ?',
            (cursor.lastrowid,),
        ).fetchone()

    if row is None:
        raise LookupError('Admin audit entry not found.')
    return _row_to_dict(row)


def list_admin_writes(limit: int = 8) -> List[Dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM admin_audit_log
            ORDER BY id DESC
            LIMIT ?
            ''',
            (limit,),
        ).fetchall()
    return [_row_to_dict(row) for row in rows]


def get_last_admin_write_at() -> Optional[str ]:
    with get_connection() as connection:
        row = connection.execute(
            '''
            SELECT created_at
            FROM admin_audit_log
            ORDER BY id DESC
            LIMIT 1
            '''
        ).fetchone()
    return row['created_at'] if row else None
