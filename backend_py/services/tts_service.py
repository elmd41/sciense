from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any, Dict, Optional

import httpx

from ..db import file_from_cache, utc_now_iso
from .admin_service import get_active_tts_profile, get_cached_tts_generation, get_tts_profile, upsert_tts_generation
from .runtime_config_service import get_tts_runtime_config


def _build_cache_key(profile: Dict[str, Any], text: str, default_model: str) -> str:
    digest = hashlib.sha256(
        '|'.join(
            [
                profile.get('provider', 'dashscope'),
                profile.get('model', default_model),
                profile.get('voice', 'Cherry'),
                profile.get('languageType', 'Chinese'),
                profile.get('instructions', ''),
                str(profile.get('promptOptimize', False)),
                profile.get('outputFormat', 'wav'),
                text,
            ]
        ).encode('utf-8')
    ).hexdigest()
    return digest[:32]


def get_game_tts_config() -> Dict[str, Any]:
    profile = get_active_tts_profile()
    if not profile:
        return {
            'mode': 'browser',
            'enabled': False,
            'profile': None,
        }

    return {
        'mode': 'remote',
        'enabled': True,
        'profile': {
            'id': profile['id'],
            'name': profile['name'],
            'voice': profile['voice'],
            'model': profile['model'],
        },
    }


async def synthesize_text(
    *,
    text: str,
    profile_id: Optional[int ] = None,
    context_tag: str = 'preview',
) -> Dict[str, Any]:
    cleaned_text = text.strip()
    if not cleaned_text:
        raise ValueError('Text is empty.')

    profile = get_tts_profile(profile_id) if profile_id else get_active_tts_profile()
    if not profile:
        raise RuntimeError('No active TTS profile configured.')

    runtime = get_tts_runtime_config()
    cache_key = _build_cache_key(profile, cleaned_text, str(runtime.get('model') or 'qwen3-tts-flash'))
    cached = get_cached_tts_generation(cache_key)
    if cached and Path(cached['assetPath']).exists():
        print(
            f"[TTS] source=cache voice={profile.get('voice')} model={profile.get('model')} "
            f"context={context_tag} chars={len(cleaned_text)}"
        )
        return {
            **cached,
            'cached': True,
            'providerMode': 'remote',
            'playbackSource': 'cache',
            'profile': profile,
        }

    if not runtime.get('configured'):
        raise RuntimeError('Alibaba TTS key is not configured.')

    payload: Dict[str, Any] = {
        'model': profile.get('model') or runtime.get('model'),
        'input': {
            'text': cleaned_text,
        },
        'parameters': {
            'voice': profile.get('voice') or 'Cherry',
            'format': profile.get('outputFormat') or 'wav',
            'language_type': profile.get('languageType') or 'Chinese',
        },
    }

    if profile.get('instructions') and str(profile.get('model', '')).startswith('qwen3-tts-instruct'):
        payload['parameters']['instruction'] = profile['instructions']
        if profile.get('promptOptimize'):
            payload['parameters']['prompt_optimize'] = True

    headers = {
        'Authorization': f"Bearer {runtime.get('apiKey')}",
        'Content-Type': 'application/json',
    }
    endpoint = f"{runtime.get('baseUrl')}/services/aigc/multimodal-generation/generation"

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(endpoint, headers=headers, json=payload)
        response.raise_for_status()
        body = response.json()

        audio = body.get('output', {}).get('audio', {})
        audio_url = audio.get('url')
        if not audio_url:
            raise RuntimeError('Alibaba TTS returned no audio URL.')

        extension = (profile.get('outputFormat') or 'wav').strip().lower() or 'wav'
        asset_name = f'{cache_key}.{extension}'
        asset_path = file_from_cache(asset_name)

        audio_response = await client.get(audio_url)
        audio_response.raise_for_status()
        asset_path.write_bytes(audio_response.content)

    record = upsert_tts_generation(
        {
            'profile_id': profile['id'],
            'cache_key': cache_key,
            'text': cleaned_text,
            'context_tag': context_tag,
            'request_id': body.get('request_id'),
            'characters': body.get('usage', {}).get('characters') or len(cleaned_text),
            'source': 'live',
            'status': 'ready',
            'asset_path': str(asset_path),
            'asset_url': f'/api/admin/tts/assets/{asset_name}',
            'expires_at': audio.get('expires_at'),
            'error_message': None,
            'created_at': utc_now_iso(),
        }
    )

    print(
        f"[TTS] source=live voice={profile.get('voice')} model={profile.get('model')} "
        f"context={context_tag} chars={len(cleaned_text)}"
    )

    return {
        **record,
        'cached': False,
        'providerMode': 'remote',
        'playbackSource': 'live',
        'profile': profile,
    }
