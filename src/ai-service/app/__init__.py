"""
Package AI Service.

Ép stdout/stderr sang UTF-8 ngay khi package được import — để các câu print có
emoji/tiếng Việt không làm crash trên console Windows (mặc định cp1252).
Đặt ở đây vì __init__.py chạy TRƯỚC mọi submodule (config, face_analyzer, ...).
"""
import sys

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except Exception:
        pass
