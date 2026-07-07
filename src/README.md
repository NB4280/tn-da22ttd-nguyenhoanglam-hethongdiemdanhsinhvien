# Hệ thống Điểm danh bằng Khuôn mặt

Ứng dụng điểm danh sinh viên bằng nhận diện khuôn mặt. Sinh viên đăng nhập → quét
khuôn mặt để đăng ký → giảng viên/cố vấn duyệt → điểm danh trong các buổi học.

> **Nghiệp vụ:** Không có đăng ký công khai. **Admin** cấp TẤT CẢ tài khoản (giảng
> viên + sinh viên). Sinh viên đăng nhập rồi quét khuôn mặt, giảng viên xét duyệt.

---

## 1. Kiến trúc & thành phần

| Thành phần     | Công nghệ                                   | Cổng mặc định           |
|----------------|---------------------------------------------|-------------------------|
| **Frontend**   | Next.js 14 + React 18 + Tailwind            | `http://localhost:3000` |
| **Backend**    | Node.js + Express + PostgreSQL              | `http://localhost:5000` |
| **AI Service** | Python 3.12 + FastAPI + InsightFace         | `http://localhost:8000` |
| **Database**   | PostgreSQL                                  | `5432`                  |

Luồng gọi: `Frontend → Backend → AI Service` và `Backend ↔ PostgreSQL`.

```
src/
├── Frontend/       # Giao diện web (Next.js)
├── backend/        # API server (Express)
├── ai-service/     # Dịch vụ nhận diện khuôn mặt (FastAPI)
├── database/       # schema.sql, seed.sql, migrations/
└── du-lieu-excel/  # File Excel mẫu để import dữ liệu
```

---

## 2. Yêu cầu môi trường

| Phần mềm       | Phiên bản                                                        |
|----------------|------------------------------------------------------------------|
| **Node.js**    | ≥ 18 (khuyến nghị 20+)                                            |
| **Python**     | **3.12** — KHÔNG dùng 3.13/3.14 (chưa có wheel cho insightface)   |
| **PostgreSQL** | ≥ 14                                                             |
| Internet       | Cần cho lần đầu tải model InsightFace (~500MB)                    |

---

## 3. Cài đặt & chạy

Chạy **4 thành phần theo thứ tự**: Database → AI Service → Backend → Frontend.
Nên mở mỗi thành phần trong 1 cửa sổ terminal riêng.

### 3.1. Database (PostgreSQL)

```bash
# Tạo database
createdb face_attendance

# Nạp cấu trúc bảng
psql -d face_attendance -f database/schema.sql

# (Tùy chọn) Nạp dữ liệu mẫu để đăng nhập thử
psql -d face_attendance -f database/seed.sql
```

Tài khoản mẫu (sau khi nạp `seed.sql`):

| Vai trò    | Username   | Mật khẩu      |
|------------|------------|---------------|
| Admin      | `admin`    | `admin123`    |
| Giảng viên | `lecturer` | `lecturer123` |
| Sinh viên  | `student`  | `student123`  |

### 3.2. AI Service (Python / FastAPI)

```bash
cd ai-service

# Tạo môi trường ảo bằng Python 3.12
py -3.12 -m venv venv

# Cài dependencies (bản CPU mặc định)
venv/Scripts/python -m pip install -r requirements.txt
```

File cấu hình `ai-service/.env` đã có sẵn. Các biến quan trọng:

| Biến                     | Mặc định | Ghi chú                                        |
|--------------------------|----------|------------------------------------------------|
| `GPU_DEVICE_ID`          | `-1`     | `-1` = CPU, `0` = GPU đầu tiên                  |
| `AI_SERVICE_API_KEY`     | (đã đặt) | Phải **khớp** với `AI_SERVICE_API_KEY` ở backend|
| `ANTI_SPOOFING_REQUIRED` | `true`   | Đặt `false` khi dev nếu chưa cài anti-spoofing  |
| `RECOGNITION_THRESHOLD`  | `0.5`    | Ngưỡng cosine similarity                        |

Chạy service:

```bash
# Cách 1 (Windows): double-click hoặc gõ
run.bat

# Cách 2: chạy trực tiếp uvicorn
venv/Scripts/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

- Lần đầu khởi động sẽ **tự tải model InsightFace** (~10–30s).
- Swagger docs: `http://localhost:8000/docs`

> **Dùng GPU (NVIDIA + CUDA):** trong `requirements.txt` thay `onnxruntime` bằng
> `onnxruntime-gpu==1.27.0`, đặt `GPU_DEVICE_ID=0` trong `.env`.
>
> **Anti-spoofing:** chỉ cần khi `ANTI_SPOOFING_REQUIRED=true`. Cài thêm PyTorch
> rồi chạy `python setup_anti_spoofing.py` (xem `ai-service/README.md`). Khi dev
> có thể đặt `ANTI_SPOOFING_REQUIRED=false` để bỏ qua.

### 3.3. Backend (Node.js / Express)

```bash
cd backend
npm install

# Tạo file .env từ mẫu, rồi sửa lại thông tin
cp .env.example .env
```

Sửa `backend/.env`:

- `DB_PASSWORD` — mật khẩu PostgreSQL của bạn
- `JWT_SECRET` — sinh chuỗi mạnh:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `AI_SERVICE_API_KEY` — phải **khớp** giá trị trong `ai-service/.env`

Chạy backend:

```bash
npm run dev    # chế độ watch, tự reload khi sửa code
# hoặc
npm start      # chạy bình thường
```

Kiểm tra: `http://localhost:5000/health`

### 3.4. Frontend (Next.js)

```bash
cd Frontend
npm install
```

File `Frontend/.env.local` đã trỏ về backend:

```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Chạy frontend:

```bash
npm run dev    # phát triển:  http://localhost:3000
# hoặc build production
npm run build && npm start
```

Mở trình duyệt tại `http://localhost:3000` và đăng nhập bằng tài khoản mẫu.

---

## 4. Thứ tự khởi động nhanh (tóm tắt)

```bash
# Terminal 1 — Database (chỉ chạy 1 lần để khởi tạo)
createdb face_attendance
psql -d face_attendance -f database/schema.sql
psql -d face_attendance -f database/seed.sql

# Terminal 2 — AI Service
cd ai-service && run.bat

# Terminal 3 — Backend
cd backend && npm run dev

# Terminal 4 — Frontend
cd Frontend && npm run dev
```

Truy cập: **http://localhost:3000**

---

## 5. Dữ liệu mẫu (Excel)

Thư mục `du-lieu-excel/` chứa các file Excel mẫu (giảng viên, môn học, lớp sinh
hoạt, sinh viên, ghi danh, lịch buổi học) để import qua trang quản trị Admin.
Xem `du-lieu-excel/README.md` để biết định dạng cột.

---

## 6. Xử lý sự cố thường gặp

| Triệu chứng                                   | Cách xử lý                                                                 |
|-----------------------------------------------|---------------------------------------------------------------------------|
| `pip install` lỗi wheel insightface           | Đảm bảo dùng **Python 3.12**, không phải 3.13/3.14                         |
| AI service từ chối request (401/403)          | `AI_SERVICE_API_KEY` ở backend và ai-service phải **khớp** nhau            |
| AI khởi động báo thiếu anti-spoofing          | Đặt `ANTI_SPOOFING_REQUIRED=false` khi dev, hoặc cài theo mục 3.2          |
| Backend không kết nối được DB                 | Kiểm tra `DB_*` trong `backend/.env` và PostgreSQL đang chạy               |
| Frontend gọi API lỗi CORS / không tới backend | Kiểm tra `NEXT_PUBLIC_API_URL` và `FRONTEND_URL` (backend) đúng cổng       |
| Camera không bật trên trình duyệt             | Trang cần chạy trên `localhost` hoặc HTTPS để được cấp quyền camera        |

---

## 7. Tài liệu chi tiết từng thành phần

- `backend/README.md` — danh sách API endpoints
- `ai-service/README.md` — cấu hình model & anti-spoofing
- `du-lieu-excel/README.md` — định dạng file import
