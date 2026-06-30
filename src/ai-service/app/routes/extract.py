"""Route POST /extract — đăng ký khuôn mặt sinh viên"""
from fastapi import APIRouter, HTTPException

from app.schemas import ExtractRequest, ExtractResponse
from app.utils import decode_image
from app.face_analyzer import get_embedding
from app.anti_spoofing import check_liveness
from app.config import settings

router = APIRouter()


@router.post("/extract", response_model=ExtractResponse, summary="Trích xuất embedding khuôn mặt")
async def extract(req: ExtractRequest):
    """
    Nhận ảnh base64 từ camera web, kiểm tra liveness và trích embedding.

    **Luồng**:
    1. Decode base64 → numpy array
    2. (Nếu check_liveness=True) Kiểm tra ảnh thật/giả
    3. Detect khuôn mặt + extract embedding 512-D bằng InsightFace Buffalo_L
    4. Trả về embedding để Backend lưu vào students.face_vector

    **Dùng cho**: Phase 4 — sinh viên đăng ký khuôn mặt.
    """
    # 1. Decode ảnh
    try:
        img_bgr = decode_image(req.image)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # 2. Anti-spoofing check
    liveness_result = {"is_real": True, "score": 1.0, "skipped": True}
    if req.check_liveness:
        liveness_result = check_liveness(img_bgr)

        # Nếu bắt buộc anti-spoofing mà model chưa sẵn sàng → từ chối (không fail-open)
        if liveness_result["skipped"] and settings.ANTI_SPOOFING_REQUIRED:
            return ExtractResponse(
                success=False,
                face_detected=False,
                is_real=False,
                liveness_score=liveness_result["score"],
                liveness_skipped=True,
                message="Hệ thống chống giả mạo chưa sẵn sàng, tạm thời không thể đăng ký",
            )

        if not liveness_result["is_real"] and not liveness_result["skipped"]:
            return ExtractResponse(
                success=False,
                face_detected=True,
                is_real=False,
                liveness_score=liveness_result["score"],
                liveness_skipped=False,
                message="Phát hiện ảnh giả mạo. Vui lòng dùng khuôn mặt thật trước camera",
            )

    # 3. Extract embedding
    result = get_embedding(img_bgr)

    if not result["face_detected"]:
        return ExtractResponse(
            success=False,
            face_detected=False,
            is_real=liveness_result["is_real"],
            liveness_score=liveness_result["score"],
            liveness_skipped=liveness_result["skipped"],
            message="Không phát hiện khuôn mặt. Vui lòng nhìn thẳng vào camera với ánh sáng đủ",
        )

    return ExtractResponse(
        success=True,
        face_detected=True,
        multiple_faces=result["multiple_faces"],
        is_real=liveness_result["is_real"],
        liveness_score=liveness_result["score"],
        liveness_skipped=liveness_result["skipped"],
        embedding=result["embedding"],
        confidence=result["confidence"],
        bbox=result["bbox"],
        message="Đã trích xuất embedding thành công" + (
            " (cảnh báo: phát hiện nhiều khuôn mặt, dùng mặt lớn nhất)" if result["multiple_faces"] else ""
        ),
    )
