from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse

from ..config import TTS_CACHE_DIR
from ..security import is_valid_admin_key, require_admin_key, update_admin_api_key
from ..services.admin_audit_service import record_admin_write
from ..services.admin_service import (
    activate_tts_profile,
    build_admin_bootstrap,
    delete_question,
    get_active_tts_profile,
    generate_questions,
    import_default_questions,
    list_tts_generations,
    upsert_question,
    upsert_tts_profile,
)
from ..services.telemetry import get_total_questions_served
from ..services.question_audio_service import (
    generate_question_audio_assets_for_active_profile,
    generate_question_audio_assets_for_question,
    prepare_question_audio_assets_for_profile,
)
from ..services.runtime_config_service import build_admin_ai_settings, save_admin_ai_settings
from ..services.tts_service import synthesize_text

router = APIRouter(prefix='/admin', dependencies=[Depends(require_admin_key)])
public_router = APIRouter(prefix='/admin')


def _queue_question_audio_refresh(
    background_tasks: BackgroundTasks,
    *,
    profile_id: Optional[int ] = None,
    question_ids: Optional[List[int]] = None,
    force: bool = False,
) -> Optional[Dict[str, Any]]:
    target_profile_id = profile_id or (get_active_tts_profile() or {}).get('id')
    if not target_profile_id:
        return None

    prepared = prepare_question_audio_assets_for_profile(
        target_profile_id,
        question_ids=question_ids,
        force=force,
    )
    background_tasks.add_task(
        generate_question_audio_assets_for_active_profile,
        question_ids,
        force=force,
    )
    return prepared


@router.get('/bootstrap')
async def get_admin_bootstrap() -> Dict[str, Any]:
    return build_admin_bootstrap()


@router.get('/stats')
async def get_usage_stats() -> Dict[str, Any]:
    """获取使用统计"""
    return {
        'totalQuestionsServed': get_total_questions_served(),
    }


@router.get('/ai/settings')
async def get_ai_settings() -> Dict[str, Any]:
    return build_admin_ai_settings()


@router.post('/ai/settings')
async def update_ai_settings(payload: Dict[str, Any]) -> Dict[str, Any]:
    ai_api_key = str(payload.get('aiApiKey') or '')
    tts_api_key = str(payload.get('ttsApiKey') or '')
    use_ai_for_tts = payload.get('useAiForTts') is not False

    try:
        result = save_admin_ai_settings(
            ai_api_key=ai_api_key,
            tts_api_key=tts_api_key,
            use_ai_for_tts=use_ai_for_tts,
        )
        record_admin_write(
            'update_ai_settings',
            'system_config',
            status='success',
            detail={
                'configured': result.get('configured'),
                'ttsConfigured': result.get('ttsConfigured'),
                'useAiForTts': result.get('useAiForTts'),
            },
        )
        return result
    except ValueError as error:
        record_admin_write(
            'update_ai_settings',
            'system_config',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post('/security/admin-key')
async def rotate_admin_key(payload: Dict[str, Any]) -> Dict[str, Any]:
    current_key = str(payload.get('currentKey') or '').strip()
    new_key = str(payload.get('newKey') or '').strip()
    confirm_key = str(payload.get('confirmKey') or '').strip()

    try:
        if not is_valid_admin_key(current_key):
            raise HTTPException(status_code=401, detail='Current admin key is invalid.')
        if not new_key:
            raise ValueError('New admin key cannot be empty.')
        if new_key != confirm_key:
            raise ValueError('New admin key confirmation does not match.')
        if new_key == current_key:
            raise ValueError('New admin key must be different from the current key.')

        updated_at = update_admin_api_key(new_key)
        record_admin_write(
            'update_admin_key',
            'system_config',
            status='success',
            detail={
                'updatedAt': updated_at,
                'storage': 'database',
            },
        )
        return {
            'ok': True,
            'updatedAt': updated_at,
            'storage': 'database',
        }
    except HTTPException as error:
        record_admin_write(
            'update_admin_key',
            'system_config',
            status='error',
            detail={'message': error.detail},
        )
        raise
    except ValueError as error:
        record_admin_write(
            'update_admin_key',
            'system_config',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post('/questions/import-defaults')
async def import_question_defaults(background_tasks: BackgroundTasks) -> Dict[str, Any]:
    result = import_default_questions()
    queue_result = None
    if result.get('questionIds'):
        queue_result = _queue_question_audio_refresh(
            background_tasks,
            question_ids=list(result['questionIds']),
            force=True,
        )
    record_admin_write(
        'import_default_questions',
        'question_bank',
        status='success',
        detail={
            'inserted': result['inserted'],
            'questionIds': result['questionIds'],
            'audioPrepared': queue_result['prepared'] if queue_result else 0,
        },
    )
    return result


@router.post('/questions/generate')
async def generate_ai_questions(payload: Dict[str, Any], background_tasks: BackgroundTasks) -> Dict[str, Any]:
    try:
        result = await generate_questions(payload)
        inserted_ids = [question['id'] for question in result.get('questions', [])]
        queue_result = None
        if inserted_ids:
            queue_result = _queue_question_audio_refresh(
                background_tasks,
                question_ids=inserted_ids,
                force=True,
            )
        record_admin_write(
            'generate_questions',
            'question_bank',
            status='success',
            detail={
                'inserted': result['inserted'],
                'skippedDuplicates': result['skippedDuplicates'],
                'questionIds': inserted_ids,
                'audioPrepared': queue_result['prepared'] if queue_result else 0,
            },
        )
        return result
    except ValueError as error:
        record_admin_write(
            'generate_questions',
            'question_bank',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except RuntimeError as error:
        record_admin_write(
            'generate_questions',
            'question_bank',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=503, detail=str(error)) from error


@router.post('/questions')
async def create_question(payload: Dict[str, Any], background_tasks: BackgroundTasks) -> Dict[str, Any]:
    try:
        question = upsert_question(payload)
        queue_result = None
        if question.get('isActive'):
            queue_result = _queue_question_audio_refresh(
                background_tasks,
                question_ids=[question['id']],
                force=True,
            )
        record_admin_write(
            'create_question',
            'question',
            target_id=question['id'],
            status='success',
            detail={
                'topic': question['topic'],
                'isActive': question['isActive'],
                'audioPrepared': queue_result['prepared'] if queue_result else 0,
            },
        )
        return question
    except ValueError as error:
        record_admin_write(
            'create_question',
            'question',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        record_admin_write(
            'create_question',
            'question',
            status='error',
            detail={'message': '题目标识重复，请换一个 code。'},
        )
        raise HTTPException(status_code=400, detail='题目标识重复，请换一个 code。') from error


@router.put('/questions/{question_id}')
async def update_question(
    question_id: int,
    payload: Dict[str, Any],
    background_tasks: BackgroundTasks,
) -> Dict[str, Any]:
    try:
        question = upsert_question(payload, question_id)
        queue_result = None
        if question.get('isActive'):
            queue_result = _queue_question_audio_refresh(
                background_tasks,
                question_ids=[question['id']],
                force=True,
            )
        record_admin_write(
            'update_question',
            'question',
            target_id=question['id'],
            status='success',
            detail={
                'topic': question['topic'],
                'isActive': question['isActive'],
                'audioPrepared': queue_result['prepared'] if queue_result else 0,
            },
        )
        return question
    except LookupError as error:
        record_admin_write(
            'update_question',
            'question',
            target_id=question_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        record_admin_write(
            'update_question',
            'question',
            target_id=question_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        record_admin_write(
            'update_question',
            'question',
            target_id=question_id,
            status='error',
            detail={'message': '题目标识重复，请换一个 code。'},
        )
        raise HTTPException(status_code=400, detail='题目标识重复，请换一个 code。') from error


@router.delete('/questions/{question_id}')
async def remove_question(question_id: int) -> Dict[str, Any]:
    try:
        delete_question(question_id)
    except LookupError as error:
        record_admin_write(
            'delete_question',
            'question',
            target_id=question_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=404, detail=str(error)) from error
    record_admin_write(
        'delete_question',
        'question',
        target_id=question_id,
        status='success',
    )
    return {'ok': True}


@router.post('/tts/profiles')
async def create_tts_profile(payload: Dict[str, Any], background_tasks: BackgroundTasks) -> Dict[str, Any]:
    try:
        profile = upsert_tts_profile(payload)
        queue_result = None
        if profile.get('isActive'):
            queue_result = _queue_question_audio_refresh(
                background_tasks,
                profile_id=profile['id'],
                force=True,
            )
        record_admin_write(
            'create_tts_profile',
            'tts_profile',
            target_id=profile['id'],
            status='success',
            detail={
                'voice': profile['voice'],
                'isActive': profile['isActive'],
                'audioPrepared': queue_result['prepared'] if queue_result else 0,
            },
        )
        return profile
    except ValueError as error:
        record_admin_write(
            'create_tts_profile',
            'tts_profile',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        record_admin_write(
            'create_tts_profile',
            'tts_profile',
            status='error',
            detail={'message': '音色名称重复，请换一个名字。'},
        )
        raise HTTPException(status_code=400, detail='音色名称重复，请换一个名字。') from error


@router.put('/tts/profiles/{profile_id}')
async def update_tts_profile(
    profile_id: int,
    payload: Dict[str, Any],
    background_tasks: BackgroundTasks,
) -> Dict[str, Any]:
    try:
        profile = upsert_tts_profile(payload, profile_id)
        queue_result = None
        if profile.get('isActive'):
            queue_result = _queue_question_audio_refresh(
                background_tasks,
                profile_id=profile['id'],
                force=True,
            )
        record_admin_write(
            'update_tts_profile',
            'tts_profile',
            target_id=profile['id'],
            status='success',
            detail={
                'voice': profile['voice'],
                'isActive': profile['isActive'],
                'audioPrepared': queue_result['prepared'] if queue_result else 0,
            },
        )
        return profile
    except LookupError as error:
        record_admin_write(
            'update_tts_profile',
            'tts_profile',
            target_id=profile_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        record_admin_write(
            'update_tts_profile',
            'tts_profile',
            target_id=profile_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        record_admin_write(
            'update_tts_profile',
            'tts_profile',
            target_id=profile_id,
            status='error',
            detail={'message': '音色名称重复，请换一个名字。'},
        )
        raise HTTPException(status_code=400, detail='音色名称重复，请换一个名字。') from error


@router.post('/tts/profiles/{profile_id}/activate')
async def set_active_tts_profile(profile_id: int, background_tasks: BackgroundTasks) -> Dict[str, Any]:
    profile = activate_tts_profile(profile_id)
    if not profile:
        record_admin_write(
            'activate_tts_profile',
            'tts_profile',
            target_id=profile_id,
            status='error',
            detail={'message': 'TTS profile not found.'},
        )
        raise HTTPException(status_code=404, detail='TTS profile not found.')
    queue_result = _queue_question_audio_refresh(
        background_tasks,
        profile_id=profile['id'],
        force=True,
    )
    record_admin_write(
        'activate_tts_profile',
        'tts_profile',
        target_id=profile['id'],
        status='success',
        detail={
            'voice': profile['voice'],
            'audioPrepared': queue_result['prepared'] if queue_result else 0,
        },
    )
    return profile


@router.get('/tts/generations')
async def get_tts_generations() -> List[Dict[str, Any]]:
    return list_tts_generations()


@router.post('/tts/question-audio/sync')
async def sync_active_profile_question_audio(
    payload: Dict[str, Any],
    background_tasks: BackgroundTasks,
) -> Dict[str, Any]:
    force = payload.get('force') is not False
    question_ids = payload.get('questionIds') if isinstance(payload.get('questionIds'), list) else None
    queue_result = _queue_question_audio_refresh(
        background_tasks,
        question_ids=question_ids,
        force=force,
    )
    if queue_result is None:
        raise HTTPException(status_code=400, detail='No active TTS profile configured.')

    record_admin_write(
        'sync_question_audio_batch',
        'question_audio_asset',
        status='success',
        detail={
            'questionIds': queue_result['questionIds'],
            'prepared': queue_result['prepared'],
            'force': force,
        },
    )
    return {
        'ok': True,
        **queue_result,
    }


@router.post('/questions/{question_id}/audio/sync')
async def sync_question_audio(question_id: int, payload: Dict[str, Any]) -> Dict[str, Any]:
    force = payload.get('force') is not False
    try:
        assets = await generate_question_audio_assets_for_question(
            question_id,
            force=force,
        )
        record_admin_write(
            'sync_question_audio_single',
            'question_audio_asset',
            target_id=question_id,
            status='success',
            detail={
                'questionId': question_id,
                'force': force,
                'assetCount': len(assets),
            },
        )
        return {
            'questionId': question_id,
            'assets': assets,
        }
    except (LookupError, ValueError, RuntimeError) as error:
        record_admin_write(
            'sync_question_audio_single',
            'question_audio_asset',
            target_id=question_id,
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.post('/tts/synthesize')
async def synthesize_tts(payload: Dict[str, Any]) -> Dict[str, Any]:
    try:
        record = await synthesize_text(
            text=str(payload.get('text') or ''),
            profile_id=payload.get('profileId'),
            context_tag=str(payload.get('contextTag') or 'preview'),
        )
        record_admin_write(
            'preview_tts',
            'tts_generation',
            target_id=record.get('id'),
            status='success',
            detail={
                'profileId': payload.get('profileId'),
                'contextTag': payload.get('contextTag') or 'preview',
                'cached': record.get('cached'),
            },
        )
        return record
    except ValueError as error:
        record_admin_write(
            'preview_tts',
            'tts_generation',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        record_admin_write(
            'preview_tts',
            'tts_generation',
            status='error',
            detail={'message': str(error)},
        )
        raise HTTPException(status_code=400, detail=str(error)) from error


@public_router.get('/tts/assets/{filename}')
async def get_tts_asset(filename: str) -> FileResponse:
    path = Path(filename)
    if path.name != filename:
        raise HTTPException(status_code=404, detail='Asset not found.')

    asset_path = TTS_CACHE_DIR / filename
    if not asset_path.exists():
        raise HTTPException(status_code=404, detail='Asset not found.')

    return FileResponse(asset_path)
