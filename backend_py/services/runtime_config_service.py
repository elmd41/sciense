from __future__ import annotations

from typing import Any, Dict

from ..config import API_KEY, BASE_URL, MODEL, PROVIDER, TTS_API_KEY, TTS_BASE_URL, TTS_MODEL
from ..db import get_connection, utc_now_iso

AI_API_KEY_SETTING = 'ai_api_key'
TTS_API_KEY_SETTING = 'ali_tts_api_key'


def _read_setting_value(key: str) -> str:
    with get_connection() as connection:
        row = connection.execute(
            'SELECT value FROM app_settings WHERE key = ?',
            (key,),
        ).fetchone()
    return str(row['value']).strip() if row and row['value'] else ''


def _upsert_setting_value(key: str, value: str) -> None:
    normalized = value.strip()
    with get_connection() as connection:
        connection.execute(
            '''
            INSERT INTO app_settings(key, value, updated_at)
            VALUES(?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET
              value = excluded.value,
              updated_at = excluded.updated_at
            ''',
            (key, normalized, utc_now_iso()),
        )


def _delete_setting_value(key: str) -> None:
    with get_connection() as connection:
        connection.execute(
            'DELETE FROM app_settings WHERE key = ?',
            (key,),
        )


def _mask_secret(value: str) -> str | None:
    token = value.strip()
    if not token:
        return None
    if len(token) <= 8:
        return '*' * len(token)
    return f'{token[:4]}***{token[-4:]}'


def get_effective_ai_api_key() -> str:
    return _read_setting_value(AI_API_KEY_SETTING) or API_KEY


def get_effective_tts_api_key() -> str:
    dedicated_tts_key = _read_setting_value(TTS_API_KEY_SETTING)
    if dedicated_tts_key:
        return dedicated_tts_key

    return get_effective_ai_api_key() or TTS_API_KEY


def get_ai_runtime_config() -> Dict[str, Any]:
    key = get_effective_ai_api_key()
    return {
        'provider': PROVIDER,
        'model': MODEL,
        'baseUrl': BASE_URL,
        'apiKey': key,
        'configured': bool(key),
    }


def get_tts_runtime_config() -> Dict[str, Any]:
    dedicated_tts_key = _read_setting_value(TTS_API_KEY_SETTING)
    effective_tts_key = get_effective_tts_api_key()
    return {
        'model': TTS_MODEL,
        'baseUrl': TTS_BASE_URL,
        'apiKey': effective_tts_key,
        'configured': bool(effective_tts_key),
        'useAiForTts': not bool(dedicated_tts_key),
    }


def build_admin_ai_settings() -> Dict[str, Any]:
    ai_key_from_db = _read_setting_value(AI_API_KEY_SETTING)
    tts_key_from_db = _read_setting_value(TTS_API_KEY_SETTING)
    effective_ai_key = ai_key_from_db or API_KEY
    effective_tts_key = tts_key_from_db or effective_ai_key or TTS_API_KEY

    return {
        'provider': PROVIDER,
        'model': MODEL,
        'configured': bool(effective_ai_key),
        'ttsConfigured': bool(effective_tts_key),
        'aiApiKeyMasked': _mask_secret(effective_ai_key),
        'ttsApiKeyMasked': _mask_secret(effective_tts_key),
        'useAiForTts': not bool(tts_key_from_db),
    }


def save_admin_ai_settings(
    *,
    ai_api_key: str,
    use_ai_for_tts: bool,
    tts_api_key: str = '',
) -> Dict[str, Any]:
    provided_ai_key = ai_api_key.strip()
    current_ai_key = get_effective_ai_api_key().strip()
    next_ai_key = provided_ai_key or current_ai_key

    if not next_ai_key:
        raise ValueError('AI API Key 不能为空。')

    _upsert_setting_value(AI_API_KEY_SETTING, next_ai_key)

    if use_ai_for_tts:
        _delete_setting_value(TTS_API_KEY_SETTING)
    else:
        existing_tts_key = _read_setting_value(TTS_API_KEY_SETTING)
        normalized_tts_key = tts_api_key.strip() or existing_tts_key
        if not normalized_tts_key:
            raise ValueError('关闭“复用 AI Key”时，必须填写独立 TTS Key。')
        _upsert_setting_value(TTS_API_KEY_SETTING, normalized_tts_key)

    return build_admin_ai_settings()
