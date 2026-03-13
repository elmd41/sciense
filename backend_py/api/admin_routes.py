from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from ..config import TTS_CACHE_DIR
from ..security import require_admin_key
from ..services.admin_service import (
    activate_tts_profile,
    build_admin_bootstrap,
    delete_question,
    generate_questions,
    import_default_questions,
    list_tts_generations,
    upsert_question,
    upsert_tts_profile,
)
from ..services.tts_service import synthesize_text

router = APIRouter(prefix='/admin', dependencies=[Depends(require_admin_key)])
public_router = APIRouter(prefix='/admin')


@router.get('/bootstrap')
async def get_admin_bootstrap() -> dict[str, Any]:
    return build_admin_bootstrap()


@router.post('/questions/import-defaults')
async def import_question_defaults() -> dict[str, Any]:
    return import_default_questions()


@router.post('/questions/generate')
async def generate_ai_questions(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return await generate_questions(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@router.post('/questions')
async def create_question(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return upsert_question(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        raise HTTPException(status_code=400, detail='题目标识重复，请换一个 code。') from error


@router.put('/questions/{question_id}')
async def update_question(question_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return upsert_question(payload, question_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        raise HTTPException(status_code=400, detail='题目标识重复，请换一个 code。') from error


@router.delete('/questions/{question_id}')
async def remove_question(question_id: int) -> dict[str, Any]:
    try:
        delete_question(question_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return {'ok': True}


@router.post('/tts/profiles')
async def create_tts_profile(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return upsert_tts_profile(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        raise HTTPException(status_code=400, detail='音色名称重复，请换一个名字。') from error


@router.put('/tts/profiles/{profile_id}')
async def update_tts_profile(profile_id: int, payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return upsert_tts_profile(payload, profile_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except sqlite3.IntegrityError as error:
        raise HTTPException(status_code=400, detail='音色名称重复，请换一个名字。') from error


@router.post('/tts/profiles/{profile_id}/activate')
async def set_active_tts_profile(profile_id: int) -> dict[str, Any]:
    profile = activate_tts_profile(profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail='TTS profile not found.')
    return profile


@router.get('/tts/generations')
async def get_tts_generations() -> list[dict[str, Any]]:
    return list_tts_generations()


@router.post('/tts/synthesize')
async def synthesize_tts(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return await synthesize_text(
            text=str(payload.get('text') or ''),
            profile_id=payload.get('profileId'),
            context_tag=str(payload.get('contextTag') or 'preview'),
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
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
