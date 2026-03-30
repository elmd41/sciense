from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from ..db import get_connection


telemetry: Dict[str, Any] = {
    'lastQuestionSource': 'none',
    'lastQuestionMode': 'idle',
    'lastQuestionBatchCount': 0,
    'lastQuestionDurationMs': 0,
    'lastError': None,
}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def increment_questions_served(count: int = 1) -> int:
    """增加累计出题数，返回更新后的总数"""
    with get_connection() as conn:
        # 获取当前值
        row = conn.execute(
            "SELECT value FROM app_settings WHERE key = 'total_questions_served'"
        ).fetchone()
        current = int(row['value']) if row else 0
        
        # 更新或插入
        new_total = current + count
        now = _utc_now_iso()
        conn.execute(
            """
            INSERT INTO app_settings (key, value, updated_at)
            VALUES ('total_questions_served', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?
            """,
            (str(new_total), now, str(new_total), now),
        )
        return new_total


def get_total_questions_served() -> int:
    """获取累计出题数"""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT value FROM app_settings WHERE key = 'total_questions_served'"
        ).fetchone()
        return int(row['value']) if row else 0


def log_ai_event(kind: str, details: Dict[str, Any]) -> None:
    parts = [f'{key}={value}' for key, value in details.items() if value not in (None, '', [])]
    print(f"[AI][{kind}] {' '.join(parts)}".rstrip())


def record_question_batch_telemetry(
    *,
    mode: str = 'boot',
    source: str,
    count: int,
    duration_ms: int,
    error: Optional[Exception] = None,
) -> None:
    telemetry['lastQuestionSource'] = source
    telemetry['lastQuestionMode'] = mode
    telemetry['lastQuestionBatchCount'] = count
    telemetry['lastQuestionDurationMs'] = duration_ms
    telemetry['lastError'] = str(getattr(error, 'message', error)) if error else None
    
    # 累计出题数
    increment_questions_served(count)
    
    log_ai_event(
        'question-batch',
        {
            'mode': mode,
            'source': source,
            'count': count,
            'durationMs': duration_ms,
            'error': telemetry['lastError'],
        },
    )


def record_question_telemetry(
    *,
    mode: str = 'single',
    source: str,
    duration_ms: int,
    error: Optional[Exception] = None,
) -> None:
    telemetry['lastQuestionSource'] = source
    telemetry['lastQuestionMode'] = mode
    telemetry['lastQuestionBatchCount'] = 1
    telemetry['lastQuestionDurationMs'] = duration_ms
    telemetry['lastError'] = str(getattr(error, 'message', error)) if error else None
    
    # 累计出题数
    increment_questions_served(1)
    
    log_ai_event(
        'question',
        {
            'mode': mode,
            'source': source,
            'durationMs': duration_ms,
            'error': telemetry['lastError'],
        },
    )


def get_ai_telemetry() -> Dict[str, Any]:
    return telemetry.copy()
