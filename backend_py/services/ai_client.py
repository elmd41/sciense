from __future__ import annotations

from typing import Any, Dict, List

from openai import AsyncOpenAI

from ..utils.string_utils import parse_json_object
from .runtime_config_service import get_ai_runtime_config


def has_ai_client() -> bool:
    return bool(get_ai_runtime_config().get('configured'))


def _flatten_content(content: Any) -> str:
    if isinstance(content, str):
        return content

    if isinstance(content, list):
        chunks: List[str] = []
        for item in content:
            if isinstance(item, dict) and item.get('type') == 'text':
                chunks.append(str(item.get('text') or ''))
            elif hasattr(item, 'text'):
                chunks.append(str(getattr(item, 'text')))
        return ''.join(chunks)

    return ''


async def create_json_completion(
    *,
    messages: List[Dict[str, str]],
    temperature: float,
    max_tokens: int,
) -> Dict[str, Any]:
    runtime = get_ai_runtime_config()
    if not runtime.get('configured'):
        raise RuntimeError('AI client unavailable.')

    client = AsyncOpenAI(
        api_key=str(runtime.get('apiKey') or ''),
        base_url=runtime.get('baseUrl') or None,
    )

    request: Dict[str, Any] = {
        'model': runtime.get('model'),
        'temperature': temperature,
        'max_tokens': max_tokens,
        'response_format': {'type': 'json_object'},
        'messages': messages,
    }

    provider = str(runtime.get('provider') or '')
    model = str(runtime.get('model') or '')
    if provider == 'qwen' and model.lower().startswith('qwen3'):
        request['extra_body'] = {'enable_thinking': False}

    result = await client.chat.completions.create(**request)
    content = _flatten_content(result.choices[0].message.content)
    parsed = parse_json_object(content)

    if not parsed:
        raise RuntimeError(f'JSON parse failed. raw={content[:280]}')

    return parsed
