"""
Entry point của AI Service — FastAPI application.

Khởi động:
    uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.security import require_api_key
from app.session_store import create_session_store
from app.face_analyzer import _initialized as face_ready
from app.anti_spoofing import _model_loaded as spoof_ready
from app.schemas import HealthResponse
from app.routes import extract, session, recognize


# ─── Lifespan (startup / shutdown) ───────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Khởi tạo tài nguyên khi app start, dọn dẹp khi shutdown."""
    # Tạo session store (memory hoặc redis tùy config)
    app.state.session_store = create_session_store()
    print(f"[Main] Session store: {settings.SESSION_STORE.upper()}")
    print(f"[Main] 🚀 AI Service sẵn sàng tại http://{settings.HOST}:{settings.PORT}")
    yield
    # Shutdown — không cần cleanup đặc biệt


# ─── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Face Attendance AI Service",
    description=(
        "AI Service cho hệ thống điểm danh khuôn mặt.\n\n"
        "**Models**: InsightFace Buffalo_L (ArcFace R100) + Silent-Face-Anti-Spoofing\n\n"
        "**Endpoints chính**:\n"
        "- `POST /extract` — đăng ký khuôn mặt sinh viên\n"
        "- `POST /session/load` — load danh sách SV khi GV mở buổi học\n"
        "- `POST /recognize` — nhận diện khuôn mặt khi điểm danh\n"
        "- `DELETE /session/{id}` — dọn dẹp khi GV đóng buổi học\n"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — chỉ cho origin trong ALLOWED_ORIGINS (mặc định rỗng: backend gọi server-to-server không cần CORS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routes ───────────────────────────────────────────────────────────────────
# Bảo vệ bằng X-API-Key; /health (bên dưới) KHÔNG yêu cầu key.
_protected = [Depends(require_api_key)]
app.include_router(extract.router, tags=["Face Recognition"], dependencies=_protected)
app.include_router(session.router, tags=["Session Management"], dependencies=_protected)
app.include_router(recognize.router, tags=["Face Recognition"], dependencies=_protected)


# ─── Health check ─────────────────────────────────────────────────────────────

@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health():
    """Kiểm tra trạng thái AI Service và các model đã load chưa."""
    return HealthResponse(
        status="ok",
        service="face-attendance-ai",
        insightface_ready=face_ready,
        anti_spoofing_ready=spoof_ready,
        session_store=settings.SESSION_STORE,
    )
