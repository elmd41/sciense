from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

WORKSPACE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE_PATH = WORKSPACE_DIR / '.env'

load_dotenv(ENV_FILE_PATH)


def _split_csv_env(name: str, default: str) -> list[str]:
    raw_value = os.getenv(name, default)
    return [item.strip() for item in raw_value.split(',') if item.strip()]

PORT = int(os.getenv('PORT', '8787'))
MODEL = os.getenv('AI_MODEL') or os.getenv('OPENAI_MODEL') or 'gpt-4.1-mini'
API_KEY = os.getenv('AI_API_KEY') or os.getenv('OPENAI_API_KEY') or ''
BASE_URL = os.getenv('AI_BASE_URL') or os.getenv('OPENAI_BASE_URL')
HAS_API_KEY = bool(API_KEY)
PROVIDER = os.getenv('AI_PROVIDER') or ('compatible' if BASE_URL else 'openai')
CORS_ALLOWED_ORIGINS = _split_csv_env(
    'CORS_ALLOWED_ORIGINS',
    'http://localhost:6500,http://127.0.0.1:6500,http://localhost:4173,http://127.0.0.1:4173',
)
OUTPUT_DIR = Path(os.getenv('OUTPUT_DIR') or WORKSPACE_DIR / 'output')
DATABASE_PATH = Path(os.getenv('DATABASE_PATH') or OUTPUT_DIR / 'science_museum.sqlite3')
TTS_CACHE_DIR = Path(os.getenv('TTS_CACHE_DIR') or OUTPUT_DIR / 'tts-cache')
TTS_MODEL = os.getenv('ALI_TTS_MODEL') or 'qwen3-tts-flash'
TTS_API_KEY = os.getenv('ALI_TTS_API_KEY') or API_KEY
TTS_BASE_URL = (os.getenv('ALI_TTS_BASE_URL') or 'https://dashscope.aliyuncs.com/api/v1').rstrip('/')
HAS_TTS_KEY = bool(TTS_API_KEY)
def get_bootstrap_admin_api_key() -> str:
    return os.getenv('ADMIN_API_KEY', '').strip()
