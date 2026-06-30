"""Route POST /recognize — điểm danh realtime"""
from fastapi import APIRouter, HTTPException, Request

from app.schemas import RecognizeRequest, RecognizeResponse
from app.utils import decode_image, find_best_match
from app.face_analyzer import get_embedding
from app.anti_spoofing import check_liveness
from app.config import settings

router = APIRouter()


@router.post("/recognize", response_model=RecognizeResponse, summary="Nhận diện khuôn mặt trong buổi học")
async def recognize(req: RecognizeRequest, request: Request):
    """
    Nhận ảnh base64 từ camera, nhận diện xem thuộc sinh viên nào trong buổi học.

    **Luồng**:
    1. Decode base64 → numpy array
    2. (Nếu check_liveness=True) Kiểm tra liveness
    3. Extract embedding từ ảnh
    4. Lấy danh sách sinh viên từ session cache
    5. So khớp cosine similarity với ~100 embeddings
    6. Trả về sinh viên khớp nhất (nếu vượt ngưỡng threshold)

    **Dùng cho**: Phase 7 — điểm danh realtime tại lớp.
    """
    store = request.app.state.session_store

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
            return RecognizeResponse(
                success=False,
                face_detected=False,
                is_real=False,
                liveness_score=liveness_result["score"],
                liveness_skipped=True,
                matched=False,
                message="Hệ thống chống giả mạo chưa sẵn sàng, tạm thời không thể điểm danh",
            )

        if not liveness_result["is_real"] and not liveness_result["skipped"]:
            return RecognizeResponse(
                success=False,
                face_detected=True,
                is_real=False,
                liveness_score=liveness_result["score"],
                liveness_skipped=False,
                matched=False,
                message="Phát hiện ảnh giả mạo",
            )

    # 3. Extract embedding
    face_result = get_embedding(img_bgr)

    if not face_result["face_detected"]:
        return RecognizeResponse(
            success=False,
            face_detected=False,
            is_real=liveness_result["is_real"],
            liveness_score=liveness_result["score"],
            liveness_skipped=liveness_result["skipped"],
            matched=False,
            message="Không phát hiện khuôn mặt",
        )

    # 4. Lấy danh sách sinh viên từ cache
    students = store.get(req.session_id)
    if students is None:
        raise HTTPException(
            status_code=404,
            detail=f"Session {req.session_id} không tồn tại hoặc đã hết hạn. "
                   "Giảng viên cần mở lại buổi học.",
        )

    if not students:
        return RecognizeResponse(
            success=False,
            face_detected=True,
            is_real=liveness_result["is_real"],
            liveness_score=liveness_result["score"],
            liveness_skipped=liveness_result["skipped"],
            matched=False,
            message="Buổi học không có sinh viên nào trong danh sách",
        )

    # 5. So khớp cosine similarity
    match = find_best_match(
        query_embedding=face_result["embedding"],
        students=students,
        threshold=settings.RECOGNITION_THRESHOLD,
    )

    if match is None:
        return RecognizeResponse(
            success=True,
            face_detected=True,
            is_real=liveness_result["is_real"],
            liveness_score=liveness_result["score"],
            liveness_skipped=liveness_result["skipped"],
            matched=False,
            message="Không tìm thấy sinh viên khớp (similarity thấp hơn ngưỡng)",
        )

    # 6. Tìm thấy khớp
    return RecognizeResponse(
        success=True,
        face_detected=True,
        is_real=liveness_result["is_real"],
        liveness_score=liveness_result["score"],
        liveness_skipped=liveness_result["skipped"],
        matched=True,
        student_id=match["student_id"],
        full_name=match["full_name"],
        similarity=match["similarity"],
        embedding=face_result["embedding"],  # cho backend lưu "học thích nghi"
        message="Nhận diện thành công",
    )
