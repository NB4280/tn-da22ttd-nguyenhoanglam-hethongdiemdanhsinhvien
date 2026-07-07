"""Pydantic schemas — định nghĩa request/response body cho FastAPI"""
from pydantic import BaseModel, Field, model_validator
from typing import Optional


# ─── /extract ────────────────────────────────────────────────────────────────

class ExtractRequest(BaseModel):
    image: str = Field(..., description="Ảnh dạng base64 (có hoặc không có data URI prefix)")
    check_liveness: bool = Field(True, description="Có kiểm tra chống giả mạo không")


class ExtractResponse(BaseModel):
    success: bool
    face_detected: bool
    multiple_faces: bool = False
    is_real: bool = True
    liveness_score: float = 1.0
    liveness_skipped: bool = False   # True nếu model anti-spoofing chưa load
    embedding: list[float] = []
    confidence: float = 0.0          # Độ tin cậy detection từ InsightFace
    bbox: list[int] = []
    message: Optional[str] = None    # Mô tả lỗi nếu success=False


# ─── /session/load ───────────────────────────────────────────────────────────

class StudentEmbedding(BaseModel):
    student_id: str
    full_name: str
    # Đăng ký đa góc: mỗi SV có nhiều embedding (mỗi góc mặt 1 vector 512-D).
    embeddings: Optional[list[list[float]]] = Field(
        None, description="Danh sách embedding 512-D (đa góc) của sinh viên"
    )
    # Backward-compat: hỗ trợ payload cũ chỉ có 1 embedding.
    embedding: Optional[list[float]] = Field(
        None, description="(Cũ) 1 embedding 512-D — dùng nếu chưa gửi 'embeddings'"
    )

    @model_validator(mode="after")
    def _at_least_one(self):
        if not self.embeddings and not self.embedding:
            raise ValueError("Cần cung cấp 'embeddings' (đa góc) hoặc 'embedding' (cũ)")
        return self


class SessionLoadRequest(BaseModel):
    session_id: int = Field(..., description="ID buổi điểm danh từ Backend")
    students: list[StudentEmbedding] = Field(..., description="Danh sách sinh viên trong buổi")


class SessionLoadResponse(BaseModel):
    success: bool
    session_id: int
    student_count: int
    message: str


# ─── /recognize ──────────────────────────────────────────────────────────────

class RecognizeRequest(BaseModel):
    image: str = Field(..., description="Ảnh dạng base64")
    session_id: int = Field(..., description="ID buổi điểm danh đang mở")
    check_liveness: bool = Field(True, description="Có kiểm tra chống giả mạo không")


class FaceResult(BaseModel):
    """Kết quả nhận diện cho MỘT khuôn mặt trong khung hình."""
    bbox: list[int]                          # [x1, y1, x2, y2] theo ảnh gốc
    matched: bool = False                    # True nếu khớp 1 SV trong buổi
    student_id: Optional[str] = None
    full_name: Optional[str] = None
    similarity: Optional[float] = None
    is_real: bool = True                     # kết quả anti-spoofing (chỉ chạy khi matched)
    liveness_score: float = 1.0
    liveness_skipped: bool = False
    # Embedding 512-D (chỉ trả khi matched & is_real) — dùng cho "học thích nghi"
    embedding: Optional[list[float]] = None


class RecognizeResponse(BaseModel):
    success: bool
    face_count: int = 0                      # số khuôn mặt phát hiện được
    faces: list[FaceResult] = []             # kết quả từng mặt (để vẽ khung + ghi điểm danh)
    image_width: int = 0                     # kích thước ảnh gốc — để frontend scale bbox
    image_height: int = 0
    message: Optional[str] = None


# ─── /session/{session_id} DELETE ────────────────────────────────────────────

class SessionDeleteResponse(BaseModel):
    success: bool
    session_id: int
    message: str


# ─── Health check ─────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    service: str
    insightface_ready: bool
    anti_spoofing_ready: bool
    session_store: str
