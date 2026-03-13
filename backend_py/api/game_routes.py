from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException

from ..services.admin_service import get_active_question_seeds
from ..services.tts_service import get_game_tts_config, synthesize_text

router = APIRouter(prefix='/game')


@router.get('/bootstrap')
async def get_game_bootstrap() -> dict[str, Any]:
    question_seeds = get_active_question_seeds()
    return {
        'questionSeeds': question_seeds,
        'questionSeedCount': len(question_seeds),
        'tts': get_game_tts_config(),
    }


@router.post('/tts/speak')
async def speak_game_tts(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return await synthesize_text(
            text=str(payload.get('text') or ''),
            context_tag=str(payload.get('contextTag') or 'gameplay'),
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
