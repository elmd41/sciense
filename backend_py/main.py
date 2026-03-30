from __future__ import annotations

import os

import uvicorn

try:
    # Normal package import path (uvicorn backend_py.main:app)
    from .app import create_app
except ImportError:
    # Frozen/standalone execution path (PyInstaller script entry)
    from backend_py.app import create_app

app = create_app()


def _run_server() -> None:
    host = os.getenv('HOST', '127.0.0.1')
    port = int(os.getenv('PORT', '8787'))
    uvicorn.run(app, host=host, port=port, log_level='info')


if __name__ == '__main__':
    _run_server()
