from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from ..services.question_audio_service import generate_question_audio_asset, get_question_audio_playback
from ..services.admin_service import get_active_question_seeds
from ..services.tts_service import get_game_tts_config

router = APIRouter(prefix='/game')


@router.get('/bootstrap')
async def get_game_bootstrap() -> Dict[str, Any]:
    question_seeds = get_active_question_seeds()
    return {
        'questionSeeds': question_seeds,
        'questionSeedCount': len(question_seeds),
        'tts': get_game_tts_config(),
    }


@router.post('/tts/question-audio')
async def get_game_question_audio(payload: Dict[str, Any]) -> Dict[str, Any]:
    try:
        question_id = payload.get('questionId')
        text_role = payload.get('textRole')
        if not isinstance(question_id, int) or not isinstance(text_role, str):
            raise ValueError('questionId and textRole are required for fixed question audio playback.')

        question_audio = get_question_audio_playback(
            question_id,
            text_role=text_role,
        )
        if question_audio:
            return question_audio

        # 兜底：若资产不存在（例如跨机器升级后路径失效或尚未预生成），按当前音色即时生成。
        generated = await generate_question_audio_asset(
            question_id,
            text_role=text_role,
            force=False,
        )

        generated_asset_url = generated.get('assetUrl')
        if not generated_asset_url:
            raise HTTPException(status_code=404, detail='Fixed question audio asset is not ready.')

        return {
            'assetUrl': generated_asset_url,
            'assetPath': generated.get('assetPath'),
            'cached': False,
            'providerMode': 'remote',
            'playbackSource': 'question-asset',
            'profile': {
                'id': generated.get('profileId'),
                'name': generated.get('profileName'),
                'voice': generated.get('profileVoice'),
                'model': generated.get('profileModel'),
            },
            'questionAudioAssetId': generated.get('id'),
            'textRole': generated.get('textRole'),
        }

    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
