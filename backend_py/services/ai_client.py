from __future__ import annotations

from typing import Any, Dict, List

from openai import AsyncOpenAI

from ..config import API_KEY, BASE_URL, HAS_API_KEY, MODEL, PROVIDER
from ..utils.string_utils import parse_json_object

client = AsyncOpenAI(api_key=API_KEY, base_url=BASE_URL) if HAS_API_KEY else None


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
    if client is None:
        raise RuntimeError('AI client unavailable.')

    request: Dict[str, Any] = {
        'model': MODEL,
        'temperature': temperature,
        'max_tokens': max_tokens,
        'response_format': {'type': 'json_object'},
        'messages': messages,
    }

    if PROVIDER == 'qwen' and MODEL.lower().startswith('qwen3'):
        request['extra_body'] = {'enable_thinking': False}

    result = await client.chat.completions.create(**request)
    content = _flatten_content(result.choices[0].message.content)
    parsed = parse_json_object(content)

    if not parsed:
        raise RuntimeError(f'JSON parse failed. raw={content[:280]}')

    return parsed
