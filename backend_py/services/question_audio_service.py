from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from ..config import TTS_CACHE_DIR
from ..db import get_connection, utc_now_iso

QUESTION_AUDIO_TEXT_ROLES = ('correct_insight', 'wrong_explanation')
QUESTION_AUDIO_STATUS = ('pending', 'ready', 'error', 'stale')


def _normalize_text_role(text_role: str) -> str:
    normalized = str(text_role or '').strip().lower()
    if normalized not in QUESTION_AUDIO_TEXT_ROLES:
        raise ValueError('Unsupported question audio text role.')
    return normalized


def _hash_text(text: str) -> str:
    return hashlib.sha256(text.strip().encode('utf-8')).hexdigest()[:24]


def _resolve_asset_path(asset_path: Optional[str]) -> Optional[Path]:
    if not asset_path:
        return None

    raw_path = Path(asset_path)
    if raw_path.exists():
        return raw_path

    # 兼容跨机器迁移: 旧库里可能是开发机绝对路径，按文件名映射到当前缓存目录。
    fallback_path = TTS_CACHE_DIR / raw_path.name
    if fallback_path.exists():
        return fallback_path

    return None


def _asset_path_exists(asset_path: Optional[str ]) -> bool:
    return _resolve_asset_path(asset_path) is not None


def _question_text_for_role(question_row: Any, text_role: str) -> str:
    role = _normalize_text_role(text_role)
    return str(question_row[role] or '').strip()


def _get_profile_row(profile_id: Optional[int ] = None, *, active_only: bool = False) -> Optional[Any ]:
    with get_connection() as connection:
        if profile_id is not None:
            return connection.execute(
                'SELECT * FROM tts_profiles WHERE id = ?',
                (profile_id,),
            ).fetchone()
        if active_only:
            return connection.execute(
                '''
                SELECT *
                FROM tts_profiles
                WHERE is_active = 1
                ORDER BY id DESC
                LIMIT 1
                '''
            ).fetchone()
    return None


def _get_question_row(question_id: int) -> Optional[Any ]:
    with get_connection() as connection:
        return connection.execute(
            '''
            SELECT *
            FROM question_bank
            WHERE id = ?
            ''',
            (question_id,),
        ).fetchone()


def _row_to_dict(row: Any) -> Dict[str, Any]:
    role = _normalize_text_role(row['text_role'])
    preview_text = _question_text_for_role(row, role)
    current_hash = _hash_text(preview_text) if preview_text else ''
    resolved_asset_path = _resolve_asset_path(row['asset_path'])
    file_exists = resolved_asset_path is not None
    effective_status = row['status']
    if effective_status == 'ready' and (not file_exists or current_hash != row['text_hash']):
        effective_status = 'stale'

    return {
        'id': row['id'],
        'questionId': row['question_id'],
        'profileId': row['profile_id'],
        'textRole': role,
        'textHash': row['text_hash'],
        'cacheKey': row['cache_key'],
        'status': effective_status,
        'assetPath': str(resolved_asset_path) if resolved_asset_path else row['asset_path'],
        'assetUrl': row['asset_url'],
        'errorMessage': row['error_message'],
        'createdAt': row['created_at'],
        'updatedAt': row['updated_at'],
        'questionTopic': row['topic'],
        'questionPrompt': row['prompt'],
        'questionIsActive': bool(row['is_active']),
        'questionUpdatedAt': row['question_updated_at'],
        'previewText': preview_text,
        'profileName': row['profile_name'],
        'profileVoice': row['profile_voice'],
        'profileModel': row['profile_model'],
    }


def _get_asset_row(question_id: int, profile_id: int, text_role: str) -> Optional[Any ]:
    role = _normalize_text_role(text_role)
    with get_connection() as connection:
        return connection.execute(
            '''
            SELECT
              asset.*,
              question.topic,
              question.prompt,
              question.is_active,
              question.correct_insight,
              question.wrong_explanation,
              question.updated_at AS question_updated_at,
              profile.name AS profile_name,
              profile.voice AS profile_voice,
              profile.model AS profile_model
            FROM question_tts_assets AS asset
            JOIN question_bank AS question ON question.id = asset.question_id
            JOIN tts_profiles AS profile ON profile.id = asset.profile_id
            WHERE asset.question_id = ? AND asset.profile_id = ? AND asset.text_role = ?
            ''',
            (question_id, profile_id, role),
        ).fetchone()


def _upsert_asset_row(
    *,
    question_id: int,
    profile_id: int,
    text_role: str,
    text_hash: str,
    status: str,
    cache_key: Optional[str ] = None,
    asset_path: Optional[str ] = None,
    asset_url: Optional[str ] = None,
    error_message: Optional[str ] = None,
) -> Dict[str, Any]:
    role = _normalize_text_role(text_role)
    if status not in QUESTION_AUDIO_STATUS:
        raise ValueError('Unsupported question audio status.')

    now = utc_now_iso()
    with get_connection() as connection:
        connection.execute(
            '''
            INSERT INTO question_tts_assets (
              question_id, profile_id, text_role, text_hash, cache_key, status,
              asset_path, asset_url, error_message, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(question_id, profile_id, text_role) DO UPDATE SET
              text_hash = excluded.text_hash,
              cache_key = COALESCE(excluded.cache_key, question_tts_assets.cache_key),
              status = excluded.status,
              asset_path = COALESCE(excluded.asset_path, question_tts_assets.asset_path),
              asset_url = COALESCE(excluded.asset_url, question_tts_assets.asset_url),
              error_message = excluded.error_message,
              updated_at = excluded.updated_at
            ''',
            (
                question_id,
                profile_id,
                role,
                text_hash,
                cache_key,
                status,
                asset_path,
                asset_url,
                error_message,
                now,
                now,
            ),
        )

    asset_row = _get_asset_row(question_id, profile_id, role)
    if asset_row is None:
        raise LookupError('Question audio asset not found.')
    return _row_to_dict(asset_row)


def list_question_audio_assets(profile_id: Optional[int ] = None) -> List[Dict[str, Any]]:
    conditions: List[str] = []
    params: List[Any] = []
    if profile_id is not None:
        conditions.append('asset.profile_id = ?')
        params.append(profile_id)

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ''

    with get_connection() as connection:
        rows = connection.execute(
            f'''
            SELECT
              asset.*,
              question.topic,
              question.prompt,
              question.is_active,
              question.correct_insight,
              question.wrong_explanation,
              question.updated_at AS question_updated_at,
              profile.name AS profile_name,
              profile.voice AS profile_voice,
              profile.model AS profile_model
            FROM question_tts_assets AS asset
            JOIN question_bank AS question ON question.id = asset.question_id
            JOIN tts_profiles AS profile ON profile.id = asset.profile_id
            {where_clause}
            ORDER BY question.is_active DESC, question.priority DESC, question.id ASC, asset.text_role ASC
            ''',
            tuple(params),
        ).fetchall()
    return [_row_to_dict(row) for row in rows]


def get_question_audio_asset(
    question_id: int,
    *,
    profile_id: Optional[int ] = None,
    text_role: str,
) -> Optional[Dict[str, Any]]:
    profile_row = _get_profile_row(profile_id, active_only=profile_id is None)
    if profile_row is None:
        return None

    row = _get_asset_row(question_id, profile_row['id'], text_role)
    return _row_to_dict(row) if row else None


def build_question_audio_summary(profile_id: Optional[int ] = None) -> Dict[str, Any]:
    profile_row = _get_profile_row(profile_id, active_only=profile_id is None)
    active_profile_id = profile_row['id'] if profile_row else None

    with get_connection() as connection:
        active_question_count = connection.execute(
            'SELECT COUNT(*) AS count FROM question_bank WHERE is_active = 1'
        ).fetchone()['count']

    assets = list_question_audio_assets(active_profile_id) if active_profile_id else []
    status_counts = {
        'ready': 0,
        'pending': 0,
        'error': 0,
        'stale': 0,
    }
    for asset in assets:
        if asset['status'] in status_counts:
            status_counts[asset['status']] += 1

    total_expected = active_question_count * len(QUESTION_AUDIO_TEXT_ROLES) if active_profile_id else 0
    return {
        'activeProfileId': active_profile_id,
        'activeQuestionCount': active_question_count,
        'totalExpected': total_expected,
        'tracked': len(assets),
        'missing': max(0, total_expected - len(assets)),
        **status_counts,
    }


def mark_question_audio_assets_stale(question_id: int) -> List[Dict[str, Any]]:
    question_row = _get_question_row(question_id)
    if question_row is None:
        raise LookupError('Question not found.')

    role_hashes = {
        role: _hash_text(_question_text_for_role(question_row, role))
        for role in QUESTION_AUDIO_TEXT_ROLES
    }
    now = utc_now_iso()
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT text_role, text_hash, status, asset_path
            FROM question_tts_assets
            WHERE question_id = ?
            ''',
            (question_id,),
        ).fetchall()

        for row in rows:
            role = _normalize_text_role(row['text_role'])
            should_mark_stale = row['text_hash'] != role_hashes[role] or (
                row['status'] == 'ready' and not _asset_path_exists(row['asset_path'])
            )
            if should_mark_stale:
                connection.execute(
                    '''
                    UPDATE question_tts_assets
                    SET text_hash = ?, status = 'stale', error_message = NULL, updated_at = ?
                    WHERE question_id = ? AND text_role = ?
                    ''',
                    (role_hashes[role], now, question_id, role),
                )

    active_assets = list_question_audio_assets()
    return [asset for asset in active_assets if asset['questionId'] == question_id]


def prepare_question_audio_assets_for_profile(
    profile_id: int,
    *,
    question_ids: Iterable[int] | None = None,
    force: bool = False,
) -> Dict[str, Any]:
    selected_question_ids = list(dict.fromkeys(question_ids or []))
    with get_connection() as connection:
        if not selected_question_ids:
            selected_question_ids = [
                row['id']
                for row in connection.execute(
                    'SELECT id FROM question_bank WHERE is_active = 1 ORDER BY id ASC'
                ).fetchall()
            ]
        questions = connection.execute(
            f'''
            SELECT id, correct_insight, wrong_explanation
            FROM question_bank
            WHERE id IN ({','.join(['?'] * len(selected_question_ids))})
            ''',
            tuple(selected_question_ids),
        ).fetchall() if selected_question_ids else []

        prepared = 0
        now = utc_now_iso()
        for question in questions:
            for role in QUESTION_AUDIO_TEXT_ROLES:
                text_hash = _hash_text(_question_text_for_role(question, role))
                existing = connection.execute(
                    '''
                    SELECT status, text_hash, asset_path
                    FROM question_tts_assets
                    WHERE question_id = ? AND profile_id = ? AND text_role = ?
                    ''',
                    (question['id'], profile_id, role),
                ).fetchone()

                already_ready = (
                    existing is not None
                    and existing['status'] == 'ready'
                    and existing['text_hash'] == text_hash
                    and _asset_path_exists(existing['asset_path'])
                )
                if already_ready and not force:
                    continue

                status = 'pending' if force or existing is None or existing['text_hash'] == text_hash else 'stale'
                connection.execute(
                    '''
                    INSERT INTO question_tts_assets (
                      question_id, profile_id, text_role, text_hash, cache_key, status,
                      asset_path, asset_url, error_message, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, NULL, ?, NULL, NULL, NULL, ?, ?)
                    ON CONFLICT(question_id, profile_id, text_role) DO UPDATE SET
                      text_hash = excluded.text_hash,
                      status = excluded.status,
                      asset_path = COALESCE(excluded.asset_path, question_tts_assets.asset_path),
                      asset_url = COALESCE(excluded.asset_url, question_tts_assets.asset_url),
                      cache_key = COALESCE(excluded.cache_key, question_tts_assets.cache_key),
                      error_message = NULL,
                      updated_at = excluded.updated_at
                    ''',
                    (question['id'], profile_id, role, text_hash, status, now, now),
                )
                prepared += 1

    return {
        'profileId': profile_id,
        'questionIds': selected_question_ids,
        'prepared': prepared,
    }


def _cleanup_orphaned_asset_file(asset_path: Optional[str ]) -> None:
    if not asset_path:
        return
    path = Path(asset_path)
    if not path.exists():
        return

    with get_connection() as connection:
        question_asset_ref = connection.execute(
            '''
            SELECT COUNT(*) AS count
            FROM question_tts_assets
            WHERE asset_path = ?
            ''',
            (asset_path,),
        ).fetchone()['count']
        generation_ref = connection.execute(
            '''
            SELECT COUNT(*) AS count
            FROM tts_generations
            WHERE asset_path = ?
            ''',
            (asset_path,),
        ).fetchone()['count']

    if question_asset_ref == 0 and generation_ref == 0:
        path.unlink(missing_ok=True)


def delete_question_audio_assets(question_id: int) -> None:
    with get_connection() as connection:
        rows = connection.execute(
            'SELECT asset_path FROM question_tts_assets WHERE question_id = ?',
            (question_id,),
        ).fetchall()
        connection.execute(
            'DELETE FROM question_tts_assets WHERE question_id = ?',
            (question_id,),
        )

    for row in rows:
        _cleanup_orphaned_asset_file(row['asset_path'])


async def generate_question_audio_asset(
    question_id: int,
    *,
    text_role: str,
    profile_id: Optional[int ] = None,
    force: bool = False,
) -> Dict[str, Any]:
    from .tts_service import synthesize_text

    role = _normalize_text_role(text_role)
    profile_row = _get_profile_row(profile_id, active_only=profile_id is None)
    if profile_row is None:
        raise RuntimeError('No active TTS profile configured.')

    question_row = _get_question_row(question_id)
    if question_row is None:
        raise LookupError('Question not found.')

    text = _question_text_for_role(question_row, role)
    if not text:
        raise ValueError('Question explanation text is empty.')

    text_hash = _hash_text(text)
    existing = _get_asset_row(question_id, profile_row['id'], role)
    if (
        existing is not None
        and not force
        and existing['status'] == 'ready'
        and existing['text_hash'] == text_hash
        and _asset_path_exists(existing['asset_path'])
    ):
        return _row_to_dict(existing)

    _upsert_asset_row(
        question_id=question_id,
        profile_id=profile_row['id'],
        text_role=role,
        text_hash=text_hash,
        status='pending',
    )

    try:
        generation = await synthesize_text(
            text=text,
            profile_id=profile_row['id'],
            context_tag=f'question-{question_id}-{role}',
        )
        return _upsert_asset_row(
            question_id=question_id,
            profile_id=profile_row['id'],
            text_role=role,
            text_hash=text_hash,
            cache_key=generation.get('cacheKey'),
            status='ready',
            asset_path=generation.get('assetPath'),
            asset_url=generation.get('assetUrl'),
            error_message=None,
        )
    except Exception as error:
        failed_asset = _upsert_asset_row(
            question_id=question_id,
            profile_id=profile_row['id'],
            text_role=role,
            text_hash=text_hash,
            status='error',
            error_message=str(error),
        )
        raise RuntimeError(failed_asset['errorMessage'] or 'Question audio generation failed.') from error


async def generate_question_audio_assets_for_question(
    question_id: int,
    *,
    profile_id: Optional[int ] = None,
    force: bool = False,
) -> List[Dict[str, Any]]:
    generated_assets: List[Dict[str, Any]] = []
    for role in QUESTION_AUDIO_TEXT_ROLES:
        try:
            generated_assets.append(
                await generate_question_audio_asset(
                    question_id,
                    text_role=role,
                    profile_id=profile_id,
                    force=force,
                )
            )
        except Exception:
            asset = get_question_audio_asset(
                question_id,
                profile_id=profile_id,
                text_role=role,
            )
            if asset:
                generated_assets.append(asset)
                continue
            raise
    return generated_assets


async def generate_question_audio_assets_for_active_profile(
    question_ids: Iterable[int] | None = None,
    *,
    force: bool = False,
) -> Dict[str, Any]:
    profile_row = _get_profile_row(active_only=True)
    if profile_row is None:
        raise RuntimeError('No active TTS profile configured.')

    prepared = prepare_question_audio_assets_for_profile(
        profile_row['id'],
        question_ids=question_ids,
        force=force,
    )
    generated = 0
    errors: List[Dict[str, Any]] = []

    for question_id in prepared['questionIds']:
        for role in QUESTION_AUDIO_TEXT_ROLES:
            try:
                await generate_question_audio_asset(
                    question_id,
                    text_role=role,
                    profile_id=profile_row['id'],
                    force=force,
                )
                generated += 1
            except Exception as error:
                errors.append(
                    {
                        'questionId': question_id,
                        'textRole': role,
                        'message': str(error),
                    }
                )

    return {
        'profileId': profile_row['id'],
        'questionIds': prepared['questionIds'],
        'generated': generated,
        'errors': errors,
        'summary': build_question_audio_summary(profile_row['id']),
    }


def get_question_audio_playback(
    question_id: int,
    *,
    text_role: str,
    profile_id: Optional[int ] = None,
) -> Optional[Dict[str, Any]]:
    asset = get_question_audio_asset(
        question_id,
        profile_id=profile_id,
        text_role=text_role,
    )
    if not asset or asset['status'] != 'ready' or not asset['assetUrl'] or not _asset_path_exists(asset['assetPath']):
        return None

    return {
        'assetUrl': asset['assetUrl'],
        'assetPath': asset['assetPath'],
        'cached': True,
        'providerMode': 'remote',
        'playbackSource': 'question-asset',
        'profile': {
            'id': asset['profileId'],
            'name': asset['profileName'],
            'voice': asset['profileVoice'],
            'model': asset['profileModel'],
        },
        'questionAudioAssetId': asset['id'],
        'textRole': asset['textRole'],
    }
