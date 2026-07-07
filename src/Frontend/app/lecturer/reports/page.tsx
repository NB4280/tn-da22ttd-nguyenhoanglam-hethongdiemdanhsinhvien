"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { exportToExcel } from "@/lib/excel";
import { Download, FileSpreadsheet } from "lucide-react";

interface ClassItem {
  class_code: string; course_name: string; room: string; enrolled_count: number;
}
interface StudentStat {
  student_id: string; full_name: string; class_name: string;
  total_sessions: number; present: number; late: number; absent: number;
  attendance_rate: number | null;
}
interface Summary {
  total_students: number; total_sessions: number;
  present: number; late: number; absent: number; attendance_rate: number | null;
}

export default function ReportsPage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [filters, setFilters] = useState({ class_code: "", from: "", to: "" });
  const [students, setStudents] = useState<StudentStat[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Bỏ các filter rỗng trước khi gửi
  const activeParams = () =>
    Object.fromEntries(Object.entries(filters).filter(([, v]) => v));

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/lecturer/reports/attendance", { params: activeParams() });
      setStudents(res.data.students);
      setSummary(res.data.summary);
    } catch (e: any) {
      toast(e.response?.data?.message || "Không tải được báo cáo", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get("/api/lecturer/classes")
      .then((res) => setClasses(res.data.classes))
      .catch(() => toast("Không tải được danh sách lớp", "error"));
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get("/api/lecturer/reports/attendance/export", {
        params: activeParams(),
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `bao-cao-diem-danh${filters.class_code ? "-" + filters.class_code : ""}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast("Xuất CSV thất bại", "error");
    } finally {
      setExporting(false);
    }
  };

  const exportExcel = () => {
    if (students.length === 0) { toast("Không có dữ liệu để xuất", "warning"); return; }
    const rows = students.map((s) => ({
      "Mã SV": s.student_id,
      "Họ tên": s.full_name,
      "Lớp": s.class_name,
      "Tổng buổi": s.total_sessions,
      "Có mặt": s.present,
      "Muộn": s.late,
      "Vắng": s.absent,
      "Tỷ lệ (%)": s.attendance_rate ?? "",
    }));
    exportToExcel(`bao-cao-diem-danh${filters.class_code ? "-" + filters.class_code : ""}`, "Điểm danh", rows);
  };

  const stats = [
    { label: "Sinh viên", value: summary?.total_students ?? 0, color: "text-gray-900" },
    { label: "Buổi học", value: summary?.total_sessions ?? 0, color: "text-gray-900" },
    { label: "Có mặt", value: summary?.present ?? 0, color: "text-green-600" },
    { label: "Muộn", value: summary?.late ?? 0, color: "text-yellow-600" },
    { label: "Vắng", value: summary?.absent ?? 0, color: "text-red-600" },
    {
      label: "Tỷ lệ tham dự",
      value: summary?.attendance_rate != null ? `${summary.attendance_rate}%` : "—",
      color: "text-blue-600",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Báo cáo điểm danh</h1>
          <p className="text-gray-500">Thống kê tỷ lệ tham dự theo lớp và khoảng thời gian</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportExcel} disabled={students.length === 0}>
            <FileSpreadsheet className="mr-2 h-4 w-4" /> Xuất Excel
          </Button>
          <Button variant="outline" onClick={exportCsv} loading={exporting} disabled={students.length === 0}>
            <Download className="mr-2 h-4 w-4" /> Xuất CSV
          </Button>
        </div>
      </div>

      {/* Bộ lọc */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 pt-4 md:grid-cols-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Lớp học phần</label>
            <select
              className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.class_code}
              onChange={(e) => setFilters({ ...filters, class_code: e.target.value })}
            >
              <option value="">Tất cả lớp</option>
              {classes.map((c) => (
                <option key={c.class_code} value={c.class_code}>
                  {c.class_code} — {c.course_name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Từ ngày</label>
            <Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Đến ngày</label>
            <Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          </div>
          <div className="flex items-end">
            <Button className="w-full" onClick={fetchReport} loading={loading}>Lọc</Button>
          </div>
        </CardContent>
      </Card>

      {/* Thẻ thống kê */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-sm text-gray-500">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Bảng theo sinh viên */}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                {["Mã SV", "Họ tên", "Lớp", "Tổng buổi", "Có mặt", "Muộn", "Vắng", "Tỷ lệ"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-400">Đang tải...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-400">Không có dữ liệu</td></tr>
              ) : students.map((s) => (
                <tr key={s.student_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium">{s.student_id}</td>
                  <td className="px-4 py-3">{s.full_name}</td>
                  <td className="px-4 py-3 text-gray-500">{s.class_name}</td>
                  <td className="px-4 py-3">{s.total_sessions}</td>
                  <td className="px-4 py-3 text-green-600 font-medium">{s.present}</td>
                  <td className="px-4 py-3 text-yellow-600 font-medium">{s.late}</td>
                  <td className="px-4 py-3 text-red-600 font-medium">{s.absent}</td>
                  <td className="px-4 py-3 font-semibold">
                    {s.attendance_rate != null ? `${s.attendance_rate}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
