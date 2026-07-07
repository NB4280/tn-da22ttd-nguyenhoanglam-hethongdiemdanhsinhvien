"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import api from "@/lib/axios";
import { exportToExcel } from "@/lib/excel";
import { Download, FileSpreadsheet, Ban, ShieldCheck, ListChecks, X } from "lucide-react";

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
  /** Endpoint chi tiết buổi vắng theo SV (vd /api/lecturer/reports/attendance-detail). Có → hiện nút "Chi tiết". */
  detailEndpoint?: string;
}

export default function ExamBanReport({ classesEndpoint, reportEndpoint, showLecturer = false, detailEndpoint }: Props) {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [rows, setRows] = useState<BanRow[]>([]);
  const [threshold, setThreshold] = useState(20);
  const [classCode, setClassCode] = useState("");
  const [onlyBanned, setOnlyBanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [detailRow, setDetailRow] = useState<BanRow | null>(null);   // SV đang xem chi tiết buổi vắng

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
  const colCount = (showLecturer ? 9 : 8) + (detailEndpoint ? 1 : 0);

  const exportExcel = () => {
    if (shown.length === 0) { toast("Không có dữ liệu để xuất", "warning"); return; }
    const data = shown.map((r) => ({
      "Mã SV": r.student_id,
      "Họ tên": r.full_name,
      "Lớp": r.class_code,
      ...(showLecturer ? { "Giảng viên": r.lecturer_name } : {}),
      "Tổng tiết": r.total_periods,
      "Tín chỉ": r.credits,
      "Tiết vắng": r.absent_periods,
      "Được nghỉ": r.allowed_periods,
      "% vắng": r.absent_rate,
      "Trạng thái": r.banned ? "Cấm thi" : "Đủ điều kiện",
    }));
    exportToExcel(`danh-sach-cam-thi${classCode ? "-" + classCode : ""}`, "Cấm thi", data);
  };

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
          <Button onClick={exportExcel} disabled={rows.length === 0} className="ml-auto">
            <FileSpreadsheet className="mr-1.5 h-4 w-4" /> Xuất Excel
          </Button>
          <Button variant="outline" onClick={exportCsv} loading={exporting} disabled={rows.length === 0}>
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
                {["Mã SV", "Họ tên", "Lớp", ...(showLecturer ? ["Giảng viên"] : []), "Tổng tiết", "Tiết vắng", "Được nghỉ", "% vắng", "Trạng thái", ...(detailEndpoint ? ["Chi tiết"] : [])].map((h, i) => (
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
                  {detailEndpoint && (
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" onClick={() => setDetailRow(r)}>
                        <ListChecks className="mr-1 h-3 w-3" /> Chi tiết
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {detailEndpoint && detailRow && (
        <AttendanceDetailModal
          endpoint={detailEndpoint}
          row={detailRow}
          onClose={() => setDetailRow(null)}
        />
      )}
    </div>
  );
}

interface DetailSession {
  session_id: number; session_date: string; start_time: string; periods: number;
  status: string; check_in_time: string | null; note: string | null;
}
interface DetailData {
  student: { student_id: string; full_name: string };
  class_code: string;
  total_sessions: number;
  summary: { present: number; late: number; absent: number; absent_periods: number };
  sessions: DetailSession[];
}

const statusBadge: Record<string, { label: string; variant: any }> = {
  present: { label: "Có mặt", variant: "success" },
  late:    { label: "Muộn",   variant: "warning" },
  absent:  { label: "Vắng",   variant: "destructive" },
};

// Modal: chi tiết từng buổi (đã diễn ra) của 1 SV trong 1 lớp — buổi vắng tô đỏ.
function AttendanceDetailModal({ endpoint, row, onClose }: { endpoint: string; row: BanRow; onClose: () => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(endpoint, { params: { class_code: row.class_code, student_id: row.student_id } })
      .then((r) => setData(r.data))
      .catch((e) => toast(e.response?.data?.message || "Không tải được chi tiết", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Chi tiết điểm danh</h2>
            <p className="text-sm text-slate-500">{row.full_name} · <span className="font-mono text-xs">{row.student_id}</span> · Lớp {row.class_code}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-400">Đang tải...</div>
        ) : !data ? (
          <div className="py-16 text-center text-slate-400">Không có dữ liệu</div>
        ) : (
          <>
            {/* Tóm tắt */}
            <div className="mb-4 flex flex-wrap gap-2 text-sm">
              <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-medium text-emerald-700">Có mặt: {data.summary.present}</span>
              <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-medium text-amber-700">Muộn: {data.summary.late}</span>
              <span className="rounded-lg bg-red-50 px-3 py-1.5 font-medium text-red-700">
                Vắng: {data.summary.absent} buổi ({data.summary.absent_periods} tiết)
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-slate-600">Tổng: {data.total_sessions} buổi</span>
            </div>

            {data.sessions.length === 0 ? (
              <div className="py-10 text-center text-slate-400">Chưa có buổi học nào diễn ra</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="border-b bg-slate-50">
                  <tr>
                    {["Ngày", "Giờ", "Số tiết", "Trạng thái", "Ghi chú"].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-slate-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sessions.map((s) => {
                    const badge = statusBadge[s.status] || { label: s.status, variant: "secondary" };
                    return (
                      <tr key={s.session_id} className={s.status === "absent" ? "bg-red-50/60" : ""}>
                        <td className="px-3 py-2 text-slate-700">{new Date(s.session_date).toLocaleDateString("vi-VN")}</td>
                        <td className="px-3 py-2 text-slate-500">{s.start_time?.slice(0, 5)}</td>
                        <td className="px-3 py-2 text-slate-600">{s.periods}</td>
                        <td className="px-3 py-2"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                        <td className="px-3 py-2 text-slate-500">{s.note || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </div>
  );
}
