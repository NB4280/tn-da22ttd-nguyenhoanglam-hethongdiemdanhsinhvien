"""Các hàm tiện ích dùng chung trong AI Service"""
import base64
import re
import numpy as np
import cv2

from app.config import settings


def decode_image(image_b64: str) -> np.ndarray:
    """
    Giải mã ảnh từ base64 string thành numpy array (BGR, dùng cho OpenCV/InsightFace).
    Hỗ trợ cả có và không có data URI prefix.

    Args:
        image_b64: chuỗi base64, ví dụ "data:image/jpeg;base64,/9j/..." hoặc "/9j/..."

    Returns:
        numpy array BGR shape (H, W, 3)

    Raises:
        ValueError: nếu ảnh không hợp lệ hoặc không decode được
    """
    # Bỏ data URI prefix nếu có
    if "," in image_b64:
        image_b64 = image_b64.split(",", 1)[1]

    # Bỏ whitespace/newline (thường xuất hiện khi base64 được format)
    image_b64 = re.sub(r"\s+", "", image_b64)

    # Chống DoS: từ chối payload quá lớn trước khi giải mã
    if len(image_b64) > settings.MAX_IMAGE_BYTES:
        raise ValueError("Ảnh quá lớn")

    try:
        image_bytes = base64.b64decode(image_b64)
    except Exception:
        raise ValueError("Dữ liệu ảnh base64 không hợp lệ")

    if len(image_bytes) > settings.MAX_IMAGE_BYTES:
        raise ValueError("Ảnh quá lớn")

    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        raise ValueError("Không thể giải mã ảnh — định dạng không được hỗ trợ")

    return img


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """
    Tính cosine similarity giữa 2 embedding vector.
    Kết quả trong khoảng [-1, 1]; càng gần 1 càng giống nhau.

    InsightFace thường trả về vector đã normalize nên dot product = cosine similarity.
    """
    a = np.array(vec_a, dtype=np.float32)
    b = np.array(vec_b, dtype=np.float32)

    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)

    if norm_a == 0 or norm_b == 0:
        return 0.0

    return float(np.dot(a, b) / (norm_a * norm_b))


def find_best_match(
    query_embedding: list[float],
    students: list[dict],
    threshold: float,
    margin: float = 0.0,
) -> dict | None:
    """
    So khớp embedding với danh sách sinh viên bằng cosine similarity.

    Mỗi sinh viên có thể có NHIỀU embedding (đăng ký đa góc). So khớp với tất cả
    các góc của từng SV rồi lấy điểm cao nhất (MAX) — chỉ cần 1 góc khớp là nhận ra.

    Chống nhận nhầm bằng "margin": chỉ nhận khi người khớp nhất (top-1) hơn người
    thứ nhì (top-2) ít nhất `margin`. Nếu 2 SV có ngoại hình gần giống nhau khiến
    điểm sát nhau → trả None (thà bỏ sót còn hơn gán nhầm).

    Args:
        query_embedding: embedding 512-D trích từ ảnh đầu vào
        students: list[{ student_id, full_name, embeddings: list[list[float]] }]
                  (hỗ trợ cả key cũ 'embedding': list[float])
        threshold: ngưỡng cosine tối thiểu để coi là khớp
        margin: khoảng cách tối thiểu giữa top-1 và top-2 (0 = tắt kiểm tra margin)

    Returns:
        dict { student_id, full_name, similarity } nếu tìm thấy,
        None nếu không ai vượt ngưỡng hoặc top-1 và top-2 quá sát nhau
    """
    # Tính similarity tốt nhất (MAX qua các góc) cho TỪNG sinh viên
    scored = []  # [(similarity, student)]
    for student in students:
        # Lấy danh sách vector của SV: ưu tiên 'embeddings' (đa góc), fallback 'embedding' (cũ)
        vecs = student.get("embeddings")
        if not vecs:
            single = student.get("embedding")
            vecs = [single] if single else []
        if not vecs:
            continue

        sim = max(cosine_similarity(query_embedding, v) for v in vecs)
        scored.append((sim, student))

    if not scored:
        return None

    # Xếp theo similarity giảm dần → lấy top-1, top-2
    scored.sort(key=lambda x: x[0], reverse=True)
    best_similarity, best_student = scored[0]

    if best_similarity < threshold:
        return None

    # Kiểm tra margin: top-1 phải hơn top-2 ít nhất `margin` (nếu có >1 SV)
    if margin > 0 and len(scored) >= 2:
        second_similarity = scored[1][0]
        if best_similarity - second_similarity < margin:
            return None

    return {
        "student_id": best_student["student_id"],
        "full_name": best_student["full_name"],
        "similarity": round(best_similarity, 4),
    }
