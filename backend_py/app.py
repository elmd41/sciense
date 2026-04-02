from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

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
    
    # 健康检查接口
    @app.get('/api/health')
    async def health_check():
        return {'status': 'ok'}
    
    # 静态文件托管(用于 Electron 打包)
    static_dir = Path(__file__).parent.parent / 'dist'
    if static_dir.exists():
        # 挂载 assets 目录
        assets_dir = static_dir / 'assets'
        if assets_dir.exists():
            app.mount('/assets', StaticFiles(directory=assets_dir), name='assets')
        
        # 挂载 sounds 目录（游戏音效）
        sounds_dir = static_dir / 'sounds'
        if sounds_dir.exists():
            app.mount('/sounds', StaticFiles(directory=sounds_dir), name='sounds')
        
        # SPA 路由回退
        @app.get('/')
        @app.get('/{path:path}')
        async def serve_spa(path: str = ''):
            # 如果请求的是静态文件,返回文件
            file_path = static_dir / path
            if path and file_path.exists() and file_path.is_file():
                return FileResponse(file_path)
            # 否则返回 index.html (SPA 路由)
            index_path = static_dir / 'index.html'
            if index_path.exists():
                return FileResponse(index_path)
            return {'error': 'Frontend not built'}
    
    return app
