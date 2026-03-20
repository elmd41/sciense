from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from .config import DATABASE_PATH, OUTPUT_DIR, TTS_CACHE_DIR


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def ensure_storage() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    ensure_storage()
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute('PRAGMA foreign_keys = ON;')
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def init_database() -> None:
    ensure_storage()
    with get_connection() as connection:
        connection.executescript(
            '''
            PRAGMA journal_mode = WAL;

            CREATE TABLE IF NOT EXISTS question_bank (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              code TEXT NOT NULL UNIQUE,
              topic TEXT NOT NULL,
              prompt TEXT NOT NULL,
              choices_json TEXT NOT NULL,
              correct_id TEXT NOT NULL,
              reward_type TEXT NOT NULL,
              reward_value INTEGER NOT NULL DEFAULT 1,
              correct_insight TEXT NOT NULL,
              wrong_explanation TEXT NOT NULL,
              stage_tag TEXT NOT NULL DEFAULT 'global',
              difficulty_tag TEXT NOT NULL DEFAULT 'core',
              priority INTEGER NOT NULL DEFAULT 0,
              is_active INTEGER NOT NULL DEFAULT 1,
              source TEXT NOT NULL DEFAULT 'manual',
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tts_profiles (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL UNIQUE,
              provider TEXT NOT NULL DEFAULT 'dashscope',
              model TEXT NOT NULL,
              voice TEXT NOT NULL,
              language_type TEXT NOT NULL DEFAULT 'Chinese',
              instructions TEXT NOT NULL DEFAULT '',
              prompt_optimize INTEGER NOT NULL DEFAULT 0,
              output_format TEXT NOT NULL DEFAULT 'wav',
              is_active INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tts_generations (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              profile_id INTEGER,
              cache_key TEXT NOT NULL UNIQUE,
              text TEXT NOT NULL,
              context_tag TEXT NOT NULL DEFAULT 'preview',
              request_id TEXT,
              characters INTEGER NOT NULL DEFAULT 0,
              source TEXT NOT NULL DEFAULT 'live',
              status TEXT NOT NULL DEFAULT 'ready',
              asset_path TEXT NOT NULL,
              asset_url TEXT NOT NULL,
              expires_at INTEGER,
              error_message TEXT,
              created_at TEXT NOT NULL,
              FOREIGN KEY(profile_id) REFERENCES tts_profiles(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS question_tts_assets (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              question_id INTEGER NOT NULL,
              profile_id INTEGER NOT NULL,
              text_role TEXT NOT NULL,
              text_hash TEXT NOT NULL,
              cache_key TEXT,
              status TEXT NOT NULL DEFAULT 'pending',
              asset_path TEXT,
              asset_url TEXT,
              error_message TEXT,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              UNIQUE(question_id, profile_id, text_role),
              FOREIGN KEY(question_id) REFERENCES question_bank(id) ON DELETE CASCADE,
              FOREIGN KEY(profile_id) REFERENCES tts_profiles(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS admin_audit_log (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              action_type TEXT NOT NULL,
              target_type TEXT NOT NULL,
              target_id INTEGER,
              status TEXT NOT NULL,
              detail_json TEXT,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_question_bank_active_priority
              ON question_bank(is_active, priority DESC, id ASC);

            CREATE INDEX IF NOT EXISTS idx_tts_profiles_active
              ON tts_profiles(is_active, id DESC);

            CREATE INDEX IF NOT EXISTS idx_tts_generations_created
              ON tts_generations(created_at DESC, id DESC);

            CREATE INDEX IF NOT EXISTS idx_question_tts_assets_profile_status
              ON question_tts_assets(profile_id, status, question_id, text_role);

            CREATE INDEX IF NOT EXISTS idx_question_tts_assets_question
              ON question_tts_assets(question_id, profile_id, text_role);

            CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created
              ON admin_audit_log(created_at DESC, id DESC);
            '''
        )


def file_from_cache(filename: str) -> Path:
    return TTS_CACHE_DIR / filename
