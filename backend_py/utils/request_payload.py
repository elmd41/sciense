from __future__ import annotations

from typing import Any, Dict, List, Set

from .string_utils import (
    clamp_id,
    clamp_text,
    normalize_reward_type,
    normalize_reward_value,
    safe_text,
)


def normalize_choices(
    input_choices: List[Dict[str, Any]] | None,
    fallback_choices: List[Dict[str, str]],
) -> List[Dict[str, str]]:
    source = input_choices if isinstance(input_choices, list) and len(input_choices) >= 3 else fallback_choices
    seen: Set[str] = set()
    normalized: List[Dict[str, str]] = []

    for index, choice in enumerate(source):
        fallback = (
            fallback_choices[index]
            if index < len(fallback_choices)
            else fallback_choices[0]
            if fallback_choices
            else {'id': f'choice{index + 1}', 'label': f'选项{index + 1}'}
        )
        candidate_id = clamp_id(str((choice or {}).get('id') or fallback.get('id') or f'choice{index + 1}'))
        choice_id = candidate_id or f'choice{index + 1}'
        unique_id = choice_id if choice_id not in seen else f'{choice_id}{index + 1}'
        seen.add(unique_id)
        normalized.append({
            'id': unique_id,
            'label': clamp_text(str((choice or {}).get('label') or fallback.get('label') or f'选项{index + 1}'), 18),
        })

    while len(normalized) < 3:
        normalized.append({
            'id': f'choice{len(normalized) + 1}',
            'label': f'选项{len(normalized) + 1}',
        })

    return normalized[:3]


def sanitize_stage(input_data: Any) -> Dict[str, Any]:
    data = input_data or {}
    return {
        'id': safe_text(data.get('id'), 32, 'unknown-stage'),
        'bossName': safe_text(data.get('bossName'), 24, '机械 Boss'),
        'bossTitle': safe_text(data.get('bossTitle'), 24, '轨道拦截战'),
        'currentStage': int(data.get('currentStage') or 1),
    }


def sanitize_session(input_data: Any) -> Dict[str, Any]:
    data = input_data or {}
    return {
        'score': int(data.get('score') or 0),
        'combo': int(data.get('combo') or 0),
        'mistakes': int(data.get('mistakes') or 0),
        'difficulty': safe_text(data.get('difficulty'), 16, 'adaptive'),
    }


def sanitize_seed(input_data: Any) -> Dict[str, Any]:
    data = input_data or {}
    fallback_choices = [
        {'id': 'option-a', 'label': '选项 A'},
        {'id': 'option-b', 'label': '选项 B'},
        {'id': 'option-c', 'label': '选项 C'},
    ]
    raw_choices = data.get('choices')
    if isinstance(raw_choices, list) and raw_choices:
        choices = [
            {
                'id': clamp_id(str((choice or {}).get('id') or f'option-{index + 1}')) or f'option-{index + 1}',
                'label': safe_text((choice or {}).get('label'), 18, f'选项 {index + 1}'),
            }
            for index, choice in enumerate(raw_choices)
        ]
    else:
        choices = fallback_choices

    return {
        'id': clamp_id(str(data.get('id') or 'fallback-seed')) or 'fallback-seed',
        'topic': safe_text(data.get('topic'), 18, '科学知识'),
        'prompt': safe_text(data.get('prompt'), 40, '请选择最合适的答案。'),
        'correctId': clamp_id(str(data.get('correctId') or choices[0].get('id') or 'option-a')) or 'option-a',
        'rewardType': normalize_reward_type(data.get('rewardType') or data.get('reward') or 'weapon'),
        'rewardValue': normalize_reward_value(data.get('rewardValue'), 1),
        'supplement': safe_text(
            data.get('correctInsight') or data.get('supplement'),
            140,
            '回答正确。你已经抓住这道题的关键科学线索，系统会把正确知识转化成更稳定的推进优势。',
        ),
        'explanation': safe_text(
            data.get('wrongExplanation') or data.get('explanation'),
            140,
            '这次判断偏离了关键线索，但原因已经被标记出来。先理解哪里出错，再用新的思路重新作答。',
        ),
        'choices': normalize_choices(choices, fallback_choices),
    }
