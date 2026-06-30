"""
Script setup Silent-Face-Anti-Spoofing (chống giả mạo khuôn mặt).

Cách dùng (Windows):
    # 1. Cài PyTorch CPU (một lần):
    venv\\Scripts\\python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
    # 2. Chạy script này:
    venv\\Scripts\\python setup_anti_spoofing.py

Script tự động tải source + model weights từ repo gốc rồi đặt vào đúng layout
mà app/anti_spoofing.py mong đợi:

    models/anti_spoofing_repo/src/...                        (source code)
    models/anti_spoofing_repo/resources/detection_model/...  (face detector Caffe)
    models/anti_spoofing/*.pth                               (model weights)

LƯU Ý: repo gốc chứa một đường dẫn không hợp lệ trên Windows
(thư mục có dấu cách ở cuối trong saved_logs/...) khiến `git checkout` bị fail.
Vì vậy script dùng `git clone --no-checkout` (chỉ tải git objects) rồi `git archive`
để trích đúng các thư mục cần thiết — KHÔNG bao giờ tạo working tree đầy đủ.
"""
import os
import subprocess
import sys
import tempfile

REPO_URL = "https://github.com/minivision-ai/Silent-Face-Anti-Spoofing.git"
AI_ROOT = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.join(AI_ROOT, "models", "anti_spoofing_repo")
WEIGHTS_DIR = os.path.join(AI_ROOT, "models", "anti_spoofing")

# (tree-ish trong repo, thư mục đích trên máy). HEAD:<path> trỏ thẳng tới tree
# con nên `git archive` chỉ đọc đúng nhánh đó, né hẳn path lỗi ở saved_logs/.
EXTRACTS = [
    ("HEAD:src", os.path.join(REPO_DIR, "src")),
    ("HEAD:resources/detection_model", os.path.join(REPO_DIR, "resources", "detection_model")),
    ("HEAD:resources/anti_spoof_models", WEIGHTS_DIR),
]


def _extract_tree(clone_dir, tree, dest):
    """git archive <tree> | tar -x -C <dest> — trích nội dung 1 thư mục con."""
    os.makedirs(dest, exist_ok=True)
    archive = subprocess.run(
        ["git", "-C", clone_dir, "archive", "--format=tar", tree],
        capture_output=True,
    )
    if archive.returncode != 0:
        raise RuntimeError(
            f"git archive {tree} lỗi: {archive.stderr.decode(errors='ignore')}"
        )
    tar = subprocess.run(["tar", "-x", "-C", dest], input=archive.stdout)
    if tar.returncode != 0:
        raise RuntimeError(f"tar giải nén {tree} thất bại")


def setup():
    print("=" * 60)
    print("Setup Silent-Face-Anti-Spoofing")
    print("=" * 60)

    # ignore_cleanup_errors: tránh crash do Windows giữ lock file .pack khi xóa temp
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        clone_dir = os.path.join(tmp, "repo")

        print("\n[1/2] Tải git objects từ repo gốc (shallow, --no-checkout)...")
        # --no-checkout: không dựng working tree (repo có path lỗi trên Windows),
        # nhưng vẫn tải đủ objects để `git archive` trích xuất.
        subprocess.run(
            ["git", "clone", "--depth", "1", "--no-checkout", REPO_URL, clone_dir],
            capture_output=True,
        )
        head = subprocess.run(
            ["git", "-C", clone_dir, "cat-file", "-t", "HEAD"], capture_output=True
        )
        if head.stdout.decode(errors="ignore").strip() != "commit":
            print("❌ Không tải được repo. Kiểm tra kết nối mạng / git.")
            print(f"   Thử thủ công: git clone {REPO_URL}")
            sys.exit(1)

        print("[2/2] Trích xuất source + weights...")
        for tree, dest in EXTRACTS:
            _extract_tree(clone_dir, tree, dest)
            print(f"   ✅ {tree:38s} -> {os.path.relpath(dest, AI_ROOT)}")

    n_pth = len([f for f in os.listdir(WEIGHTS_DIR) if f.endswith(".pth")])
    print("\n" + "=" * 60)
    if n_pth == 0:
        print("⚠️  Không thấy file .pth — kiểm tra lại bước trích xuất.")
        sys.exit(1)
    print(f"✅ Hoàn tất! {n_pth} file weights .pth trong "
          f"{os.path.relpath(WEIGHTS_DIR, AI_ROOT)}")
    print("→ Khởi động lại AI Service để bật anti-spoofing.")
    print("→ Nhớ đã cài torch: "
          "pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu")
    print("=" * 60)


if __name__ == "__main__":
    setup()
