from __future__ import annotations

from typing import Any, Dict, Optional

from ..utils.request_payload import sanitize_seed, sanitize_stage


def build_fallback_reaction(event: Optional[Dict[str, Any]], session: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not event or not session:
        return {
            'text': '舰桥在线，任务数据正在同步。',
            'mood': 'watchful',
            'animation': 'idle',
            'priority': 'medium',
            'speak': True,
            'source': 'fallback',
        }

    if event.get('isCorrect') and int(event.get('combo') or 0) >= 2:
        return {
            'text': '连续判断稳定，舰桥已经为你点亮更高强度火力。',
            'mood': 'delighted',
            'animation': 'celebrate',
            'priority': 'high',
            'speak': True,
            'source': 'fallback',
        }

    if event.get('isCorrect'):
        return {
            'text': '回答有效，主航线已经被重新校准。',
            'mood': 'supportive',
            'animation': 'pulse',
            'priority': 'medium',
            'speak': True,
            'source': 'fallback',
        }

    if int(session.get('mistakes') or 0) >= 2:
        return {
            'text': '别急，先抓最稳定的线索，再推进下一轮。',
            'mood': 'analytical',
            'animation': 'scan',
            'priority': 'high',
            'speak': True,
            'source': 'fallback',
        }

    return {
        'text': '这次偏离了目标，但修正路径已经被记录。',
        'mood': 'alert',
        'animation': 'console',
        'priority': 'medium',
        'speak': True,
        'source': 'fallback',
    }


def build_fallback_finale(session: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not session:
        return {
            'title': '新星访客',
            'summary': '舰桥已经记录下你的第一次任务档案，下一轮可以继续提升火力与判断节奏。',
            'badgeStyle': 'ember',
            'source': 'fallback',
        }

    score = int(session.get('score') or 0)
    if score >= 320:
        return {
            'title': '超新星指挥官',
            'summary': '你以高准确率和稳定节奏重建航线，是今天舰桥里最亮眼的任务执行者。',
            'badgeStyle': 'nova',
            'source': 'fallback',
        }

    if score >= 220:
        return {
            'title': '轨道侦察官',
            'summary': '你的观察和修正都很出色，已经具备独立完成深空巡航任务的潜力。',
            'badgeStyle': 'aurora',
            'source': 'fallback',
        }

    return {
        'title': '引擎校准员',
        'summary': '你已经掌握星舰任务的关键节奏，再来一轮就能晋升为正式指挥官。',
        'badgeStyle': 'ember',
        'source': 'fallback',
    }


def build_fallback_question(payload: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    data = payload or {}
    stage = sanitize_stage(data.get('stage'))
    seed = sanitize_seed(data.get('seed'))

    return {
        'id': seed.get('id') or f"{stage['id']}-question",
        'topic': seed['topic'],
        'prompt': seed['prompt'],
        'choices': seed['choices'],
        'correctId': seed['correctId'],
        'rewardType': seed['rewardType'],
        'rewardValue': seed['rewardValue'],
        'correctInsight': seed['supplement'],
        'wrongExplanation': seed['explanation'],
        'source': 'fallback',
    }
