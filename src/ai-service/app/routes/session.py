"""
Routes quản lý session cache:
  POST   /session/load         — load danh sách sinh viên khi GV mở buổi học
  DELETE /session/{session_id} — xóa cache khi GV đóng buổi học
"""
from fastapi import APIRouter, HTTPException, Request

from app.schemas import SessionLoadRequest, SessionLoadResponse, SessionDeleteResponse
from app.config import settings

router = APIRouter()


@router.post("/session/load", response_model=SessionLoadResponse, summary="Load danh sách sinh viên vào cache")
async def load_session(req: SessionLoadRequest, request: Request):
    """
    Khi GV mở buổi học, Backend gọi endpoint này để nạp danh sách
    sinh viên + embeddings vào cache của AI Service.

    Chỉ cần gọi 1 lần. Các request /recognize sau đó chỉ cần gửi session_id.
    TTL mặc định 4 giờ (cấu hình SESSION_TTL_SECONDS trong .env).

    **Dùng cho**: Phase 7 — mở buổi điểm danh.
    """
    store = request.app.state.session_store

    if not req.students:
        raise HTTPException(status_code=400, detail="Danh sách sinh viên không được rỗng")

    # Chuyển sang plain dict để dễ serialize (tránh lưu Pydantic object vào Redis)
    students_data = [s.model_dump() for s in req.students]

    store.set(
        session_id=req.session_id,
        students=students_data,
        ttl=settings.SESSION_TTL_SECONDS,
    )

    return SessionLoadResponse(
        success=True,
        session_id=req.session_id,
        student_count=len(students_data),
        message=f"Đã load {len(students_data)} sinh viên vào cache (TTL: {settings.SESSION_TTL_SECONDS}s)",
    )


@router.delete("/session/{session_id}", response_model=SessionDeleteResponse, summary="Xóa session khỏi cache")
async def delete_session(session_id: int, request: Request):
    """
    Khi GV đóng buổi học, Backend gọi endpoint này để giải phóng bộ nhớ.

    **Dùng cho**: Phase 7 — đóng buổi điểm danh.
    """
    store = request.app.state.session_store
    deleted = store.delete(session_id)

    return SessionDeleteResponse(
        success=True,
        session_id=session_id,
        message="Đã xóa session khỏi cache" if deleted else "Session không tồn tại (có thể đã hết hạn)",
    )
