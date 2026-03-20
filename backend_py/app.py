from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.admin_routes import public_router as admin_public_router
from .api.admin_routes import router as admin_router
from .api.game_routes import router as game_router
from .api.routes import router
from .config import CORS_ALLOWED_ORIGINS, MODEL, PROVIDER
from .db import init_database
from .security import seed_admin_key_if_missing
from .services.admin_service import seed_default_content


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    seed_admin_key_if_missing()
    seed_default_content()
    print(f'AI mission server ready provider={PROVIDER} model={MODEL}')
    yield


def create_app() -> FastAPI:
    app = FastAPI(title='AI Mission Backend', version='1.0.0', lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ALLOWED_ORIGINS,
        allow_credentials=False,
        allow_methods=['GET', 'POST', 'PUT', 'DELETE'],
        allow_headers=['Content-Type', 'X-Admin-Key'],
    )
    app.include_router(router, prefix='/api')
    app.include_router(game_router, prefix='/api')
    app.include_router(admin_router, prefix='/api')
    app.include_router(admin_public_router, prefix='/api')
    return app
