# Dữ liệu Excel để nhập vào hệ thống

Nhập **theo đúng thứ tự dưới đây** (bước sau phụ thuộc bước trước). Đăng nhập bằng
tài khoản **admin** để nhập.

> ⚠️ Cột trong file dùng tên tiếng Anh (id, username…) — **giữ nguyên hàng tiêu đề**, đừng đổi.

| # | File | Nhập ở đâu | Cách nhập |
|---|------|-----------|-----------|
| 1 | `01_giang_vien.xlsx` | Tài khoản → Thêm Giảng viên | **Nhập từ Excel** |
| 2 | `02_mon_hoc.xlsx` | Môn học | **Nhập từ Excel** |
| 3 | `03_lop_sinh_hoat.xlsx` | Lớp sinh hoạt | **Nhập từ Excel** (cố vấn = GV01) |
| 4 | `04_sinh_vien.xlsx` | Tài khoản → Thêm Sinh viên | **Nhập từ Excel** |
| 5 | `05_lop_hoc_phan.xlsx` | Lớp học phần | **Nhập từ Excel** |
| 6 | `06_ghi_danh.xlsx` | Ghi danh | Chọn **từng lớp** → Nhập từ Excel (xem lưu ý ghi danh) |
| 7 | `07_lich_buoi_hoc.xlsx` | Lịch buổi học | **Nhập từ Excel** |

## Nội dung dữ liệu

- **Giảng viên**: GV02–GV05 (GV01 đã có sẵn, không tạo lại). Mật khẩu: `gvpass123`.
- **Sinh viên**: 20 SV, MSSV `110122103` → `110122122`.
  - Tên đăng nhập = MSSV. **Mật khẩu = 6 số cuối MSSV** (VD `110122103` → `122103`).
  - Tất cả thuộc lớp sinh hoạt `CNTT-K22` (cố vấn GV01).
- **Môn học**: IT101–IT104 (import ở trang Môn học). **Lớp học phần**: IT101.01–IT104.01.
- **Lớp sinh hoạt**: import ở trang Lớp sinh hoạt (cần GV01 đã tồn tại làm cố vấn).
- **Lịch buổi học**: mỗi dòng chọn buổi Sáng/Chiều → hệ thống tự tạo **2 phiên** (đầu + cuối buổi).

## ⭐ Yêu cầu: SV 110122103 & 110122104 học cả sáng lẫn chiều ngày 07/07/2026

Đã thiết lập sẵn:
- **IT101.01** học **Sáng 07/07/2026**, **IT102.01** học **Chiều 07/07/2026**.
- File ghi danh có đủ 20 SV → khi ghi danh, hãy import `06_ghi_danh.xlsx` cho **cả hai lớp
  IT101.01 và IT102.01** để 110122103 & 110122104 (và các SV khác) có mặt ở cả hai.

## Lưu ý ghi danh (bước 6)
Trang Ghi danh nhập **theo từng lớp**: chọn lớp học phần ở ô trên, rồi mới "Nhập từ Excel".
Muốn cả 4 lớp đều có 20 SV thì lặp lại việc import `06_ghi_danh.xlsx` cho từng lớp.
(Tối thiểu phải import cho **IT101.01** và **IT102.01** để thỏa yêu cầu 07/07.)

## Sau khi nhập
- SV đăng nhập lần đầu bằng mật khẩu ở trên → hệ thống **buộc đổi mật khẩu**.
- SV cần được **duyệt khuôn mặt** (quét mặt → GV duyệt) mới điểm danh được.
- GV mở phiên điểm danh **đúng khung giờ** (mặc định: mở sớm 15', khung 60' từ giờ bắt đầu;
  admin có thể chỉnh ở Lịch buổi học → "Giờ mở điểm danh").
