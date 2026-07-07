// Sinh lại các file Excel mẫu (giữ script ở Frontend/ vì cần xlsx trong node_modules).
// Chạy:  cd Frontend && node gen_excel.mjs   → xuất ra src/du-lieu-excel/
import * as XLSX from "xlsx";
import { mkdirSync } from "fs";
import { resolve } from "path";

const OUT = resolve(process.cwd(), "..", "du-lieu-excel");
mkdirSync(OUT, { recursive: true });

// Header phải trùng KEY mà hệ thống mong đợi (không phải nhãn tiếng Việt).
function write(file, header, rows, sheet = "Sheet1") {
  const ws = XLSX.utils.json_to_sheet(rows, { header });
  ws["!cols"] = header.map((h) => {
    const maxLen = Math.max(h.length, ...rows.map((r) => String(r[h] ?? "").length));
    return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, resolve(OUT, file));
  console.log("✔", file, `(${rows.length} dòng)`);
}

// ── 1. Giảng viên (GV01 đã có sẵn → tạo GV02..GV05) ─────────────────────────
const gvNames = ["Trần Thị B", "Lê Văn C", "Phạm Thị D", "Hoàng Văn E"];
const lecturers = gvNames.map((full_name, i) => {
  const n = i + 2; // GV02..
  const id = `GV0${n}`;
  return { id, username: id.toLowerCase(), password: "gvpass123", full_name, email: `${id.toLowerCase()}@edu.vn`, department: "Công nghệ thông tin" };
});
write("01_giang_vien.xlsx", ["id", "username", "password", "full_name", "email", "department"], lecturers, "GiangVien");

// ── 2. Môn học (NHẬP TAY — UI chưa có import Excel; file này để tham chiếu) ──
const courses = [
  { course_code: "IT101", course_name: "Nhập môn lập trình", credits: 3 },
  { course_code: "IT102", course_name: "Cấu trúc dữ liệu và giải thuật", credits: 3 },
  { course_code: "IT103", course_name: "Cơ sở dữ liệu", credits: 3 },
  { course_code: "IT104", course_name: "Lập trình Web", credits: 3 },
];
write("02_mon_hoc.xlsx", ["course_code", "course_name", "credits"], courses, "MonHoc");

// ── 3. Lớp sinh hoạt (NHẬP TAY — cần cố vấn là GV có sẵn) ───────────────────
const cohorts = [{ class_name: "CNTT-K22", advisor_id: "GV01" }];
write("03_lop_sinh_hoat.xlsx", ["class_name", "advisor_id"], cohorts, "LopSinhHoat");

// ── 4. Sinh viên: 110122103 → 110122122 (20 SV), pass = 6 số cuối MSSV ──────
const svNames = [
  "Nguyễn Văn An","Trần Thị Bình","Lê Văn Cường","Phạm Thị Dung","Hoàng Văn Em",
  "Vũ Thị Hoa","Đặng Văn Giang","Bùi Thị Hạnh","Đỗ Văn Ích","Ngô Thị Kim",
  "Dương Văn Long","Lý Thị Mai","Phan Văn Nam","Võ Thị Oanh","Trịnh Văn Phú",
  "Đinh Thị Quỳnh","Tạ Văn Sơn","Hồ Thị Tâm","Mai Văn Uy","Chu Thị Vân",
];
const students = [];
for (let i = 0; i < 20; i++) {
  const mssv = String(110122103 + i); // 110122103..110122122
  students.push({ id: mssv, username: mssv, password: mssv.slice(-6), full_name: svNames[i], class_name: "CNTT-K22" });
}
write("04_sinh_vien.xlsx", ["id", "username", "password", "full_name", "class_name"], students, "SinhVien");

// ── 5. Lớp học phần (mỗi lớp gắn 1 môn + 1 GV) ──────────────────────────────
const classes = [
  { class_code: "IT101.01", course_code: "IT101", lecturer_id: "GV01", room: "A101", semester: "HK1-2025-2026" },
  { class_code: "IT102.01", course_code: "IT102", lecturer_id: "GV02", room: "A102", semester: "HK1-2025-2026" },
  { class_code: "IT103.01", course_code: "IT103", lecturer_id: "GV03", room: "B201", semester: "HK1-2025-2026" },
  { class_code: "IT104.01", course_code: "IT104", lecturer_id: "GV04", room: "B202", semester: "HK1-2025-2026" },
];
write("05_lop_hoc_phan.xlsx", ["class_code", "course_code", "lecturer_id", "room", "semester"], classes, "LopHocPhan");

// ── 6. Ghi danh: danh sách MSSV (import lần lượt cho từng lớp trên UI) ───────
const enroll = students.map((s) => ({ student_id: s.id }));
write("06_ghi_danh.xlsx", ["student_id"], enroll, "GhiDanh");

// ── 7. Lịch buổi học (theo BUỔI Sáng/Chiều; mỗi dòng → 2 phiên đầu+cuối) ─────
// YÊU CẦU: SV 110122103 & 110122104 có lịch CẢ SÁNG LẪN CHIỀU ngày 07/07/2026.
//   → IT101.01 học SÁNG 7/7, IT102.01 học CHIỀU 7/7; cả 2 SV ghi danh cả 2 lớp.
const sessions = [
  { class_code: "IT101.01", session_date: "2026-07-07", shift: "Sáng" },
  { class_code: "IT102.01", session_date: "2026-07-07", shift: "Chiều" },
  { class_code: "IT103.01", session_date: "2026-07-08", shift: "Sáng" },
  { class_code: "IT104.01", session_date: "2026-07-08", shift: "Chiều" },
];
write("07_lich_buoi_hoc.xlsx", ["class_code", "session_date", "shift"], sessions, "LichBuoiHoc");

console.log("\n→ Tất cả file đã lưu ở:", OUT);
