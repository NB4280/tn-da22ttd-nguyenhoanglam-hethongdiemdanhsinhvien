"""
Module nhận diện khuôn mặt dùng InsightFace Buffalo_L.
Buffalo_L bao gồm:
  - SCRFD (RetinaFace) : detect + landmark khuôn mặt
  - ArcFace R100       : extract embedding 512 chiều

Tài liệu: https://github.com/deepinsight/insightface
"""
import os
import numpy as np
import cv2

from app.config import settings

_app = None
_initialized = False


def _initialize():
    """Load InsightFace model Buffalo_L lần đầu. Tự động download nếu chưa có."""
    global _app, _initialized

    if _initialized:
        return

    try:
        import insightface
        from insightface.app import FaceAnalysis

        os.makedirs(settings.INSIGHTFACE_MODEL_DIR, exist_ok=True)

        ctx_id = settings.GPU_DEVICE_ID  # -1 = CPU, 0+ = GPU

        print(f"[FaceAnalyzer] Đang load model '{settings.INSIGHTFACE_MODEL}'...")
        print(f"  GPU device: {'CPU' if ctx_id < 0 else f'GPU:{ctx_id}'}")

        _app = FaceAnalysis(
            name=settings.INSIGHTFACE_MODEL,
            root=settings.INSIGHTFACE_MODEL_DIR,
            providers=(
                ["CUDAExecutionProvider", "CPUExecutionProvider"]
                if ctx_id >= 0
                else ["CPUExecutionProvider"]
            ),
        )
        _app.prepare(ctx_id=ctx_id, det_size=(640, 640))
        _initialized = True
        print("[FaceAnalyzer] ✅ InsightFace Buffalo_L loaded thành công")

    except Exception as e:
        print(f"[FaceAnalyzer] ❌ Không load được model: {e}")
        raise RuntimeError(f"Không thể khởi tạo InsightFace: {e}")


def get_embedding(img_bgr: np.ndarray) -> dict:
    """
    Detect khuôn mặt và trích embedding từ ảnh.

    Args:
        img_bgr: numpy array BGR (từ OpenCV / decode_image)

    Returns:
        {
            "face_detected": bool,
            "multiple_faces": bool,   # True nếu có > 1 mặt
            "embedding": list[float], # 512 chiều, [] nếu không detect được
            "confidence": float,      # độ tin cậy detection
            "bbox": list[int],        # [x1, y1, x2, y2]
        }
    """
    global _app

    if not _initialized:
        _initialize()

    faces = _app.get(img_bgr)

    if not faces:
        return {
            "face_detected": False,
            "multiple_faces": False,
            "embedding": [],
            "confidence": 0.0,
            "bbox": [],
        }

    multiple = len(faces) > 1

    # Nếu nhiều mặt → chọn mặt có diện tích bbox lớn nhất (mặt gần camera nhất)
    if multiple:
        faces = sorted(
            faces,
            key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]),
            reverse=True,
        )

    best_face = faces[0]
    embedding = best_face.normed_embedding.tolist()  # đã normalize, 512-D
    confidence = float(best_face.det_score)
    bbox = [int(x) for x in best_face.bbox.tolist()]

    return {
        "face_detected": True,
        "multiple_faces": multiple,
        "embedding": embedding,
        "confidence": round(confidence, 4),
        "bbox": bbox,
    }


def get_all_faces(img_bgr: np.ndarray) -> list[dict]:
    """
    Detect TẤT CẢ khuôn mặt trong ảnh và trích embedding cho từng mặt.
    Dùng cho điểm danh đa mặt (/recognize): 1 khung hình → nhiều SV.

    Args:
        img_bgr: numpy array BGR (từ OpenCV / decode_image)

    Returns:
        list[{
            "bbox": [x1, y1, x2, y2],   # toạ độ theo ảnh gốc
            "embedding": list[float],   # 512-D đã normalize
            "confidence": float,        # độ tin cậy detection
        }]
        Rỗng nếu không phát hiện mặt nào.
    """
    global _app

    if not _initialized:
        _initialize()

    faces = _app.get(img_bgr)
    if not faces:
        return []

    results = []
    for f in faces:
        results.append({
            "bbox": [int(x) for x in f.bbox.tolist()],
            "embedding": f.normed_embedding.tolist(),
            "confidence": round(float(f.det_score), 4),
        })
    return results


# Khởi động: load model ngay khi module được import (tránh cold start ở request đầu tiên)
try:
    _initialize()
except Exception:
    pass  # Lỗi sẽ được raise khi gọi get_embedding lần đầu
