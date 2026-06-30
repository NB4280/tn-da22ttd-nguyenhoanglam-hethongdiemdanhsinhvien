# AI Service — Face Attendance System

Dịch vụ nhận diện khuôn mặt cho hệ thống điểm danh.

**Stack**: FastAPI + InsightFace (Buffalo_L) + Silent-Face-Anti-Spoofing  
**Default port**: `http://localhost:8000`  
**Swagger docs**: `http://localhost:8000/docs`

---

## Cài đặt

### 1. Tạo môi trường ảo Python

```bash
cd ai-service
python -m venv venv

# Windows
venv\Scripts\activate

# Linux/Mac
source venv/bin/activate
```

### 2. Cài dependencies

```bash
# Nếu có GPU (NVIDIA CUDA):
pip install -r requirements.txt

# Nếu chỉ có CPU — sửa requirements.txt trước:
# Thay: onnxruntime-gpu==1.18.0
# Bằng: onnxruntime==1.18.0
pip install -r requirements.txt
```

### 3. Cấu hình .env

```bash
cp .env .env.local  # giữ backup
```

Các biến quan trọng:

| Biến | Mặc định | Mô tả |
|------|----------|-------|
| `GPU_DEVICE_ID` | `0` | `-1` nếu dùng CPU |
| `RECOGNITION_THRESHOLD` | `0.4` | Ngưỡng cosine similarity |
| `SESSION_STORE` | `memory` | `memory` hoặc `redis` |
| `SESSION_TTL_SECONDS` | `14400` | TTL cache (giây), mặc định 4 giờ |

### 4. Setup InsightFace Buffalo_L

Model sẽ **tự động download** khi khởi động lần đầu vào thư mục `./models/insightface/`.  
Cần kết nối internet (~500MB).

### 5. Setup Silent-Face-Anti-Spoofing

```bash
python setup_anti_spoofing.py
```

Sau đó tải 2 file model weights từ link trong script và đặt vào `./models/anti_spoofing/`.

> ⚠️ **Chưa setup Anti-Spoofing cũng không sao** — AI Service vẫn chạy bình thường,  
> chỉ bỏ qua bước check liveness (log cảnh báo). Phù hợp khi đang phát triển.

---

## Chạy

```bash
# Development (auto reload)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

> **Lưu ý**: Dùng `--workers 1` vì model InsightFace load vào memory,  
> nhiều workers sẽ tốn RAM gấp bội. Nếu cần scale, dùng GPU mạnh hơn.

---

## API Endpoints

### `GET /health`
Kiểm tra trạng thái service và các model đã sẵn sàng chưa.

```json
{
  "status": "ok",
  "service": "face-attendance-ai",
  "insightface_ready": true,
  "anti_spoofing_ready": false,
  "session_store": "memory"
}
```

---

### `POST /extract`
Trích xuất embedding khuôn mặt (dùng khi SV đăng ký).

**Request**:
```json
{
  "image": "data:image/jpeg;base64,/9j/4AAQ...",
  "check_liveness": true
}
```

**Response thành công**:
```json
{
  "success": true,
  "face_detected": true,
  "multiple_faces": false,
  "is_real": true,
  "liveness_score": 0.92,
  "liveness_skipped": false,
  "embedding": [0.123, -0.456, ...],
  "confidence": 0.98,
  "bbox": [120, 80, 320, 360],
  "message": "Đã trích xuất embedding thành công"
}
```

---

### `POST /session/load`
Load danh sách sinh viên vào cache (gọi 1 lần khi GV mở buổi học).

**Request**:
```json
{
  "session_id": 123,
  "students": [
    {
      "student_id": "SV001",
      "full_name": "Trần Thị B",
      "embedding": [0.123, -0.456, ...]
    }
  ]
}
```

**Response**:
```json
{
  "success": true,
  "session_id": 123,
  "student_count": 45,
  "message": "Đã load 45 sinh viên vào cache (TTL: 14400s)"
}
```

---

### `POST /recognize`
Nhận diện khuôn mặt trong buổi học (gọi mỗi lần SV điểm danh).

**Request**:
```json
{
  "image": "data:image/jpeg;base64,/9j/4AAQ...",
  "session_id": 123,
  "check_liveness": true
}
```

**Response khớp**:
```json
{
  "success": true,
  "face_detected": true,
  "is_real": true,
  "matched": true,
  "student_id": "SV001",
  "full_name": "Trần Thị B",
  "similarity": 0.87,
  "message": "Nhận diện thành công"
}
```

**Response không khớp**:
```json
{
  "success": true,
  "face_detected": true,
  "is_real": true,
  "matched": false,
  "message": "Không tìm thấy sinh viên khớp (similarity thấp hơn ngưỡng)"
}
```

---

### `DELETE /session/{session_id}`
Xóa session khỏi cache (gọi khi GV đóng buổi học).

**Response**:
```json
{
  "success": true,
  "session_id": 123,
  "message": "Đã xóa session khỏi cache"
}
```

---

## Cấu trúc thư mục

```
ai-service/
├── app/
│   ├── main.py            # FastAPI app, lifespan, routes
│   ├── config.py          # Settings từ .env
│   ├── schemas.py         # Pydantic request/response models
│   ├── face_analyzer.py   # InsightFace Buffalo_L
│   ├── anti_spoofing.py   # Silent-Face-Anti-Spoofing module
│   ├── session_store.py   # MemoryStore / RedisStore abstraction
│   ├── utils.py           # decode_image, cosine_similarity, find_best_match
│   └── routes/
│       ├── extract.py     # POST /extract
│       ├── session.py     # POST /session/load, DELETE /session/{id}
│       └── recognize.py   # POST /recognize
├── models/                # Model weights (gitignored)
│   ├── insightface/       # Buffalo_L (auto download)
│   └── anti_spoofing/     # Silent-Face model weights (tải thủ công)
├── setup_anti_spoofing.py # Script hỗ trợ setup anti-spoofing
├── requirements.txt
├── .env
└── README.md
```

---

## Tuning ngưỡng nhận diện

Biến `RECOGNITION_THRESHOLD` trong `.env` ảnh hưởng trực tiếp đến độ chính xác:

| Threshold | Ý nghĩa |
|-----------|---------|
| `0.3` | Dễ nhận diện hơn, có thể nhầm người |
| `0.4` | **Mặc định** — cân bằng |
| `0.5` | Chặt hơn, ít nhầm nhưng dễ bỏ sót |
| `0.6+` | Rất chặt — chỉ nhận khi rất giống |

Nên test thực tế với dữ liệu của dự án để chọn ngưỡng phù hợp.
