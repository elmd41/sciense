from __future__ import annotations

from typing import Any, Dict


telemetry: Dict[str, Any] = {
    'lastQuestionSource': 'none',
    'lastQuestionMode': 'idle',
    'lastQuestionBatchCount': 0,
    'lastQuestionDurationMs': 0,
    'lastError': None,
}


def log_ai_event(kind: str, details: Dict[str, Any]) -> None:
    parts = [f'{key}={value}' for key, value in details.items() if value not in (None, '', [])]
    print(f"[AI][{kind}] {' '.join(parts)}".rstrip())


def record_question_batch_telemetry(
    *,
    mode: str = 'boot',
    source: str,
    count: int,
    duration_ms: int,
    error: Exception | None = None,
) -> None:
    telemetry['lastQuestionSource'] = source
    telemetry['lastQuestionMode'] = mode
    telemetry['lastQuestionBatchCount'] = count
    telemetry['lastQuestionDurationMs'] = duration_ms
    telemetry['lastError'] = str(getattr(error, 'message', error)) if error else None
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
    error: Exception | None = None,
) -> None:
    telemetry['lastQuestionSource'] = source
    telemetry['lastQuestionMode'] = mode
    telemetry['lastQuestionBatchCount'] = 1
    telemetry['lastQuestionDurationMs'] = duration_ms
    telemetry['lastError'] = str(getattr(error, 'message', error)) if error else None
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
