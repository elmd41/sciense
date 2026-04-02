# -*- mode: python ; coding: utf-8 -*-
# PyInstaller 配置文件 - 用于打包 FastAPI 后端应用
# 兼容 Python 3.8+ (支持 Windows 7)

import sys
from pathlib import Path

import certifi
from PyInstaller.utils.hooks import collect_data_files

# 收集 certifi CA 证书包（httpx HTTPS 请求必需）
certifi_datas = collect_data_files('certifi')

# 项目根目录
project_root = Path(SPECPATH).parent

# 分析配置
a = Analysis(
    ['../backend_py/main.py'],
    pathex=[str(project_root)],
    binaries=[],
    datas=[
        # 包含数据文件(如果有)
        ('../backend_py/data', 'backend_py/data'),
        # 包含前端构建产物，供后端在桌面环境托管 SPA
        ('../dist/index.html', 'dist'),
        ('../dist/vite.svg', 'dist'),
        ('../dist/assets', 'dist/assets'),
        ('../dist/sounds', 'dist/sounds'),
        # 包含 TTS 音频文件
        ('../output/tts-cache', 'output/tts-cache'),
    ] + certifi_datas,
    hiddenimports=[
        # FastAPI 核心模块
        'uvicorn.logging',
        'uvicorn.loops',
        'uvicorn.loops.auto',
        'uvicorn.protocols',
        'uvicorn.protocols.http',
        'uvicorn.protocols.http.auto',
        'uvicorn.protocols.websockets',
        'uvicorn.protocols.websockets.auto',
        'uvicorn.lifespan',
        'uvicorn.lifespan.on',
        
        # FastAPI 依赖
        'starlette',
        'starlette.responses',
        'starlette.routing',
        'starlette.middleware',
        'starlette.middleware.cors',
        'starlette.staticfiles',
        
        # 数据库驱动 (stdlib sqlite3)
        'sqlite3',
        
        # 其他可能需要的模块
        'pydantic',
        'pydantic.json_schema',
        'email_validator',
        'httpx',
        'httpcore',
        'h11',
        'anyio',
        'sniffio',
        'idna',
        'certifi',
        
        # OpenAI (如果需要)
        'openai',
        'openai.types',
        'openai.resources',
        
        # 项目模块
        'backend_py',
        'backend_py.api',
        'backend_py.api.routes',
        'backend_py.api.game_routes',
        'backend_py.api.admin_routes',
        'backend_py.services',
        'backend_py.utils',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        # 排除不需要的模块以减小体积
        'tkinter',
        'matplotlib',
        'numpy',
        'pandas',
        'IPython',
        'jupyter',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=None,
    noarchive=False,
)

# PYZ 压缩包
pyz = PYZ(a.pure, a.zipped_data, cipher=None)

# 可执行文件配置
exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='sciense-server',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,  # 使用 UPX 压缩(如果可用)
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,  # 显示控制台窗口(用于查看日志)
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=None,  # 可以添加自定义图标
)
