"""
Session Store — lưu danh sách sinh viên cho từng buổi điểm danh.

Hỗ trợ 2 backend:
  - MemoryStore : Python dict (dev/test, không cần cài thêm gì)
  - RedisStore  : Redis (production, cần redis-py)

Cách chọn backend: SESSION_STORE=memory hoặc SESSION_STORE=redis trong .env
"""
import json
import time
import threading
from abc import ABC, abstractmethod
from typing import Optional

from app.config import settings


# ─── Interface ────────────────────────────────────────────────────────────────

class SessionStore(ABC):
    """Interface chung cho cả MemoryStore và RedisStore."""

    @abstractmethod
    def set(self, session_id: int, students: list[dict], ttl: int) -> None:
        """Lưu danh sách sinh viên, tự xóa sau ttl giây."""

    @abstractmethod
    def get(self, session_id: int) -> Optional[list[dict]]:
        """Lấy danh sách sinh viên. Trả None nếu không tìm thấy hoặc đã hết hạn."""

    @abstractmethod
    def delete(self, session_id: int) -> bool:
        """Xóa session. Trả True nếu có tồn tại và đã xóa."""

    @abstractmethod
    def exists(self, session_id: int) -> bool:
        """Kiểm tra session có tồn tại không."""


# ─── Memory Store (Python dict) ───────────────────────────────────────────────

class MemoryStore(SessionStore):
    """
    Lưu session trong memory (Python dict).
    Không cần cài đặt thêm gì — phù hợp cho dev/test.
    """

    def __init__(self):
        # { session_id: { "students": [...], "expires_at": float } }
        self._store: dict = {}
        self._lock = threading.Lock()
        # Background thread tự cleanup session hết hạn mỗi 1 giờ
        self._start_cleanup_thread()

    def set(self, session_id: int, students: list[dict], ttl: int) -> None:
        expires_at = time.time() + ttl
        with self._lock:
            self._store[session_id] = {
                "students": students,
                "expires_at": expires_at,
            }

    def get(self, session_id: int) -> Optional[list[dict]]:
        with self._lock:
            entry = self._store.get(session_id)
            if entry is None:
                return None
            if time.time() > entry["expires_at"]:
                del self._store[session_id]
                return None
            return entry["students"]

    def delete(self, session_id: int) -> bool:
        with self._lock:
            if session_id in self._store:
                del self._store[session_id]
                return True
            return False

    def exists(self, session_id: int) -> bool:
        return self.get(session_id) is not None

    def _cleanup_expired(self):
        """Xóa các session đã hết hạn khỏi memory."""
        now = time.time()
        with self._lock:
            expired = [
                sid for sid, entry in self._store.items()
                if now > entry["expires_at"]
            ]
            for sid in expired:
                del self._store[sid]
        if expired:
            print(f"[SessionStore] Cleanup: đã xóa {len(expired)} session hết hạn")

    def _start_cleanup_thread(self):
        """Chạy cleanup mỗi 1 giờ trong background."""
        def run():
            while True:
                time.sleep(3600)  # 1 giờ
                self._cleanup_expired()

        t = threading.Thread(target=run, daemon=True)
        t.start()


# ─── Redis Store ──────────────────────────────────────────────────────────────

class RedisStore(SessionStore):
    """
    Lưu session trong Redis.
    Yêu cầu: cài redis-py (pip install redis) và Redis server đang chạy.
    TTL được Redis tự quản lý — không cần cleanup thủ công.
    """

    def __init__(self):
        try:
            import redis
            self._client = redis.Redis(
                host=settings.REDIS_HOST,
                port=settings.REDIS_PORT,
                db=settings.REDIS_DB,
                decode_responses=True,
            )
            self._client.ping()
            print(f"[SessionStore] Kết nối Redis thành công ({settings.REDIS_HOST}:{settings.REDIS_PORT})")
        except ImportError:
            raise RuntimeError("Cần cài thêm: pip install redis")
        except Exception as e:
            raise RuntimeError(f"Không thể kết nối Redis: {e}")

    def _key(self, session_id: int) -> str:
        return f"attendance_session:{session_id}"

    def set(self, session_id: int, students: list[dict], ttl: int) -> None:
        self._client.setex(
            self._key(session_id),
            ttl,
            json.dumps(students),
        )

    def get(self, session_id: int) -> Optional[list[dict]]:
        data = self._client.get(self._key(session_id))
        if data is None:
            return None
        return json.loads(data)

    def delete(self, session_id: int) -> bool:
        deleted = self._client.delete(self._key(session_id))
        return deleted > 0

    def exists(self, session_id: int) -> bool:
        return self._client.exists(self._key(session_id)) > 0


# ─── Factory ──────────────────────────────────────────────────────────────────

def create_session_store() -> SessionStore:
    """
    Tạo SessionStore dựa vào config SESSION_STORE trong .env.
    SESSION_STORE=memory → MemoryStore
    SESSION_STORE=redis  → RedisStore
    """
    store_type = settings.SESSION_STORE.lower()
    if store_type == "redis":
        return RedisStore()
    return MemoryStore()
