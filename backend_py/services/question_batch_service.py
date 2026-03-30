from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from ..data.fallbacks import build_fallback_question
from ..utils.request_payload import sanitize_seed, sanitize_session
from ..utils.string_utils import clamp_id, clamp_text
from .ai_client import create_json_completion


def _build_batch_payload(seed: Dict[str, Any]) -> Dict[str, Any]:
    return {
        'id': seed['id'],
        'topic': seed['topic'],
        'prompt': seed['prompt'],
        'correctId': seed['correctId'],
    }


async def create_live_question_batch(
    *,
    session: Optional[Dict[str, Any]],
    seeds: List[Dict[str, Any]] | None,
) -> List[Dict[str, Any]]:
    safe_session = sanitize_session(session)
    safe_seeds = [sanitize_seed(seed) for seed in (seeds or [])]

    if not safe_seeds:
        return []

    parsed = await create_json_completion(
        temperature=0.3,
        max_tokens=30000,
        messages=[
            {
                'role': 'system',
                'content':
                    '你是科技馆触屏展项里的 AI 星舰馆长。'
                    '你要一次生成 5 道三选一科学题的题面和讲解，供横屏触控战斗游戏直接使用。'
                    '只输出 JSON，不要 Markdown。根对象只有 questions 数组。'
                    'questions 必须是长度为 5 的数组。'
                    '每题字段固定为 id, topic, prompt, correctInsight, wrongExplanation。'
                    '不要返回 choices、correctId、rewardType、rewardValue。'
                    'prompt 控制在 10 到 18 个简体中文字符。'
                    'correctInsight 和 wrongExplanation 各写 28 到 52 个简体中文字符。'
                    '语言适合亲子和儿童，直接、清楚、少废话。'
                    '尽量输出紧凑 JSON，不要空行。',
            },
            {
                'role': 'user',
                'content': json.dumps(
                    {
                        'session': safe_session,
                        'seeds': [_build_batch_payload(seed) for seed in safe_seeds],
                    },
                    ensure_ascii=False,
                ),
            },
        ],
    )

    raw_questions = parsed.get('questions') if isinstance(parsed.get('questions'), list) else []

    results: List[Dict[str, Any]] = []
    for index, seed in enumerate(safe_seeds):
        if index >= len(raw_questions) or not isinstance(raw_questions[index], dict):
            results.append(
                build_fallback_question(
                    {
                        'stage': {
                            'id': 'question-bank',
                            'bossName': 'AI 题库',
                            'bossTitle': 'AI 题库',
                            'currentStage': 1,
                        },
                        'seed': seed,
                    },
                ),
            )
            continue

        question = raw_questions[index]
        results.append(
            {
                'id': clamp_id(str(question.get('id') or seed['id'])) or seed['id'],
                'topic': clamp_text(str(question.get('topic') or seed['topic']), 20),
                'prompt': clamp_text(str(question.get('prompt') or seed['prompt']), 24),
                'choices': seed['choices'],
                'correctId': seed['correctId'],
                'rewardType': seed['rewardType'],
                'rewardValue': seed['rewardValue'],
                'correctInsight': clamp_text(str(question.get('correctInsight') or seed['supplement']), 96),
                'wrongExplanation': clamp_text(str(question.get('wrongExplanation') or seed['explanation']), 96),
                'source': 'live',
            },
        )

    return results


def build_fallback_question_batch(seeds: List[Dict[str, Any]] | None) -> List[Dict[str, Any]]:
    safe_seeds = [sanitize_seed(seed) for seed in (seeds or [])]
    return [
        build_fallback_question(
            {
                'stage': {
                    'id': 'question-bank',
                    'bossName': 'AI 题库',
                    'bossTitle': 'AI 题库',
                    'currentStage': 1,
                },
                'seed': seed,
            },
        )
        for seed in safe_seeds
    ]
