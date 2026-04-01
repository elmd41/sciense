from __future__ import annotations

import hashlib
import json
import re
from typing import Any, Dict, List, Optional, Set, Tuple

from ..data.default_question_bank import DEFAULT_QUESTION_BANK, DEFAULT_TTS_PROFILES, VOICE_PRESETS
from ..db import get_connection, utc_now_iso
from ..utils.request_payload import normalize_choices
from ..utils.string_utils import clamp_id, clamp_text
from .admin_audit_service import get_last_admin_write_at, list_admin_writes
from .ai_client import create_json_completion, has_ai_client

SHARED_QUESTION_STAGE_TAG = 'global'
SHARED_QUESTION_REWARD_TYPE = 'weapon'
SHARED_QUESTION_REWARD_VALUE = 1
EDITOR_CHOICE_IDS = ['option-a', 'option-b', 'option-c']


def _question_row_to_dict(row: Any) -> Dict[str, Any]:
    return {
        'id': row['id'],
        'code': row['code'],
        'topic': row['topic'],
        'prompt': row['prompt'],
        'choices': json.loads(row['choices_json']),
        'correctId': row['correct_id'],
        'correctInsight': row['correct_insight'],
        'wrongExplanation': row['wrong_explanation'],
        'priority': row['priority'],
        'isActive': bool(row['is_active']),
        'source': row['source'],
        'createdAt': row['created_at'],
        'updatedAt': row['updated_at'],
    }


def _tts_row_to_dict(row: Any) -> Dict[str, Any]:
    return {
        'id': row['id'],
        'name': row['name'],
        'provider': row['provider'],
        'model': row['model'],
        'voice': row['voice'],
        'languageType': row['language_type'],
        'instructions': row['instructions'],
        'promptOptimize': bool(row['prompt_optimize']),
        'outputFormat': row['output_format'],
        'isActive': bool(row['is_active']),
        'createdAt': row['created_at'],
        'updatedAt': row['updated_at'],
    }


def _tts_generation_to_dict(row: Any) -> Dict[str, Any]:
    return {
        'id': row['id'],
        'profileId': row['profile_id'],
        'cacheKey': row['cache_key'],
        'text': row['text'],
        'contextTag': row['context_tag'],
        'requestId': row['request_id'],
        'characters': row['characters'],
        'source': row['source'],
        'status': row['status'],
        'assetPath': row['asset_path'],
        'assetUrl': row['asset_url'],
        'expiresAt': row['expires_at'],
        'errorMessage': row['error_message'],
        'createdAt': row['created_at'],
    }


def _normalize_question_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    choices = payload.get('choices') if isinstance(payload.get('choices'), list) else []
    normalized_choices = []
    correct_choice_index = 0
    payload_correct_id = str(payload.get('correctId') or '').strip()

    for index, choice in enumerate(choices[:3]):
        choice_data = choice or {}
        original_choice_id = str(choice_data.get('id') or '').strip()
        if payload_correct_id and payload_correct_id == original_choice_id:
            correct_choice_index = index
        normalized_choices.append(
            {
                'id': EDITOR_CHOICE_IDS[index],
                'label': str(choice_data.get('label') or f'选项 {index + 1}').strip(),
                'tag': '',
            },
        )

    while len(normalized_choices) < 3:
        next_index = len(normalized_choices) + 1
        normalized_choices.append(
            {'id': EDITOR_CHOICE_IDS[next_index - 1], 'label': f'选项 {next_index}', 'tag': ''}
        )

    if payload_correct_id and payload_correct_id not in [choice['id'] for choice in normalized_choices]:
        payload_choice_index = next(
            (index for index, choice in enumerate(choices[:3]) if str((choice or {}).get('id') or '').strip() == payload_correct_id),
            None,
        )
        if payload_choice_index is not None:
            correct_choice_index = payload_choice_index

    correct_id = normalized_choices[min(max(correct_choice_index, 0), len(normalized_choices) - 1)]['id']

    return {
        'code': str(payload.get('code') or payload.get('topic') or utc_now_iso()).strip().lower().replace(' ', '-'),
        'topic': str(payload.get('topic') or '科学知识').strip(),
        'prompt': str(payload.get('prompt') or '请选择正确答案').strip(),
        'choices_json': json.dumps(normalized_choices, ensure_ascii=False),
        'correct_id': correct_id,
        'reward_type': SHARED_QUESTION_REWARD_TYPE,
        'reward_value': SHARED_QUESTION_REWARD_VALUE,
        'correct_insight': str(payload.get('correctInsight') or '回答正确。').strip(),
        'wrong_explanation': str(payload.get('wrongExplanation') or '回答错误。').strip(),
        'stage_tag': SHARED_QUESTION_STAGE_TAG,
        'difficulty_tag': str(payload.get('difficultyTag') or 'core').strip(),
        'priority': int(payload.get('priority') or 0),
        'is_active': 1 if payload.get('isActive', True) else 0,
        'source': str(payload.get('source') or 'manual').strip(),
    }


def _normalize_tts_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    voice = str(payload.get('voice') or 'Cherry').strip() or 'Cherry'
    language_type = str(payload.get('languageType') or 'Chinese').strip() or 'Chinese'
    model = str(payload.get('model') or 'qwen3-tts-flash').strip()
    return {
        'name': str(payload.get('name') or f'{voice}-{model}-{language_type}').strip(),
        'provider': str(payload.get('provider') or 'dashscope').strip(),
        'model': model,
        'voice': voice,
        'language_type': language_type,
        'instructions': str(payload.get('instructions') or '').strip(),
        'prompt_optimize': 1 if payload.get('promptOptimize') else 0,
        'output_format': str(payload.get('outputFormat') or 'wav').strip(),
        'is_active': 1 if payload.get('isActive') else 0,
    }


def _normalize_duplicate_key(value: str) -> str:
    return re.sub(r'[\W_]+', '', value.lower())


def _build_prompt_key(topic: str, prompt: str) -> str:
    return f"{_normalize_duplicate_key(topic)}|{_normalize_duplicate_key(prompt)}"


def _build_question_key(topic: str, prompt: str, choices: List[Dict[str, Any]], correct_id: str) -> str:
    labels = '|'.join(_normalize_duplicate_key(str(choice.get('label') or '')) for choice in choices)
    return f'{_build_prompt_key(topic, prompt)}|{labels}|{_normalize_duplicate_key(correct_id)}'


def _build_unique_code(topic: str, prompt: str, existing_codes: Set[str]) -> str:
    topic_prefix = clamp_id(topic or 'science')[:10] or 'science'
    base = clamp_id(topic_prefix)[:17] or 'science'

    for index in range(16):
        suffix_seed = f'{topic}|{prompt}|{index}'
        suffix = hashlib.sha1(suffix_seed.encode('utf-8')).hexdigest()[:6]
        code = clamp_id(f'{base}-{suffix}')[:24]
        if code and code not in existing_codes:
            return code

    raise RuntimeError('Failed to allocate a unique question code.')


def _build_existing_question_indexes(
    rows: List[Dict[str, Any]],
) -> Tuple[Set[str], Set[str], Set[str]]:
    prompt_keys: Set[str] = set()
    question_keys: Set[str] = set()
    codes: Set[str] = set()

    for row in rows:
        prompt_keys.add(_build_prompt_key(row['topic'], row['prompt']))
        question_keys.add(
            _build_question_key(
                row['topic'],
                row['prompt'],
                row['choices'],
                row['correctId'],
            )
        )
        codes.add(row['code'])

    return prompt_keys, question_keys, codes


def _normalize_generated_question(
    payload: Dict[str, Any],
    *,
    existing_codes: Set[str],
) -> Dict[str, Any]:
    raw_choices = normalize_choices(payload.get('choices'), [])
    topic = clamp_text(str(payload.get('topic') or '科学知识').strip() or '科学知识', 20)
    prompt = clamp_text(str(payload.get('prompt') or '请选择正确答案').strip() or '请选择正确答案', 44)
    correct_id_candidate = str(payload.get('correctId') or raw_choices[0]['id']).strip()
    correct_id = correct_id_candidate if any(choice['id'] == correct_id_candidate for choice in raw_choices) else raw_choices[0]['id']

    normalized = {
        'code': _build_unique_code(topic, prompt, existing_codes),
        'topic': topic,
        'prompt': prompt,
        'choices': raw_choices,
        'correctId': correct_id,
        'correctInsight': clamp_text(
            str(payload.get('correctInsight') or '回答正确。').strip() or '回答正确。',
            140,
        ),
        'wrongExplanation': clamp_text(
            str(payload.get('wrongExplanation') or '回答错误。').strip() or '回答错误。',
            140,
        ),
        'priority': int(payload.get('priority') or 0),
        'isActive': True,
        'source': 'ai-generated',
    }
    return normalized


def seed_default_content() -> None:
    now = utc_now_iso()
    with get_connection() as connection:
        question_count = connection.execute('SELECT COUNT(*) AS count FROM question_bank').fetchone()['count']
        if question_count == 0:
            connection.executemany(
                '''
                INSERT INTO question_bank (
                  code, topic, prompt, choices_json, correct_id, reward_type, reward_value,
                  correct_insight, wrong_explanation, stage_tag, difficulty_tag, priority,
                  is_active, source, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                [
                    (
                        question['code'],
                        question['topic'],
                        question['prompt'],
                        json.dumps(question['choices'], ensure_ascii=False),
                        question['correct_id'],
                        SHARED_QUESTION_REWARD_TYPE,
                        SHARED_QUESTION_REWARD_VALUE,
                        question['correct_insight'],
                        question['wrong_explanation'],
                        SHARED_QUESTION_STAGE_TAG,
                        'core',
                        question['priority'],
                        1,
                        'seed',
                        now,
                        now,
                    )
                    for question in DEFAULT_QUESTION_BANK
                ],
            )

        profile_count = connection.execute('SELECT COUNT(*) AS count FROM tts_profiles').fetchone()['count']
        if profile_count == 0:
            connection.executemany(
                '''
                INSERT INTO tts_profiles (
                  name, provider, model, voice, language_type, instructions,
                  prompt_optimize, output_format, is_active, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                [
                    (
                        profile['name'],
                        profile['provider'],
                        profile['model'],
                        profile['voice'],
                        profile['language_type'],
                        profile['instructions'],
                        profile['prompt_optimize'],
                        profile['output_format'],
                        profile['is_active'],
                        now,
                        now,
                    )
                    for profile in DEFAULT_TTS_PROFILES
                ],
            )

        # 自愈：若存在音色但没有激活项，自动激活第一条，避免 "No active TTS profile"。
        active_profile_count = connection.execute(
            'SELECT COUNT(*) AS count FROM tts_profiles WHERE is_active = 1'
        ).fetchone()['count']
        if active_profile_count == 0:
            first_profile = connection.execute(
                'SELECT id FROM tts_profiles ORDER BY id ASC LIMIT 1'
            ).fetchone()
            if first_profile:
                connection.execute('UPDATE tts_profiles SET is_active = 0')
                connection.execute(
                    'UPDATE tts_profiles SET is_active = 1, updated_at = ? WHERE id = ?',
                    (now, first_profile['id']),
                )


def import_default_questions() -> Dict[str, Any]:
    inserted = 0
    inserted_ids: List[int] = []
    now = utc_now_iso()
    with get_connection() as connection:
        for question in DEFAULT_QUESTION_BANK:
            exists = connection.execute(
                'SELECT id FROM question_bank WHERE code = ?',
                (question['code'],),
            ).fetchone()
            if exists:
                continue

            connection.execute(
                '''
                INSERT INTO question_bank (
                  code, topic, prompt, choices_json, correct_id, reward_type, reward_value,
                  correct_insight, wrong_explanation, stage_tag, difficulty_tag, priority,
                  is_active, source, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    question['code'],
                    question['topic'],
                    question['prompt'],
                    json.dumps(question['choices'], ensure_ascii=False),
                    question['correct_id'],
                    SHARED_QUESTION_REWARD_TYPE,
                    SHARED_QUESTION_REWARD_VALUE,
                    question['correct_insight'],
                    question['wrong_explanation'],
                    SHARED_QUESTION_STAGE_TAG,
                    'core',
                    question['priority'],
                    1,
                    'seed',
                    now,
                    now,
                ),
            )
            inserted_ids.append(connection.execute('SELECT last_insert_rowid()').fetchone()[0])
            inserted += 1

    return {
        'inserted': inserted,
        'totalDefaults': len(DEFAULT_QUESTION_BANK),
        'questionIds': inserted_ids,
    }


async def generate_questions(payload: Dict[str, Any]) -> Dict[str, Any]:
    if not has_ai_client():
        raise RuntimeError('AI 题目生成功能需要先配置 AI_API_KEY。')

    try:
        count = max(1, min(8, int(payload.get('count') or 3)))
    except (TypeError, ValueError) as error:
        raise ValueError('生成数量必须是 1 到 8 之间的整数。') from error

    topic_hint = clamp_text(str(payload.get('topicHint') or '').strip(), 180)

    existing_questions = list_questions()
    prompt_keys, question_keys, existing_codes = _build_existing_question_indexes(existing_questions)
    inserted_questions: List[Dict[str, Any]] = []
    skipped_duplicates = 0

    existing_examples = [
        f"{question['topic']}｜{question['prompt']}"
        for question in existing_questions
    ][:24]

    max_rounds = 4
    for round_index in range(max_rounds):
        remaining = count - len(inserted_questions)
        if remaining <= 0:
            break

        parsed = await create_json_completion(
            temperature=0.82,
            max_tokens=2800,
            messages=[
                {
                    'role': 'system',
                    'content':
                        '你是科技馆触屏展项里的 AI 出题助手。'
                        '请一次生成多道三选一科学题，供管理端直接入库。'
                        '只输出 JSON，不要 Markdown。根对象只有 questions 数组。'
                        '每题字段固定为 topic, prompt, choices, correctId, correctInsight, wrongExplanation。'
                        'choices 必须是长度为 3 的数组，每项字段固定为 id, label, tag。'
                        'topic 6 到 12 个简体中文字符；prompt 14 到 28 个简体中文字符。'
                        'correctInsight 和 wrongExplanation 各 32 到 88 个简体中文字符。'
                        '题目适合亲子和儿童，不要太学术。'
                        '务必避免与给定的已有题目重复，也不要在本次输出里生成重复题。',
                },
                {
                    'role': 'user',
                    'content': json.dumps(
                        {
                            'count': remaining,
                            'topicHint': topic_hint,
                            'mustAvoid': {
                                'existingQuestions': existing_examples,
                            },
                            'notes': [
                                '所有题都会进入共享题池，不要给题目绑定关卡归属。',
                                '奖励由游戏运行时随机分配，不要把奖励设计写进题目内容里。',
                                '不要复用已有题面的同义改写，尽量换主题或换切入角度。',
                            ],
                        },
                        ensure_ascii=False,
                    ),
                },
            ],
        )

        raw_questions = parsed.get('questions') if isinstance(parsed.get('questions'), list) else []
        for raw_question in raw_questions:
            if not isinstance(raw_question, dict):
                continue

            normalized_payload = _normalize_generated_question(
                raw_question,
                existing_codes=existing_codes,
            )
            prompt_key = _build_prompt_key(normalized_payload['topic'], normalized_payload['prompt'])
            question_key = _build_question_key(
                normalized_payload['topic'],
                normalized_payload['prompt'],
                normalized_payload['choices'],
                normalized_payload['correctId'],
            )

            if prompt_key in prompt_keys or question_key in question_keys:
                skipped_duplicates += 1
                continue

            saved_question = upsert_question(normalized_payload)
            inserted_questions.append(saved_question)
            prompt_keys.add(prompt_key)
            question_keys.add(question_key)
            existing_codes.add(saved_question['code'])

            if len(inserted_questions) >= count:
                break

        if round_index == max_rounds - 1 or len(inserted_questions) >= count:
            break

    return {
        'inserted': len(inserted_questions),
        'skippedDuplicates': skipped_duplicates,
        'questions': inserted_questions,
    }


def list_questions() -> List[Dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM question_bank
            ORDER BY is_active DESC, priority DESC, id ASC
            '''
        ).fetchall()
    return [_question_row_to_dict(row) for row in rows]


def get_active_question_seeds() -> List[Dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM question_bank
            WHERE is_active = 1
            ORDER BY priority DESC, id ASC
            '''
        ).fetchall()

    seeds = []
    for row in rows:
        question = _question_row_to_dict(row)
        seeds.append(
            {
                'id': question['code'],
                'questionBankId': question['id'],
                'topic': question['topic'],
                'prompt': question['prompt'],
                'correctId': question['correctId'],
                'reward': 'ammo',
                'rewardValue': SHARED_QUESTION_REWARD_VALUE,
                'supplement': question['correctInsight'],
                'explanation': question['wrongExplanation'],
                'choices': question['choices'],
                'stageTag': SHARED_QUESTION_STAGE_TAG,
                'priority': question['priority'],
            },
        )
    return seeds


def upsert_question(payload: Dict[str, Any], question_id: Optional[int ] = None) -> Dict[str, Any]:
    normalized = _normalize_question_payload(payload)
    now = utc_now_iso()

    with get_connection() as connection:
        if question_id is None:
            cursor = connection.execute(
                '''
                INSERT INTO question_bank (
                  code, topic, prompt, choices_json, correct_id, reward_type, reward_value,
                  correct_insight, wrong_explanation, stage_tag, difficulty_tag, priority,
                  is_active, source, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    normalized['code'],
                    normalized['topic'],
                    normalized['prompt'],
                    normalized['choices_json'],
                    normalized['correct_id'],
                    normalized['reward_type'],
                    normalized['reward_value'],
                    normalized['correct_insight'],
                    normalized['wrong_explanation'],
                    normalized['stage_tag'],
                    normalized['difficulty_tag'],
                    normalized['priority'],
                    normalized['is_active'],
                    normalized['source'],
                    now,
                    now,
                ),
            )
            target_id = cursor.lastrowid
        else:
            cursor = connection.execute(
                '''
                UPDATE question_bank
                SET code = ?, topic = ?, prompt = ?, choices_json = ?, correct_id = ?,
                    reward_type = ?, reward_value = ?, correct_insight = ?, wrong_explanation = ?,
                    stage_tag = ?, difficulty_tag = ?, priority = ?, is_active = ?, source = ?,
                    updated_at = ?
                WHERE id = ?
                ''',
                (
                    normalized['code'],
                    normalized['topic'],
                    normalized['prompt'],
                    normalized['choices_json'],
                    normalized['correct_id'],
                    normalized['reward_type'],
                    normalized['reward_value'],
                    normalized['correct_insight'],
                    normalized['wrong_explanation'],
                    normalized['stage_tag'],
                    normalized['difficulty_tag'],
                    normalized['priority'],
                    normalized['is_active'],
                    normalized['source'],
                    now,
                    question_id,
                ),
            )
            if cursor.rowcount == 0:
                raise LookupError('Question not found.')
            target_id = question_id

        row = connection.execute('SELECT * FROM question_bank WHERE id = ?', (target_id,)).fetchone()
        if row is None:
            raise LookupError('Question not found.')
    return _question_row_to_dict(row)


def delete_question(question_id: int) -> None:
    from .question_audio_service import delete_question_audio_assets

    delete_question_audio_assets(question_id)
    with get_connection() as connection:
        cursor = connection.execute('DELETE FROM question_bank WHERE id = ?', (question_id,))
        if cursor.rowcount == 0:
            raise LookupError('Question not found.')


def list_tts_profiles() -> List[Dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM tts_profiles
            ORDER BY is_active DESC, id ASC
            '''
        ).fetchall()
    return [_tts_row_to_dict(row) for row in rows]


def get_tts_profile(profile_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as connection:
        row = connection.execute(
            'SELECT * FROM tts_profiles WHERE id = ?',
            (profile_id,),
        ).fetchone()
    return _tts_row_to_dict(row) if row else None


def get_active_tts_profile() -> Optional[Dict[str, Any]]:
    now = utc_now_iso()
    with get_connection() as connection:
        row = connection.execute(
            'SELECT * FROM tts_profiles WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
        ).fetchone()
        if row:
            return _tts_row_to_dict(row)

        fallback = connection.execute(
            'SELECT * FROM tts_profiles ORDER BY id ASC LIMIT 1'
        ).fetchone()
        if not fallback:
            return None

        connection.execute('UPDATE tts_profiles SET is_active = 0')
        connection.execute(
            'UPDATE tts_profiles SET is_active = 1, updated_at = ? WHERE id = ?',
            (now, fallback['id']),
        )
        row = connection.execute(
            'SELECT * FROM tts_profiles WHERE id = ?',
            (fallback['id'],),
        ).fetchone()

    return _tts_row_to_dict(row) if row else None


def upsert_tts_profile(payload: Dict[str, Any], profile_id: Optional[int ] = None) -> Dict[str, Any]:
    normalized = _normalize_tts_payload(payload)
    now = utc_now_iso()

    with get_connection() as connection:
        if profile_id is None:
            cursor = connection.execute(
                '''
                INSERT INTO tts_profiles (
                  name, provider, model, voice, language_type, instructions,
                  prompt_optimize, output_format, is_active, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    normalized['name'],
                    normalized['provider'],
                    normalized['model'],
                    normalized['voice'],
                    normalized['language_type'],
                    normalized['instructions'],
                    normalized['prompt_optimize'],
                    normalized['output_format'],
                    normalized['is_active'],
                    now,
                    now,
                ),
            )
            target_id = cursor.lastrowid
        else:
            cursor = connection.execute(
                '''
                UPDATE tts_profiles
                SET name = ?, provider = ?, model = ?, voice = ?, language_type = ?,
                    instructions = ?, prompt_optimize = ?, output_format = ?, is_active = ?,
                    updated_at = ?
                WHERE id = ?
                ''',
                (
                    normalized['name'],
                    normalized['provider'],
                    normalized['model'],
                    normalized['voice'],
                    normalized['language_type'],
                    normalized['instructions'],
                    normalized['prompt_optimize'],
                    normalized['output_format'],
                    normalized['is_active'],
                    now,
                    profile_id,
                ),
            )
            if cursor.rowcount == 0:
                raise LookupError('TTS profile not found.')
            target_id = profile_id

        if normalized['is_active']:
            connection.execute('UPDATE tts_profiles SET is_active = 0 WHERE id <> ?', (target_id,))
            connection.execute(
                'UPDATE tts_profiles SET is_active = 1, updated_at = ? WHERE id = ?',
                (now, target_id),
            )

        row = connection.execute('SELECT * FROM tts_profiles WHERE id = ?', (target_id,)).fetchone()
        if row is None:
            raise LookupError('TTS profile not found.')
    return _tts_row_to_dict(row)


def activate_tts_profile(profile_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as connection:
        row = connection.execute('SELECT * FROM tts_profiles WHERE id = ?', (profile_id,)).fetchone()
        if row is None:
            return None

        now = utc_now_iso()
        connection.execute('UPDATE tts_profiles SET is_active = 0 WHERE id <> ?', (profile_id,))
        connection.execute(
            'UPDATE tts_profiles SET is_active = 1, updated_at = ? WHERE id = ?',
            (now, profile_id),
        )
        row = connection.execute('SELECT * FROM tts_profiles WHERE id = ?', (profile_id,)).fetchone()
    return _tts_row_to_dict(row) if row else None


def list_tts_generations(limit: int = 24) -> List[Dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            '''
            SELECT *
            FROM tts_generations
            ORDER BY id DESC
            LIMIT ?
            ''',
            (limit,),
        ).fetchall()
    return [_tts_generation_to_dict(row) for row in rows]


def get_cached_tts_generation(cache_key: str) -> Optional[Dict[str, Any]]:
    with get_connection() as connection:
        row = connection.execute(
            'SELECT * FROM tts_generations WHERE cache_key = ? LIMIT 1',
            (cache_key,),
        ).fetchone()
    return _tts_generation_to_dict(row) if row else None


def upsert_tts_generation(record: Dict[str, Any]) -> Dict[str, Any]:
    with get_connection() as connection:
        connection.execute(
            '''
            INSERT INTO tts_generations (
              profile_id, cache_key, text, context_tag, request_id, characters, source,
              status, asset_path, asset_url, expires_at, error_message, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
              profile_id = excluded.profile_id,
              text = excluded.text,
              context_tag = excluded.context_tag,
              request_id = excluded.request_id,
              characters = excluded.characters,
              source = excluded.source,
              status = excluded.status,
              asset_path = excluded.asset_path,
              asset_url = excluded.asset_url,
              expires_at = excluded.expires_at,
              error_message = excluded.error_message,
              created_at = excluded.created_at
            ''',
            (
                record.get('profile_id'),
                record['cache_key'],
                record['text'],
                record.get('context_tag', 'preview'),
                record.get('request_id'),
                int(record.get('characters') or 0),
                record.get('source', 'live'),
                record.get('status', 'ready'),
                record['asset_path'],
                record['asset_url'],
                record.get('expires_at'),
                record.get('error_message'),
                record.get('created_at') or utc_now_iso(),
            ),
        )
        row = connection.execute(
            'SELECT * FROM tts_generations WHERE cache_key = ?',
            (record['cache_key'],),
        ).fetchone()
    return _tts_generation_to_dict(row)


def build_admin_bootstrap() -> Dict[str, Any]:
    from .question_audio_service import build_question_audio_summary, list_question_audio_assets
    from .runtime_config_service import build_admin_ai_settings

    active_profile = get_active_tts_profile()
    questions = list_questions()
    profiles = list_tts_profiles()
    generations = list_tts_generations()
    active_profile_id = active_profile['id'] if active_profile else None
    return {
        'questions': questions,
        'ttsProfiles': profiles,
        'ttsGenerations': generations,
        'questionAudioAssets': list_question_audio_assets(active_profile_id) if active_profile_id else [],
        'audioGenerationSummary': build_question_audio_summary(active_profile_id),
        'activeQuestionCount': len([item for item in questions if item['isActive']]),
        'activeTtsProfile': active_profile,
        'voicePresets': VOICE_PRESETS,
        'lastAdminWriteAt': get_last_admin_write_at(),
        'recentAdminWrites': list_admin_writes(),
        'aiSettings': build_admin_ai_settings(),
    }
