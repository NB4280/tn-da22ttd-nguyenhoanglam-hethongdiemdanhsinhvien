"""Route POST /recognize — điểm danh realtime (đa mặt)"""
from fastapi import APIRouter, HTTPException, Request

from app.schemas import RecognizeRequest, RecognizeResponse, FaceResult
from app.utils import decode_image, find_best_match
from app.face_analyzer import get_all_faces
from app.anti_spoofing import check_liveness_bbox
from app.config import settings

router = APIRouter()


@router.post("/recognize", response_model=RecognizeResponse, summary="Nhận diện khuôn mặt trong buổi học")
async def recognize(req: RecognizeRequest, request: Request):
    """
    Nhận ảnh base64 từ camera, nhận diện TẤT CẢ khuôn mặt trong khung hình và
    khớp với danh sách sinh viên của buổi học.

    **Luồng**:
    1. Decode base64 → numpy array
    2. Detect + extract embedding cho MỌI khuôn mặt (InsightFace)
    3. Lấy danh sách sinh viên từ session cache
    4. Với mỗi mặt: so khớp cosine (có margin chống nhận nhầm)
    5. Chỉ với mặt đã khớp SV: kiểm tra liveness (anti-spoofing)
    6. Trả về danh sách kết quả từng mặt + bbox (để vẽ khung focus)

    **Dùng cho**: Phase 7 — điểm danh realtime tại lớp.
    """
    store = request.app.state.session_store

    # 1. Decode ảnh
    try:
        img_bgr = decode_image(req.image)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    height, width = img_bgr.shape[:2]

    # 2. Detect + embed tất cả khuôn mặt
    faces = get_all_faces(img_bgr)
    if not faces:
        return RecognizeResponse(
            success=True,
            face_count=0,
            faces=[],
            image_width=width,
            image_height=height,
            message="Không phát hiện khuôn mặt",
        )

    # 3. Lấy danh sách sinh viên từ cache (giữ 404 nếu session hết hạn)
    students = store.get(req.session_id)
    if students is None:
        raise HTTPException(
            status_code=404,
            detail=f"Session {req.session_id} không tồn tại hoặc đã hết hạn. "
                   "Giảng viên cần mở lại buổi học.",
        )

    # 4 + 5. Với mỗi mặt: khớp SV → (nếu khớp) kiểm tra liveness
    results: list[FaceResult] = []
    for face in faces:
        match = find_best_match(
            query_embedding=face["embedding"],
            students=students,
            threshold=settings.RECOGNITION_THRESHOLD,
            margin=settings.RECOGNITION_MARGIN,
        )

        # Không khớp SV nào → mặt "lạ", không cần chạy anti-spoofing (tiết kiệm CPU)
        if match is None:
            results.append(FaceResult(bbox=face["bbox"], matched=False))
            continue

        # Đã khớp SV → kiểm tra liveness cho riêng mặt này
        liveness = {"is_real": True, "score": 1.0, "skipped": True}
        if req.check_liveness:
            liveness = check_liveness_bbox(img_bgr, face["bbox"])

        # Bắt buộc anti-spoofing mà model chưa sẵn sàng → coi như không thật (không cho ghi)
        if req.check_liveness and liveness["skipped"] and settings.ANTI_SPOOFING_REQUIRED:
            results.append(FaceResult(
                bbox=face["bbox"],
                matched=True,
                student_id=match["student_id"],
                full_name=match["full_name"],
                similarity=match["similarity"],
                is_real=False,
                liveness_score=liveness["score"],
                liveness_skipped=True,
            ))
            continue

        is_real = liveness["is_real"]
        results.append(FaceResult(
            bbox=face["bbox"],
            matched=True,
            student_id=match["student_id"],
            full_name=match["full_name"],
            similarity=match["similarity"],
            is_real=is_real,
            liveness_score=liveness["score"],
            liveness_skipped=liveness["skipped"],
            # Chỉ kèm embedding khi thật → backend dùng cho "học thích nghi"
            embedding=face["embedding"] if is_real else None,
        ))

    matched_count = sum(1 for r in results if r.matched and r.is_real)
    return RecognizeResponse(
        success=True,
        face_count=len(results),
        faces=results,
        image_width=width,
        image_height=height,
        message=f"Phát hiện {len(results)} mặt, nhận diện {matched_count} sinh viên",
    )
