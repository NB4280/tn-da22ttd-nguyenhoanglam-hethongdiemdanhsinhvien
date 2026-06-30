"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { Download, Ban, ShieldCheck } from "lucide-react";

interface BanRow {
  class_code: string; course_name: string; credits: number; lecturer_name: string;
  student_id: string; full_name: string;
  held_sessions: number; total_periods: number; absent_periods: number;
  allowed_periods: number; absent_rate: number; banned: boolean;
}
interface ClassRow { class_code: string; course_name: string; }

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

interface Props {
  /** Endpoint lấy danh sách lớp cho bộ lọc (vd /api/lecturer/classes hoặc /api/admin/classes) */
  classesEndpoint: string;
  /** Endpoint báo cáo cấm thi (vd /api/lecturer/reports/exam-ban) */
  reportEndpoint: string;
  /** true → hiện cột Giảng viên (cho admin) */
  showLecturer?: boolean;
}

export default function ExamBanReport({ classesEndpoint, reportEndpoint, showLecturer = false }: Props) {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [rows, setRows] = useState<BanRow[]>([]);
  const [threshold, setThreshold] = useState(20);
  const [classCode, setClassCode] = useState("");
  const [onlyBanned, setOnlyBanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api.get(classesEndpoint)
      .then((r) => setClasses(r.data.classes))
      .catch(() => toast("Không tải được danh sách lớp", "error"));
    fetchReport(20, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const params = (th = threshold, cls = classCode) => ({
    threshold: th, ...(cls ? { class_code: cls } : {}),
  });

  const fetchReport = async (th = threshold, cls = classCode) => {
    setLoading(true);
    try {
      const res = await api.get(reportEndpoint, { params: params(th, cls) });
      setRows(res.data.students);
    } catch { toast("Không tải được danh sách cấm thi", "error"); }
    finally { setLoading(false); }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get(`${reportEndpoint}/export`, { params: params(), responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `danh-sach-cam-thi${classCode ? "-" + classCode : ""}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch { toast("Xuất CSV thất bại", "error"); }
    finally { setExporting(false); }
  };

  const bannedCount = rows.filter((r) => r.banned).length;
  const shown = onlyBanned ? rows.filter((r) => r.banned) : rows;
  const colCount = showLecturer ? 9 : 8;

  return (
    <div className="space-y-4">
      {/* Bộ lọc */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 py-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-500">Lớp học phần</label>
            <select className={`${selectCls} min-w-[14rem]`} value={classCode} onChange={(e) => setClassCode(e.target.value)}>
              <option value="">Tất cả lớp</option>
              {classes.map((c) => <option key={c.class_code} value={c.class_code}>{c.class_code} — {c.course_name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-500">Ngưỡng cấm thi (% vắng)</label>
            <Input type="number" min={0} max={100} className="w-40" value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))} />
          </div>
          <Button onClick={() => fetchReport()} loading={loading}>Áp dụng</Button>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={onlyBanned} onChange={(e) => setOnlyBanned(e.target.checked)} />
            Chỉ hiện bị cấm
          </label>
          <Button variant="outline" onClick={exportCsv} loading={exporting} disabled={rows.length === 0} className="ml-auto">
            <Download className="mr-1.5 h-4 w-4" /> Xuất CSV
          </Button>
        </CardContent>
      </Card>

      {/* Tóm tắt */}
      <div className="flex items-center gap-3 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 font-medium text-red-700">
          <Ban className="h-4 w-4" /> {bannedCount} SV bị cấm thi
        </span>
        <span className="text-slate-500">Cấm khi tiết vắng &gt; {threshold}% tổng tiết học phần (tín chỉ × 15)</span>
      </div>

      {/* Bảng */}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                {["Mã SV", "Họ tên", "Lớp", ...(showLecturer ? ["Giảng viên"] : []), "Tổng tiết", "Tiết vắng", "Được nghỉ", "% vắng", "Trạng thái"].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={colCount} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={colCount} className="py-10 text-center text-slate-400">
                  <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-emerald-300" />
                  {rows.length === 0 ? "Chưa có dữ liệu" : "Không có sinh viên nào bị cấm thi"}
                </td></tr>
              ) : shown.map((r) => (
                <tr key={`${r.class_code}-${r.student_id}`} className={r.banned ? "bg-red-50/60" : "hover:bg-slate-50"}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.student_id}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{r.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.class_code}</td>
                  {showLecturer && <td className="px-4 py-3 text-slate-600">{r.lecturer_name}</td>}
                  <td className="px-4 py-3 text-slate-600">{r.total_periods}<span className="text-xs text-slate-400"> ({r.credits} TC)</span></td>
                  <td className="px-4 py-3 font-medium text-slate-700">{r.absent_periods}</td>
                  <td className="px-4 py-3 text-slate-500">{r.allowed_periods}</td>
                  <td className={`px-4 py-3 font-semibold ${r.banned ? "text-red-600" : "text-slate-600"}`}>{r.absent_rate}%</td>
                  <td className="px-4 py-3">
                    <Badge variant={r.banned ? "destructive" : "success"}>{r.banned ? "Cấm thi" : "Đủ điều kiện"}</Badge>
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
