"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { exportToExcel } from "@/lib/excel";
import api from "@/lib/axios";
import { BookOpen, Users, Search, FileSpreadsheet, ChevronRight, ArrowLeft } from "lucide-react";

interface ClassItem {
  class_code: string; course_name: string; course_code: string; room: string; semester: string; enrolled_count: number;
}
interface ClassInfo { class_code: string; room: string; semester: string; course_name: string; credits: number; }
interface StudentAtt {
  student_id: string; full_name: string; registration_status: string;
  present: number; late: number; absent: number; attendance_rate: number | null;
}

const REG_BADGE: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa ĐK mặt", variant: "secondary" },
  pending:        { label: "Chờ duyệt", variant: "warning" },
  approved:       { label: "Đã duyệt", variant: "success" },
  rejected:       { label: "Bị từ chối", variant: "destructive" },
};

// Màu tỷ lệ chuyên cần
function rateColor(rate: number | null) {
  if (rate == null) return "text-slate-400";
  if (rate >= 80) return "text-emerald-600";
  if (rate >= 50) return "text-amber-600";
  return "text-red-600";
}

export default function LecturerClassesPage() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ClassItem | null>(null);

  useEffect(() => {
    api.get("/api/lecturer/classes")
      .then((r) => setClasses(r.data.classes))
      .catch(() => toast("Không tải được danh sách lớp", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (selected) {
    return <ClassDetail cls={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Quản lý lớp</h1>
        <p className="text-sm text-slate-500">Các lớp học phần bạn phụ trách. Chọn 1 lớp để xem chuyên cần sinh viên.</p>
      </div>

      {loading ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Đang tải...</CardContent></Card>
      ) : classes.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400">
          <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />Bạn chưa phụ trách lớp học phần nào
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <button key={c.class_code} onClick={() => setSelected(c)} className="text-left">
              <Card className="cursor-pointer transition-all hover:border-blue-300 hover:shadow-card-hover">
                <CardContent className="pt-5">
                  <div className="mb-2 flex items-start justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-500">{c.class_code}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="font-semibold text-slate-900">{c.course_name}</p>
                  <p className="mt-1 text-xs text-slate-500">Phòng {c.room} · {c.semester}</p>
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-sm font-medium text-blue-700">
                    <Users className="h-3.5 w-3.5" /> {c.enrolled_count} SV
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Chi tiết 1 lớp: bảng chuyên cần từng SV
function ClassDetail({ cls, onBack }: { cls: ClassItem; onBack: () => void }) {
  const { toast } = useToast();
  const [info, setInfo] = useState<ClassInfo | null>(null);
  const [students, setStudents] = useState<StudentAtt[]>([]);
  const [held, setHeld] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api.get(`/api/lecturer/classes/${encodeURIComponent(cls.class_code)}/students`)
      .then((r) => { setInfo(r.data.class); setStudents(r.data.students); setHeld(r.data.held_sessions); })
      .catch((e) => toast(e.response?.data?.message || "Không tải được chuyên cần", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = students.filter((s) =>
    s.full_name.toLowerCase().includes(search.toLowerCase()) || s.student_id.toLowerCase().includes(search.toLowerCase())
  );

  const exportExcel = () => {
    if (students.length === 0) { toast("Không có dữ liệu để xuất", "warning"); return; }
    const rows = students.map((s) => ({
      "Mã SV": s.student_id,
      "Họ tên": s.full_name,
      "Có mặt": s.present,
      "Muộn": s.late,
      "Vắng": s.absent,
      "Tỷ lệ (%)": s.attendance_rate ?? "",
      "Trạng thái ĐK mặt": REG_BADGE[s.registration_status]?.label || s.registration_status,
    }));
    exportToExcel(`chuyen-can-${cls.class_code}`, "Chuyên cần", rows);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900">{cls.course_name}</h1>
          <p className="text-sm text-slate-500">{cls.class_code} · Phòng {cls.room} · {cls.semester}</p>
        </div>
        <Button variant="outline" className="ml-auto" onClick={exportExcel} disabled={students.length === 0}>
          <FileSpreadsheet className="mr-2 h-4 w-4" /> Xuất Excel
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4" /> Chuyên cần sinh viên
              <span className="text-sm font-normal text-slate-400">· {held} buổi đã điểm danh</span>
            </CardTitle>
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-8" placeholder="Tìm tên / mã SV..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-10 text-center text-slate-400">Đang tải...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-400">{students.length === 0 ? "Lớp chưa có sinh viên" : "Không tìm thấy sinh viên"}</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-y bg-slate-50">
                <tr>
                  {["Mã SV", "Họ tên", "Có mặt", "Muộn", "Vắng", "Tỷ lệ", "ĐK mặt"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-medium text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-700">{s.student_id}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{s.full_name}</td>
                    <td className="px-4 py-2.5 text-emerald-600 font-medium">{s.present}</td>
                    <td className="px-4 py-2.5 text-amber-600 font-medium">{s.late}</td>
                    <td className="px-4 py-2.5 text-red-600 font-medium">{s.absent}</td>
                    <td className={`px-4 py-2.5 font-semibold ${rateColor(s.attendance_rate)}`}>
                      {s.attendance_rate != null ? `${s.attendance_rate}%` : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={REG_BADGE[s.registration_status]?.variant || "secondary"}>
                        {REG_BADGE[s.registration_status]?.label || s.registration_status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
