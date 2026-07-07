"""
Module chống giả mạo khuôn mặt (Passive Liveness Detection).
Tích hợp Silent-Face-Anti-Spoofing như một module riêng.

Repo gốc: https://github.com/minivision-ai/Silent-Face-Anti-Spoofing
Cách setup: xem README.md của ai-service

Nếu chưa có model, hàm check_liveness sẽ trả về is_real=True, warning=True
để không chặn luồng đang phát triển.
"""
import os
import sys
import numpy as np
import cv2

from app.config import settings

# ─── Tải model Anti-Spoofing ────────────────────────────────────────────────

_model = None
_model_loaded = False
_load_warning_shown = False

# Gốc thư mục ai-service → dùng để resolve path TUYỆT ĐỐI, độc lập với CWD lúc
# chạy uvicorn (tránh lỗi "không tìm thấy model" khi start từ thư mục khác).
_AI_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _resolve(path: str) -> str:
    """Chuyển path tương đối (trong .env) thành tuyệt đối theo gốc ai-service."""
    return path if os.path.isabs(path) else os.path.normpath(os.path.join(_AI_ROOT, path))


# Thư mục chứa weights .pth (theo .env, mặc định ./models/anti_spoofing)
_WEIGHTS_DIR = _resolve(settings.ANTI_SPOOFING_MODEL_DIR)

# Thư mục chứa source Silent-Face (package `src` + resources/detection_model).
# Ưu tiên models/anti_spoofing_repo; fallback models/ cho layout cũ.
_REPO_CANDIDATES = [
    os.path.join(_AI_ROOT, "models", "anti_spoofing_repo"),
    os.path.join(_AI_ROOT, "models"),
]


def _try_load_model():
    """
    Thử load Silent-Face-Anti-Spoofing model.
    Trả về True nếu thành công, False nếu chưa setup.
    """
    global _model, _model_loaded, _load_warning_shown

    # 1. Phải có ít nhất 1 file weights .pth
    has_weights = (
        os.path.isdir(_WEIGHTS_DIR)
        and any(f.endswith(".pth") for f in os.listdir(_WEIGHTS_DIR))
    )
    if not has_weights:
        if not _load_warning_shown:
            print(
                f"[AntiSpoofing] ⚠️  Chưa có weights .pth trong: {_WEIGHTS_DIR}\n"
                f"  → Chạy setup_anti_spoofing.py để tải model.\n"
                f"  → Tạm thời BỎ QUA anti-spoofing check (is_real luôn = True)."
            )
            _load_warning_shown = True
        return False

    # 2. Phải có source repo (package `src`)
    repo_dir = next(
        (d for d in _REPO_CANDIDATES if os.path.isdir(os.path.join(d, "src"))),
        None,
    )
    if repo_dir is None:
        if not _load_warning_shown:
            print(
                "[AntiSpoofing] ⚠️  Không tìm thấy source Silent-Face (thư mục `src`).\n"
                f"  → Đã tìm trong: {', '.join(_REPO_CANDIDATES)}\n"
                "  → Chạy setup_anti_spoofing.py. Tạm thời BỎ QUA anti-spoofing."
            )
            _load_warning_shown = True
        return False

    if repo_dir not in sys.path:
        sys.path.insert(0, repo_dir)

    try:
        # Import từ repo Silent-Face-Anti-Spoofing
        from src.anti_spoof_predict import AntiSpoofPredict  # type: ignore
        from src.generate_patches import CropImage          # type: ignore

        device_id = max(settings.GPU_DEVICE_ID, 0)  # AntiSpoof dùng device id >= 0

        # Lớp Detection trong repo nạp caffemodel theo path TƯƠNG ĐỐI
        # ("./resources/detection_model/..."). Tạm chuyển CWD về repo_dir lúc
        # khởi tạo để nó tìm thấy file, rồi trả CWD về như cũ.
        prev_cwd = os.getcwd()
        try:
            os.chdir(repo_dir)
            predictor = AntiSpoofPredict(device_id)
        finally:
            os.chdir(prev_cwd)

        _model = {
            "predictor": predictor,
            "cropper": CropImage(),
            "model_dir": _WEIGHTS_DIR,  # tuyệt đối → check_liveness dùng trực tiếp
        }
        _model_loaded = True
        print(f"[AntiSpoofing] ✅ Model loaded thành công (repo: {repo_dir})")
        return True
    except Exception as e:
        if not _load_warning_shown:
            print(
                f"[AntiSpoofing] ⚠️  Không load được model: {e}\n"
                f"  → Tạm thời BỎ QUA anti-spoofing check."
            )
            _load_warning_shown = True
        return False


def _predict_liveness(img_bgr: np.ndarray, image_bbox) -> dict:
    """
    Chạy các model Silent-Face trên 1 bbox [x, y, w, h] cho trước.
    Giả định model đã load (`_model` khác None). Trả cùng dạng như check_liveness.
    """
    from src.utility import parse_model_name  # type: ignore

    predictor = _model["predictor"]
    cropper = _model["cropper"]
    model_dir = _model["model_dir"]

    # Chạy prediction với các model trong thư mục
    prediction = np.zeros((1, 3))
    test_speed = 0

    for model_name in os.listdir(model_dir):
        if not model_name.endswith(".pth"):
            continue
        h_input, w_input, model_type, scale = parse_model_name(model_name)
        params = {
            "org_img": img_bgr,
            "bbox": image_bbox,
            "scale": scale,
            "out_w": w_input,
            "out_h": h_input,
            "crop": True,
        }
        if scale is None:
            params["crop"] = False

        img_cropped = cropper.crop(**params)
        prediction += predictor.predict(img_cropped, os.path.join(model_dir, model_name))
        test_speed += 1

    if test_speed == 0:
        return {"is_real": True, "score": 1.0, "skipped": True}

    label = np.argmax(prediction)
    # label = 1 → thật, label != 1 → giả
    score = float(prediction[0][1] / test_speed)
    is_real = bool(label == 1 and score >= settings.ANTI_SPOOFING_THRESHOLD)

    return {"is_real": is_real, "score": round(score, 4), "skipped": False}


def check_liveness(img_bgr: np.ndarray) -> dict:
    """
    Kiểm tra ảnh có phải khuôn mặt thật không (tự detect bbox bằng detector của
    Silent-Face). Dùng cho /extract (đăng ký — 1 mặt).

    Returns:
        { "is_real": bool, "score": float, "skipped": bool }
    """
    global _model, _model_loaded

    # Thử load model nếu chưa load
    if not _model_loaded:
        _try_load_model()

    # Nếu model vẫn chưa load được → bỏ qua check, coi là thật
    if not _model_loaded or _model is None:
        return {"is_real": True, "score": 1.0, "skipped": True}

    try:
        image_bbox = _model["predictor"].get_bbox(img_bgr)

        # Không phát hiện khuôn mặt trong ảnh
        if image_bbox is None:
            return {"is_real": False, "score": 0.0, "skipped": False}

        return _predict_liveness(img_bgr, image_bbox)

    except Exception as e:
        print(f"[AntiSpoofing] Lỗi khi check liveness: {e}")
        # Fail open: nếu lỗi thì không chặn người dùng
        return {"is_real": True, "score": 1.0, "skipped": True}


def check_liveness_bbox(img_bgr: np.ndarray, bbox_xyxy: list) -> dict:
    """
    Kiểm tra liveness cho 1 khuôn mặt đã biết vị trí (bbox từ InsightFace).
    Dùng cho /recognize đa mặt — chạy liveness từng mặt mà không cần detect lại.

    Args:
        img_bgr: ảnh gốc BGR
        bbox_xyxy: [x1, y1, x2, y2] từ InsightFace

    Returns:
        { "is_real": bool, "score": float, "skipped": bool }
    """
    global _model, _model_loaded

    if not _model_loaded:
        _try_load_model()

    if not _model_loaded or _model is None:
        return {"is_real": True, "score": 1.0, "skipped": True}

    try:
        # Silent-Face cropper cần bbox dạng [x, y, w, h]
        x1, y1, x2, y2 = bbox_xyxy
        image_bbox = [int(x1), int(y1), int(x2 - x1), int(y2 - y1)]
        return _predict_liveness(img_bgr, image_bbox)

    except Exception as e:
        print(f"[AntiSpoofing] Lỗi khi check liveness (bbox): {e}")
        return {"is_real": True, "score": 1.0, "skipped": True}


# Khởi động: thử load model ngay khi import module
_try_load_model()
