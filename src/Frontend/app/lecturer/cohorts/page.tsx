"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { exportToExcel } from "@/lib/excel";
import api from "@/lib/axios";
import { GraduationCap, Users, Search, FileSpreadsheet, ChevronRight, ArrowLeft } from "lucide-react";

interface Cohort { class_name: string; student_count: number; }
interface StudentAtt {
  student_id: string; full_name: string; registration_status: string; class_count: number;
  present: number; late: number; absent: number; attendance_rate: number | null;
}

const REG_BADGE: Record<string, { label: string; variant: any }> = {
  not_registered: { label: "Chưa ĐK mặt", variant: "secondary" },
  pending:        { label: "Chờ duyệt", variant: "warning" },
  approved:       { label: "Đã duyệt", variant: "success" },
  rejected:       { label: "Bị từ chối", variant: "destructive" },
};

function rateColor(rate: number | null) {
  if (rate == null) return "text-slate-400";
  if (rate >= 80) return "text-emerald-600";
  if (rate >= 50) return "text-amber-600";
  return "text-red-600";
}

export default function LecturerCohortsPage() {
  const { toast } = useToast();
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Cohort | null>(null);

  useEffect(() => {
    api.get("/api/lecturer/cohorts")
      .then((r) => setCohorts(r.data.cohorts))
      .catch(() => toast("Không tải được lớp sinh hoạt", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (selected) return <CohortDetail cohort={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Lớp sinh hoạt (cố vấn)</h1>
        <p className="text-sm text-slate-500">Lớp bạn làm cố vấn. Chọn 1 lớp để xem chuyên cần tổng hợp của sinh viên (trên tất cả lớp học phần).</p>
      </div>

      {loading ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Đang tải...</CardContent></Card>
      ) : cohorts.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400">
          <GraduationCap className="mx-auto mb-2 h-8 w-8 text-slate-300" />Bạn chưa cố vấn lớp sinh hoạt nào
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cohorts.map((c) => (
            <button key={c.class_name} onClick={() => setSelected(c)} className="text-left">
              <Card className="cursor-pointer transition-all hover:border-blue-300 hover:shadow-card-hover">
                <CardContent className="flex items-center justify-between pt-5">
                  <div>
                    <p className="font-semibold text-slate-900">{c.class_name}</p>
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-sm font-medium text-blue-700">
                      <Users className="h-3.5 w-3.5" /> {c.student_count} SV
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CohortDetail({ cohort, onBack }: { cohort: Cohort; onBack: () => void }) {
  const { toast } = useToast();
  const [students, setStudents] = useState<StudentAtt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api.get(`/api/lecturer/cohorts/${encodeURIComponent(cohort.class_name)}/students`)
      .then((r) => setStudents(r.data.students))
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
      "Số lớp HP": s.class_count,
      "Có mặt": s.present,
      "Muộn": s.late,
      "Vắng": s.absent,
      "Tỷ lệ (%)": s.attendance_rate ?? "",
      "Trạng thái ĐK mặt": REG_BADGE[s.registration_status]?.label || s.registration_status,
    }));
    exportToExcel(`chuyen-can-lop-sinh-hoat-${cohort.class_name}`, "Chuyên cần", rows);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Lớp sinh hoạt {cohort.class_name}</h1>
          <p className="text-sm text-slate-500">Chuyên cần tổng hợp trên tất cả lớp học phần của mỗi sinh viên.</p>
        </div>
        <Button variant="outline" className="ml-auto" onClick={exportExcel} disabled={students.length === 0}>
          <FileSpreadsheet className="mr-2 h-4 w-4" /> Xuất Excel
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> Sinh viên ({students.length})</CardTitle>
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
                  {["Mã SV", "Họ tên", "Số lớp", "Có mặt", "Muộn", "Vắng", "Tỷ lệ", "ĐK mặt"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-medium text-slate-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-700">{s.student_id}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{s.full_name}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.class_count}</td>
                    <td className="px-4 py-2.5 font-medium text-emerald-600">{s.present}</td>
                    <td className="px-4 py-2.5 font-medium text-amber-600">{s.late}</td>
                    <td className="px-4 py-2.5 font-medium text-red-600">{s.absent}</td>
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
