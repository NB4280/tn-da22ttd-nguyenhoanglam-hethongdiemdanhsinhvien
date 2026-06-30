"""Xác thực giữa Backend và AI Service bằng khóa chia sẻ (X-API-Key)."""
from fastapi import Header, HTTPException

from app.config import settings

_warned = False


async def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    """
    Dependency kiểm tra header X-API-Key khớp với settings.API_KEY.

    - Nếu API_KEY chưa cấu hình (rỗng): cho qua nhưng cảnh báo 1 lần (chế độ dev).
    - Nếu đã cấu hình: thiếu hoặc sai key → 401.
    """
    global _warned

    if not settings.API_KEY:
        if not _warned:
            print("[Security] ⚠️  AI_SERVICE_API_KEY chưa được đặt — AI Service đang MỞ. "
                  "Hãy đặt key ở production.")
            _warned = True
        return

    if x_api_key != settings.API_KEY:
        raise HTTPException(status_code=401, detail="API key không hợp lệ")
