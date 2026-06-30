"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import CameraCapture from "@/components/camera/CameraCapture";
import api from "@/lib/axios";
import { ArrowLeft, Users, Pencil, X, Play, Square, Search, ScanFace, CheckCircle2 } from "lucide-react";

interface AttendanceRecord {
  student_id: string; full_name: string; class_name: string;
  record_id: number | null;
  check_in_time: string | null; status: string | null;
  note: string | null; is_modified: boolean;
}

const statusMeta: Record<string, { label: string; variant: any; row: string; dot: string }> = {
  present: { label: "Có mặt", variant: "success", row: "bg-emerald-50/60", dot: "bg-emerald-500" },
  late: { label: "Muộn", variant: "warning", row: "bg-amber-50/60", dot: "bg-amber-500" },
  absent: { label: "Vắng", variant: "destructive", row: "", dot: "bg-red-400" },
};

const selectCls =
  "flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-500";

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();

export default function AttendancePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const [session, setSession] = useState<any>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [processing, setProcessing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);
  const [search, setSearch] = useState("");
  // SV vừa được nhận diện (để highlight dòng + chống spam toast)
  const [justRecognized, setJustRecognized] = useState<string | null>(null);
  const lastToastStudent = useRef<string | null>(null);

  // Sửa / thêm điểm danh thủ công
  const [editTarget, setEditTarget] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState("present");
  const [editNote, setEditNote] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchRecords = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    try {
      const res = await api.get(`/api/attendance/sessions/${id}/records`);
      setSession(res.data.session);
      setRecords(res.data.records);
    } catch (e: any) {
      if (silent) console.warn("Auto-refresh điểm danh thất bại:", e?.message);
      else toast("Không tải được danh sách điểm danh", "error");
    }
  }, [id, toast]);

  useEffect(() => {
    fetchRecords();
    const timer = setInterval(() => fetchRecords({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, [fetchRecords]);

  // Mở / đóng phiên ngay trên trang điểm danh
  const openSession = async () => {
    setOpening(true);
    try {
      const res = await api.patch(`/api/lecturer/sessions/${id}/open`);
      toast(res.data.message, "success");
      fetchRecords();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi khi mở buổi", "error"); }
    finally { setOpening(false); }
  };
  const closeSession = async () => {
    if (!confirm("Đóng buổi điểm danh? Camera sẽ ngừng nhận diện.")) return;
    setClosing(true);
    try {
      await api.patch(`/api/lecturer/sessions/${id}/close`);
      toast("Đã đóng buổi điểm danh", "success");
      fetchRecords();
    } catch (e: any) { toast(e.response?.data?.message || "Lỗi", "error"); }
    finally { setClosing(false); }
  };

  const handleCapture = useCallback(async (base64: string) => {
    setProcessing(true);
    try {
      const res = await api.post("/api/attendance/check-in", { image: base64, session_id: Number(id) });
      const data = res.data;
      setLastResult(data);

      if (data.success) {
        setJustRecognized(data.student_id);
        if (lastToastStudent.current !== data.student_id) {
          lastToastStudent.current = data.student_id;
          const late = data.status === "late";
          toast(`✅ ${data.full_name} — ${data.re_checked_in ? "Điểm danh lại · " : ""}${late ? "Muộn" : "Có mặt"}`, "success");
        }
        fetchRecords();
      } else if (data.already_checked_in) {
        setJustRecognized(data.student_id);
        if (lastToastStudent.current !== data.student_id) {
          lastToastStudent.current = data.student_id;
          toast(`${data.full_name} đã điểm danh rồi`, "warning");
        }
      }
    } catch (e: any) {
      toast(e.response?.data?.message || "Lỗi khi điểm danh", "error");
    } finally {
      setProcessing(false);
    }
  }, [id, fetchRecords, toast]);

  const openEdit = (r: AttendanceRecord) => {
    setEditTarget(r);
    setEditStatus(r.status || "present");
    setEditNote(r.note || "");
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      if (editTarget.record_id) {
        await api.patch(`/api/attendance/records/${editTarget.record_id}`, { status: editStatus, note: editNote });
      } else {
        await api.post("/api/attendance/records/manual", {
          session_id: Number(id), student_id: editTarget.student_id, status: editStatus, note: editNote,
        });
      }
      toast("Đã cập nhật điểm danh", "success");
      setEditTarget(null);
      fetchRecords();
    } catch (e: any) {
      toast(e.response?.data?.message || "Cập nhật thất bại", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const presentCount = records.filter((r) => r.status === "present").length;
  const lateCount = records.filter((r) => r.status === "late").length;
  const checkedIn = presentCount + lateCount;
  const absent = records.filter((r) => !r.status || r.status === "absent").length;
  const total = records.length;
  const pct = total ? Math.round((checkedIn / total) * 100) : 0;

  // Sắp xếp: đã điểm danh lên trên (mới nhất trước), rồi tới chưa điểm danh
  const filtered = records
    .filter((r) =>
      r.full_name.toLowerCase().includes(search.toLowerCase()) ||
      r.student_id.toLowerCase().includes(search.toLowerCase())
    )
    .slice()
    .sort((a, b) => {
      const aDone = a.status === "present" || a.status === "late";
      const bDone = b.status === "present" || b.status === "late";
      if (aDone !== bDone) return aDone ? -1 : 1;
      if (aDone && bDone) return (b.check_in_time || "").localeCompare(a.check_in_time || "");
      return a.full_name.localeCompare(b.full_name);
    });

  const isActive = !!session?.is_active;
  const lastStudent = lastResult?.success || lastResult?.already_checked_in
    ? records.find((r) => r.student_id === lastResult.student_id)
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900">{session?.course_name || "Điểm danh"}</h1>
          {session && (
            <p className="text-sm text-slate-500">
              {session.class_code} · Phòng {session.room} · {new Date(session.session_date).toLocaleDateString("vi-VN")}
            </p>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isActive ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Đang mở
              </span>
              <Button variant="destructive" size="sm" onClick={closeSession} loading={closing}>
                <Square className="mr-1 h-3.5 w-3.5" /> Đóng buổi
              </Button>
            </>
          ) : (
            <Button variant="success" onClick={openSession} loading={opening}>
              <Play className="mr-1.5 h-4 w-4" /> Mở buổi điểm danh
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Camera (rộng hơn) */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ScanFace className="h-5 w-5 text-blue-600" /> Camera nhận diện
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isActive ? (
                <CameraCapture onCapture={handleCapture} loading={processing} autoCapture autoIntervalMs={2000} />
              ) : (
                <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg bg-slate-100 text-center">
                  <Play className="h-10 w-10 text-slate-300" />
                  <p className="text-slate-500">Buổi học chưa mở</p>
                  <p className="text-xs text-slate-400">Bấm "Mở buổi điểm danh" để bắt đầu nhận diện</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Vừa nhận diện — thẻ lớn, nhấp nháy khi có SV mới */}
          {isActive && (
            <Card
              key={justRecognized || "idle"}
              className={lastStudent ? "border-emerald-300 bg-emerald-50/50 animate-fade-in" : ""}
            >
              <CardContent className="flex items-center gap-4 py-4">
                {lastStudent ? (
                  <>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-lg font-bold text-white">
                      {initials(lastStudent.full_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-600">Vừa nhận diện</p>
                      <p className="truncate text-lg font-bold text-slate-900">{lastStudent.full_name}</p>
                      <p className="text-xs text-slate-500">{lastStudent.student_id}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={statusMeta[lastResult.status || lastStudent.status || "present"]?.variant || "success"}>
                        {lastResult.already_checked_in ? "Đã điểm danh" : statusMeta[lastResult.status || "present"]?.label}
                      </Badge>
                      {lastResult.similarity != null && (
                        <p className="mt-1 text-xs text-slate-400">độ khớp {Math.round(lastResult.similarity * 100)}%</p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex w-full items-center justify-center gap-2 py-1 text-sm text-slate-400">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-blue-400" />
                    {lastResult && !lastResult.success && !lastResult.already_checked_in
                      ? lastResult.message
                      : "Đang quét… đưa khuôn mặt vào khung hình"}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Tiến độ + roster */}
        <div className="lg:col-span-2 space-y-4">
          {/* Tiến độ */}
          <Card>
            <CardContent className="space-y-3 py-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-sm text-slate-500">Đã điểm danh</p>
                  <p className="text-2xl font-bold text-slate-900">{checkedIn}<span className="text-base font-normal text-slate-400">/{total}</span></p>
                </div>
                <p className="text-2xl font-bold text-blue-600">{pct}%</p>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-lg bg-emerald-50 py-2">
                  <p className="text-lg font-bold text-emerald-600">{presentCount}</p>
                  <p className="text-[11px] text-slate-500">Có mặt</p>
                </div>
                <div className="rounded-lg bg-amber-50 py-2">
                  <p className="text-lg font-bold text-amber-600">{lateCount}</p>
                  <p className="text-[11px] text-slate-500">Muộn</p>
                </div>
                <div className="rounded-lg bg-red-50 py-2">
                  <p className="text-lg font-bold text-red-500">{absent}</p>
                  <p className="text-[11px] text-slate-500">Vắng</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Roster */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4" /> Danh sách lớp
              </CardTitle>
              <div className="relative pt-2">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-8" placeholder="Tìm tên / mã SV..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </CardHeader>
            <CardContent className="max-h-[26rem] overflow-y-auto p-0">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-400">
                  {records.length === 0 ? "Chưa có sinh viên trong lớp" : "Không tìm thấy sinh viên"}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {filtered.map((r) => {
                    const meta = statusMeta[r.status || "absent"];
                    const highlight = justRecognized === r.student_id;
                    const done = r.status === "present" || r.status === "late";
                    return (
                      <li
                        key={r.student_id}
                        className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${highlight ? "bg-emerald-100" : meta.row}`}
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${done ? meta.dot : "bg-slate-300"}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-slate-800">{r.full_name}</p>
                          <p className="text-xs text-slate-400">
                            {r.student_id}
                            {r.check_in_time && <> · {new Date(r.check_in_time).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</>}
                            {r.is_modified && <span className="ml-1 text-blue-500">(đã sửa)</span>}
                            {r.note && <span className="ml-1 italic">· {r.note}</span>}
                          </p>
                        </div>
                        <Badge variant={meta.variant} className="text-xs">{meta.label}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(r)} title="Sửa điểm danh">
                          <Pencil className="h-4 w-4 text-slate-400" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal sửa / thêm điểm danh thủ công */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setEditTarget(null)} />
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-card-hover animate-fade-in">
            <button
              onClick={() => setEditTarget(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="mb-1 text-base font-semibold text-slate-900">
              {editTarget.record_id ? "Sửa điểm danh" : "Thêm điểm danh thủ công"}
            </h2>
            <p className="mb-4 text-sm text-slate-500">{editTarget.full_name} · {editTarget.student_id}</p>

            <form onSubmit={saveEdit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Trạng thái</label>
                <select className={selectCls} value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                  <option value="present">Có mặt</option>
                  <option value="late">Muộn</option>
                  <option value="absent">Vắng</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Ghi chú (tùy chọn)</label>
                <Input value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="VD: có phép, camera lỗi..." />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Hủy</Button>
                <Button type="submit" loading={savingEdit}>Lưu</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
