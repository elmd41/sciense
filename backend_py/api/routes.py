from __future__ import annotations

import json
import time
from typing import Any, Dict, List

from fastapi import APIRouter

from ..data.fallbacks import build_fallback_finale, build_fallback_question, build_fallback_reaction
from ..schemas import AiHealthStatus, AiReaction, FinaleProfile, MissionQuestion
from ..services.ai_client import create_json_completion, has_ai_client
from ..services.question_batch_service import build_fallback_question_batch, create_live_question_batch
from ..services.response_shapes import normalize_finale, normalize_question, normalize_reaction
from ..services.runtime_config_service import get_ai_runtime_config
from ..services.telemetry import (
    get_ai_telemetry,
    record_question_batch_telemetry,
    record_question_telemetry,
)
from ..utils.request_payload import sanitize_seed, sanitize_session, sanitize_stage

router = APIRouter()


@router.get('/health', response_model=AiHealthStatus)
async def get_health() -> Dict[str, Any]:
    runtime = get_ai_runtime_config()
    return {
        'mode': 'live' if runtime.get('configured') else 'fallback',
        'configured': bool(runtime.get('configured')),
        'model': str(runtime.get('model') or 'unknown'),
        'provider': str(runtime.get('provider') or 'unknown'),
        **get_ai_telemetry(),
    }


@router.post('/ai/react', response_model=AiReaction)
async def create_reaction(payload: Dict[str, Any]) -> Dict[str, Any]:
    fallback = build_fallback_reaction(payload.get('event'), payload.get('session'))

    if not has_ai_client():
        return fallback

    try:
        parsed = await create_json_completion(
            temperature=0.6,
            max_tokens=220,
            messages=[
                {
                    'role': 'system',
                    'content':
                        '你是科技馆触屏展项里的 AI 星舰馆长。请根据游客本次表现生成一句短反馈。'
                        '只输出 JSON，不要 Markdown。字段固定为 text, mood, animation, priority, speak。'
                        'mood 只能是 watchful, delighted, supportive, alert, analytical。'
                        'animation 只能是 idle, pulse, celebrate, scan, console。'
                        'priority 只能是 low, medium, high。'
                        'text 为简体中文，18 到 36 字。',
                },
                {
                    'role': 'user',
                    'content': json.dumps(payload or {}, ensure_ascii=False),
                },
            ],
        )
        return normalize_reaction(parsed)
    except Exception as error:
        print(f'AI reaction failed: {error}')
        return fallback


@router.post('/ai/finale', response_model=FinaleProfile)
async def create_finale(payload: Dict[str, Any]) -> Dict[str, Any]:
    fallback = build_fallback_finale(payload.get('session'))

    if not has_ai_client():
        return fallback

    try:
        parsed = await create_json_completion(
            temperature=0.7,
            max_tokens=260,
            messages=[
                {
                    'role': 'system',
                    'content':
                        '你是科技馆触屏展项里的 AI 星舰馆长。请根据整局表现生成一个称号和总结。'
                        '只输出 JSON，不要 Markdown。字段固定为 title, summary, badgeStyle。'
                        'title 要像科技馆勋章称号；summary 为简体中文 36 到 72 字；badgeStyle 只能是 nova, aurora, ember。',
                },
                {
                    'role': 'user',
                    'content': json.dumps(payload or {}, ensure_ascii=False),
                },
            ],
        )
        return normalize_finale(parsed)
    except Exception as error:
        print(f'AI finale failed: {error}')
        return fallback


@router.post('/ai/question', response_model=MissionQuestion)
async def create_question(payload: Dict[str, Any]) -> Dict[str, Any]:
    started_at = time.perf_counter()
    fallback = build_fallback_question(payload)

    if not has_ai_client():
        record_question_telemetry(
            mode='single',
            source='fallback',
            duration_ms=round((time.perf_counter() - started_at) * 1000),
        )
        return fallback

    try:
        stage = sanitize_stage(payload.get('stage'))
        session = sanitize_session(payload.get('session'))
        seed = sanitize_seed(payload.get('seed'))

        parsed = await create_json_completion(
            temperature=0.85,
            max_tokens=560,
            messages=[
                {
                    'role': 'system',
                    'content':
                        '你是科技馆触屏展项里的 AI 星舰馆长，正在为横屏触控战斗游戏生成一道单选科学题。'
                        '只输出 JSON，不要 Markdown。字段固定为 id, topic, prompt, choices, correctId, rewardType, rewardValue, correctInsight, wrongExplanation。'
                        'choices 必须是长度为 3 的数组，每项只有 id 和 label。'
                        'rewardType 只能是 weapon, shield, overdrive。'
                        'prompt 为 18 到 40 个简体中文字符。'
                        'correctInsight 和 wrongExplanation 都要写成 70 到 130 个简体中文字符，像馆方展项里的讲解文案。'
                        'correctInsight 要解释为什么正确，并补充一点更深入的科学知识。'
                        'wrongExplanation 要解释为什么错，并帮助孩子重新理解再作答。'
                        '题目适合亲子和儿童，不要太学术，也不要太幼稚。',
                },
                {
                    'role': 'user',
                    'content': json.dumps(
                        {
                            'stage': stage,
                            'session': session,
                            'seed': seed,
                            'instruction': '优先沿用 seed 的主题和奖励方向，但请重写题面和解释，让它更像实时 AI 生成，而不是机械复述 seed。',
                        },
                        ensure_ascii=False,
                    ),
                },
            ],
        )

        record_question_telemetry(
            mode='single',
            source='live',
            duration_ms=round((time.perf_counter() - started_at) * 1000),
        )
        return normalize_question(parsed, payload)
    except Exception as error:
        print(f'AI question failed: {error}')
        record_question_telemetry(
            mode='single',
            source='fallback',
            duration_ms=round((time.perf_counter() - started_at) * 1000),
            error=error,
        )
        return fallback


@router.post('/ai/question-batch', response_model=List[MissionQuestion])
async def create_question_batch(payload: Dict[str, Any]) -> List[Dict[str, Any]]:
    started_at = time.perf_counter()
    mode = 'background' if payload.get('mode') == 'background' else 'boot'
    fallback = build_fallback_question_batch(payload.get('seeds'))

    if not has_ai_client():
        record_question_batch_telemetry(
            mode=mode,
            source='fallback',
            count=len(fallback),
            duration_ms=round((time.perf_counter() - started_at) * 1000),
        )
        return fallback

    try:
        questions = await create_live_question_batch(
            session=payload.get('session'),
            seeds=payload.get('seeds'),
        )
        live_count = len([question for question in questions if question.get('source') == 'live'])
        source = 'live' if live_count == len(questions) else 'fallback' if live_count == 0 else 'mixed'

        record_question_batch_telemetry(
            mode=mode,
            source=source,
            count=len(questions),
            duration_ms=round((time.perf_counter() - started_at) * 1000),
        )
        return questions
    except Exception as error:
        print(f'AI question batch failed: {error}')
        record_question_batch_telemetry(
            mode=mode,
            source='fallback',
            count=len(fallback),
            duration_ms=round((time.perf_counter() - started_at) * 1000),
            error=error,
        )
        return fallback
