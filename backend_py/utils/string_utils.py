from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional


def parse_json_object(value: Optional[str ]) -> Optional[Dict[str, Any]]:
    if not value or not isinstance(value, str):
        return None

    without_fence = value.replace('```json', '').replace('```', '').strip()
    first_brace = without_fence.find('{')
    last_brace = without_fence.rfind('}')

    if first_brace == -1 or last_brace == -1:
        return None

    try:
        return json.loads(without_fence[first_brace:last_brace + 1])
    except json.JSONDecodeError:
        return None


def clamp_id(value: str) -> str:
    return re.sub(r'[^a-z0-9_-]+', '-', value.lower()).strip('-')[:24]


def clamp_text(text: str, max_length: int) -> str:
    return text if len(text) <= max_length else f'{text[:max_length - 1]}…'


def normalize_enum(value: Any, allowed: List[str], fallback: str) -> str:
    return value if value in allowed else fallback


def normalize_reward_type(value: Any) -> str:
    if value == 'ammo':
        return 'weapon'
    return normalize_enum(value, ['weapon', 'shield', 'overdrive'], 'weapon')


def normalize_reward_value(value: Any, fallback: int) -> int:
    try:
        parsed = round(float(value))
    except (TypeError, ValueError):
        parsed = None

    if parsed and parsed > 0:
        return parsed

    return max(1, round(int(fallback or 1)))


def safe_text(value: Any, max_length: int, fallback: str) -> str:
    if not isinstance(value, str):
        return fallback

    trimmed = value.strip()
    return clamp_text(trimmed, max_length) if trimmed else fallback
