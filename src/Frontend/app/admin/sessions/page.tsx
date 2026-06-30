"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import api from "@/lib/axios";
import { Plus, CalendarClock, Trash2 } from "lucide-react";

interface SessionRow {
  session_id: number; class_code: string; session_date: string; start_time: string;
  late_threshold: number; periods: number; is_active: boolean; course_name: string; room: string;
  lecturer_name: string; checked_in_count: number;
}
interface ClassRow { class_code: string; course_name: string; }

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

const emptyForm = { class_code: "", session_date: "", start_time: "", late_threshold: 15, periods: 3 };

const SESSION_FIELDS = [
  { key: "class_code", label: "Mã lớp HP" },
  { key: "session_date", label: "Ngày (YYYY-MM-DD)" },
  { key: "start_time", label: "Giờ bắt đầu" },
  { key: "periods", label: "Số tiết", required: false },
  { key: "late_threshold", label: "Ngưỡng muộn (phút)", required: false },
];
const SESSION_SAMPLE = { class_code: "IT001.01", session_date: "2025-09-01", start_time: "2025-09-01T08:00", periods: 3, late_threshold: 15 };

export default function AdminSessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const fetchSessions = async (cls = filterClass) => {
    setLoading(true);
    try {
      const res = await api.get("/api/admin/sessions", { params: cls ? { class_code: cls } : {} });
      setSessions(res.data.sessions);
    } catch { toast("Không tải được lịch buổi học", "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchSessions("");
    api.get("/api/admin/classes").then((r) => setClasses(r.data.classes)).catch(() => toast("Không tải được danh sách lớp", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onFilter = (code: string) => { setFilterClass(code); fetchSessions(code); };

  const createSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post("/api/admin/sessions", form);
      toast("Tạo buổi học thành công", "success");
      setForm(emptyForm);
      setShowForm(false);
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setSubmitting(false); }
  };

  const removeSession = async (s: SessionRow) => {
    if (!confirm(`Xóa buổi học ${s.class_code} ngày ${new Date(s.session_date).toLocaleDateString("vi-VN")}?`)) return;
    try {
      await api.delete(`/api/admin/sessions/${s.session_id}`);
      toast("Đã xóa buổi học", "success");
      fetchSessions();
    } catch (e: any) { toast(e.response?.data?.message || "Xóa thất bại", "error"); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lịch buổi học</h1>
          <p className="text-slate-500">Admin lên lịch điểm danh; giảng viên chỉ mở/đóng phiên khi tới giờ</p>
        </div>
        <Button onClick={() => (showForm ? setShowForm(false) : setShowForm(true))} disabled={classes.length === 0}>
          <Plus className="mr-2 h-4 w-4" /> Thêm buổi
        </Button>
      </div>

      {classes.length === 0 && !loading && (
        <p className="text-sm text-amber-600">Cần có ít nhất 1 lớp học phần trước khi lên lịch.</p>
      )}

      {showForm && (
        <Card>
          <CardContent className="pt-4">
            <form onSubmit={createSession} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-sm font-medium">Lớp học phần</label>
                <select className={selectCls} value={form.class_code} onChange={(e) => setForm({ ...form, class_code: e.target.value })} required>
                  <option value="">-- Chọn lớp --</option>
                  {classes.map((c) => <option key={c.class_code} value={c.class_code}>{c.class_code} — {c.course_name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Ngày học</label>
                <Input type="date" value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Giờ bắt đầu</label>
                <Input type="datetime-local" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Số tiết</label>
                <Input type="number" min={1} value={form.periods} onChange={(e) => setForm({ ...form, periods: Number(e.target.value) })} />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Ngưỡng muộn (phút)</label>
                <Input type="number" min={0} value={form.late_threshold} onChange={(e) => setForm({ ...form, late_threshold: Number(e.target.value) })} />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Hủy</Button>
                <Button type="submit" loading={submitting}>Tạo buổi</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Import lịch từ Excel */}
      <BulkAccountImport
        fields={SESSION_FIELDS}
        endpoint="/api/admin/sessions/bulk"
        payloadKey="sessions"
        sampleRow={SESSION_SAMPLE}
        templateName="mau-lich-buoi-hoc.xlsx"
        noun="buổi học"
        onDone={() => fetchSessions()}
      />

      {/* Bộ lọc theo lớp */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-slate-500">Lọc theo lớp:</span>
        <select className={`${selectCls} max-w-xs`} value={filterClass} onChange={(e) => onFilter(e.target.value)}>
          <option value="">Tất cả lớp</option>
          {classes.map((c) => <option key={c.class_code} value={c.class_code}>{c.class_code} — {c.course_name}</option>)}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50">
              <tr>
                {["Lớp", "Môn học", "Giảng viên", "Ngày", "Giờ", "Tiết", "Phòng", "Điểm danh", "Trạng thái", ""].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left font-medium text-slate-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={10} className="py-10 text-center text-slate-400">Đang tải...</td></tr>
              ) : sessions.length === 0 ? (
                <tr><td colSpan={10} className="py-10 text-center text-slate-400">
                  <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có buổi học nào
                </td></tr>
              ) : sessions.map((s) => (
                <tr key={s.session_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">{s.class_code}</td>
                  <td className="px-4 py-3 text-slate-800">{s.course_name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.lecturer_name}</td>
                  <td className="px-4 py-3 text-slate-600">{new Date(s.session_date).toLocaleDateString("vi-VN")}</td>
                  <td className="px-4 py-3 text-slate-600">{new Date(s.start_time).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</td>
                  <td className="px-4 py-3 text-slate-600">{s.periods}</td>
                  <td className="px-4 py-3 text-slate-600">{s.room}</td>
                  <td className="px-4 py-3 font-medium text-slate-700">{s.checked_in_count} SV</td>
                  <td className="px-4 py-3"><Badge variant={s.is_active ? "success" : "secondary"}>{s.is_active ? "Đang mở" : "Đã đóng"}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => removeSession(s)} title="Xóa buổi">
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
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
