"""Cấu hình ứng dụng từ biến môi trường (.env)"""
import os
from dotenv import load_dotenv

load_dotenv()


def _parse_origins(raw: str) -> list[str]:
    """Tách danh sách origin từ chuỗi phân tách bằng dấu phẩy."""
    return [o.strip() for o in raw.split(",") if o.strip()]


class Settings:
    # Server
    PORT: int = int(os.getenv("PORT", 8000))
    HOST: str = os.getenv("HOST", "0.0.0.0")

    # Bảo mật — khóa chia sẻ với backend (rỗng = không bắt buộc, chỉ dùng cho dev)
    API_KEY: str = os.getenv("AI_SERVICE_API_KEY", "")
    # CORS — danh sách origin được phép (rỗng = không cho browser nào; backend gọi server-to-server không cần)
    ALLOWED_ORIGINS: list[str] = _parse_origins(os.getenv("ALLOWED_ORIGINS", ""))
    # Giới hạn kích thước ảnh base64 (byte) để chống DoS
    MAX_IMAGE_BYTES: int = int(os.getenv("MAX_IMAGE_BYTES", 8_000_000))
    # Bắt buộc anti-spoofing: nếu True và model chưa load → từ chối thay vì cho qua
    ANTI_SPOOFING_REQUIRED: bool = os.getenv("ANTI_SPOOFING_REQUIRED", "false").lower() == "true"

    # InsightFace
    INSIGHTFACE_MODEL: str = os.getenv("INSIGHTFACE_MODEL", "buffalo_l")
    INSIGHTFACE_MODEL_DIR: str = os.getenv("INSIGHTFACE_MODEL_DIR", "./models/insightface")
    GPU_DEVICE_ID: int = int(os.getenv("GPU_DEVICE_ID", 0))

    # Anti-Spoofing
    ANTI_SPOOFING_MODEL_DIR: str = os.getenv("ANTI_SPOOFING_MODEL_DIR", "./models/anti_spoofing")
    ANTI_SPOOFING_THRESHOLD: float = float(os.getenv("ANTI_SPOOFING_THRESHOLD", 0.6))

    # Face Recognition
    # Ngưỡng cosine tối thiểu để coi là khớp. Đăng ký đa góc (MAX qua 5 góc) làm
    # điểm khớp cao lên → đặt 0.5 để giảm nhận nhầm. Tinh chỉnh sau khi có dữ liệu thật.
    RECOGNITION_THRESHOLD: float = float(os.getenv("RECOGNITION_THRESHOLD", 0.5))
    # Margin chống nhận nhầm: người khớp nhất (top-1) phải hơn người thứ nhì (top-2)
    # ít nhất chừng này thì mới nhận. 0 = tắt. 0.08 = mức "cân bằng".
    RECOGNITION_MARGIN: float = float(os.getenv("RECOGNITION_MARGIN", 0.08))

    # Session Store
    SESSION_STORE: str = os.getenv("SESSION_STORE", "memory")
    SESSION_TTL_SECONDS: int = int(os.getenv("SESSION_TTL_SECONDS", 14400))

    # Redis
    REDIS_HOST: str = os.getenv("REDIS_HOST", "localhost")
    REDIS_PORT: int = int(os.getenv("REDIS_PORT", 6379))
    REDIS_DB: int = int(os.getenv("REDIS_DB", 0))


settings = Settings()
