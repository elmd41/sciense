from __future__ import annotations

from typing import Any, Dict, Optional

from ..data.fallbacks import build_fallback_question
from ..utils.request_payload import normalize_choices
from ..utils.string_utils import (
    clamp_id,
    clamp_text,
    normalize_enum,
    normalize_reward_type,
    normalize_reward_value,
)


def normalize_reaction(input_data: Dict[str, Any]) -> Dict[str, Any]:
    return {
        'text': clamp_text(str(input_data.get('text') or '舰桥在线，任务数据已经更新。'), 42),
        'mood': normalize_enum(
            input_data.get('mood'),
            ['watchful', 'delighted', 'supportive', 'alert', 'analytical'],
            'supportive',
        ),
        'animation': normalize_enum(
            input_data.get('animation'),
            ['idle', 'pulse', 'celebrate', 'scan', 'console'],
            'pulse',
        ),
        'priority': normalize_enum(input_data.get('priority'), ['low', 'medium', 'high'], 'medium'),
        'speak': input_data.get('speak') is not False,
        'source': 'live',
    }


def normalize_finale(input_data: Dict[str, Any]) -> Dict[str, Any]:
    return {
        'title': clamp_text(str(input_data.get('title') or '轨道侦察官'), 16),
        'summary': clamp_text(
            str(input_data.get('summary') or '你已经完成本轮星舰任务，舰桥记录下了你的判断节奏与科学理解能力。'),
            80,
        ),
        'badgeStyle': normalize_enum(input_data.get('badgeStyle'), ['nova', 'aurora', 'ember'], 'aurora'),
        'source': 'live',
    }


def normalize_question(input_data: Dict[str, Any], payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    fallback = build_fallback_question(payload)
    choices = normalize_choices(input_data.get('choices'), fallback['choices'])
    correct_id_candidate = str(input_data.get('correctId') or fallback['correctId'])
    correct_id = correct_id_candidate if any(choice['id'] == correct_id_candidate for choice in choices) else choices[0]['id']

    return {
        'id': clamp_id(str(input_data.get('id') or fallback['id'])),
        'topic': clamp_text(str(input_data.get('topic') or fallback['topic']), 20),
        'prompt': clamp_text(str(input_data.get('prompt') or fallback['prompt']), 44),
        'choices': choices,
        'correctId': correct_id,
        'rewardType': normalize_reward_type(input_data.get('rewardType') or fallback['rewardType']),
        'rewardValue': normalize_reward_value(input_data.get('rewardValue'), fallback['rewardValue']),
        'correctInsight': clamp_text(str(input_data.get('correctInsight') or fallback['correctInsight']), 140),
        'wrongExplanation': clamp_text(str(input_data.get('wrongExplanation') or fallback['wrongExplanation']), 140),
        'source': 'live',
    }
