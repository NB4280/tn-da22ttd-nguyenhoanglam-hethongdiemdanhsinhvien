# Backend — Face Attendance System

API server (Node.js + Express + PostgreSQL) cho hệ thống điểm danh bằng khuôn mặt.

## Cài đặt

```bash
cd backend
npm install
cp .env.example .env   # rồi sửa lại thông tin DB, JWT_SECRET
```

Tạo database và nạp schema:

```bash
# Tạo DB (psql)
createdb face_attendance
psql -d face_attendance -f ../database/schema.sql
```

## Chạy

```bash
npm run dev    # chế độ watch, tự reload khi sửa code
npm start      # chạy bình thường
```

Server mặc định: http://localhost:5000

> **Lưu ý nghiệp vụ:** Không có đăng ký công khai. Admin tạo TẤT CẢ tài khoản
> (GV + SV). Sinh viên đăng nhập rồi quét khuôn mặt, giảng viên xét duyệt.

## API hiện có

### Auth
| Method | Endpoint                    | Quyền     | Mô tả                   |
|--------|-----------------------------|-----------|-------------------------|
| GET    | `/health`                   | Public    | Kiểm tra server         |
| POST   | `/api/auth/login`           | Public    | Đăng nhập, nhận JWT     |
| GET    | `/api/auth/me`              | Cần token | Thông tin user hiện tại |
| POST   | `/api/auth/change-password` | Cần token | Đổi mật khẩu            |

### Admin (yêu cầu role = admin)
| Method | Endpoint                        | Mô tả                          |
|--------|---------------------------------|--------------------------------|
| POST   | `/api/admin/lecturers`          | Tạo tài khoản giảng viên       |
| POST   | `/api/admin/students`           | Tạo tài khoản sinh viên        |
| GET    | `/api/admin/users?role=student` | Danh sách người dùng           |
| PATCH  | `/api/admin/users/:id/status`   | Khóa/mở tài khoản              |
| POST   | `/api/admin/courses`            | Tạo môn học                    |
| POST   | `/api/admin/enrollments`              | Admin     | Ghi danh 1 SV vào lớp                 |
| POST   | `/api/admin/enrollments/bulk`         | Admin     | Ghi danh nhiều SV vào lớp             |
| GET    | `/api/admin/classes/:code/students`   | Admin     | Danh sách SV trong lớp                |
| DELETE | `/api/admin/enrollments/:id`          | Admin     | Hủy ghi danh                          |
| GET    | `/api/admin/enrollments/student/:id`  | Admin     | Danh sách lớp của 1 SV                |

## Nạp dữ liệu mẫu & đăng nhập thử

```bash
psql -d face_attendance -f ../database/seed.sql
```

Tài khoản mẫu: `admin/admin123`, `lecturer/lecturer123`, `student/student123`.

```bash
# 1) Đăng nhập admin -> lấy token
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# 2) Dùng token tạo sinh viên mới
curl -X POST http://localhost:5000/api/admin/students \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"id":"SV002","username":"sv002","password":"123456","full_name":"Lê Văn C","class_name":"CNTT-K15","lecturer_id":"GV001"}'
```

## Cấu trúc

```
src/
├── app.js              # Cấu hình Express
├── server.js           # Khởi động server
├── config/db.js        # Kết nối PostgreSQL (pg pool)
├── middleware/
│   ├── auth.js         # Xác thực JWT + phân quyền
│   └── errorHandler.js # Xử lý 404 & lỗi tập trung
├── controllers/
│   └── authController.js
└── routes/
    └── authRoutes.js
```
