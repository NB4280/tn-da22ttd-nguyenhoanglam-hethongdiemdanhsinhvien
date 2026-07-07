"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import BulkAccountImport from "@/components/admin/BulkAccountImport";
import SessionTimetable, { TimetableSession } from "@/components/sessions/SessionTimetable";
import api from "@/lib/axios";
import { Plus, CalendarClock, Clock, X } from "lucide-react";

interface ClassRow { class_code: string; course_name: string; }

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

const emptyForm = { class_code: "", session_date: "", shift: "morning" };

const SESSION_FIELDS = [
  { key: "class_code", label: "Mã lớp HP" },
  { key: "session_date", label: "Ngày (YYYY-MM-DD)" },
  { key: "shift", label: "Buổi (Sáng/Chiều)" },
];
const SESSION_SAMPLE = { class_code: "IT001.01", session_date: "2025-09-01", shift: "Sáng" };

export default function AdminSessionsPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<TimetableSession[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterClass, setFilterClass] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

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

  const removeSession = async (s: TimetableSession) => {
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
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowSettings(true)}>
            <Clock className="mr-2 h-4 w-4" /> Giờ mở điểm danh
          </Button>
          <Button onClick={() => (showForm ? setShowForm(false) : setShowForm(true))} disabled={classes.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> Thêm buổi
          </Button>
        </div>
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
                <label className="text-sm font-medium">Buổi học</label>
                <select className={selectCls} value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} required>
                  <option value="morning">Buổi sáng (07:00–10:30)</option>
                  <option value="afternoon">Buổi chiều (13:00–16:30)</option>
                </select>
              </div>
              <p className="sm:col-span-2 -mt-1 text-xs text-slate-500">
                Hệ thống tự tạo <b>2 phiên điểm danh</b>: đầu buổi và cuối buổi (chống cúp tiết). Không cần nhập giờ hay số tiết.
              </p>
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

      {loading ? (
        <Card><CardContent className="py-16 text-center text-slate-400">Đang tải lịch...</CardContent></Card>
      ) : sessions.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-slate-400">
          <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-300" />Chưa có buổi học nào
        </CardContent></Card>
      ) : (
        <SessionTimetable sessions={sessions} role="admin" onDelete={removeSession} />
      )}

      {showSettings && <AttendanceWindowModal onClose={() => setShowSettings(false)} />}
    </div>
  );
}

// Modal: admin chỉnh khung giờ được phép MỞ điểm danh (bật/tắt + số phút).
function AttendanceWindowModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(true);
  const [early, setEarly] = useState(15);
  const [windowMin, setWindowMin] = useState(60);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/api/admin/settings/attendance-window")
      .then((r) => {
        setEnabled(r.data.enabled);
        setEarly(r.data.openEarlyMinutes);
        setWindowMin(r.data.openWindowMinutes);
      })
      .catch(() => toast("Không tải được cấu hình", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Xem trước với buổi mẫu 07:00
  const preview = (() => {
    const base = new Date(); base.setHours(7, 0, 0, 0);
    const f = new Date(base.getTime() - early * 60000);
    const u = new Date(base.getTime() + windowMin * 60000);
    const hm = (d: Date) => d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    return `${hm(f)} – ${hm(u)}`;
  })();

  const save = async () => {
    setSaving(true);
    try {
      await api.patch("/api/admin/settings/attendance-window", {
        enabled,
        open_early_minutes: early,
        open_window_minutes: windowMin,
      });
      toast("Đã lưu cấu hình khung giờ", "success");
      onClose();
    } catch (e: any) { toast(e.response?.data?.message || "Lưu thất bại", "error"); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Giờ mở điểm danh</h2>
            <p className="text-xs text-slate-500">Quy định khung giờ giảng viên được phép mở phiên điểm danh.</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-slate-400">Đang tải...</div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-center gap-2.5">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4" />
              <span className="text-sm font-medium text-slate-800">Giới hạn khung giờ mở điểm danh</span>
            </label>
            <p className="-mt-2 text-xs text-slate-500">
              {enabled ? "Bật: GV chỉ mở được trong khung giờ dưới đây." : "Tắt: GV mở điểm danh lúc nào cũng được (không giới hạn giờ)."}
            </p>

            {enabled && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Mở sớm trước giờ bắt đầu (phút)</label>
                    <Input type="number" min={0} max={240} value={early} onChange={(e) => setEarly(Number(e.target.value))} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">Khung mở từ giờ bắt đầu (phút)</label>
                    <Input type="number" min={5} max={1440} value={windowMin} onChange={(e) => setWindowMin(Number(e.target.value))} />
                  </div>
                </div>
                <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                  Ví dụ buổi <b>07:00</b> → mở được <b>{preview}</b>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={onClose}>Hủy</Button>
              <Button onClick={save} loading={saving}>Lưu</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
